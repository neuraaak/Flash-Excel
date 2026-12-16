// In-memory Web Storage for the Node test runner.
//
// Node 24 has no `localStorage` global, while the UI pages read and write it
// (the run panel width, for one). Each test installs a fresh instance, so no
// value leaks from one test to the next and nothing touches the disk.

export class MemoryStorage {
  #items = new Map();

  get length() {
    return this.#items.size;
  }

  key(index) {
    return [...this.#items.keys()][index] ?? null;
  }

  getItem(key) {
    return this.#items.has(String(key)) ? this.#items.get(String(key)) : null;
  }

  setItem(key, value) {
    this.#items.set(String(key), String(value));
  }

  removeItem(key) {
    this.#items.delete(String(key));
  }

  clear() {
    this.#items.clear();
  }
}

/** Replace `globalThis.localStorage` with an empty in-memory storage. */
export function installMemoryStorage() {
  const storage = new MemoryStorage();
  // defineProperty rather than an assignment: on a Node release that ships
  // its own `localStorage` global, the built-in is an accessor.
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true,
  });
  return storage;
}
