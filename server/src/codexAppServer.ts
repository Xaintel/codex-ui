import { spawn, ChildProcessWithoutNullStreams } from 'node:child_process';
import readline from 'node:readline';
import { EventEmitter } from 'node:events';

type JsonRpcRequest = { id: number; method: string; params?: any };
type JsonRpcResponse = { id: number; result?: any; error?: any };
type JsonRpcNotification = { method: string; params?: any };

export type TokenUsageBreakdown = {
  cachedInputTokens: number;
  inputTokens: number;
  outputTokens: number;
  reasoningOutputTokens: number;
  totalTokens: number;
};

export type ThreadTokenUsage = {
  last: TokenUsageBreakdown;
  total: TokenUsageBreakdown;
  modelContextWindow: number | null;
};

export type RateLimitWindow = {
  usedPercent: number;
  resetsAt: number | null;
  windowDurationMins: number | null;
};

export type RateLimitSnapshot = {
  limitId?: string | null;
  limitName?: string | null;
  planType?: string | null;
  primary?: RateLimitWindow | null;
  secondary?: RateLimitWindow | null;
};

export type RateLimitsResponse = {
  rateLimits: RateLimitSnapshot;
  rateLimitsByLimitId?: Record<string, RateLimitSnapshot> | null;
};

export type TurnInput =
  | { type: 'text'; text: string }
  | { type: 'localImage'; path: string };

type TurnOverrides = {
  model?: string;
  effort?: 'none' | 'minimal' | 'low' | 'medium' | 'high' | 'xhigh';
};

type TurnWaiter = {
  resolve: (result: { reply: string; tokenUsage: ThreadTokenUsage | null }) => void;
  reject: (err: Error) => void;
  lastMessage?: string;
  lastTokenUsage?: ThreadTokenUsage | null;
  timeoutHandle?: NodeJS.Timeout;
};

export class CodexAppServerClient {
  private proc: ChildProcessWithoutNullStreams;
  private nextId = 1;
  private pending = new Map<number, { resolve: (v: any) => void; reject: (e: Error) => void }>();
  private readyPromise: Promise<void>;
  private threadReady = new Set<string>();
  private turnWaiters = new Map<string, TurnWaiter>();
  private threadTokenUsage = new Map<string, ThreadTokenUsage>();
  private rateLimits: RateLimitsResponse | null = null;
  private emitter = new EventEmitter();
  private readonly turnTimeoutMs: number;

  constructor() {
    const env = {
      ...process.env,
      PATH: `/home/xaint3198/.nvm/versions/node/v22.22.0/bin:/usr/bin:/bin:${process.env.PATH || ''}`
    };
    this.proc = spawn('/home/xaint3198/.nvm/versions/node/v22.22.0/bin/codex', ['app-server'], {
      stdio: 'pipe',
      env
    });

    this.proc.on('exit', (code, signal) => {
      this.emitter.emit(
        'error',
        new Error(`Codex App Server exited (code=${code}, signal=${signal})`)
      );
    });

    const rl = readline.createInterface({ input: this.proc.stdout });
    rl.on('line', (line) => this.handleLine(line));

    this.proc.stderr.on('data', (chunk) => {
      const text = chunk.toString();
      this.emitter.emit('stderr', text);
    });

    this.readyPromise = this.request('initialize', {
      clientInfo: { name: 'codex-desktop-ui', version: '0.1.0' }
    }).then(() => undefined);

    const envTimeoutMs = Number(process.env.CODEX_TURN_TIMEOUT_MS || '');
    this.turnTimeoutMs = Number.isFinite(envTimeoutMs) && envTimeoutMs > 0 ? envTimeoutMs : 300000;
  }

  async ready() {
    await this.readyPromise;
  }

  async startThread(cwd: string) {
    await this.ready();
    const res = await this.request('thread/start', { cwd });
    const threadId = res?.thread?.id as string | undefined;
    if (!threadId) throw new Error('No thread id returned by Codex App Server');
    await this.ensureThreadListener(threadId);
    return threadId;
  }

  async resumeThread(threadId: string, cwd: string) {
    await this.ready();
    await this.request('thread/resume', { threadId, cwd });
    await this.ensureThreadListener(threadId);
  }

  async sendTurn(threadId: string, input: TurnInput[], overrides?: TurnOverrides) {
    await this.ready();
    const model = overrides?.model?.trim();
    const effort = overrides?.effort;
    const turnRes = await this.request('turn/start', {
      threadId,
      input,
      model: model || undefined,
      effort: effort || undefined
    });
    const turnId = turnRes?.turn?.id as string | undefined;
    if (!turnId) throw new Error('No turn id returned by Codex App Server');

    return new Promise<{ reply: string; tokenUsage: ThreadTokenUsage | null }>((resolve, reject) => {
      this.turnWaiters.set(turnId, { resolve, reject });
      this.bumpTurnTimeout(turnId);
    });
  }

  getThreadTokenUsage(threadId: string) {
    return this.threadTokenUsage.get(threadId) || null;
  }

  async getRateLimits() {
    await this.ready();
    const result = (await this.request('account/rateLimits/read', null)) as RateLimitsResponse;
    this.rateLimits = result;
    return result;
  }

  private async ensureThreadListener(threadId: string) {
    if (this.threadReady.has(threadId)) return;
    await this.request('addConversationListener', { conversationId: threadId });
    this.threadReady.add(threadId);
  }

  private request(method: string, params?: any): Promise<any> {
    const id = this.nextId++;
    const payload: JsonRpcRequest = { id, method, params };
    const line = JSON.stringify(payload);
    this.proc.stdin.write(line + '\n');
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
  }

  private handleLine(line: string) {
    if (!line.trim()) return;
    let msg: JsonRpcResponse | JsonRpcNotification;
    try {
      msg = JSON.parse(line);
    } catch (err) {
      this.emitter.emit('error', new Error(`Invalid JSON from Codex App Server: ${line}`));
      return;
    }

    if ('id' in msg) {
      const pending = this.pending.get(msg.id);
      if (!pending) return;
      this.pending.delete(msg.id);
      if ('error' in msg && msg.error) {
        pending.reject(new Error(msg.error?.message || 'Codex App Server error'));
      } else {
        pending.resolve((msg as any).result);
      }
      return;
    }

    if ('method' in msg) {
      this.handleNotification(msg as JsonRpcNotification);
    }
  }

  private handleNotification(msg: JsonRpcNotification) {
    const turnIdFromNotification = msg.params?.turnId as string | undefined;
    if (turnIdFromNotification && this.turnWaiters.has(turnIdFromNotification)) {
      this.bumpTurnTimeout(turnIdFromNotification);
    }

    if (msg.method === 'account/rateLimits/updated') {
      const { rateLimits } = msg.params || {};
      if (rateLimits) {
        this.rateLimits = { rateLimits };
      }
      return;
    }

    if (
      msg.method === 'thread/tokenUsage/updated' ||
      msg.method === 'threadTokenUsage/updated'
    ) {
      const { threadId, turnId, tokenUsage } = msg.params || {};
      if (threadId && tokenUsage) {
        this.threadTokenUsage.set(threadId, tokenUsage as ThreadTokenUsage);
      }
      if (turnId && this.turnWaiters.has(turnId)) {
        const waiter = this.turnWaiters.get(turnId);
        if (waiter) waiter.lastTokenUsage = (tokenUsage as ThreadTokenUsage) || null;
      }
      return;
    }

    if (msg.method === 'item/completed') {
      const { item, turnId } = msg.params || {};
      if (item?.type === 'agentMessage' && this.turnWaiters.has(turnId)) {
        const waiter = this.turnWaiters.get(turnId);
        if (waiter) waiter.lastMessage = item.text || '';
      }
      return;
    }

    if (msg.method === 'turn/completed') {
      const { turn, threadId } = msg.params || {};
      const turnId = turn?.id;
      const waiter = this.turnWaiters.get(turnId);
      if (!waiter) return;
      this.clearTurnTimeout(waiter);
      this.turnWaiters.delete(turnId);
      const reply = waiter.lastMessage || '';
      const usageFromThread =
        typeof threadId === 'string' ? this.threadTokenUsage.get(threadId) || null : null;
      waiter.resolve({
        reply,
        tokenUsage: waiter.lastTokenUsage || usageFromThread || null
      });
      return;
    }

    if (msg.method === 'error') {
      const { error, turnId } = msg.params || {};
      const waiter = this.turnWaiters.get(turnId);
      if (!waiter) return;
      this.clearTurnTimeout(waiter);
      this.turnWaiters.delete(turnId);
      waiter.reject(new Error(error?.message || 'Codex App Server error'));
      return;
    }
  }

  private clearTurnTimeout(waiter: TurnWaiter) {
    if (!waiter.timeoutHandle) return;
    clearTimeout(waiter.timeoutHandle);
    waiter.timeoutHandle = undefined;
  }

  private bumpTurnTimeout(turnId: string) {
    const waiter = this.turnWaiters.get(turnId);
    if (!waiter) return;
    this.clearTurnTimeout(waiter);
    waiter.timeoutHandle = setTimeout(() => {
      const activeWaiter = this.turnWaiters.get(turnId);
      if (!activeWaiter) return;
      this.clearTurnTimeout(activeWaiter);
      this.turnWaiters.delete(turnId);
      activeWaiter.reject(new Error('Tiempo de espera agotado para la respuesta del agente'));
    }, this.turnTimeoutMs);
  }
}
