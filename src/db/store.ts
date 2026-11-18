import { isSlotCapacities, LEGACY_SLOT_CAPACITIES, SLOT_CAPACITIES_DOMAIN } from "./slot-capacities/slot-capacities";
import { clearDemoOccupancy } from "./floors/demo-occupancy";

export const STORE_PREFIX = "autoparking:v1:";

/** Values are shallow-frozen and immutable: build a new object or array before calling `set`. */
export type Store<T> = {
  get(): T;
  /** Recheck browser storage synchronously; a cross-tab storage event may still be queued. */
  getFresh(): T;
  set(next: T): void;
  /** Commit only when localStorage accepts the write; failure leaves the last snapshot intact. */
  setPersisted(next: T): boolean;
  subscribe(onChange: () => void): () => void;
  getServerSnapshot(): T;
  reset(): void;
};

const registry = new Map<Store<unknown>, string>();
const hasWindow = () => typeof window !== "undefined";
type LegacyField = { domain: string; field: string };

/** All legacy reads stay here; domain modules declare what field they used to own. */
function readLegacyField(source: LegacyField): unknown {
  const raw = localStorage.getItem(STORE_PREFIX + source.domain);
  if (raw === null) return undefined;
  try {
    const value: unknown = JSON.parse(raw);
    return typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)[source.field] : undefined;
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

/** Copy before resetting the source, including when the target domain has not been imported yet. */
function migrateStoredField<T>(domain: string, source: LegacyField, validate: (value: unknown) => value is T): boolean {
  try {
    if (localStorage.getItem(STORE_PREFIX + domain) !== null) return true;
    const value = readLegacyField(source);
    if (validate(value)) localStorage.setItem(STORE_PREFIX + domain, JSON.stringify(value));
    return true;
  } catch { return false; }
}

/** Create a localStorage-backed store for one domain, with seed fallback and an in-memory fallback. */
export function createStore<T>(options: {
  domain: string;
  seed: T;
  validate: (value: unknown) => value is T;
  /** Optional domain migration, applied before validation when opening older saved data. */
  migrate?: (value: unknown) => unknown;
  /** One-time extraction from an older store; an existing target (even {}) is authoritative. */
  legacyField?: LegacyField;
}): Store<T> {
  const { validate } = options;
  const seed = Object.freeze(options.seed);
  const key = STORE_PREFIX + options.domain;
  const listeners = new Set<() => void>();
  let cache: T | undefined;
  let hasCache = false;
  let memory: T = seed; // last known value, used when storage throws
  let lastRaw: string | null | undefined; // last raw string read from or written to storage

  const write = (value: T, fallback = true): boolean => {
    try {
      const raw = JSON.stringify(value);
      localStorage.setItem(key, raw);
      memory = value;
      lastRaw = raw;
      return true;
    } catch {
      // storage unavailable: memory keeps the value
      if (fallback) memory = value;
      return false;
    }
  };

  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      lastRaw = raw;
      if (raw !== null) {
        const parsed: unknown = JSON.parse(raw);
        const migrated = options.migrate ? options.migrate(parsed) : parsed;
        if (validate(migrated)) {
          memory = Object.freeze(migrated);
          if (migrated !== parsed) write(memory);
          return memory;
        }
      } else if (options.legacyField) {
        const legacy = readLegacyField(options.legacyField);
        if (validate(legacy)) {
          memory = Object.freeze(legacy);
          write(memory);
          return memory;
        }
      }
    } catch (error) {
      // JSON.parse errors fall through to the seed; storage errors use memory
      if (!(error instanceof SyntaxError)) return memory;
    }
    write(seed);
    return seed;
  };

  const notify = () => listeners.forEach((fn) => fn());

  const onStorage = (event: StorageEvent) => {
    try {
      if (event.storageArea && event.storageArea !== localStorage) return;
    } catch {
      // storage blocked: fall through to the key check
    }
    if (event.key !== key && event.key !== null) return;
    hasCache = false;
    cache = undefined;
    notify();
  };

  const store: Store<T> = {
    get() {
      if (!hasWindow()) return seed;
      if (!hasCache) {
        cache = read();
        hasCache = true;
      }
      return cache as T;
    },
    getFresh() {
      if (hasWindow()) {
        try {
          if (hasCache && localStorage.getItem(key) !== lastRaw) { hasCache = false; cache = undefined; }
        } catch { /* Keep the in-memory fallback when storage cannot be read. */ }
      }
      return store.get();
    },
    set(next) {
      if (!validate(next) || !hasWindow()) return;
      Object.freeze(next);
      write(next);
      cache = next;
      hasCache = true;
      notify();
    },
    setPersisted(next) {
      if (!hasWindow() || !validate(next)) return false;
      if (!write(next, false)) return false;
      cache = Object.freeze(next);
      hasCache = true;
      notify();
      return true;
    },
    subscribe(onChange) {
      if (hasWindow() && listeners.size === 0) {
        // storage may have changed while nobody was listening
        try {
          if (hasCache && lastRaw !== undefined && localStorage.getItem(key) !== lastRaw) {
            hasCache = false;
            cache = undefined;
          }
        } catch {
          // keep the cache
        }
        window.addEventListener("storage", onStorage);
      }
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
        if (hasWindow() && listeners.size === 0) {
          window.removeEventListener("storage", onStorage);
        }
      };
    },
    getServerSnapshot: () => seed,
    reset() {
      if (!hasWindow()) return;
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
      write(seed);
      cache = seed;
      hasCache = true;
      notify();
    },
  };

  registry.set(store as Store<unknown>, options.domain);
  return store;
}

/** Reset domains to seed. Explicit dev resets still clear everything by default. */
export function resetStore(preserveDomains: readonly string[] = []): void {
  const preserved = new Set(preserveDomains);
  if (preserved.has("floors") && !preserved.has("sessions") && hasWindow()) {
    // floors อยู่ต่อแต่ sessions หาย: อย่าทิ้งช่อง Demo ค้างเป็น occupied
    try {
      const key = STORE_PREFIX + "floors";
      const raw = localStorage.getItem(key);
      if (raw !== null) localStorage.setItem(key, JSON.stringify(clearDemoOccupancy(JSON.parse(raw))));
    } catch { /* เก็บผังเดิมเมื่อ storage ใช้ไม่ได้ */ }
    registry.forEach((domain, store) => {
      if (domain === "floors") store.set(clearDemoOccupancy(store.getFresh()));
    });
  }
  if (hasWindow()) {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k?.startsWith(STORE_PREFIX) && !preserved.has(k.slice(STORE_PREFIX.length))) keys.push(k);
      }
      keys.forEach((k) => localStorage.removeItem(k));
    } catch {
      // ignore: stores still reset below
    }
  }
  registry.forEach((domain, store) => { if (!preserved.has(domain)) store.reset(); });
}

const BOOT_KEY = STORE_PREFIX + "boot";

/**
 * Compare the server boot id with the one stored in this browser. When they differ (or none is stored),
 * Reset demo data and remember the new id. Layout and its configuration survive server restarts,
 * including before their stores have been imported. Branch/fee settings still reset.
 * Returns whether it reset.
 */
export function syncBootId(id: string): boolean {
  if (!hasWindow()) return false;
  // Run even on the same boot ID so an upgraded tab can extract old capacities without a restart.
  const migrated = migrateStoredField(SLOT_CAPACITIES_DOMAIN, LEGACY_SLOT_CAPACITIES, isSlotCapacities);
  try {
    if (localStorage.getItem(BOOT_KEY) === id) return false;
  } catch {
    // storage blocked: reset the in-memory stores below
  }
  // "users" is kept too: the server forgets its user list on restart and this copy is sent back to it.
  const configuration = ["floors", "slot-types", "slot-icons", "parking-lot-types", SLOT_CAPACITIES_DOMAIN, "users"];
  // Never destroy the only durable capacity copy if the migration write fails. Retry next boot sync.
  resetStore(migrated ? configuration : [...configuration, "settings"]);
  if (!migrated) return true;
  try {
    localStorage.setItem(BOOT_KEY, id);
  } catch {
    // ignore: the id is simply not remembered
  }
  return true;
}
