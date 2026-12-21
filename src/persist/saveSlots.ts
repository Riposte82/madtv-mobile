import { SaveFormatError, decodeSave, encodeSave } from '../engine/serialize';
import type { GameState, SaveDocument } from '../engine/types';
import type { KeyValueStore } from './storage';

// Reserved for the current game.
export const AUTO_SAVE_KEY = 'auto';

export interface SaveSlotInfo {
  key: string;
  day: number;
  seed: number;
  savedAt: string;
}

interface SaveRecord {
  savedAt: string;
  day: number;
  seed: number;
  doc: SaveDocument;
}

export class SaveSlots {
  private readonly store: KeyValueStore;

  constructor(store: KeyValueStore) {
    this.store = store;
  }

  async save(key: string, state: GameState): Promise<SaveSlotInfo> {
    const savedAt = new Date().toISOString();
    const doc = encodeSave(state, savedAt);
    const record: SaveRecord = { savedAt, day: state.day, seed: doc.seed, doc };
    await this.store.set(key, JSON.stringify(record));
    return { key, day: state.day, seed: doc.seed, savedAt };
  }

  async hasAutosave(): Promise<boolean> {
    return (await this.store.keys()).includes(AUTO_SAVE_KEY);
  }

  async load(key: string): Promise<GameState> {
    const text = await this.store.get(key);
    if (text === null) throw new SaveFormatError(`Save slot "${key}" does not exist`);
    let record: SaveRecord;
    try {
      record = JSON.parse(text) as SaveRecord;
    } catch {
      throw new SaveFormatError(`Save slot "${key}" is corrupted`);
    }
    return decodeSave(record.doc);
  }

  // Corrupted slots are skipped instead of breaking the whole list.
  async list(): Promise<SaveSlotInfo[]> {
    const infos: SaveSlotInfo[] = [];
    for (const key of await this.store.keys()) {
      const text = await this.store.get(key);
      if (text === null) continue;
      try {
        const record = JSON.parse(text) as SaveRecord;
        if (typeof record.day === 'number' && typeof record.seed === 'number' && typeof record.savedAt === 'string') {
          infos.push({ key, day: record.day, seed: record.seed, savedAt: record.savedAt });
        }
      } catch {
        // skip unreadable slot
      }
    }
    infos.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    return infos;
  }

  async remove(key: string): Promise<void> {
    await this.store.delete(key);
  }
}