// Endpoint en vivo del catálogo oficial completo de Mods de Warframe
// Fuente primaria DÍA 0: Public Export oficial directo de Digital Extremes (ExportUpgrades ES/EN + ExportManifest)
// Enriquecido con WFCD (tablas de drops y cartas HD de wiki.warframe.com) y warframe.market/v2/items.

import {
  fetchDeManifest,
  getDeTextureMap,
  getWfmItemsCatalog,
  DE_POLARITY_MAP,
  DE_RARITY_MAP,
  toMarketSlug,
  cleanDeText,
} from './de-public-export.js';

const WFCD_MODS_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Mods.json';
const WFM_ASSETS_BASE = 'https://warframe.market/static/assets/';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

const EXCLUDED_TYPES = new Set([
  'Focus Way',
  'Transmutation Mod',
  'Tektolyst Artifact Mod',
  'FOCUS_WAY',
  'RIVEN',
]);

const DE_MOD_TYPE_MAP = {
  WARFRAME: 'Warframe Mod',
  AURA: 'Warframe Mod',
  PRIMARY: 'Primary Mod',
  SHOTGUN: 'Shotgun Mod',
  SECONDARY: 'Secondary Mod',
  MELEE: 'Melee Mod',
  STANCE: 'Stance Mod',
  POSTURE: 'Posture Mod',
  COMPANION: 'Companion Mod',
  SENTINEL: 'Companion Mod',
  ARCHWING: 'Archwing Mod',
  'ARCH-GUN': 'Arch-Gun Mod',
  'ARCH-MELEE': 'Arch-Melee Mod',
  NECRAMECH: 'Necramech Mod',
  PARAZON: 'Parazon Mod',
  PLEXUS: 'Plexus Mod',
  RAILJACK: 'Railjack Mod',
  KDRIVE: 'K-Drive Mod',
  'K-DRIVE': 'K-Drive Mod',
};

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

function isFlawedOrPvp(u = '') {
  return /Flawed|Beginner|Tutorial|\/PvPMods\/|\/CosmeticEnhancers\//i.test(String(u));
}

function modScoreForDedup(m) {
  let score = 0;
  if (!isFlawedOrPvp(m.uniqueName)) score += 1000;
  if (m.levelStats?.length) score += 50 + m.levelStats.length * 5;
  if (m.fusionLimit) score += m.fusionLimit * 10;
  if (m.compatName) score += 20;
  return score;
}

export async function getLiveModsPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/2.0 (official-mods)', Accept: 'application/json' };
  const [deEnRes, deEsRes, texRes, wfmRes, wfcdRes] = await Promise.allSettled([
    fetchDeManifest('ExportUpgrades', 'en', force),
    fetchDeManifest('ExportUpgrades', 'es', force),
    getDeTextureMap(force),
    getWfmItemsCatalog(force),
    fetch(WFCD_MODS_URL, { headers, signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const deEnList = deEnRes.status === 'fulfilled' ? (deEnRes.value?.ExportUpgrades || []) : [];
  const deEsList = deEsRes.status === 'fulfilled' ? (deEsRes.value?.ExportUpgrades || []) : [];
  const texMap = texRes.status === 'fulfilled' ? texRes.value : new Map();
  const wfm = wfmRes.status === 'fulfilled' ? wfmRes.value : null;
  const wfcdList = wfcdRes.status === 'fulfilled' && Array.isArray(wfcdRes.value) ? wfcdRes.value : [];

  if (!deEnList.length && !wfcdList.length) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo descargar el catálogo oficial de mods');
  }

  const deEsByUnique = new Map(deEsList.filter((m) => m?.uniqueName).map((m) => [m.uniqueName, m]));

  // Indexar WFCD por uniqueName y por nombre (para heredar drops oficiales y cartas HD de wiki)
  const wfcdByUnique = new Map();
  const wfcdByName = new Map();
  for (const m of wfcdList) {
    if (!m?.name || isFlawedOrPvp(m.uniqueName)) continue;
    if (m.uniqueName) wfcdByUnique.set(m.uniqueName, m);
    const k = m.name.toLowerCase().trim();
    const prev = wfcdByName.get(k);
    if (!prev || (m.drops?.length || 0) > (prev.drops?.length || 0)) {
      wfcdByName.set(k, m);
    }
  }

  // Deduplicar ExportUpgrades directo de DE (prefiriendo versiones PvE estándar)
  const bestByName = new Map();
  for (const m of deEnList) {
    if (!m || !m.name) continue;
    if (isFlawedOrPvp(m.uniqueName)) continue;
    if (m.type && (EXCLUDED_TYPES.has(m.type) || /RIVEN|ARCANE/i.test(m.type))) continue;
    if (!m.levelStats?.length && !m.description?.length) continue;
    const key = cleanDeText(m.name).toLowerCase();
    if (!key) continue;
    const prev = bestByName.get(key);
    if (!prev || modScoreForDedup(m) > modScoreForDedup(prev)) {
      bestByName.set(key, m);
    }
  }

  const mods = [];
  const seen = new Set();

  for (const m of bestByName.values()) {
    const nameEn = cleanDeText(m.name);
    const key = nameEn.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const mEs = deEsByUnique.get(m.uniqueName) || null;
    const wfcd = wfcdByUnique.get(m.uniqueName) || wfcdByName.get(key) || null;
    const wfmItem = wfm?.byGameRef.get(m.uniqueName) || wfm?.byNameEn.get(key) || null;

    const nameEs = cleanDeText(mEs?.name || wfmItem?.i18n?.es?.name || nameEn);
    const tradable = wfcd ? (wfcd.tradable !== false) : (wfmItem ? true : !SPECIAL_ACQUISITION[key]);
    const slug = tradable ? (wfmItem?.slug || toMarketSlug(nameEn)) : null;

    // Estadísticas a rango máximo en español oficial directo de DE
    const statsSrc = (mEs?.levelStats?.length ? mEs.levelStats : m.levelStats) || [];
    const lastLevel = statsSrc[statsSrc.length - 1];
    const rawStats = lastLevel?.stats || mEs?.description || m.description || [];
    const stats = (Array.isArray(rawStats) ? rawStats : [rawStats])
      .map(cleanDeText)
      .filter(Boolean)
      .slice(0, 4);

    // Top 3 fuentes oficiales de obtención (WFCD)
    const rawDrops = (wfcd?.drops || []).filter((d) => d && d.location);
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

    const specialNote = SPECIAL_ACQUISITION[key] || null;
    const baseDrain = Number.isFinite(Number(m.baseDrain)) ? Number(m.baseDrain) : (wfcd?.baseDrain ?? null);
    const maxRank = Number.isFinite(Number(m.fusionLimit)) ? Number(m.fusionLimit) : (wfcd?.fusionLimit ?? 0);
    const polarity = DE_POLARITY_MAP[String(m.polarity || '').toUpperCase()] || wfcd?.polarity || undefined;
    const rarity = DE_RARITY_MAP[String(m.rarity || '').toUpperCase()] || wfcd?.rarity || 'Common';
    const rawType = String(m.type || '').toUpperCase();
    const modType = wfcd?.type || DE_MOD_TYPE_MAP[rawType] || (m.type ? `${m.type} Mod` : 'Mod');

    const wfmCard = wfmItem?.i18n?.en?.icon ? (WFM_ASSETS_BASE + wfmItem.i18n.en.icon) : undefined;
    const cardImg = wfcd?.wikiaThumbnail || wfmCard || undefined;
    const img = wfcd?.imageName || texMap.get(m.uniqueName) || wfmCard || undefined;

    mods.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      slug: slug || undefined,
      tradable,
      rarity,
      type: modType,
      img,
      cardImg,
      polarity,
      compat: cleanDeText(mEs?.compatName || m.compatName || wfcd?.compatName || '') || undefined,
      drain: baseDrain,
      max: maxRank,
      stats: stats.length ? stats : undefined,
      drops: drops.length ? drops : undefined,
      acq: specialNote || undefined,
      wiki: wfcd?.wikiaUrl || `https://wiki.warframe.com/w/${encodeURIComponent(nameEn.replace(/ /g, '_'))}`,
    });
  }

  mods.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'Public Export Directo Digital Extremes (ES)',
      updatedAt: new Date(now).toISOString(),
      totalCount: mods.length,
      tradableCount: mods.filter((x) => x.tradable).length,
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
