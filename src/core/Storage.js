// Armazenamento local versionado com tolerância a dados corrompidos e a navegadores sem localStorage.
const PREFIX = 'zq:';
const memory = new Map();

function backend() {
  try { const ls = globalThis.localStorage; if (!ls) return null; const k = PREFIX + '__t'; ls.setItem(k, '1'); ls.removeItem(k); return ls; } catch { return null; }
}

export const Storage = {
  /**
   * Lê um registro { v, data }. Se a versão for antiga, aplica migrate(data, v).
   * Se estiver corrompido, devolve defaults e guarda uma cópia em <key>:corrupt.
   */
  load(key, version, defaults, migrate) {
    const ls = backend();
    let raw = null;
    try { raw = ls ? ls.getItem(PREFIX + key) : memory.get(key) ?? null; } catch { raw = null; }
    if (raw == null) return structuredClone(defaults);
    try {
      const rec = JSON.parse(raw);
      if (!rec || typeof rec !== 'object' || !('v' in rec) || typeof rec.data !== 'object' || rec.data === null) throw new Error('formato');
      let data = rec.data;
      if (rec.v !== version) {
        if (rec.v > version || !migrate) throw new Error('versão');
        data = migrate(data, rec.v);
      }
      return deepMerge(structuredClone(defaults), data);
    } catch (e) {
      try { ls ? ls.setItem(PREFIX + key + ':corrupt', raw) : memory.set(key + ':corrupt', raw); } catch { /* sem espaço */ }
      console.warn(`[Storage] "${key}" inválido (${e.message}); usando padrão.`);
      return structuredClone(defaults);
    }
  },
  save(key, version, data) {
    const raw = JSON.stringify({ v: version, t: Date.now(), data });
    const ls = backend();
    try { if (ls) ls.setItem(PREFIX + key, raw); else memory.set(key, raw); return true; } catch { memory.set(key, raw); return false; }
  },
  has(key) { const ls = backend(); try { return ls ? ls.getItem(PREFIX + key) != null : memory.has(key); } catch { return false; } },
  remove(key) { const ls = backend(); try { ls?.removeItem(PREFIX + key); } catch { /* ignore */ } memory.delete(key); },
  _memory: memory,
};

export function deepMerge(base, over) {
  if (Array.isArray(base) || Array.isArray(over)) return over === undefined ? base : over;
  if (typeof base !== 'object' || base === null) return over === undefined ? base : over;
  const out = { ...base };
  if (typeof over !== 'object' || over === null) return out;
  for (const k of Object.keys(over)) {
    const b = base[k], o = over[k];
    if (b !== undefined && typeof b !== typeof o) continue; // tipo errado: mantém padrão
    out[k] = typeof o === 'object' && o !== null && !Array.isArray(o) && b ? deepMerge(b, o) : o;
  }
  return out;
}
