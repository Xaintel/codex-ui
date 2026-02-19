import fs from 'node:fs';
import path from 'node:path';

export class FileStore<T> {
  private readonly ephemeral: boolean;
  private memoryDb?: T;

  constructor(private readonly filePath: string, private readonly seed: T, opts?: { ephemeral?: boolean }) {
    this.ephemeral = Boolean(opts?.ephemeral);
    if (this.ephemeral) {
      this.memoryDb = JSON.parse(JSON.stringify(seed)) as T;
      return;
    }

    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(seed, null, 2), 'utf8');
    }
  }

  read(): T {
    if (this.ephemeral) {
      return JSON.parse(JSON.stringify(this.memoryDb ?? this.seed)) as T;
    }
    const raw = fs.readFileSync(this.filePath, 'utf8');
    return JSON.parse(raw) as T;
  }

  write(value: T): void {
    if (this.ephemeral) {
      this.memoryDb = JSON.parse(JSON.stringify(value)) as T;
      return;
    }
    fs.writeFileSync(this.filePath, JSON.stringify(value, null, 2), 'utf8');
  }
}
