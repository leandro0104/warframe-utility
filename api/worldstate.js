import { fetchDeManifest } from './de-public-export.js';

let lastCachedWorldState = null;
let tauRegionsCache = { map: null, fetchedAt: 0 };

// Respaldo instantáneo de los nodos oficiales del Sistema Tau (ExportRegions_es.json)
const FALLBACK_TAU_NODES = {
  TauNode102: { name: 'Asesinato', system: 'Fornax', mission: 'Asesinato' },
  TauNode104: { name: 'Cascada del Vacío', system: 'Fornax', mission: 'Void Cascade' },
  TauNode112: { name: 'Caos', system: 'Fornax', mission: 'Caos' },
  TauNode120: { name: 'Estafa', system: 'Fornax', mission: 'Estafa' },
  TauNode122: { name: 'Espionaje', system: 'Fornax', mission: 'Espionaje' },
  TauNode124: { name: 'Supervivencia', system: 'Fornax', mission: 'Supervivencia' },
  TauNode151: { name: 'Olivino', system: 'Perita', mission: 'Exterminio' },
  TauNode152: { name: 'Ooide', system: 'Perita', mission: 'Supervivencia' },
  TauNode153: { name: 'Granate', system: 'Perita', mission: 'Asesinato' },
  TauNode154: { name: 'Sílice', system: 'Perita', mission: 'Defensa Móvil' },
  TauNode155: { name: 'Coral', system: 'Perita', mission: 'Sabotaje' },
  TauNode156: { name: 'Basalto', system: 'Perita', mission: 'Defensa de Convoy' },
};

function titleCaseEs(str = '') {
  const s = String(str || '').trim();
  if (!s) return s;
  if (s === s.toUpperCase() && s.length > 3) {
    return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
  }
  return s;
}

async function getTauNodesMap() {
  const now = Date.now();
  if (tauRegionsCache.map && (now - tauRegionsCache.fetchedAt) < 6 * 60 * 60 * 1000) {
    return tauRegionsCache.map;
  }
  const map = { ...FALLBACK_TAU_NODES };
  try {
    const regEs = await fetchDeManifest('ExportRegions', 'es', false);
    for (const r of (regEs?.ExportRegions || [])) {
      if (r?.uniqueName && /^TauNode/i.test(r.uniqueName)) {
        const prev = map[r.uniqueName] || {};
        map[r.uniqueName] = {
          name: titleCaseEs(r.name) || prev.name || r.uniqueName,
          system: titleCaseEs(r.systemName) || prev.system || 'Tau',
          mission: r.missionIndex === 35 ? 'Void Cascade' : prev.mission,
        };
      }
    }
    tauRegionsCache = { map, fetchedAt: now };
  } catch {
    tauRegionsCache = { map, fetchedAt: now };
  }
  return map;
}

export async function enrichWorldStateData(data) {
  if (!data || typeof data !== 'object') return data;
  if (!data.duviriCycle?.state || new Date(data.duviriCycle.expiry || 0).getTime() <= Date.now()) {
    data.duviriCycle = computeExactDuviriCycle();
  }
  if (Array.isArray(data.fissures) && data.fissures.length) {
    const tauMap = await getTauNodesMap();
    data.fissures = data.fissures.map((f) => {
      if (!f) return f;
      const rawNode = String(f.node || '');
      const rawKey = String(f.nodeKey || '');
      const tauCodeMatch = (rawNode + ' ' + rawKey).match(/\b(TauNode\d+)\b/i);
      const tauCode = tauCodeMatch ? tauCodeMatch[1] : null;
      const tauInfo = tauCode ? tauMap[tauCode] : null;
      const isTau = Boolean(tauCode || /\b(fornax|perita|tau)\b/i.test(rawNode));

      if (!isTau) {
        const isZariman = /zariman|tuvul/i.test(rawNode);
        return isZariman ? { ...f, isTau: false, system: 'Zariman' } : f;
      }

      const next = { ...f, isTau: true, system: 'Tau', nodeKey: tauCode || f.nodeKey };
      if (tauInfo) {
        next.node = `${tauInfo.name} (${tauInfo.system} · Tau)`;
        if (tauCode === 'TauNode104' && (!next.missionType || /unknown/i.test(next.missionType))) {
          next.missionType = 'Void Cascade';
        }
      }
      if (/convoy_defense/i.test(next.missionType || '')) {
        next.missionType = 'Defensa de Convoy';
      }
      return next;
    });
  }
  return data;
}

export function computeExactDuviriCycle(nowMs = Date.now()) {
  const CYCLE_MS = 2 * 60 * 60 * 1000;
  const ROTATION = ['sorrow', 'fear', 'joy', 'anger', 'envy'];
  const bucket = Math.floor(nowMs / CYCLE_MS);
  const state = ROTATION[((bucket % 5) + 5) % 5];
  return {
    id: `duviriCycle${state}${bucket}`,
    activation: new Date(bucket * CYCLE_MS).toISOString(),
    expiry: new Date((bucket + 1) * CYCLE_MS).toISOString(),
    state,
  };
}

export default async function handler(req, res) {
  try {
    const r = await fetch('https://api.warframestat.us/pc?language=es', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
        'Accept': 'application/json'
      },
      signal: AbortSignal.timeout(8000),
    });
    if (r.ok) {
      const data = await enrichWorldStateData(await r.json());
      lastCachedWorldState = data;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      return res.status(200).json(data);
    }
  } catch (e) {}

  if (lastCachedWorldState) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    return res.status(200).json({ ...lastCachedWorldState, duviriCycle: computeExactDuviriCycle(), _cached: true });
  }

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  return res.status(200).json({
    fissures: [],
    alerts: [],
    events: [],
    voidTrader: {},
    arbitration: {},
    duviriCycle: computeExactDuviriCycle(),
    maintenance: true
  });
}
