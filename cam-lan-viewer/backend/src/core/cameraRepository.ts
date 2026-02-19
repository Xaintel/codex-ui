import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { FileStore } from '../storage/fileStore';
import { Camera } from './types';

interface CameraDb {
  cameras: Camera[];
}

export class CameraRepository {
  private readonly store: FileStore<CameraDb>;

  constructor(dataDir: string, opts?: { ephemeral?: boolean }) {
    this.store = new FileStore<CameraDb>(path.join(dataDir, 'cameras.json'), { cameras: [] }, opts);
  }

  list(): Camera[] {
    return this.store.read().cameras;
  }

  upsert(camera: Omit<Camera, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }): Camera {
    const db = this.store.read();
    const now = new Date().toISOString();

    if (camera.id) {
      const index = db.cameras.findIndex((item) => item.id === camera.id);
      if (index >= 0) {
        const updated: Camera = {
          ...db.cameras[index],
          ...camera,
          id: camera.id,
          updatedAt: now
        };
        db.cameras[index] = updated;
        this.store.write(db);
        return updated;
      }
    }

    const created: Camera = {
      ...camera,
      id: uuidv4(),
      createdAt: now,
      updatedAt: now
    };
    db.cameras.push(created);
    this.store.write(db);
    return created;
  }

  getById(id: string): Camera | null {
    return this.list().find((item) => item.id === id) || null;
  }

  delete(id: string): boolean {
    const db = this.store.read();
    const before = db.cameras.length;
    db.cameras = db.cameras.filter((item) => item.id !== id);
    this.store.write(db);
    return db.cameras.length !== before;
  }
}
