import { createGame } from './game';
import type { Game } from './pkg/village';

interface Image { file: Uint8Array; checksum: number }
interface Slot { revision: number; current: Image; backup: Image | null }
// Keep the original IndexedDB and journal keys so existing farms survive the rename.
const table = 'files';
const key = 'cloverline.db';
const journalKey = 'cloverline:pending-turn';

interface Turn { command: string; time: number; revision: number; parent: number }

// WebKit can cancel an IndexedDB transaction on navigation. This tab keeps
// just the validated input until its Turso file commits, never a second town.
function journal(turn: Turn | null) {
  try {
    if (turn) sessionStorage.setItem(journalKey, JSON.stringify(turn));
    else sessionStorage.removeItem(journalKey);
  } catch (error) {
    console.warn('Rapid-reload recovery unavailable; using committed saves only', error);
  }
}

function readTurn(): Turn | null {
  try {
    const raw = sessionStorage.getItem(journalKey);
    if (!raw) return null;
    const turn = JSON.parse(raw);
    if (typeof turn?.command !== 'string' || !Number.isSafeInteger(turn.time) || turn.time < 0 || turn.time > 0xffffffff ||
        !Number.isSafeInteger(turn.parent) || !Number.isSafeInteger(turn.revision)) {
      throw new Error('Invalid interrupted turn');
    }
    return turn;
  } catch (error) {
    console.warn('Cannot read interrupted turn; checking committed saves', error);
    return null;
  }
}

// Only the container lives in IndexedDB. The bytes are a complete Turso database,
// not a second serialization of the town. Check before handing pages to the engine.
function checksum(file: Uint8Array) {
  let sum = 2166136261;
  for (const byte of file) sum = Math.imul(sum ^ byte, 16777619);
  return sum >>> 0;
}

function connect(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('cloverline', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(table);
    open.onblocked = () => reject(new Error('Close the other game tab, then reload.'));
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      open.result.onversionchange = () => open.result.close();
      resolve(open.result);
    };
  });
}

function read(db: IDBDatabase): Promise<Slot | undefined> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table);
    const req = tx.objectStore(table).get(key);
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error ?? new Error('Reading your town was interrupted.'));
  });
}

export class Saves {
  private constructor(private readonly db: IDBDatabase, private revision: number, private last: Image | null) {}

  static async load(): Promise<{ game: Game; saves: Saves; recovered: boolean }> {
    const db = await connect();
    const slot = await read(db);
    if (slot === undefined) {
      const game = createGame(new Uint8Array());
      const saves = new Saves(db, 0, null);
      await saves.write(game.checkpoint());
      return { game, saves, recovered: false };
    }
    for (const image of [slot.current, slot.backup]) {
      if (!image || !(image.file instanceof Uint8Array) || !image.file.length ||
          checksum(image.file) !== image.checksum) continue;
      let game: Game;
      try {
        game = createGame(image.file);
      } catch (error) {
        console.warn('Unreadable Turso checkpoint', error);
        continue;
      }
      const saves = new Saves(db, slot.revision, image);
      const turn = readTurn();
      if (turn && turn.revision === slot.revision && turn.parent === image.checksum) {
        // A committed turn or a newer writer changes the revision. Matching
        // both values prevents replay against a different or restored farm.
        try {
          game.play(turn.command, turn.time);
        } catch (error) {
          console.warn('Invalid interrupted turn; keeping the last committed town', error);
          journal(null);
          return { game, saves, recovered: true };
        }
        await saves.write(game.checkpoint());
      }
      if (turn) journal(null);
      return { game, saves, recovered: image !== slot.current };
    }
    db.close();
    throw new Error('Neither saved copy could be read. Both were left untouched.');
  }

  async commit(game: Game, command: string, time: number) {
    if (this.last) journal({ command, time, revision: this.revision, parent: this.last.checksum });
    await this.write(game.checkpoint());
    journal(null);
  }

  write(file: Uint8Array): Promise<void> {
    const expected = this.revision++;
    const slot: Slot = { current: { file, checksum: checksum(file) }, backup: this.last, revision: this.revision };
    this.last = slot.current;
    // IDB serializes read/write transactions on the same store, including across tabs.
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(table, 'readwrite');
      const store = tx.objectStore(table);
      const get = store.get(key);
      get.onsuccess = () => {
        if ((get.result?.revision ?? 0) !== expected) {
          reject(new Error('Another tab saved this town. Reload to use its progress.'));
          tx.abort();
          return;
        }
        store.put(slot, key);
      };
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('The save was interrupted.'));
    });
  }
}
