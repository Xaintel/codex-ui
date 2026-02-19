import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { nanoid } from 'nanoid';
import OpenAI from 'openai';
import { CodexAppServerClient, ThreadTokenUsage, TurnInput } from './codexAppServer.js';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { WebSocketServer } from 'ws';

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 8787;
const dataDir = path.resolve(process.cwd(), 'data');
const uploadDir = path.resolve(process.cwd(), 'uploads');
const realtimeEventsLog = path.resolve(dataDir, 'realtime-events.jsonl');

if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

function extensionFromMimetype(mimetype?: string) {
  if (!mimetype) return '';
  if (mimetype === 'image/png') return '.png';
  if (mimetype === 'image/jpeg') return '.jpg';
  if (mimetype === 'image/webp') return '.webp';
  if (mimetype === 'image/gif') return '.gif';
  if (mimetype === 'image/bmp') return '.bmp';
  return '';
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const originalExt = path.extname(file.originalname || '');
      const fallbackExt = extensionFromMimetype(file.mimetype);
      const ext = originalExt || fallbackExt;
      cb(null, `${nanoid()}${ext}`);
    }
  })
});
const voiceUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 }
});

app.use(cors());
app.use(express.json({ limit: '2mb' }));
app.use(express.text({ type: ['application/sdp', 'text/plain'], limit: '2mb' }));

const codex = new CodexAppServerClient();
const openai = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
const codexCwd = process.env.CODEX_CWD || '/home/xaint3198/codex-work';
const errorLogPath = path.resolve(dataDir, 'server-errors.log');
const DEFAULT_PROVIDER = 'openai';
const DEFAULT_MODEL = 'gpt-5';
const DEFAULT_REALTIME_MODEL = process.env.OPENAI_REALTIME_MODEL || 'gpt-realtime';

type Agent = {
  id: string;
  name: string;
  role: string;
  status: string;
  provider: string;
  model: string;
  systemPrompt?: string;
};
type TaskComment = { id: string; author: string; text: string; createdAt: string };
type Task = {
  id: string;
  title: string;
  owner: string;
  ownerId?: string | null;
  status: string;
  comments: TaskComment[];
  model?: string;
  provider?: string;
  systemPrompt?: string;
  createdAt?: string;
  updatedAt?: string;
  workflowId?: string;
  workflowName?: string;
  blueprintId?: string;
  stepIndex?: number;
};
type BlueprintStep = {
  id: string;
  title: string;
  ownerRole: string;
  guidance: string;
  model?: string;
  provider?: string;
};
type Blueprint = {
  id: string;
  name: string;
  description: string;
  steps: BlueprintStep[];
  defaultModel?: string;
  defaultProvider?: string;
  createdAt: string;
  updatedAt: string;
};
type Workflow = {
  id: string;
  blueprintId: string;
  name: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  stepCount: number;
  doneCount: number;
};
type ThreadMessage = { role: 'user' | 'assistant'; content: string };
type ThreadRecord = {
  id: string;
  title: string;
  updatedAt: string;
  messages: ThreadMessage[];
  tokenUsage?: ThreadTokenUsage | null;
};
type StoredFile = {
  id: string;
  originalName: string;
  path: string;
  size: number;
  createdAt: string;
  mimetype?: string;
};
type FlowNodeType = 'trigger' | 'agent' | 'condition' | 'output';
type FlowNode = {
  id: string;
  type: FlowNodeType;
  label: string;
  config?: Record<string, string>;
};
type FlowEdgeCondition = 'any' | 'yes' | 'no';
type FlowEdge = {
  id: string;
  source: string;
  target: string;
  condition?: FlowEdgeCondition;
};
type AgentFlow = {
  id: string;
  name: string;
  description: string;
  status: 'draft' | 'active';
  nodes: FlowNode[];
  edges: FlowEdge[];
  createdAt: string;
  updatedAt: string;
};
type FlowRunStep = {
  id: string;
  nodeId: string;
  nodeType: FlowNodeType;
  nodeLabel: string;
  status: 'completed' | 'skipped' | 'failed';
  output: string;
  createdAt: string;
};
type FlowRun = {
  id: string;
  flowId: string;
  flowName: string;
  input: string;
  status: 'completed' | 'failed';
  startedAt: string;
  finishedAt: string;
  steps: FlowRunStep[];
  error?: string;
};
type PlannedBoardTask = {
  title: string;
  owner?: string;
  ownerRole?: string;
  agent?: string;
  instructions?: string;
  status?: string;
  model?: string;
};
type ScreenShareStatus = 'active' | 'paused' | 'ended';
type ScreenShareConnection = 'connected' | 'disconnected';
type ScreenShareMetrics = {
  fps: number;
  avgLatencyMs: number;
  bitrateKbps: number;
  qualityScore: number;
  frames: number;
  lastFrameAt: string | null;
  viewerCount: number;
  connection: ScreenShareConnection;
};
type ScreenShareFrame = {
  seq: number;
  width: number;
  height: number;
  capturedAt: number;
  receivedAt: number;
  mime: 'image/jpeg';
  bytes: number;
  base64: string;
};
type ScreenShareSession = {
  id: string;
  status: ScreenShareStatus;
  createdAt: string;
  startedAt: string;
  pausedAt: string | null;
  endedAt: string | null;
  config: {
    fps: number;
    width: number;
    quality: number;
  };
  metrics: ScreenShareMetrics;
  lastFrame: ScreenShareFrame | null;
  clients: Set<express.Response>;
  ema: {
    latencyMs: number;
    bitrateKbps: number;
    fps: number;
  };
  lastFrameTsMs: number;
  error: string | null;
};

const workflowDoneStatuses = new Set(['Approved']);
const workflowBlockedStatuses = new Set(['Needs Fixes']);
const allowedTaskStatuses = new Set(['Queued', 'In Progress', 'In Review', 'Needs Fixes', 'Approved']);
const screenSessions = new Map<string, ScreenShareSession>();
const screenSessionRetentionMs = 20 * 60 * 1000;
const defaultFlowRunHistoryLimit = 200;
const configuredFlowRunHistoryLimit = Number(process.env.FLOW_RUN_HISTORY_LIMIT || '');
const flowRunHistoryLimit =
  Number.isFinite(configuredFlowRunHistoryLimit) && configuredFlowRunHistoryLimit > 0
    ? Math.floor(configuredFlowRunHistoryLimit)
    : defaultFlowRunHistoryLimit;
const realtimeSessionRetentionMs = 20 * 60 * 1000;
const realtimeEventHistoryLimit = 1200;

type RealtimeSessionState = 'IDLE' | 'LISTENING' | 'THINKING' | 'SPEAKING' | 'INTERRUPTED' | 'RECONNECTING';
type RealtimeEventType =
  | 'session.started'
  | 'audio.level.input'
  | 'audio.level.output'
  | 'asr.partial'
  | 'asr.final'
  | 'llm.partial'
  | 'llm.final'
  | 'tts.started'
  | 'tts.chunk'
  | 'tts.stopped'
  | 'barge_in.detected'
  | 'turn.cancelled'
  | 'network.degraded'
  | 'session.resumed';
type RealtimeEvent = {
  type: RealtimeEventType;
  session_id: string;
  turn_id: string | null;
  event_id: string;
  seq: number;
  ts_ms: number;
  payload: Record<string, any>;
};
type RealtimeSession = {
  id: string;
  threadId: string;
  createdAtMs: number;
  updatedAtMs: number;
  seq: number;
  state: RealtimeSessionState;
  lastTurnId: string | null;
  assistantInterruptedAtMs: number | null;
  events: RealtimeEvent[];
  processedOps: Map<string, RealtimeEvent>;
  networkLevel: 0 | 1 | 2 | 3;
};
const realtimeSessions = new Map<string, RealtimeSession>();
type RealtimeControlEvent = {
  type: RealtimeEventType;
  session_id: string;
  turn_id?: string | null;
  event_id: string;
  event_seq: number;
  ts_client_ms: number;
  payload?: Record<string, any>;
};
type RealtimeControlSession = {
  id: string;
  lastEventSeq: number;
  seenEventIds: Set<string>;
  updatedAtMs: number;
};
const realtimeControlSessions = new Map<string, RealtimeControlSession>();

function nowMs() {
  return Date.now();
}

function getControlSession(sessionId: string) {
  const existing = realtimeControlSessions.get(sessionId);
  if (existing) {
    existing.updatedAtMs = nowMs();
    return existing;
  }
  const created: RealtimeControlSession = {
    id: sessionId,
    lastEventSeq: 0,
    seenEventIds: new Set(),
    updatedAtMs: nowMs()
  };
  realtimeControlSessions.set(sessionId, created);
  return created;
}

function appendRealtimeEventLog(event: RealtimeControlEvent) {
  const line = `${JSON.stringify({ ...event, ts_server_ms: nowMs() })}\n`;
  fs.appendFile(realtimeEventsLog, line, () => {});
}

function trimRealtimeSessions() {
  const cutoff = nowMs() - realtimeSessionRetentionMs;
  for (const [id, session] of realtimeSessions.entries()) {
    if (session.updatedAtMs < cutoff) {
      realtimeSessions.delete(id);
    }
  }
}

function createRealtimeEvent(
  session: RealtimeSession,
  type: RealtimeEventType,
  turnId: string | null,
  payload: Record<string, any>
) {
  session.seq += 1;
  const event: RealtimeEvent = {
    type,
    session_id: session.id,
    turn_id: turnId,
    event_id: nanoid(),
    seq: session.seq,
    ts_ms: nowMs(),
    payload
  };
  session.events.push(event);
  if (session.events.length > realtimeEventHistoryLimit) {
    session.events.splice(0, session.events.length - realtimeEventHistoryLimit);
  }
  session.updatedAtMs = nowMs();
  return event;
}

function networkLevelFromStats(rttMs: number, jitterMs: number, lossPct: number): 0 | 1 | 2 | 3 {
  if (rttMs > 400 || jitterMs > 70 || lossPct > 8) return 3;
  if (rttMs > 260 || jitterMs > 45 || lossPct > 5) return 2;
  if (rttMs > 180 || jitterMs > 30 || lossPct > 2) return 1;
  return 0;
}

function readJson<T>(file: string, fallback: T): T {
  const fullPath = path.join(dataDir, file);
  if (!fs.existsSync(fullPath)) return fallback;
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8')) as T;
}

function writeJson<T>(file: string, data: T) {
  const fullPath = path.join(dataDir, file);
  fs.writeFileSync(fullPath, JSON.stringify(data, null, 2));
}

function logServerError(err: unknown, context: string) {
  const message = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error && err.stack ? err.stack : '';
  const line = `[${new Date().toISOString()}] ${context} | ${message}\n${stack}\n`;
  try {
    fs.appendFileSync(errorLogPath, line, 'utf-8');
  } catch {
    // ignore logging failures
  }
}

function normalizeAgent(agent: Partial<Agent> & { id?: string; name?: string; role?: string }): Agent {
  return {
    id: agent.id || nanoid(),
    name: (agent.name || 'Agente').trim(),
    role: (agent.role || 'Generalist').trim(),
    status: (agent.status || 'Idle').trim(),
    provider: (agent.provider || DEFAULT_PROVIDER).trim(),
    model: (agent.model || DEFAULT_MODEL).trim(),
    systemPrompt: (agent.systemPrompt || '').trim() || undefined
  };
}

function defaultAgents(): Agent[] {
  return [
    normalizeAgent({
      id: nanoid(),
      name: 'Coordinador UI',
      role: 'Review & routing',
      status: 'Active',
      model: 'gpt-5'
    }),
    normalizeAgent({
      id: nanoid(),
      name: 'Diseñador Visual',
      role: 'UI aesthetics',
      status: 'Idle',
      model: 'gpt-4.1'
    }),
    normalizeAgent({
      id: nanoid(),
      name: 'UX Flow',
      role: 'User journeys',
      status: 'Idle',
      model: 'gpt-4.1'
    }),
    normalizeAgent({
      id: nanoid(),
      name: 'Frontend Dev',
      role: 'Components & wiring',
      status: 'Idle',
      model: 'gpt-4.1'
    }),
    normalizeAgent({
      id: nanoid(),
      name: 'Backend Dev',
      role: 'API & data',
      status: 'Idle',
      model: 'gpt-4.1'
    }),
    normalizeAgent({
      id: nanoid(),
      name: 'QA',
      role: 'Testing & regressions',
      status: 'Idle',
      model: 'gpt-4.1-mini'
    })
  ];
}

function readAgents() {
  const agents = readJson<Partial<Agent>[]>('agents.json', defaultAgents());
  const normalized = agents.map((agent) => normalizeAgent(agent));
  writeJson('agents.json', normalized);
  return normalized;
}

function readBlueprints() {
  const blueprints = seedBlueprints(readJson<Blueprint[]>('blueprints.json', []));
  writeJson('blueprints.json', blueprints);
  return blueprints;
}

function seedFlows(flows: AgentFlow[]): AgentFlow[] {
  if (flows.length > 0) return flows;
  const now = new Date().toISOString();
  const seeded: AgentFlow[] = [
    {
      id: nanoid(),
      name: 'Flujo inicial de agente',
      description: 'Trigger -> Agent -> Condition -> Output',
      status: 'active',
      nodes: [
        { id: nanoid(), type: 'trigger', label: 'Trigger manual', config: { prefix: 'Nueva solicitud:' } },
        {
          id: nanoid(),
          type: 'agent',
          label: 'Analisis coordinador',
          config: {
            agentName: 'Coordinador UI',
            instruction: 'Analiza la solicitud y define el siguiente paso recomendado.'
          }
        },
        { id: nanoid(), type: 'condition', label: 'Tiene prioridad alta', config: { keyword: 'urgente' } },
        {
          id: nanoid(),
          type: 'output',
          label: 'Resultado final',
          config: { template: 'Resultado del flujo: {{context}}' }
        }
      ],
      edges: [],
      createdAt: now,
      updatedAt: now
    }
  ];
  return seeded.map((flow) => {
    const trigger = flow.nodes.find((node) => node.type === 'trigger');
    const agent = flow.nodes.find((node) => node.type === 'agent');
    const condition = flow.nodes.find((node) => node.type === 'condition');
    const output = flow.nodes.find((node) => node.type === 'output');
    flow.edges = [
      { id: nanoid(), source: trigger?.id || flow.nodes[0].id, target: agent?.id || flow.nodes[1].id, condition: 'any' },
      { id: nanoid(), source: agent?.id || flow.nodes[1].id, target: condition?.id || flow.nodes[2].id, condition: 'any' },
      { id: nanoid(), source: condition?.id || flow.nodes[2].id, target: output?.id || flow.nodes[3].id, condition: 'yes' },
      { id: nanoid(), source: condition?.id || flow.nodes[2].id, target: output?.id || flow.nodes[3].id, condition: 'no' }
    ];
    return flow;
  });
}

function readFlows(): AgentFlow[] {
  const flows = seedFlows(readJson<AgentFlow[]>('flows.json', []));
  writeJson('flows.json', flows);
  return flows;
}

function sanitizeFlowConfig(config: unknown): Record<string, string> {
  if (!config || typeof config !== 'object') return {};
  const entries = Object.entries(config as Record<string, unknown>)
    .filter(([key]) => key.trim().length > 0)
    .map(([key, value]) => [key, typeof value === 'string' ? value : String(value ?? '')] as const);
  return Object.fromEntries(entries);
}

function sanitizeFlowNodes(nodes: FlowNode[]): FlowNode[] {
  const seen = new Set<string>();
  return nodes
    .map((node) => {
      let id = (node.id || '').trim();
      while (!id || seen.has(id)) id = nanoid();
      seen.add(id);
      return {
        id,
        type: node.type,
        label: (node.label || '').trim(),
        config: sanitizeFlowConfig(node.config)
      } as FlowNode;
    })
    .filter((node) => node.label && ['trigger', 'agent', 'condition', 'output'].includes(node.type));
}

function sanitizeFlowEdges(edges: FlowEdge[], validNodeIds: Set<string>) {
  const seen = new Set<string>();
  return edges
    .map((edge) => ({
      id: (edge.id || '').trim() || nanoid(),
      source: (edge.source || '').trim(),
      target: (edge.target || '').trim(),
      condition:
        edge.condition === 'yes' || edge.condition === 'no' || edge.condition === 'any'
          ? edge.condition
          : 'any'
    }))
    .filter((edge) => edge.source && edge.target && validNodeIds.has(edge.source) && validNodeIds.has(edge.target))
    .filter((edge) => {
      const signature = `${edge.source}|${edge.target}|${edge.condition}`;
      if (seen.has(signature)) return false;
      seen.add(signature);
      return true;
    });
}

function validateFlowDefinition(flow: AgentFlow): string[] {
  if (!Array.isArray(flow.nodes) || flow.nodes.length === 0) return ['El workflow no tiene nodos.'];
  const nodeIds = flow.nodes.map((node) => node.id);
  if (new Set(nodeIds).size !== nodeIds.length) return ['El workflow tiene nodos con IDs duplicados.'];

  const outgoing = new Map<string, FlowEdge[]>();
  const incomingCount = new Map<string, number>();
  for (const node of flow.nodes) incomingCount.set(node.id, 0);
  for (const edge of flow.edges) {
    if (edge.source === edge.target) {
      return [`El workflow no permite auto-conexiones (${edge.source}).`];
    }
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, []);
    outgoing.get(edge.source)?.push(edge);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
  }

  const topoIncoming = new Map(incomingCount);
  const topoQueue = flow.nodes.filter((node) => (topoIncoming.get(node.id) || 0) === 0).map((node) => node.id);
  let visitedTopo = 0;
  while (topoQueue.length > 0) {
    const current = topoQueue.shift() as string;
    visitedTopo += 1;
    for (const edge of outgoing.get(current) || []) {
      const remaining = (topoIncoming.get(edge.target) || 0) - 1;
      topoIncoming.set(edge.target, remaining);
      if (remaining === 0) topoQueue.push(edge.target);
    }
  }
  if (visitedTopo !== flow.nodes.length) {
    return ['El workflow debe ser un DAG: se detectaron ciclos.'];
  }

  const hasOutput = flow.nodes.some((node) => node.type === 'output');
  if (!hasOutput) return ['El workflow requiere al menos un nodo de salida (output).'];

  const startNodes = flow.nodes.filter(
    (node) => node.type === 'trigger' || (incomingCount.get(node.id) || 0) === 0
  );
  if (startNodes.length === 0) return ['El workflow no tiene nodo inicial alcanzable.'];

  const queue = startNodes.map((node) => node.id);
  const visited = new Set<string>();
  while (queue.length > 0) {
    const current = queue.shift() as string;
    if (visited.has(current)) continue;
    visited.add(current);
    for (const edge of outgoing.get(current) || []) {
      queue.push(edge.target);
    }
  }
  const hasReachableOutput = flow.nodes.some((node) => node.type === 'output' && visited.has(node.id));
  if (!hasReachableOutput) {
    return ['Ningun nodo de salida es alcanzable desde el inicio del workflow.'];
  }

  for (const node of flow.nodes) {
    if (node.type !== 'condition') continue;
    const edges = outgoing.get(node.id) || [];
    const hasYesPath = edges.some((edge) => edge.condition === 'yes' || edge.condition === 'any');
    const hasNoPath = edges.some((edge) => edge.condition === 'no' || edge.condition === 'any');
    if (!hasYesPath || !hasNoPath) {
      return [`La condicion "${node.label}" necesita rutas para resultados "yes" y "no".`];
    }
  }

  return [];
}

async function executeFlow(flow: AgentFlow, input: string, agents: Agent[]): Promise<FlowRun> {
  const startedAt = new Date().toISOString();
  const now = () => new Date().toISOString();
  const steps: FlowRunStep[] = [];
  const executedNodes = new Set<string>();
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const outgoing = new Map<string, FlowEdge[]>();
  const incomingCount = new Map<string, number>();
  flow.nodes.forEach((node) => incomingCount.set(node.id, 0));

  flow.edges.forEach((edge) => {
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, []);
    outgoing.get(edge.source)?.push(edge);
    incomingCount.set(edge.target, (incomingCount.get(edge.target) || 0) + 1);
  });

  const triggerNodes = flow.nodes.filter((node) => node.type === 'trigger');
  const startNodes =
    triggerNodes.length > 0
      ? triggerNodes
      : flow.nodes.filter((node) => (incomingCount.get(node.id) || 0) === 0);
  const definitionErrors = validateFlowDefinition(flow);
  if (definitionErrors.length > 0) {
    throw new Error(definitionErrors[0]);
  }

  const queue = (startNodes.length > 0 ? startNodes : flow.nodes.slice(0, 1)).map((node) => node.id);
  const inQueue = new Set(queue);
  const visits = new Map<string, number>();
  const maxVisitsPerNode = 3;
  const maxStepExecutions = Math.max(flow.nodes.length * 4, 25);
  let stepExecutions = 0;

  let context = input.trim();
  const threadId = await codex.startThread(codexCwd);
  let haltedByFailure = false;
  while (queue.length > 0) {
    const nodeId = queue.shift() as string;
    inQueue.delete(nodeId);
    const node = nodeById.get(nodeId);
    if (!node) continue;

    stepExecutions += 1;
    if (stepExecutions > maxStepExecutions) {
      steps.push({
        id: nanoid(),
        nodeId: node.id,
        nodeType: node.type,
        nodeLabel: node.label,
        status: 'failed',
        output: 'Se alcanzo el limite de ejecucion del workflow. Revisa ciclos o rutas repetitivas.',
        createdAt: now()
      });
      haltedByFailure = true;
      break;
    }

    const visited = visits.get(nodeId) || 0;
    if (visited >= maxVisitsPerNode) continue;
    visits.set(nodeId, visited + 1);

    let output = context;
    let conditionMatched: boolean | null = null;
    let stepStatus: FlowRunStep['status'] = 'completed';
    try {
      if (node.type === 'trigger') {
        const prefix = (node.config?.prefix || '').trim();
        output = prefix ? `${prefix} ${input}` : input;
        context = output;
      } else if (node.type === 'agent') {
        const requestedAgent = (node.config?.agentId || node.config?.agentName || '').trim();
        const matchedAgent =
          agents.find((agent) => agent.id === requestedAgent || agent.name === requestedAgent) || null;
        const instruction =
          (node.config?.instruction || 'Procesa el contexto y entrega una accion concreta.').trim();
        const agentName = matchedAgent?.name || node.config?.agentName || 'Agente';
        const agentRole = matchedAgent?.role ? ` (${matchedAgent.role})` : '';
        const systemPrompt = matchedAgent?.systemPrompt ? `${matchedAgent.systemPrompt}\n\n` : '';
        const prompt = `${systemPrompt}Agente: ${agentName}${agentRole}\nInstruccion: ${instruction}\nContexto:\n${context || input || 'sin contexto'}\nResponde solo con el resultado.`;
        const modelOverride = (node.config?.model || matchedAgent?.model || '').trim();
        const effortRaw = (node.config?.effort || '').trim().toLowerCase();
        const effortOverride =
          effortRaw === 'none' ||
          effortRaw === 'minimal' ||
          effortRaw === 'low' ||
          effortRaw === 'medium' ||
          effortRaw === 'high' ||
          effortRaw === 'xhigh'
            ? effortRaw
            : undefined;
        const turn = await codex.sendTurn(
          threadId,
          [{ type: 'text', text: prompt }],
          { model: modelOverride || undefined, effort: effortOverride }
        );
        output = (turn.reply || '').trim() || '[Sin respuesta del agente]';
        context = output;
      } else if (node.type === 'condition') {
        const keyword = (node.config?.keyword || '').trim().toLowerCase();
        conditionMatched = keyword.length > 0 ? context.toLowerCase().includes(keyword) : true;
        output = conditionMatched
          ? `Condicion cumplida${keyword ? ` (${keyword})` : ''}`
          : `Condicion no cumplida${keyword ? ` (${keyword})` : ''}`;
        context = `${context}\n${output}`.trim();
      } else if (node.type === 'output') {
        const template = (node.config?.template || '{{context}}').trim();
        output = template.replaceAll('{{input}}', input).replaceAll('{{context}}', context);
        context = output;
      } else {
        stepStatus = 'failed';
        output = `Tipo de nodo no soportado: ${node.type}`;
      }
    } catch (err: any) {
      stepStatus = 'failed';
      output = err?.message || `Fallo ejecutando nodo ${node.label}`;
    }

    steps.push({
      id: nanoid(),
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: node.label,
      status: stepStatus,
      output,
      createdAt: now()
    });
    executedNodes.add(node.id);

    if (stepStatus === 'failed') {
      haltedByFailure = true;
      break;
    }

    const nextEdges = outgoing.get(node.id) || [];
    let matchedEdgeCount = 0;
    for (const edge of nextEdges) {
      if (!nodeById.has(edge.target)) continue;
      if (node.type === 'condition') {
        const condition = edge.condition || 'any';
        if (condition === 'yes' && conditionMatched !== true) continue;
        if (condition === 'no' && conditionMatched !== false) continue;
      }
      matchedEdgeCount += 1;
      if (!inQueue.has(edge.target)) {
        queue.push(edge.target);
        inQueue.add(edge.target);
      }
    }
    if (node.type === 'condition' && nextEdges.length > 0 && matchedEdgeCount === 0) {
      steps.push({
        id: nanoid(),
        nodeId: node.id,
        nodeType: node.type,
        nodeLabel: node.label,
        status: 'failed',
        output: 'La condicion no tiene una salida valida para el resultado actual.',
        createdAt: now()
      });
      haltedByFailure = true;
      break;
    }
  }

  for (const node of flow.nodes) {
    if (executedNodes.has(node.id)) continue;
    steps.push({
      id: nanoid(),
      nodeId: node.id,
      nodeType: node.type,
      nodeLabel: node.label,
      status: 'skipped',
      output: haltedByFailure
        ? 'Omitido porque el flujo se detuvo por un error en un paso previo.'
        : 'Omitido porque este nodo no fue alcanzado por la ruta ejecutada.',
      createdAt: now()
    });
  }

  const hasOutput = steps.some((step) => step.nodeType === 'output' && step.status === 'completed');
  const hasFailures = steps.some((step) => step.status === 'failed');

  return {
    id: nanoid(),
    flowId: flow.id,
    flowName: flow.name,
    input,
    status: hasFailures || !hasOutput ? 'failed' : 'completed',
    startedAt,
    finishedAt: now(),
    steps,
    error: !hasOutput && !hasFailures ? 'El workflow no llego a un nodo de salida.' : undefined
  };
}

function seedBlueprints(blueprints: Blueprint[]): Blueprint[] {
  const defaults: Array<Pick<Blueprint, 'name' | 'description' | 'steps' | 'defaultModel' | 'defaultProvider'>> = [
    {
      name: 'Lanzamiento de feature',
      description: 'Flujo estándar desde diseño hasta QA para una nueva funcionalidad.',
      defaultProvider: DEFAULT_PROVIDER,
      defaultModel: 'gpt-4.1',
      steps: [
        {
          id: nanoid(),
          title: 'Diseño visual y specs',
          ownerRole: 'UI aesthetics',
          guidance: 'Definir mockups, estados y tokens visuales.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'Flujo UX y edge cases',
          ownerRole: 'User journeys',
          guidance: 'Cubrir estados vacíos, errores y rutas alternativas.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'Implementación frontend',
          ownerRole: 'Components & wiring',
          guidance: 'Construir UI y conectarla con el backend.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'Implementación backend',
          ownerRole: 'API & data',
          guidance: 'Agregar endpoints, validaciones y persistencia.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'QA y validación final',
          ownerRole: 'Testing & regressions',
          guidance: 'Ejecutar pruebas funcionales y regresión.',
          model: 'gpt-4.1-mini'
        }
      ]
    },
    {
      name: 'Refactor técnico',
      description: 'Workflow para deuda técnica con revisión incremental.',
      defaultProvider: DEFAULT_PROVIDER,
      defaultModel: 'gpt-4.1',
      steps: [
        {
          id: nanoid(),
          title: 'Análisis y plan',
          ownerRole: 'Review & routing',
          guidance: 'Definir alcance, riesgos y plan por fases.',
          model: 'gpt-5'
        },
        {
          id: nanoid(),
          title: 'Refactor implementación',
          ownerRole: 'API & data',
          guidance: 'Aplicar cambios con pruebas de no regresión.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'Validación UX/UI',
          ownerRole: 'UI aesthetics',
          guidance: 'Asegurar que no cambie la experiencia visual.',
          model: 'gpt-4.1'
        },
        {
          id: nanoid(),
          title: 'QA final',
          ownerRole: 'Testing & regressions',
          guidance: 'Confirmar comportamiento en casos críticos.',
          model: 'gpt-4.1-mini'
        }
      ]
    }
  ];

  const existingByName = new Set(blueprints.map((b) => b.name.toLowerCase()));
  const now = new Date().toISOString();
  const seeded = defaults
    .filter((item) => !existingByName.has(item.name.toLowerCase()))
    .map((item) => ({
      id: nanoid(),
      name: item.name,
      description: item.description,
      steps: item.steps,
      defaultModel: item.defaultModel || DEFAULT_MODEL,
      defaultProvider: item.defaultProvider || DEFAULT_PROVIDER,
      createdAt: now,
      updatedAt: now
    }));
  return [...seeded, ...blueprints];
}

function findAgentForStep(agents: Agent[], ownerRole: string) {
  const requested = ownerRole.trim().toLowerCase();
  return agents.find((agent) => {
    const role = (agent.role || '').toLowerCase();
    const name = (agent.name || '').toLowerCase();
    return role.includes(requested) || requested.includes(role) || name.includes(requested);
  });
}

function findOwnerForStep(agents: Agent[], ownerRole: string) {
  const matchedAgent = findAgentForStep(agents, ownerRole);
  return matchedAgent?.name || ownerRole || 'Unassigned';
}

function normalizeForMatch(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function sanitizeTaskStatus(status?: string) {
  const raw = (status || '').trim();
  if (!raw) return 'Queued';
  const normalized = normalizeForMatch(raw);
  const match =
    Array.from(allowedTaskStatuses).find((value) => normalizeForMatch(value) === normalized) || null;
  return match || 'Queued';
}

function findAgentByHint(agents: Agent[], hint: string) {
  const cleanHint = hint.trim();
  if (!cleanHint) return null;
  const normalizedHint = normalizeForMatch(cleanHint);
  return (
    agents.find((agent) => normalizeForMatch(agent.id) === normalizedHint) ||
    agents.find((agent) => normalizeForMatch(agent.name) === normalizedHint) ||
    agents.find((agent) => normalizeForMatch(agent.role) === normalizedHint) ||
    agents.find((agent) => normalizeForMatch(agent.name).includes(normalizedHint)) ||
    agents.find((agent) => normalizeForMatch(agent.role).includes(normalizedHint)) ||
    null
  );
}

function findAgentForNode(agents: Agent[], node: FlowNode) {
  const requested = (node.config?.agentId || node.config?.agentName || '').trim();
  if (!requested) return null;
  return findAgentByHint(agents, requested);
}

function resolveOwnerFromHint(agents: Agent[], ownerHint?: string) {
  const hint = (ownerHint || '').trim();
  if (!hint) return 'Unassigned';
  const matched = findAgentByHint(agents, hint);
  if (matched) return matched.name;
  return hint;
}

function getTopologicalFlowNodes(flow: AgentFlow) {
  const nodeById = new Map(flow.nodes.map((node) => [node.id, node]));
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, string[]>();
  flow.nodes.forEach((node) => incoming.set(node.id, 0));
  flow.edges.forEach((edge) => {
    if (!nodeById.has(edge.source) || !nodeById.has(edge.target)) return;
    incoming.set(edge.target, (incoming.get(edge.target) || 0) + 1);
    if (!outgoing.has(edge.source)) outgoing.set(edge.source, []);
    outgoing.get(edge.source)?.push(edge.target);
  });

  const queue = flow.nodes.filter((node) => (incoming.get(node.id) || 0) === 0).map((node) => node.id);
  const visited = new Set<string>();
  const ordered: FlowNode[] = [];
  while (queue.length > 0) {
    const currentId = queue.shift() as string;
    if (visited.has(currentId)) continue;
    visited.add(currentId);
    const node = nodeById.get(currentId);
    if (node) ordered.push(node);
    for (const nextId of outgoing.get(currentId) || []) {
      const nextIncoming = (incoming.get(nextId) || 0) - 1;
      incoming.set(nextId, nextIncoming);
      if (nextIncoming === 0) queue.push(nextId);
    }
  }
  if (ordered.length !== flow.nodes.length) return flow.nodes;
  return ordered;
}

function extractJsonCandidates(raw: string) {
  const candidates = new Set<string>();
  const trimmed = raw.trim();
  if (trimmed) candidates.add(trimmed);

  const codeBlockRegex = /```(?:json)?\s*([\s\S]*?)```/gi;
  for (const match of trimmed.matchAll(codeBlockRegex)) {
    const snippet = (match[1] || '').trim();
    if (snippet) candidates.add(snippet);
  }

  const firstObj = trimmed.indexOf('{');
  const lastObj = trimmed.lastIndexOf('}');
  if (firstObj >= 0 && lastObj > firstObj) {
    candidates.add(trimmed.slice(firstObj, lastObj + 1));
  }
  const firstArr = trimmed.indexOf('[');
  const lastArr = trimmed.lastIndexOf(']');
  if (firstArr >= 0 && lastArr > firstArr) {
    candidates.add(trimmed.slice(firstArr, lastArr + 1));
  }

  return Array.from(candidates);
}

function sanitizePlannedTasks(items: any[]): PlannedBoardTask[] {
  return items
    .map((item) => ({
      title: String(item?.title || item?.task || '').trim(),
      owner: String(item?.owner || '').trim() || undefined,
      ownerRole: String(item?.ownerRole || item?.role || '').trim() || undefined,
      agent: String(item?.agent || item?.agentName || '').trim() || undefined,
      instructions: String(item?.instructions || item?.brief || item?.note || '').trim() || undefined,
      status: String(item?.status || '').trim() || undefined,
      model: String(item?.model || '').trim() || undefined
    }))
    .filter((item) => item.title.length > 0);
}

function parsePlannedBoardTasks(raw: string): PlannedBoardTask[] {
  for (const candidate of extractJsonCandidates(raw)) {
    try {
      const parsed = JSON.parse(candidate);
      if (Array.isArray(parsed)) {
        const tasks = sanitizePlannedTasks(parsed);
        if (tasks.length > 0) return tasks;
      }
      if (parsed && typeof parsed === 'object' && Array.isArray((parsed as any).tasks)) {
        const tasks = sanitizePlannedTasks((parsed as any).tasks);
        if (tasks.length > 0) return tasks;
      }
    } catch {
      // keep trying with other candidates
    }
  }

  // Fallback parser: bullet lines with optional owner/model tags.
  const fallback: PlannedBoardTask[] = [];
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  for (const line of lines) {
    const bullet = line.replace(/^[-*•\d\.\)\s]+/, '').trim();
    if (!bullet) continue;
    const ownerMatch = bullet.match(/(?:owner|agente|agent|responsable)\s*[:=-]\s*([^|;]+)/i);
    const modelMatch = bullet.match(/(?:model|modelo)\s*[:=-]\s*([a-z0-9._-]+)/i);
    const title = bullet
      .replace(/(?:owner|agente|agent|responsable)\s*[:=-]\s*[^|;]+/gi, '')
      .replace(/(?:model|modelo)\s*[:=-]\s*[a-z0-9._-]+/gi, '')
      .replace(/\|\s*$/, '')
      .trim();
    if (!title) continue;
    fallback.push({
      title,
      owner: ownerMatch?.[1]?.trim() || undefined,
      model: modelMatch?.[1]?.trim() || undefined
    });
  }
  return fallback;
}

function estimateLowCostModel(params: { nodeLabel?: string; owner?: string; instruction?: string }) {
  const fingerprint = normalizeForMatch(
    `${params.nodeLabel || ''} ${params.owner || ''} ${params.instruction || ''}`
  );
  if (
    fingerprint.includes('planner') ||
    fingerprint.includes('coordinador') ||
    fingerprint.includes('routing') ||
    fingerprint.includes('orquest')
  ) {
    return 'gpt-5-mini';
  }
  if (
    fingerprint.includes('qa') ||
    fingerprint.includes('test') ||
    fingerprint.includes('regres') ||
    fingerprint.includes('checklist')
  ) {
    return 'gpt-4.1-mini';
  }
  if (
    fingerprint.includes('voice') ||
    fingerprint.includes('voz') ||
    fingerprint.includes('audio') ||
    fingerprint.includes('asr') ||
    fingerprint.includes('transcri') ||
    fingerprint.includes('realtime') ||
    fingerprint.includes('webrtc') ||
    fingerprint.includes('latenc')
  ) {
    return 'gpt-4.1-mini';
  }
  if (
    fingerprint.includes('frontend') ||
    fingerprint.includes('backend') ||
    fingerprint.includes('api') ||
    fingerprint.includes('data') ||
    fingerprint.includes('ux') ||
    fingerprint.includes('dise')
  ) {
    return 'gpt-4.1-mini';
  }
  if (
    fingerprint.includes('summary') ||
    fingerprint.includes('resumen') ||
    fingerprint.includes('output') ||
    fingerprint.includes('document')
  ) {
    return 'gpt-4.1-mini';
  }
  return 'gpt-4.1-mini';
}

function summarizeWorkflow(workflowId: string, tasks: Task[]) {
  const related = tasks.filter((t) => t.workflowId === workflowId);
  const total = related.length;
  const done = related.filter((t) => workflowDoneStatuses.has(t.status)).length;
  const hasBlocked = related.some((t) => workflowBlockedStatuses.has(t.status));
  const status = total > 0 && done === total ? 'Completed' : hasBlocked ? 'Blocked' : 'Active';
  return { total, done, status };
}

function refreshWorkflow(workflow: Workflow, tasks: Task[]) {
  const summary = summarizeWorkflow(workflow.id, tasks);
  workflow.stepCount = summary.total;
  workflow.doneCount = summary.done;
  workflow.status = summary.status;
  workflow.updatedAt = new Date().toISOString();
}

type GitCommandResult = {
  code: number;
  stdout: string;
  stderr: string;
};

function runGit(args: string[], cwd = codexCwd): Promise<GitCommandResult> {
  return new Promise((resolve, reject) => {
    const child = spawn('git', args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      resolve({
        code: code ?? 1,
        stdout: stdout.trim(),
        stderr: stderr.trim()
      });
    });
  });
}

async function requireGitRepo() {
  const probe = await runGit(['rev-parse', '--is-inside-work-tree']);
  return probe.code === 0 && probe.stdout === 'true';
}

function normalizeRemoteUrl(url?: string) {
  return (url || '').trim();
}

function normalizeBranchName(branch?: string) {
  const clean = (branch || '').trim();
  return clean || 'main';
}

async function getCurrentBranch() {
  const result = await runGit(['branch', '--show-current']);
  return result.code === 0 ? result.stdout : '';
}

async function ensureBranch(branch: string) {
  const current = await getCurrentBranch();
  if (current === branch) return;

  const checkoutExisting = await runGit(['checkout', branch]);
  if (checkoutExisting.code === 0) return;

  const checkoutNew = await runGit(['checkout', '-B', branch]);
  if (checkoutNew.code !== 0) {
    throw new Error(checkoutNew.stderr || checkoutNew.stdout || `No se pudo crear la rama ${branch}`);
  }
}

async function getGitStatus() {
  const isRepo = await requireGitRepo();
  if (!isRepo) {
    return {
      connected: false,
      isRepo: false,
      branch: '',
      remote: '',
      dirty: false
    };
  }

  const [branchResult, remoteResult, statusResult] = await Promise.all([
    runGit(['branch', '--show-current']),
    runGit(['remote', 'get-url', 'origin']),
    runGit(['status', '--porcelain'])
  ]);

  return {
    connected: branchResult.code === 0 && remoteResult.code === 0 && !!remoteResult.stdout,
    isRepo: true,
    branch: branchResult.code === 0 ? branchResult.stdout : '',
    remote: remoteResult.code === 0 ? remoteResult.stdout : '',
    dirty: statusResult.code === 0 ? statusResult.stdout.length > 0 : false
  };
}

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});

app.get('/git/status', async (_req, res) => {
  try {
    const status = await getGitStatus();
    res.json(status);
  } catch (err: any) {
    logServerError(err, 'GET /git/status');
    res.status(500).json({ error: err?.message || 'No se pudo leer estado de Git' });
  }
});

app.post('/git/connect', async (req, res) => {
  const { remoteUrl, branch } = req.body as { remoteUrl?: string; branch?: string };
  const cleanRemote = normalizeRemoteUrl(remoteUrl);
  const targetBranch = normalizeBranchName(branch);

  if (!cleanRemote) {
    return res.status(400).json({ error: 'remoteUrl requerido' });
  }

  try {
    const inRepo = await requireGitRepo();
    if (!inRepo) {
      const init = await runGit(['init']);
      if (init.code !== 0) {
        return res.status(500).json({ error: init.stderr || init.stdout || 'No se pudo inicializar Git' });
      }
    }

    await ensureBranch(targetBranch);

    const remoteCheck = await runGit(['remote', 'get-url', 'origin']);
    if (remoteCheck.code === 0) {
      const update = await runGit(['remote', 'set-url', 'origin', cleanRemote]);
      if (update.code !== 0) {
        return res.status(500).json({ error: update.stderr || update.stdout || 'No se pudo actualizar remote' });
      }
    } else {
      const add = await runGit(['remote', 'add', 'origin', cleanRemote]);
      if (add.code !== 0) {
        return res.status(500).json({ error: add.stderr || add.stdout || 'No se pudo agregar remote' });
      }
    }

    const status = await getGitStatus();
    res.json({ ok: true, ...status });
  } catch (err: any) {
    logServerError(err, 'POST /git/connect');
    res.status(500).json({ error: err?.message || 'No se pudo conectar Git' });
  }
});

app.post('/git/push', async (req, res) => {
  const { message, branch } = req.body as { message?: string; branch?: string };
  const commitMessage = (message || '').trim() || 'chore: update progress';
  const targetBranch = normalizeBranchName(branch);

  try {
    const inRepo = await requireGitRepo();
    if (!inRepo) {
      return res.status(400).json({ error: 'Este proyecto no está inicializado con Git.' });
    }

    await ensureBranch(targetBranch);

    const remoteCheck = await runGit(['remote', 'get-url', 'origin']);
    if (remoteCheck.code !== 0 || !remoteCheck.stdout) {
      return res.status(400).json({ error: 'No hay remote origin configurado. Conecta Git primero.' });
    }

    const add = await runGit(['add', '-A']);
    if (add.code !== 0) {
      return res.status(500).json({ error: add.stderr || add.stdout || 'No se pudo preparar cambios' });
    }

    const staged = await runGit(['diff', '--cached', '--name-only']);
    const hasStagedChanges = staged.code === 0 && staged.stdout.length > 0;

    let committed = false;
    if (hasStagedChanges) {
      const commit = await runGit(['commit', '-m', commitMessage]);
      if (commit.code !== 0) {
        return res.status(400).json({
          error: commit.stderr || commit.stdout || 'No se pudo crear el commit. Revisa git config user.name/user.email.'
        });
      }
      committed = true;
    }

    const push = await runGit(['push', '-u', 'origin', targetBranch]);
    if (push.code !== 0) {
      return res.status(400).json({ error: push.stderr || push.stdout || 'No se pudo hacer push a origin' });
    }

    const hash = await runGit(['rev-parse', '--short', 'HEAD']);
    res.json({
      ok: true,
      committed,
      commit: hash.code === 0 ? hash.stdout : '',
      branch: targetBranch,
      remote: remoteCheck.stdout
    });
  } catch (err: any) {
    logServerError(err, 'POST /git/push');
    res.status(500).json({ error: err?.message || 'No se pudo subir avances a Git' });
  }
});

app.get('/rate-limits', async (_req, res) => {
  try {
    const data = await codex.getRateLimits();
    res.json(data);
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Rate limits unavailable' });
  }
});

app.get('/history', (_req, res) => {
  const threads = readJson<ThreadRecord[]>('threads.json', []);
  const summary = threads.map((t) => ({
    id: t.id,
    title: t.title,
    updatedAt: t.updatedAt,
    tokenUsage: t.tokenUsage || null
  }));
  res.json({ threads: summary });
});

app.get('/history/:id', (req, res) => {
  const threads = readJson<ThreadRecord[]>('threads.json', []);
  const thread = threads.find((t) => t.id === req.params.id);
  if (!thread) return res.status(404).json({ error: 'Thread not found' });
  res.json({ messages: thread.messages || [], tokenUsage: thread.tokenUsage || null });
});

app.post('/chat', async (req, res) => {
  const { content, threadId, attachmentIds } = req.body as {
    content?: string;
    threadId?: string | null;
    attachmentIds?: string[];
  };
  const text = (content || '').trim();
  const requestedAttachmentIds = Array.isArray(attachmentIds) ? attachmentIds : [];
  if (!text && requestedAttachmentIds.length === 0) {
    return res.status(400).json({ error: 'content or attachmentIds required' });
  }

  try {
    const threads = readJson<ThreadRecord[]>('threads.json', []);
    let thread = threadId ? threads.find((t) => t.id === threadId) : undefined;
    let activeThreadId = threadId ?? null;
    const now = new Date().toISOString();

    if (!activeThreadId) {
      activeThreadId = await codex.startThread(codexCwd);
      thread = {
        id: activeThreadId,
        title: (text || 'Imagen').split(' ').slice(0, 6).join(' '),
        updatedAt: now,
        messages: [] as ThreadMessage[],
        tokenUsage: codex.getThreadTokenUsage(activeThreadId)
      };
      threads.unshift(thread);
    } else {
      try {
        await codex.resumeThread(activeThreadId, codexCwd);
      } catch (err: any) {
        const message = String(err?.message || err);
        if (message.toLowerCase().includes('thread not found')) {
          const newId = await codex.startThread(codexCwd);
          activeThreadId = newId;
          if (thread) {
            thread.id = newId;
          } else {
            thread = {
              id: newId,
              title: (text || 'Imagen').split(' ').slice(0, 6).join(' '),
              updatedAt: now,
              messages: [] as ThreadMessage[],
              tokenUsage: codex.getThreadTokenUsage(newId)
            };
            threads.unshift(thread);
          }
        } else {
          throw err;
        }
      }

      if (!thread) {
        thread = {
          id: activeThreadId,
          title: (text || 'Imagen').split(' ').slice(0, 6).join(' '),
          updatedAt: now,
          messages: [] as ThreadMessage[],
          tokenUsage: codex.getThreadTokenUsage(activeThreadId)
        };
        threads.unshift(thread);
      }
    }

    const files = readJson<StoredFile[]>('files.json', []);
    const attachmentInputs: TurnInput[] = requestedAttachmentIds
      .map((id) => files.find((file) => file.id === id))
      .filter((file): file is StoredFile => Boolean(file))
      .filter((file) => !file.mimetype || file.mimetype.startsWith('image/'))
      .map((file) => ({ type: 'localImage' as const, path: file.path }));

    const turnInput: TurnInput[] = [];
    if (text) turnInput.push({ type: 'text', text });
    turnInput.push(...attachmentInputs);

    const userText =
      text || (attachmentInputs.length > 0 ? `[${attachmentInputs.length} imagen(es) adjunta(s)]` : '');
    thread.messages.push({ role: 'user', content: userText });
    thread.updatedAt = new Date().toISOString();

    const result = await codex.sendTurn(activeThreadId, turnInput);
    thread.messages.push({ role: 'assistant', content: result.reply });
    thread.tokenUsage = result.tokenUsage || codex.getThreadTokenUsage(activeThreadId);
    thread.updatedAt = new Date().toISOString();

    writeJson('threads.json', threads);
    res.json({ reply: result.reply, threadId: activeThreadId, tokenUsage: thread.tokenUsage || null });
  } catch (err: any) {
    logServerError(err, 'POST /chat');
    res.status(500).json({ error: err?.message || 'Codex error' });
  }
});

app.post('/files', upload.single('file'), (req, res) => {
  const files = readJson<StoredFile[]>('files.json', []);
  if (!req.file) return res.status(400).json({ error: 'file required' });

  const entry: StoredFile = {
    id: nanoid(),
    originalName: req.file.originalname,
    path: path.resolve(req.file.path),
    size: req.file.size,
    createdAt: new Date().toISOString(),
    mimetype: req.file.mimetype
  };

  files.unshift(entry);
  writeJson('files.json', files);
  res.json({ ok: true, file: entry });
});

app.post('/voice/transcribe', voiceUpload.single('audio'), async (req, res) => {
  if (!openai) {
    return res.status(500).json({ error: 'OPENAI_API_KEY no configurada en el backend' });
  }
  if (!req.file || !req.file.buffer?.length) {
    return res.status(400).json({ error: 'audio requerido' });
  }

  try {
    const extension = path.extname(req.file.originalname || '') || extensionFromMimetype(req.file.mimetype) || '.webm';
    const filename = `voice-${Date.now()}${extension}`;
    const audioBytes = new Uint8Array(req.file.buffer);
    const audioFile = new File([audioBytes], filename, {
      type: req.file.mimetype || 'audio/webm'
    });

    const result = await openai.audio.transcriptions.create({
      file: audioFile,
      model: 'whisper-1',
      language: 'es'
    });
    const text = (result.text || '').trim();
    res.json({ text });
  } catch (err: any) {
    logServerError(err, 'POST /voice/transcribe');
    res.status(500).json({ error: err?.message || 'No se pudo transcribir audio' });
  }
});

app.post('/realtime/webrtc', async (req, res) => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'OPENAI_API_KEY no configurada en el backend' });
  }
  const sdp = typeof req.body === 'string' ? req.body.trim() : '';
  if (!sdp) return res.status(400).json({ error: 'SDP offer requerido' });

  const model = (req.query.model as string | undefined) || DEFAULT_REALTIME_MODEL;
  try {
    const response = await fetch(`https://api.openai.com/v1/realtime/calls?model=${encodeURIComponent(model)}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/sdp',
        'OpenAI-Beta': 'realtime=v1'
      },
      body: sdp
    });
    if (!response.ok) {
      const errText = await response.text();
      return res.status(500).json({ error: errText || 'realtime_webrtc_failed' });
    }
    const answerSdp = await response.text();
    res.type('application/sdp').send(answerSdp);
  } catch (err: any) {
    logServerError(err, 'POST /realtime/webrtc');
    res.status(500).json({ error: err?.message || 'realtime_webrtc_failed' });
  }
});

app.post('/realtime/session/start', async (req, res) => {
  trimRealtimeSessions();
  const { session_id } = req.body as { session_id?: string };
  const requestedId = (session_id || '').trim();

  if (requestedId) {
    const existing = realtimeSessions.get(requestedId);
    if (existing) {
      existing.state = existing.state === 'IDLE' ? 'LISTENING' : existing.state;
      const evt = createRealtimeEvent(existing, 'session.resumed', null, {
        resume_attempt: 1,
        recovered_state: existing.state
      });
      return res.json({
        session_id: existing.id,
        state: existing.state,
        thread_id: existing.threadId,
        seq: existing.seq,
        events: [evt]
      });
    }
  }

  try {
    const threadId = await codex.startThread(codexCwd);
    const session: RealtimeSession = {
      id: requestedId || nanoid(),
      threadId,
      createdAtMs: nowMs(),
      updatedAtMs: nowMs(),
      seq: 0,
      state: 'LISTENING',
      lastTurnId: null,
      assistantInterruptedAtMs: null,
      events: [],
      processedOps: new Map<string, RealtimeEvent>(),
      networkLevel: 0
    };
    realtimeSessions.set(session.id, session);
    const evt = createRealtimeEvent(session, 'session.started', null, {
      state: session.state,
      pop: 'local',
      codec: 'opus',
      sample_rate: 24000
    });
    res.json({
      session_id: session.id,
      state: session.state,
      thread_id: session.threadId,
      seq: session.seq,
      events: [evt]
    });
  } catch (err: any) {
    logServerError(err, 'POST /realtime/session/start');
    res.status(500).json({ error: err?.message || 'session_start_failed' });
  }
});

app.get('/realtime/session/:id/events', (req, res) => {
  const session = realtimeSessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'session not found' });
  const sinceSeq = Number(req.query.sinceSeq || 0);
  const events = session.events.filter((event) => event.seq > (Number.isFinite(sinceSeq) ? sinceSeq : 0));
  res.json({ session_id: session.id, seq: session.seq, state: session.state, events });
});

app.post('/realtime/session/:id/turn', async (req, res) => {
  const session = realtimeSessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'session not found' });

  const { text, turn_id, assistant_interrupted_at_ms } = req.body as {
    text?: string;
    turn_id?: string;
    assistant_interrupted_at_ms?: number;
  };
  const cleanText = (text || '').trim();
  if (!cleanText) return res.status(400).json({ error: 'text required' });

  const turnId = (turn_id || '').trim() || nanoid();
  const assistantInterruptedAtMs =
    typeof assistant_interrupted_at_ms === 'number' && Number.isFinite(assistant_interrupted_at_ms)
      ? Math.max(0, Math.floor(assistant_interrupted_at_ms))
      : null;

  const startSeq = session.seq;
  session.lastTurnId = turnId;
  session.assistantInterruptedAtMs = assistantInterruptedAtMs;
  session.state = 'THINKING';
  createRealtimeEvent(session, 'asr.final', turnId, {
    text: cleanText,
    asr_seq: 1,
    endpoint_ms: 0
  });

  try {
    try {
      await codex.resumeThread(session.threadId, codexCwd);
    } catch (err: any) {
      const message = String(err?.message || err || '');
      if (message.toLowerCase().includes('thread not found')) {
        session.threadId = await codex.startThread(codexCwd);
      } else {
        throw err;
      }
    }

    const result = await codex.sendTurn(session.threadId, [{ type: 'text', text: cleanText }]);
    const reply = (result.reply || '').trim();
    const words = reply.split(/\s+/).filter(Boolean);
    const partialStep = Math.max(4, Math.ceil(words.length / 4));
    for (let i = partialStep; i < words.length; i += partialStep) {
      createRealtimeEvent(session, 'llm.partial', turnId, {
        text_delta: words.slice(Math.max(0, i - partialStep), i).join(' '),
        llm_seq: Math.ceil(i / partialStep)
      });
    }
    createRealtimeEvent(session, 'llm.final', turnId, {
      text: reply,
      completion_reason: 'stop',
      llm_seq: Math.max(1, Math.ceil(words.length / partialStep))
    });

    session.state = 'SPEAKING';
    createRealtimeEvent(session, 'tts.started', turnId, {
      voice_profile: 'profesional',
      format: 'speech_synthesis',
      first_chunk_seq: 1
    });

    const chunkSize = 12;
    let chunkSeq = 1;
    for (let i = 0; i < words.length; i += chunkSize) {
      const chunkWords = words.slice(i, i + chunkSize);
      createRealtimeEvent(session, 'tts.chunk', turnId, {
        chunk_seq: chunkSeq,
        start_ms: i * 45,
        duration_ms: chunkWords.join(' ').length * 12
      });
      chunkSeq += 1;
    }
    createRealtimeEvent(session, 'tts.stopped', turnId, {
      reason: 'completed',
      rendered_ms: words.length * 45
    });
    session.state = 'LISTENING';

    const events = session.events.filter((event) => event.seq > startSeq);
    res.json({
      session_id: session.id,
      state: session.state,
      thread_id: session.threadId,
      turn_id: turnId,
      reply,
      seq: session.seq,
      events
    });
  } catch (err: any) {
    session.state = 'LISTENING';
    logServerError(err, 'POST /realtime/session/:id/turn');
    res.status(500).json({ error: err?.message || 'timeout' });
  }
});

app.post('/realtime/session/:id/turn/cancel', (req, res) => {
  const session = realtimeSessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'session not found' });

  const { turn_id, op_id, assistant_interrupted_at_ms, reason } = req.body as {
    turn_id?: string;
    op_id?: string;
    assistant_interrupted_at_ms?: number;
    reason?: string;
  };
  const turnId = (turn_id || '').trim() || session.lastTurnId || null;
  const opId = (op_id || '').trim();
  if (!turnId) return res.status(400).json({ error: 'turn_id required' });
  if (!opId) return res.status(400).json({ error: 'op_id required' });

  const existing = session.processedOps.get(opId);
  if (existing) {
    return res.json({
      session_id: session.id,
      seq: session.seq,
      state: session.state,
      event: existing,
      deduped: true
    });
  }

  const interruptedAtMs =
    typeof assistant_interrupted_at_ms === 'number' && Number.isFinite(assistant_interrupted_at_ms)
      ? Math.max(0, Math.floor(assistant_interrupted_at_ms))
      : session.assistantInterruptedAtMs || 0;

  createRealtimeEvent(session, 'barge_in.detected', turnId, {
    vad_start_ms: nowMs() - 120,
    speaking_state_ms: interruptedAtMs
  });
  session.state = 'INTERRUPTED';
  const cancelled = createRealtimeEvent(session, 'turn.cancelled', turnId, {
    reason: (reason || 'barge_in').trim() || 'barge_in',
    cancelled_at_ms: nowMs(),
    assistant_interrupted_at_ms: interruptedAtMs,
    op_id: opId
  });
  session.processedOps.set(opId, cancelled);
  session.state = 'LISTENING';

  res.json({ session_id: session.id, seq: session.seq, state: session.state, event: cancelled });
});

app.post('/realtime/session/:id/network', (req, res) => {
  const session = realtimeSessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'session not found' });
  const { rtt_ms, jitter_ms, loss_pct } = req.body as {
    rtt_ms?: number;
    jitter_ms?: number;
    loss_pct?: number;
  };
  const rtt = Number.isFinite(rtt_ms) ? Number(rtt_ms) : 0;
  const jitter = Number.isFinite(jitter_ms) ? Number(jitter_ms) : 0;
  const loss = Number.isFinite(loss_pct) ? Number(loss_pct) : 0;
  const level = networkLevelFromStats(rtt, jitter, loss);
  if (level !== session.networkLevel && level > 0) {
    createRealtimeEvent(session, 'network.degraded', null, {
      rtt_ms: rtt,
      jitter_ms: jitter,
      loss_pct: loss,
      level
    });
  }
  session.networkLevel = level;
  res.json({
    session_id: session.id,
    level,
    recommended: {
      opus_bitrate_kbps: level >= 2 ? 24 : 32,
      sample_rate_hz: level >= 2 ? 16000 : 24000
    }
  });
});

app.post('/realtime/session/:id/metrics', (req, res) => {
  const session = realtimeSessions.get(req.params.id);
  if (!session) return res.status(404).json({ error: 'session not found' });
  const { ttfs_ms, barge_in_stop_ms, silence_gap_ms } = req.body as {
    ttfs_ms?: number;
    barge_in_stop_ms?: number;
    silence_gap_ms?: number;
  };
  createRealtimeEvent(session, 'audio.level.input', session.lastTurnId, {
    metric: 'client.latency',
    ttfs_ms: Number.isFinite(ttfs_ms) ? Math.round(Number(ttfs_ms)) : null,
    barge_in_stop_ms: Number.isFinite(barge_in_stop_ms) ? Math.round(Number(barge_in_stop_ms)) : null,
    silence_gap_ms: Number.isFinite(silence_gap_ms) ? Math.round(Number(silence_gap_ms)) : null
  });
  res.json({ ok: true });
});

app.get('/files', (_req, res) => {
  const files = readJson<StoredFile[]>('files.json', []);
  res.json({ files });
});

app.get('/shortcuts', (_req, res) => {
  const shortcuts = readJson<any[]>('shortcuts.json', [
    { id: nanoid(), title: 'Resumen rápido', prompt: 'Resume el siguiente contenido.' },
    { id: nanoid(), title: 'Reescritura', prompt: 'Reescribe este texto con mejor claridad.' }
  ]);
  writeJson('shortcuts.json', shortcuts);
  res.json({ shortcuts });
});

app.post('/shortcuts', (req, res) => {
  const { title, prompt } = req.body as { title?: string; prompt?: string };
  if (!title || !prompt) return res.status(400).json({ error: 'title and prompt required' });
  const shortcuts = readJson<any[]>('shortcuts.json', []);
  const entry = { id: nanoid(), title, prompt };
  shortcuts.unshift(entry);
  writeJson('shortcuts.json', shortcuts);
  res.json({ shortcut: entry });
});

app.get('/agents', (_req, res) => {
  const agents = readJson<any[]>('agents.json', [
    { id: nanoid(), name: 'Coordinador UI', role: 'Review & routing', status: 'Active' },
    { id: nanoid(), name: 'Diseñador Visual', role: 'UI aesthetics', status: 'Idle' },
    { id: nanoid(), name: 'UX Flow', role: 'User journeys', status: 'Idle' },
    { id: nanoid(), name: 'Frontend Dev', role: 'Components & wiring', status: 'Idle' },
    { id: nanoid(), name: 'Backend Dev', role: 'API & data', status: 'Idle' },
    { id: nanoid(), name: 'QA', role: 'Testing & regressions', status: 'Idle' }
  ]);
  writeJson('agents.json', agents);
  res.json({ agents });
});

app.post('/agents', (req, res) => {
  const { name, role } = req.body as { name?: string; role?: string };
  if (!name || !role) return res.status(400).json({ error: 'name and role required' });
  const agents = readJson<any[]>('agents.json', []);
  const entry = { id: nanoid(), name, role, status: 'Idle' };
  agents.unshift(entry);
  writeJson('agents.json', agents);
  res.json({ agent: entry });
});

app.post('/agents/seed', (_req, res) => {
  const agents = readJson<any[]>('agents.json', []);
  const defaults = [
    { name: 'Coordinador UI', role: 'Review & routing', status: 'Active' },
    { name: 'Diseñador Visual', role: 'UI aesthetics', status: 'Idle' },
    { name: 'UX Flow', role: 'User journeys', status: 'Idle' },
    { name: 'Frontend Dev', role: 'Components & wiring', status: 'Idle' },
    { name: 'Backend Dev', role: 'API & data', status: 'Idle' },
    { name: 'QA', role: 'Testing & regressions', status: 'Idle' }
  ];
  const existing = new Set(agents.map((a) => a.name));
  const seeded = defaults
    .filter((a) => !existing.has(a.name))
    .map((a) => ({ id: nanoid(), ...a }));
  const next = [...seeded, ...agents];
  writeJson('agents.json', next);
  res.json({ agents: next });
});

app.patch('/agents/:id', (req, res) => {
  const { status } = req.body as { status?: string };
  const agents = readJson<any[]>('agents.json', []);
  const agent = agents.find((a) => a.id === req.params.id);
  if (!agent) return res.status(404).json({ error: 'agent not found' });
  if (status) agent.status = status;
  writeJson('agents.json', agents);
  res.json({ agent });
});

app.get('/tasks', (_req, res) => {
  const tasks = readJson<any[]>('tasks.json', [
    { id: nanoid(), title: 'Diseñar sidebar', owner: 'Diseñador Visual', status: 'In Review', comments: [] },
    { id: nanoid(), title: 'Definir micro-interacciones', owner: 'UX Flow', status: 'Queued', comments: [] }
  ]);
  writeJson('tasks.json', tasks);
  const summary = tasks.map((t) => ({
    ...t,
    commentsCount: Array.isArray(t.comments) ? t.comments.length : 0
  }));
  res.json({ tasks: summary });
});

app.get('/blueprints', (_req, res) => {
  const blueprints = seedBlueprints(readJson<Blueprint[]>('blueprints.json', []));
  writeJson('blueprints.json', blueprints);
  res.json({ blueprints });
});

app.post('/blueprints', (req, res) => {
  const { name, description, steps } = req.body as {
    name?: string;
    description?: string;
    steps?: Array<{ title?: string; ownerRole?: string; guidance?: string }>;
  };

  if (!name || !description || !Array.isArray(steps) || steps.length === 0) {
    return res.status(400).json({ error: 'name, description and steps[] are required' });
  }

  const cleanSteps = steps
    .map((step) => ({
      id: nanoid(),
      title: (step.title || '').trim(),
      ownerRole: (step.ownerRole || '').trim(),
      guidance: (step.guidance || '').trim()
    }))
    .filter((step) => step.title && step.ownerRole);

  if (cleanSteps.length === 0) {
    return res.status(400).json({ error: 'steps must include title and ownerRole' });
  }

  const blueprints = readJson<Blueprint[]>('blueprints.json', []);
  const now = new Date().toISOString();
  const entry: Blueprint = {
    id: nanoid(),
    name: name.trim(),
    description: description.trim(),
    steps: cleanSteps,
    createdAt: now,
    updatedAt: now
  };
  blueprints.unshift(entry);
  writeJson('blueprints.json', blueprints);
  res.json({ blueprint: entry });
});

app.patch('/blueprints/:id', (req, res) => {
  const { name, description, steps } = req.body as {
    name?: string;
    description?: string;
    steps?: Array<{ title?: string; ownerRole?: string; guidance?: string }>;
  };

  const blueprints = readJson<Blueprint[]>('blueprints.json', []);
  const blueprint = blueprints.find((item) => item.id === req.params.id);
  if (!blueprint) return res.status(404).json({ error: 'blueprint not found' });

  if (typeof name === 'string') {
    const cleanName = name.trim();
    if (!cleanName) return res.status(400).json({ error: 'name cannot be empty' });
    blueprint.name = cleanName;
  }

  if (typeof description === 'string') {
    const cleanDescription = description.trim();
    if (!cleanDescription) return res.status(400).json({ error: 'description cannot be empty' });
    blueprint.description = cleanDescription;
  }

  if (steps !== undefined) {
    if (!Array.isArray(steps) || steps.length === 0) {
      return res.status(400).json({ error: 'steps must be a non-empty array' });
    }
    const cleanSteps = steps
      .map((step) => ({
        id: nanoid(),
        title: (step.title || '').trim(),
        ownerRole: (step.ownerRole || '').trim(),
        guidance: (step.guidance || '').trim()
      }))
      .filter((step) => step.title && step.ownerRole);

    if (cleanSteps.length === 0) {
      return res.status(400).json({ error: 'steps must include title and ownerRole' });
    }
    blueprint.steps = cleanSteps;
  }

  blueprint.updatedAt = new Date().toISOString();
  writeJson('blueprints.json', blueprints);
  res.json({ blueprint });
});

app.delete('/blueprints/:id', (req, res) => {
  const blueprints = readJson<Blueprint[]>('blueprints.json', []);
  const target = blueprints.find((item) => item.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'blueprint not found' });

  const workflows = readJson<Workflow[]>('workflows.json', []);
  const hasActiveWorkflow = workflows.some(
    (workflow) => workflow.blueprintId === req.params.id && workflow.status !== 'Completed'
  );
  if (hasActiveWorkflow) {
    return res.status(409).json({ error: 'cannot delete blueprint with active workflows' });
  }

  const filtered = blueprints.filter((item) => item.id !== req.params.id);
  writeJson('blueprints.json', filtered);
  res.json({ ok: true });
});

app.post('/blueprints/:id/run', (req, res) => {
  const { workflowName } = req.body as { workflowName?: string };
  const blueprints = seedBlueprints(readJson<Blueprint[]>('blueprints.json', []));
  const blueprint = blueprints.find((item) => item.id === req.params.id);
  if (!blueprint) return res.status(404).json({ error: 'blueprint not found' });

  const agents = readJson<Agent[]>('agents.json', []);
  const tasks = readJson<Task[]>('tasks.json', []);
  const workflows = readJson<Workflow[]>('workflows.json', []);

  const now = new Date().toISOString();
  const workflow: Workflow = {
    id: nanoid(),
    blueprintId: blueprint.id,
    name: (workflowName || blueprint.name).trim() || blueprint.name,
    status: 'Active',
    createdAt: now,
    updatedAt: now,
    stepCount: blueprint.steps.length,
    doneCount: 0
  };

  const createdTasks: Task[] = blueprint.steps.map((step, idx) => ({
    id: nanoid(),
    title: step.title,
    owner: findOwnerForStep(agents, step.ownerRole),
    status: 'Queued',
    comments: [],
    createdAt: now,
    updatedAt: now,
    workflowId: workflow.id,
    workflowName: workflow.name,
    blueprintId: blueprint.id,
    stepIndex: idx + 1
  }));

  tasks.unshift(...createdTasks.reverse());
  refreshWorkflow(workflow, tasks);
  workflows.unshift(workflow);

  writeJson('blueprints.json', blueprints);
  writeJson('tasks.json', tasks);
  writeJson('workflows.json', workflows);
  res.json({ workflow, tasks: createdTasks });
});

app.get('/workflows', (_req, res) => {
  const workflows = readJson<Workflow[]>('workflows.json', []);
  const tasks = readJson<Task[]>('tasks.json', []);
  workflows.forEach((workflow) => refreshWorkflow(workflow, tasks));
  writeJson('workflows.json', workflows);
  res.json({ workflows });
});

app.get('/flows', (_req, res) => {
  const flows = readFlows();
  res.json({ flows });
});

app.post('/flows', (req, res) => {
  const { name, description } = req.body as { name?: string; description?: string };
  const cleanName = (name || '').trim();
  if (!cleanName) return res.status(400).json({ error: 'name required' });

  const now = new Date().toISOString();
  const triggerId = nanoid();
  const agentId = nanoid();
  const outputId = nanoid();
  const flow: AgentFlow = {
    id: nanoid(),
    name: cleanName,
    description: (description || '').trim() || 'Flujo de agentes',
    status: 'draft',
    nodes: [
      { id: triggerId, type: 'trigger', label: 'Trigger', config: {} },
      { id: agentId, type: 'agent', label: 'Agent', config: {} },
      { id: outputId, type: 'output', label: 'Output', config: {} }
    ],
    edges: [
      { id: nanoid(), source: triggerId, target: agentId, condition: 'any' },
      { id: nanoid(), source: agentId, target: outputId, condition: 'any' }
    ],
    createdAt: now,
    updatedAt: now
  };
  const flows = readFlows();
  flows.unshift(flow);
  writeJson('flows.json', flows);
  res.json({ flow });
});

app.patch('/flows/:id', (req, res) => {
  const { name, description, status, nodes, edges } = req.body as {
    name?: string;
    description?: string;
    status?: 'draft' | 'active';
    nodes?: FlowNode[];
    edges?: FlowEdge[];
  };
  const flows = readFlows();
  const flow = flows.find((item) => item.id === req.params.id);
  if (!flow) return res.status(404).json({ error: 'flow not found' });

  if (typeof name === 'string') {
    const cleanName = name.trim();
    if (!cleanName) return res.status(400).json({ error: 'name cannot be empty' });
    flow.name = cleanName;
  }
  if (typeof description === 'string') {
    flow.description = description.trim();
  }
  if (status === 'draft' || status === 'active') {
    flow.status = status;
  }
  if (Array.isArray(nodes)) {
    const cleanNodes = sanitizeFlowNodes(nodes);
    if (cleanNodes.length === 0) return res.status(400).json({ error: 'nodes must not be empty' });
    flow.nodes = cleanNodes;
  }
  if (Array.isArray(edges)) {
    const validNodeIds = new Set(flow.nodes.map((node) => node.id));
    const cleanEdges = sanitizeFlowEdges(edges, validNodeIds);
    flow.edges = cleanEdges;
  }
  const validationErrors = validateFlowDefinition(flow);
  if (validationErrors.length > 0) return res.status(400).json({ error: validationErrors[0] });
  flow.updatedAt = new Date().toISOString();
  writeJson('flows.json', flows);
  res.json({ flow });
});

app.delete('/flows/:id', (req, res) => {
  const flows = readFlows();
  const filtered = flows.filter((item) => item.id !== req.params.id);
  if (filtered.length === flows.length) return res.status(404).json({ error: 'flow not found' });
  writeJson('flows.json', filtered);
  res.json({ ok: true });
});

app.post('/flows/:id/run', async (req, res) => {
  const { input } = req.body as { input?: string };
  const flows = readFlows();
  const flow = flows.find((item) => item.id === req.params.id);
  if (!flow) return res.status(404).json({ error: 'flow not found' });

  const runs = readJson<FlowRun[]>('flow-runs.json', []);
  try {
    const validationErrors = validateFlowDefinition(flow);
    if (validationErrors.length > 0) return res.status(400).json({ error: validationErrors[0] });

    const run = await executeFlow(flow, (input || '').trim(), readAgents());
    runs.unshift(run);
    writeJson('flow-runs.json', runs.slice(0, flowRunHistoryLimit));
    res.json({ run });
  } catch (err: any) {
    const failedRun: FlowRun = {
      id: nanoid(),
      flowId: flow.id,
      flowName: flow.name,
      input: (input || '').trim(),
      status: 'failed',
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      steps: [],
      error: err?.message || 'flow execution failed'
    };
    runs.unshift(failedRun);
    writeJson('flow-runs.json', runs.slice(0, flowRunHistoryLimit));
    logServerError(err, `POST /flows/${flow.id}/run`);
    res.status(500).json({ error: failedRun.error });
  }
});

app.get('/flow-runs', (req, res) => {
  const flowId = typeof req.query.flowId === 'string' ? req.query.flowId : '';
  const runs = readJson<FlowRun[]>('flow-runs.json', []);
  const filtered = flowId ? runs.filter((run) => run.flowId === flowId) : runs;
  res.json({ runs: filtered.slice(0, 40) });
});

app.post('/flows/:id/board/from-prompt', async (req, res) => {
  const { prompt } = req.body as { prompt?: string };
  const cleanPrompt = (prompt || '').trim();
  if (!cleanPrompt) return res.status(400).json({ error: 'prompt required' });

  const flows = readFlows();
  const flow = flows.find((item) => item.id === req.params.id);
  if (!flow) return res.status(404).json({ error: 'flow not found' });
  const validationErrors = validateFlowDefinition(flow);
  if (validationErrors.length > 0) return res.status(400).json({ error: validationErrors[0] });

  const agents = readAgents();
  const orderedNodes = getTopologicalFlowNodes(flow);
  const agentNodes = orderedNodes.filter((node) => node.type === 'agent');
  if (agentNodes.length === 0) {
    return res.status(400).json({ error: 'flow requires at least one agent node for board planning' });
  }

  const flowAgents = agentNodes.map((node, index) => {
    const assignedAgent = findAgentForNode(agents, node);
    const ownerName = assignedAgent?.name || resolveOwnerFromHint(agents, node.config?.agentName || node.label);
    const ownerId = assignedAgent?.id || null;
    const model = (node.config?.model || assignedAgent?.model || '').trim() || undefined;
    const effortRaw = (node.config?.effort || '').trim().toLowerCase();
    const effort =
      effortRaw === 'minimal' || effortRaw === 'low' || effortRaw === 'medium' || effortRaw === 'high'
        ? effortRaw
        : undefined;
    const instruction = (node.config?.instruction || '').trim() || undefined;
    return {
      nodeId: node.id,
      nodeLabel: node.label,
      ownerName,
      ownerId,
      model,
      effort,
      instruction,
      order: index + 1
    };
  });

  const flowAgentContext = flowAgents
    .map(
      (item) =>
        `${item.order}. ${item.nodeLabel} | owner: ${item.ownerName}${item.model ? ` | model: ${item.model}` : ''}${item.effort ? ` | effort: ${item.effort}` : ''}${item.instruction ? ` | instruction: ${item.instruction}` : ''}`
    )
    .join('\n');
  const allAgentsContext = agents
    .map((agent) => `- ${agent.name} | role: ${agent.role} | model: ${agent.model}`)
    .join('\n');
  const planningModel =
    flowAgents.find((item) => (item.model || '').toLowerCase().includes('mini'))?.model ||
    flowAgents[0]?.model ||
    'gpt-4.1-mini';

  const plannerPrompt = [
    'Eres un coordinador de proyecto multi-agente.',
    'Transforma el PROMPT del usuario en tareas concretas para la pizarra.',
    'Debes respetar el reparto por agente del workflow y usar solo agentes disponibles.',
    'Devuelve SOLO JSON valido, sin markdown ni texto extra.',
    'Formato exacto:',
    '{"tasks":[{"title":"string","owner":"string","instructions":"string","status":"Queued","model":"gpt-4.1-mini"}]}',
    'Reglas:',
    '- title corto y accionable.',
    '- owner debe coincidir con un agente disponible (nombre).',
    '- instructions describe que hacer y criterio de terminado.',
    '- status permitido: Queued, In Progress, In Review, Needs Fixes, Approved.',
    '',
    'AGENTES DEL WORKFLOW:',
    flowAgentContext,
    '',
    'AGENTES DISPONIBLES:',
    allAgentsContext,
    '',
    'PROMPT DEL USUARIO:',
    cleanPrompt
  ].join('\n');

  try {
    const threadId = await codex.startThread(codexCwd);
    const planTurn = await codex.sendTurn(
      threadId,
      [{ type: 'text', text: plannerPrompt }],
      { model: planningModel, effort: 'minimal' }
    );
    const plannedTasks = parsePlannedBoardTasks(planTurn.reply || '');
    if (plannedTasks.length === 0) {
      return res.status(422).json({
        error: 'No se pudieron extraer tareas estructuradas del prompt.',
        raw: (planTurn.reply || '').slice(0, 4000)
      });
    }

    const now = new Date().toISOString();
    const boardTasks = readJson<Task[]>('tasks.json', []);
    const createdTasks: Task[] = [];

    plannedTasks.slice(0, 30).forEach((planned, index) => {
      const fallbackOwner = flowAgents[index % flowAgents.length]?.ownerName || 'Unassigned';
      const ownerHint = planned.owner || planned.agent || planned.ownerRole || fallbackOwner;
      const ownerName = resolveOwnerFromHint(agents, ownerHint) || fallbackOwner;
      const matchedAgent = agents.find((agent) => agent.name === ownerName) || null;
      const flowAgentMatch =
        flowAgents.find((item) => item.ownerName === ownerName) ||
        flowAgents.find((item) => normalizeForMatch(item.ownerName) === normalizeForMatch(ownerName)) ||
        null;
      const title = planned.title.trim();
      if (!title) return;

      const commentLines: string[] = [];
      const instructions = (planned.instructions || flowAgentMatch?.instruction || '').trim();
      if (instructions) commentLines.push(`Brief: ${instructions}`);
      const chosenModel =
        (planned.model || flowAgentMatch?.model || matchedAgent?.model || '').trim() ||
        estimateLowCostModel({
          nodeLabel: flowAgentMatch?.nodeLabel || title,
          owner: ownerName,
          instruction: instructions
        });
      if (chosenModel) commentLines.push(`Modelo sugerido: ${chosenModel}`);
      if (flowAgentMatch?.effort) commentLines.push(`Reasoning sugerido: ${flowAgentMatch.effort}`);

      const comments: TaskComment[] =
        commentLines.length > 0
          ? [
              {
                id: nanoid(),
                author: 'Workflow Planner',
                text: commentLines.join('\n'),
                createdAt: now
              }
            ]
          : [];

      const entry: Task = {
        id: nanoid(),
        title,
        owner: ownerName || 'Unassigned',
        ownerId: matchedAgent?.id || flowAgentMatch?.ownerId || null,
        status: sanitizeTaskStatus(planned.status),
        comments,
        model: chosenModel || undefined,
        createdAt: now,
        updatedAt: now,
        workflowId: flow.id,
        workflowName: flow.name
      };
      createdTasks.push(entry);
    });

    if (createdTasks.length === 0) {
      return res.status(422).json({ error: 'No se generaron tareas validas para la pizarra.' });
    }

    boardTasks.unshift(...createdTasks.reverse());
    writeJson('tasks.json', boardTasks);
    res.json({
      ok: true,
      count: createdTasks.length,
      flowId: flow.id,
      flowName: flow.name,
      model: planningModel,
      tasks: createdTasks
    });
  } catch (err: any) {
    logServerError(err, `POST /flows/${flow.id}/board/from-prompt`);
    res.status(500).json({ error: err?.message || 'failed to convert prompt to board tasks' });
  }
});

app.post('/flows/:id/board/load', (req, res) => {
  const flows = readFlows();
  const flow = flows.find((item) => item.id === req.params.id);
  if (!flow) return res.status(404).json({ error: 'flow not found' });
  const validationErrors = validateFlowDefinition(flow);
  if (validationErrors.length > 0) return res.status(400).json({ error: validationErrors[0] });

  const agents = readAgents();
  const orderedNodes = getTopologicalFlowNodes(flow).filter((node) => node.type === 'agent');
  if (orderedNodes.length === 0) {
    return res.status(400).json({ error: 'flow requires at least one agent node to load board tasks' });
  }

  const now = new Date().toISOString();
  const tasks = readJson<Task[]>('tasks.json', []);
  const createdTasks: Task[] = [];

  orderedNodes.forEach((node, index) => {
    const matchedAgent = findAgentForNode(agents, node) || findAgentByHint(agents, node.label) || null;
    const ownerName = matchedAgent?.name || resolveOwnerFromHint(agents, node.config?.agentName || node.label);
    const model =
      (node.config?.model || matchedAgent?.model || '').trim() ||
      estimateLowCostModel({
        nodeLabel: node.label,
        owner: ownerName,
        instruction: node.config?.instruction || ''
      });
    const effortRaw = (node.config?.effort || '').trim().toLowerCase();
    const effort =
      effortRaw === 'minimal' || effortRaw === 'low' || effortRaw === 'medium' || effortRaw === 'high'
        ? effortRaw
        : '';
    const brief = (node.config?.instruction || '').trim();
    const comments: TaskComment[] = [];
    if (brief) {
      comments.push({
        id: nanoid(),
        author: 'Workflow Loader',
        text: `Brief: ${brief}`,
        createdAt: now
      });
    }
    if (model) {
      comments.push({
        id: nanoid(),
        author: 'Workflow Loader',
        text: `Modelo sugerido: ${model}`,
        createdAt: now
      });
    }
    if (effort) {
      comments.push({
        id: nanoid(),
        author: 'Workflow Loader',
        text: `Reasoning sugerido: ${effort}`,
        createdAt: now
      });
    }

    const entry: Task = {
      id: nanoid(),
      title: `${index + 1}. ${node.label}`,
      owner: ownerName || 'Unassigned',
      ownerId: matchedAgent?.id || null,
      status: 'Queued',
      comments,
      model: model || undefined,
      createdAt: now,
      updatedAt: now,
      workflowId: flow.id,
      workflowName: flow.name
    };
    createdTasks.push(entry);
  });

  tasks.unshift(...createdTasks.reverse());
  writeJson('tasks.json', tasks);
  res.json({
    ok: true,
    count: createdTasks.length,
    flowId: flow.id,
    flowName: flow.name,
    tasks: createdTasks
  });
});

app.post('/tasks', (req, res) => {
  const { title, owner } = req.body as { title?: string; owner?: string };
  if (!title) return res.status(400).json({ error: 'title required' });
  const tasks = readJson<any[]>('tasks.json', []);
  const entry = {
    id: nanoid(),
    title,
    owner: owner || 'Unassigned',
    status: 'Queued',
    comments: [] as { id: string; author: string; text: string; createdAt: string }[],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  tasks.unshift(entry);
  writeJson('tasks.json', tasks);
  res.json({ task: entry });
});

app.patch('/tasks/:id', (req, res) => {
  const { status, owner, title } = req.body as { status?: string; owner?: string; title?: string };
  const tasks = readJson<any[]>('tasks.json', []);
  const task = tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'task not found' });
  if (status) task.status = status;
  if (owner) task.owner = owner;
  if (title) task.title = title;
  task.updatedAt = new Date().toISOString();
  writeJson('tasks.json', tasks);

  if (task.workflowId) {
    const workflows = readJson<Workflow[]>('workflows.json', []);
    const workflow = workflows.find((item) => item.id === task.workflowId);
    if (workflow) {
      refreshWorkflow(workflow, tasks);
      writeJson('workflows.json', workflows);
    }
  }

  res.json({ task });
});

app.post('/tasks/:id/comments', (req, res) => {
  const { author, text } = req.body as { author?: string; text?: string };
  if (!text) return res.status(400).json({ error: 'text required' });
  const tasks = readJson<any[]>('tasks.json', []);
  const task = tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'task not found' });
  if (!Array.isArray(task.comments)) task.comments = [];
  task.comments.unshift({
    id: nanoid(),
    author: author || 'Coordinador UI',
    text,
    createdAt: new Date().toISOString()
  });
  task.updatedAt = new Date().toISOString();
  writeJson('tasks.json', tasks);

  if (task.workflowId) {
    const workflows = readJson<Workflow[]>('workflows.json', []);
    const workflow = workflows.find((item) => item.id === task.workflowId);
    if (workflow) {
      refreshWorkflow(workflow, tasks);
      writeJson('workflows.json', workflows);
    }
  }

  res.json({ task });
});

const host = process.env.HOST || '0.0.0.0';
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/realtime/ws' });

wss.on('connection', (socket) => {
  socket.on('message', (data) => {
    let payload: any;
    try {
      payload = JSON.parse(data.toString());
    } catch {
      socket.send(JSON.stringify({ type: 'error', error: 'invalid_json' }));
      return;
    }

    if (payload?.type === 'hello') {
      const sessionId = String(payload.session_id || '').trim();
      if (!sessionId) {
        socket.send(JSON.stringify({ type: 'error', error: 'session_id_required' }));
        return;
      }
      const control = getControlSession(sessionId);
      socket.send(
        JSON.stringify({
          type: 'session.resumed',
          session_id: sessionId,
          last_event_seq: control.lastEventSeq,
          ts_server_ms: nowMs()
        })
      );
      return;
    }

    const event = payload as RealtimeControlEvent;
    if (!event?.session_id || !event?.event_id || !event?.event_seq || !event?.type) {
      socket.send(JSON.stringify({ type: 'error', error: 'event_fields_required' }));
      return;
    }

    const control = getControlSession(event.session_id);
    if (control.seenEventIds.has(event.event_id) || event.event_seq <= control.lastEventSeq) {
      socket.send(
        JSON.stringify({
          type: 'ack',
          event_id: event.event_id,
          event_seq: event.event_seq,
          deduped: true
        })
      );
      return;
    }

    control.seenEventIds.add(event.event_id);
    control.lastEventSeq = Math.max(control.lastEventSeq, event.event_seq);
    appendRealtimeEventLog(event);

    socket.send(
      JSON.stringify({
        type: 'ack',
        event_id: event.event_id,
        event_seq: event.event_seq
      })
    );
  });
});

server.listen(port, host, () => {
  console.log(`Server running on http://${host}:${port}`);
});
