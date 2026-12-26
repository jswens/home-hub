/** Remembers the last result of an async load for `ttlMs`, sharing loads in flight. */
export class Cached<T> {
  private value?: { data: T; at: number };
  private pending?: Promise<T>;
  private generation = 0;
  private readonly ttlMs: number;
  private readonly load: () => Promise<T>;

  constructor(ttlMs: number, load: () => Promise<T>) {
    this.ttlMs = ttlMs;
    this.load = load;
  }

  get(): Promise<T> {
    if (this.value && Date.now() - this.value.at < this.ttlMs) return Promise.resolve(this.value.data);
    if (this.pending) return this.pending;
    const generation = this.generation;
    const pending = this.load()
      .then((data) => {
        // A load that began before clear() may hold old data, so don't keep it.
        if (generation === this.generation) this.value = { data, at: Date.now() };
        return data;
      })
      .finally(() => {
        if (this.pending === pending) this.pending = undefined;
      });
    this.pending = pending;
    return pending;
  }

  clear() {
    this.generation++;
    this.value = undefined;
    this.pending = undefined;
  }
}
