import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { CameraCredential } from '../core/types';

interface EncBlob {
  iv: string;
  tag: string;
  data: string;
}

export class CredentialStore {
  private readonly keyPath: string;
  private readonly credentialsPath: string;
  private readonly ephemeral: boolean;
  private memoryDb?: Record<string, EncBlob>;
  private memoryKey?: Buffer;

  constructor(dataDir: string, opts?: { ephemeral?: boolean }) {
    this.ephemeral = Boolean(opts?.ephemeral);
    this.keyPath = path.join(dataDir, 'secret.key');
    this.credentialsPath = path.join(dataDir, 'credentials.json');

    if (this.ephemeral) {
      this.memoryDb = {};
      this.memoryKey = crypto.randomBytes(32);
      return;
    }

    fs.mkdirSync(dataDir, { recursive: true });
    if (!fs.existsSync(this.credentialsPath)) {
      fs.writeFileSync(this.credentialsPath, JSON.stringify({}, null, 2), 'utf8');
    }
  }

  save(credential: CameraCredential): void {
    const key = this.loadOrCreateKey();
    const db = this.readDb();
    db[credential.cameraId] = this.encrypt(JSON.stringify(credential), key);
    if (this.ephemeral) {
      this.memoryDb = db;
      return;
    }
    fs.writeFileSync(this.credentialsPath, JSON.stringify(db, null, 2), 'utf8');
  }

  get(cameraId: string): CameraCredential | null {
    const key = this.loadOrCreateKey();
    const db = this.readDb();
    const blob = db[cameraId];
    if (!blob) {
      return null;
    }

    const decrypted = this.decrypt(blob, key);
    return JSON.parse(decrypted) as CameraCredential;
  }

  private loadOrCreateKey(): Buffer {
    if (this.ephemeral) {
      if (!this.memoryKey) {
        this.memoryKey = crypto.randomBytes(32);
      }
      return this.memoryKey;
    }
    if (process.env.CREDENTIALS_SECRET) {
      return crypto.createHash('sha256').update(process.env.CREDENTIALS_SECRET).digest();
    }

    if (!fs.existsSync(this.keyPath)) {
      const random = crypto.randomBytes(32);
      fs.writeFileSync(this.keyPath, random.toString('hex'), { mode: 0o600 });
    }

    return Buffer.from(fs.readFileSync(this.keyPath, 'utf8'), 'hex');
  }

  private encrypt(plain: string, key: Buffer): EncBlob {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: encrypted.toString('base64')
    };
  }

  private decrypt(blob: EncBlob, key: Buffer): string {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(blob.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(blob.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(blob.data, 'base64')),
      decipher.final()
    ]);
    return decrypted.toString('utf8');
  }

  private readDb(): Record<string, EncBlob> {
    if (this.ephemeral) {
      return this.memoryDb ?? {};
    }
    return JSON.parse(fs.readFileSync(this.credentialsPath, 'utf8')) as Record<string, EncBlob>;
  }
}
