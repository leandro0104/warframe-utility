// Endpoint en vivo del catálogo oficial completo de Mods de Warframe
// Sincronizado desde los datos oficiales del Public Export de Digital Extremes (vía WFCD / WarframeStat ES)
// Incluye TODOS los mods: comerciables, Umbral, Sacrificial, Login (Pies Firmes Prime), Misión, Arconte, Galvanizados, Posturas, etc.

const MODS_ES_URL = 'https://api.warframestat.us/mods?language=es';
const MODS_EN_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Mods.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

const EXCLUDED_TYPES = new Set([
  'Focus Way',
  'Transmutation Mod',
  'Tektolyst Artifact Mod',
]);

// Descripciones de obtención para mods clave no comerciables sin tabla de drop en WFCD
const SPECIAL_ACQUISITION = {
  'primed sure footed': 'Recompensa de tributo diario (Día 400, 600, 900 o 1000)',
  'primed fury': 'Recompensa de tributo diario (Día 200, 400, 600 o 900)',
  'primed vigor': 'Recompensa de tributo diario (Día 200, 400, 600 o 900)',
  'primed shred': 'Recompensa de tributo diario (Día 200, 400, 600 o 900)',
  'umbral fiber': 'Aventura "El Sacrificio" · Duplicados en Céfalon Simaris',
  'umbral intensify': 'Aventura "El Sacrificio" · Duplicados en Céfalon Simaris',
  'umbral vitality': 'Aventura "El Sacrificio" · Duplicados en Céfalon Simaris',
  'sacrificial steel': 'Aventura "El Sacrificio" · Duplicados en Céfalon Simaris',
  'sacrificial pressure': 'Aventura "El Sacrificio" · Duplicados en Céfalon Simaris',
};

function toSlug(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function cleanStatLine(line = '') {
  return String(line)
    .replace(/<DT_[A-Z0-9_]+>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\n/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isFlawedOrPvp(m) {
  const u = String(m.uniqueName || '');
  if (/Flawed|Beginner|Tutorial/i.test(u)) return true;
  if (/\/PvPMods\//i.test(u)) return true;
  return false;
}

function modScoreForDedup(m) {
  let score = 0;
  if (!isFlawedOrPvp(m)) score += 1000;
  if (m.imageName) score += 100;
  if (m.levelStats?.length) score += 50 + m.levelStats.length * 5;
  if (m.fusionLimit) score += m.fusionLimit * 10;
  if (m.tradable) score += 25;
  if (m.drops?.length) score += 20;
  return score;
}

export async function getLiveModsPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/1.0 (official-mods)', Accept: 'application/json' };
  const [resEs, resEn] = await Promise.allSettled([
    fetch(MODS_ES_URL, { headers, signal: AbortSignal.timeout(12000) }),
    fetch(MODS_EN_URL, { headers, signal: AbortSignal.timeout(12000) }),
  ]);

  let esList = null;
  let enList = null;
  if (resEs.status === 'fulfilled' && resEs.value.ok) {
    try { esList = await resEs.value.json(); } catch {}
  }
  if (resEn.status === 'fulfilled' && resEn.value.ok) {
    try { enList = await resEn.value.json(); } catch {}
  }

  const primaryList = Array.isArray(enList) && enList.length ? enList : (Array.isArray(esList) ? esList : null);
  if (!primaryList) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de mods');
  }

  const esByUnique = new Map();
  if (Array.isArray(esList)) {
    for (const item of esList) {
      if (item?.uniqueName) esByUnique.set(item.uniqueName, item);
    }
  }

  // Filtrar solo mods equipables reales y deduplicar por nombre (prefiriendo siempre la versión PvE estándar no-Flawed)
  const bestByName = new Map();
  for (const m of primaryList) {
    if (!m || !m.name) continue;
    if (m.category && m.category !== 'Mods') continue;
    if (m.type && (EXCLUDED_TYPES.has(m.type) || /Riven Mod/i.test(m.type))) continue;
    const key = m.name.toLowerCase().trim();
    const prev = bestByName.get(key);
    if (!prev || modScoreForDedup(m) > modScoreForDedup(prev)) {
      bestByName.set(key, m);
    }
  }

  const mods = [];
  for (const m of bestByName.values()) {
    const mEs = m.uniqueName ? esByUnique.get(m.uniqueName) : null;
    const nameEn = m.name;
    const nameEs = mEs?.name || nameEn;
    const tradable = m.tradable !== false;
    const slug = tradable ? toSlug(nameEn) : null;

    // Estadísticas a rango máximo (limpiando etiquetas internas <DT_...>)
    const statsSrc = (mEs?.levelStats?.length ? mEs.levelStats : m.levelStats) || [];
    const lastLevel = statsSrc[statsSrc.length - 1];
    const stats = (lastLevel?.stats || []).map(cleanStatLine).filter(Boolean).slice(0, 4);

    // Top 3 fuentes oficiales de obtención
    const rawDrops = (m.drops || []).filter((d) => d && d.location);
    const seenLoc = new Set();
    const drops = [];
    for (const d of rawDrops.sort((a, b) => (Number(b.chance) || 0) - (Number(a.chance) || 0))) {
      const loc = String(d.location).trim();
      if (seenLoc.has(loc)) continue;
      seenLoc.add(loc);
      const ch = Number(d.chance);
      drops.push({
        l: loc,
        c: Number.isFinite(ch) ? (ch > 1 ? Math.round(ch * 100) / 100 : Math.round(ch * 10000) / 100) : null,
      });
      if (drops.length >= 3) break;
    }

    const specialNote = SPECIAL_ACQUISITION[nameEn.toLowerCase()] || null;
    const baseDrain = Number.isFinite(Number(m.baseDrain)) ? Number(m.baseDrain) : null;
    const maxRank = Number.isFinite(Number(m.fusionLimit)) ? Number(m.fusionLimit) : 0;

    mods.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      slug: slug || undefined,
      tradable,
      rarity: m.rarity || 'Common',
      type: m.type || 'Mod',
      img: m.imageName || undefined,
      cardImg: m.wikiaThumbnail || mEs?.wikiaThumbnail || undefined,
      polarity: m.polarity || undefined,
      compat: m.compatName || undefined,
      drain: baseDrain,
      max: maxRank,
      stats: stats.length ? stats : undefined,
      drops: drops.length ? drops : undefined,
      acq: specialNote || undefined,
      wiki: m.wikiaUrl || undefined,
    });
  }

  mods.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'WFCD / Warframe Public Export Oficial (ES)',
      updatedAt: new Date(now).toISOString(),
      totalCount: mods.length,
      tradableCount: mods.filter((x) => x.tradable).length,
      nonTradableCount: mods.filter((x) => !x.tradable).length,
    },
    mods,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getLiveModsPayload(force);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      force ? 'no-cache, no-store' : 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400'
    );
    return res.status(200).json(payload);
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
