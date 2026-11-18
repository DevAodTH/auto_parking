/**
 * ชั้นกลางสำหรับข้อมูล runtime ที่ผูกกับ browser ของ AUTO PARKING
 *
 * แต่ละโดเมนเรียก createStore() ด้วยชื่อโดเมน, seed และตัวตรวจข้อมูลของตัวเอง
 * ตัวอย่าง key จริงคือ autoparking:v1:sessions หรือ autoparking:v1:payments
 * ไฟล์นี้เป็นที่เดียวที่อ่าน/เขียน localStorage โดยตรง เพื่อให้ทุกโดเมนได้พฤติกรรม
 * เริ่มจาก seed, ตรวจข้อมูล, รองรับ storage ที่ใช้ไม่ได้ และ sync ข้ามแท็บเหมือนกัน
 * Hook ของแต่ละโดเมนอ่านผ่าน useSyncExternalStore; ตอน server render จะใช้ seed
 * เพื่อให้ HTML ฝั่ง server และ browser เริ่มจากข้อมูลชุดเดียวกัน
 */
import { isSlotCapacities, LEGACY_SLOT_CAPACITIES, SLOT_CAPACITIES_DOMAIN } from "./slot-capacities/slot-capacities";

/** Prefix กลางของทุก key เพื่อให้แยกข้อมูลของแอปและ reset/migrate เป็นชุดได้ */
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

/** จำ store ที่ถูกสร้างใน process นี้ เพื่อให้ resetStore() แจ้งทุก hook หลังล้างข้อมูล */
const registry = new Map<Store<unknown>, string>();
/** ตรวจสภาพแวดล้อมก่อนแตะ window/localStorage ซึ่งไม่มีใน server render */
const hasWindow = () => typeof window !== "undefined";
/** ตำแหน่งข้อมูลเก่าใน key เดิมที่ต้องย้ายเข้า domain key ใหม่ */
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

/**
 * สร้าง store แยกหนึ่งโดเมน โดยรวมการอ่าน/เขียน storage และการแจ้ง React ไว้ที่เดียว
 *
 * ลำดับการอ่าน: localStorage key ของโดเมน -> ย้ายข้อมูลรุ่นเก่าถ้ามี -> ตรวจด้วย validate
 * ถ้าไม่มี key จะเริ่มจาก seed; ถ้า storage ถูกปิด/เต็มจะใช้ memory สำรองแทนเพื่อไม่ให้หน้าพัง
 * ค่าที่อ่านจาก storage ซึ่งไม่ผ่าน validate จะไม่ถูกนำไปใช้ และถูกแทนด้วย seed
 *
 * domain คือส่วนท้ายของ key, seed คือข้อมูลตั้งต้น, validate ป้องกัน JSON ที่ผิดรูปแบบ,
 * migrate ปรับโครงสร้างเก่าก่อนตรวจ และ legacyField ระบุตำแหน่งสำหรับย้ายข้อมูลครั้งเดียว
 * ฟังก์ชันนี้ไม่บังคับให้หน้าใดรู้จัก localStorage; ผู้ใช้ store เรียก get/set หรือ hook ของโดเมน
 */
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
  /** snapshot ล่าสุดที่ React อ่านได้; cache ทำให้การ render ซ้ำไม่ parse JSON ซ้ำ */
  let cache: T | undefined;
  let hasCache = false;
  /** ค่าใช้งานล่าสุดในหน่วยความจำ ใช้ต่อได้เมื่อ browser ปิดกั้น storage */
  let memory: T = seed;
  /** ข้อความดิบล่าสุด ใช้ตรวจว่าข้อมูลเปลี่ยนจากแท็บอื่นหรือไม่ */
  let lastRaw: string | null | undefined;

  /** เขียน JSON ลง key; คืน false เมื่อ persist ไม่ได้ และเลือกเก็บ memory fallback ได้ */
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

  /** อ่าน, parse, migrate และ validate ค่า storage; คืน seed หรือ memory เมื่ออ่านไม่ได้ */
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

  /** แจ้ง component ที่ subscribe อยู่ให้ขอ snapshot ใหม่ */
  const notify = () => listeners.forEach((fn) => fn());

  /** รับ event จากแท็บอื่น; invalidates cache เพื่อให้การ render ถัดไปอ่านค่าล่าสุด */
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
    /** อ่าน snapshot ที่ cache ไว้; server ใช้ seed โดยไม่แตะ browser storage */
    get() {
      if (!hasWindow()) return seed;
      if (!hasCache) {
        cache = read();
        hasCache = true;
      }
      return cache as T;
    },
    /** ตรวจ key อีกครั้งแบบ synchronous ก่อน operation สำคัญ เพื่อกัน cache เก่าจากอีกแท็บ */
    getFresh() {
      if (hasWindow()) {
        try {
          if (hasCache && localStorage.getItem(key) !== lastRaw) { hasCache = false; cache = undefined; }
        } catch { /* Keep the in-memory fallback when storage cannot be read. */ }
      }
      return store.get();
    },
    /** อัปเดตค่าทั้งใน storage หรือ memory fallback แล้วแจ้ง subscriber */
    set(next) {
      if (!validate(next) || !hasWindow()) return;
      Object.freeze(next);
      write(next);
      cache = next;
      hasCache = true;
      notify();
    },
    /** เขียนแบบยืนยัน persist: false หมายถึงข้อมูลยังไม่ได้บันทึกถาวรใน browser */
    setPersisted(next) {
      if (!hasWindow() || !validate(next)) return false;
      if (!write(next, false)) return false;
      cache = Object.freeze(next);
      hasCache = true;
      notify();
      return true;
    },
    /** สมัครรับการเปลี่ยนแปลงในแท็บนี้และ storage event จากแท็บอื่น */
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
    /** Snapshot สำหรับ SSR; ห้ามอ่าน localStorage ระหว่าง render ฝั่ง server */
    getServerSnapshot: () => seed,
    /** ลบ key โดเมนนี้และเริ่มใหม่ด้วย seed พร้อมแจ้ง subscriber */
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

/**
 * ล้าง key ของทุกโดเมนที่ลงทะเบียนไว้ แล้วให้แต่ละ store กลับไปใช้ seed
 * preserveDomains ใช้เฉพาะกรณีระบบต้องเก็บข้อมูลบางชุดไว้ เช่น config ตอน server restart;
 * หากไม่ส่งค่า จะล้างทุกโดเมนเหมาะกับ resetStore() สำหรับทดสอบ/demo
 */
export function resetStore(preserveDomains: readonly string[] = []): void {
  const preserved = new Set(preserveDomains);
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
