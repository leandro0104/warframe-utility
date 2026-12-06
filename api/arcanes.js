// Endpoint en vivo del catálogo oficial completo de Arcanos de Warframe
// Sincronizado desde el Public Export oficial (WFCD / WarframeStat ES)

const ARCANES_ES_URL = 'https://api.warframestat.us/arcanes?language=es';
const ARCANES_EN_URL = 'https://raw.githubusercontent.com/WFCD/warframe-items/master/data/json/Arcanes.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function toSlug(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

function cleanText(str = '') {
  return String(str)
    .replace(/<DT_[A-Z0-9_]+>/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\\n/g, ' · ')
    .replace(/\n+/g, ' · ')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function getLiveArcanesPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/1.0 (official-arcanes)', Accept: 'application/json' };
  const [resEs, resEn] = await Promise.allSettled([
    fetch(ARCANES_ES_URL, { headers, signal: AbortSignal.timeout(10000) }),
    fetch(ARCANES_EN_URL, { headers, signal: AbortSignal.timeout(10000) }),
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
    throw new Error('No se pudo descargar el catálogo oficial de arcanos');
  }

  const esByUnique = new Map();
  const esByName = new Map();
  if (Array.isArray(esList)) {
    for (const item of esList) {
      if (item?.uniqueName) esByUnique.set(item.uniqueName, item);
      if (item?.name) esByName.set(item.name.toLowerCase().trim(), item);
    }
  }

  const seen = new Set();
  const arcanes = [];
  for (const a of primaryList) {
    if (!a || !a.name) continue;
    const key = a.name.toLowerCase().trim();
    if (seen.has(key)) continue;
    seen.add(key);

    const aEs = (a.uniqueName ? esByUnique.get(a.uniqueName) : null) || esByName.get(key) || null;
    const nameEn = a.name;
    const nameEs = (aEs?.name && aEs.name !== nameEn) ? aEs.name : nameEn;
    const tradable = a.tradable !== false;
    const slug = tradable ? toSlug(nameEn) : null;

    const statsSrc = (aEs?.levelStats?.length ? aEs.levelStats : a.levelStats) || [];
    const lastLevel = statsSrc[statsSrc.length - 1];
    const effect = (lastLevel?.stats || []).map(cleanText).filter(Boolean).join(' · ')
      || (aEs?.effect ? cleanText(aEs.effect) : '')
      || cleanText(aEs?.description || a.description || '');

    const rawDrops = (a.drops || []).filter((d) => d && d.location);
    const seenLoc = new Set();
    const drops = [];
    for (const d of rawDrops.sort((x, y) => (Number(y.chance) || 0) - (Number(x.chance) || 0))) {
      const loc = String(d.location).trim();
      if (seenLoc.has(loc)) continue;
      seenLoc.add(loc);
      const ch = Number(d.chance);
      drops.push({
        l: loc,
        c: Number.isFinite(ch) ? (ch > 1 ? Math.round(ch * 100) / 100 : Math.round(ch * 10000) / 100) : null,
      });
      if (drops.length >= 5) break;
    }

    arcanes.push({
      name: nameEn,
      es: nameEs !== nameEn ? nameEs : undefined,
      slug: slug || undefined,
      tradable,
      rarity: a.rarity || 'Rare',
      type: a.type || 'Arcane',
      img: a.imageName || undefined,
      max: Math.max(0, statsSrc.length - 1) || 5,
      effect: effect || undefined,
      drops,
      wiki: a.wikiaUrl || undefined,
    });
  }

  arcanes.sort((a, b) => (a.es || a.name).localeCompare(b.es || b.name, 'es'));

  const payload = {
    meta: {
      live: true,
      source: 'WFCD / Warframe Public Export Oficial (ES)',
      updatedAt: new Date(now).toISOString(),
      totalCount: arcanes.length,
    },
    arcanes,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getLiveArcanesPayload(force);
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
