// Endpoint en vivo de metadatos y precios oficiales de Rivens:
// 1) Digital Extremes weeklyRivensPC.json (precios reales Sin Rollear vs Rolado: min, median, avg, max, pop)
// 2) warframe.market /v2/riven/weapons (lista y disposiciones oficiales actualizadas)

const WEEKLY_RIVENS_URL = 'https://www-static.warframe.com/repos/weeklyRivensPC.json';
const WFM_RIVEN_WEAPONS_URL = 'https://api.warframe.market/v2/riven/weapons';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function normKey(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/^(mk1|kuva|tenet|coda|prisma|sancti|rakta|secura|synoid|telos|vaykor|mara|dex|carmine)\s+/g, '')
    .replace(/\s+(prime|wraith|vandal|umbra)$/g, '')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function parseWeeklyRivens(rawText) {
  const items = [];
  const blocks = rawText.match(/\{[^{}]+\}/g) || [];
  for (const b of blocks) {
    const obj = {};
    const re = /([a-zA-Z0-9_]+)\s*:\s*('(?:\\'|[^'])*'|"(?:\\"|[^"])*"|null|true|false|-?\d+(?:\.\d+)?)/g;
    let m;
    while ((m = re.exec(b))) {
      let v = m[2];
      if (v.startsWith("'") || v.startsWith('"')) {
        v = v.slice(1, -1).replace(/\\'/g, "'").replace(/\\"/g, '"');
      } else if (v === 'null') v = null;
      else if (v === 'true') v = true;
      else if (v === 'false') v = false;
      else v = Number(v);
      obj[m[1]] = v;
    }
    if (obj.itemType) items.push(obj);
  }
  return items;
}

export async function getRivenMetaPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const headers = { 'User-Agent': 'warframe-utility/1.0 (riven-meta)', Accept: 'application/json' };
  const [resWeekly, resWeapons] = await Promise.allSettled([
    fetch(WEEKLY_RIVENS_URL, { headers: { 'User-Agent': 'warframe-utility/1.0' }, signal: AbortSignal.timeout(10000) }),
    fetch(WFM_RIVEN_WEAPONS_URL, { headers: { ...headers, Language: 'en', Platform: 'pc' }, signal: AbortSignal.timeout(10000) }),
  ]);

  let weeklyRaw = [];
  if (resWeekly.status === 'fulfilled' && resWeekly.value.ok) {
    try { weeklyRaw = parseWeeklyRivens(await resWeekly.value.text()); } catch {}
  }

  let weapons = null;
  if (resWeapons.status === 'fulfilled' && resWeapons.value.ok) {
    try {
      const j = await resWeapons.value.json();
      if (Array.isArray(j?.data) && j.data.length) {
        weapons = j.data.map((w) => ({
          slug: w.slug,
          n: w.i18n?.en?.name || w.slug,
          i: w.i18n?.en?.thumb || '',
          g: w.group,
          rt: w.rivenType,
          dis: Number(w.disposition) || 1.0,
          mr: Number(w.reqMasteryRank) || 0,
        }));
      }
    } catch {}
  }

  if (!weeklyRaw.length && !weapons) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudieron obtener los registros oficiales de Rivens');
  }

  // Agrupar datos semanales de DE por arma base separando Sin Rollear (rerolled:false) y Rolado (rerolled:true)
  const weeklyByKey = {};
  for (const r of weeklyRaw) {
    if (!r.compatibility) continue;
    const k = normKey(r.compatibility);
    if (!k) continue;
    if (!weeklyByKey[k]) {
      weeklyByKey[k] = { name: r.compatibility, itemType: r.itemType, unrolled: null, rerolled: null };
    }
    const stat = {
      min: Math.round(Number(r.min) || 0),
      median: Math.round(Number(r.median) || 0),
      avg: Math.round(Number(r.avg) || 0),
      max: Math.round(Number(r.max) || 0),
      pop: Number(r.pop) || 0,
    };
    if (r.rerolled) weeklyByKey[k].rerolled = stat;
    else weeklyByKey[k].unrolled = stat;
  }

  // Top 15 armas más populares de ESTA SEMANA cruzadas con su slug oficial
  const weaponByNorm = new Map();
  if (weapons) {
    for (const w of weapons) {
      const k = normKey(w.n);
      if (!weaponByNorm.has(k) || w.n.toLowerCase() === k) weaponByNorm.set(k, w);
    }
  }

  const topWeekly = Object.entries(weeklyByKey)
    .map(([k, v]) => {
      const w = weaponByNorm.get(k);
      const pop = Math.max(v.rerolled?.pop || 0, v.unrolled?.pop || 0);
      const avg = v.rerolled?.avg || v.unrolled?.avg || 0;
      return {
        slug: w?.slug || k.replace(/\s+/g, '_'),
        name: w?.n || v.name,
        pop,
        avg,
        median: v.rerolled?.median || v.unrolled?.median || 0,
      };
    })
    .filter((x) => x.pop > 0 && (!weapons || weaponByNorm.has(normKey(x.name))))
    .sort((a, b) => b.pop - a.pop || b.avg - a.avg)
    .slice(0, 15);

  const payload = {
    meta: {
      live: true,
      weeklySource: 'Digital Extremes weeklyRivensPC.json',
      weaponsSource: weapons ? 'warframe.market /v2/riven/weapons' : 'local fallback',
      updatedAt: new Date(now).toISOString(),
      weeklyCount: Object.keys(weeklyByKey).length,
      weaponsCount: weapons ? weapons.length : 0,
    },
    weeklyByKey,
    topWeekly,
    weapons,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getRivenMetaPayload(force);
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
