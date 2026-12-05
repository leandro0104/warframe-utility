// Endpoint oficial de Tiers en tiempo real basado en datos públicos de Digital Extremes:
// 1) WarframeUsageData{YEAR}.json (uso oficial por Rango de Maestría, detectando automáticamente el último año publicado)
// 2) weeklyRivensPC.json (popularidad y precios promedio reales de Rivens de la semana actual, actualizado semanalmente por DE)

const WEEKLY_RIVENS_URL = 'https://www-static.warframe.com/repos/weeklyRivensPC.json';
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hora

let cache = {
  payload: null,
  fetchedAt: 0,
};

function normWeaponKey(name = '') {
  return String(name)
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function stripVariant(name = '') {
  let s = normWeaponKey(name);
  // Quitar prefijos/sufijos comunes de variantes para cruzar con el nombre base del Riven
  s = s
    .replace(/^(mk1|kuva|tenet|coda|prisma|sancti|rakta|secura|synoid|telos|vaykor|mara|dex|carmine)\s+/g, '')
    .replace(/\s+(prime|wraith|vandal|umbra)$/g, '')
    .trim();
  return s;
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
      } else if (v === 'null') {
        v = null;
      } else if (v === 'true') {
        v = true;
      } else if (v === 'false') {
        v = false;
      } else {
        v = Number(v);
      }
      obj[m[1]] = v;
    }
    if (obj.itemType) items.push(obj);
  }
  return items;
}

function rivenTypeToCategory(itemType = '') {
  const t = itemType.toLowerCase();
  if (t.includes('rifle') || t.includes('shotgun')) return 'primary';
  if (t.includes('pistol') || t.includes('kitgun')) return 'secondary';
  if (t.includes('melee') || t.includes('zaw')) return 'melee';
  return null;
}

async function fetchLatestOfficialUsage() {
  const currentYear = new Date().getUTCFullYear();
  const years = [currentYear, currentYear - 1, currentYear - 2];

  for (const y of years) {
    const url = `https://www-static.warframe.com/repos/WarframeUsageData${y}.json`;
    try {
      const r = await fetch(url, {
        headers: {
          'User-Agent': 'warframe-utility/1.0 (official-tiers)',
          'Accept': 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });
      if (r.ok) {
        const data = await r.json();
        if (data && data.ALL) {
          return { year: y, url, data: data.ALL };
        }
      }
    } catch {}
  }
  return null;
}

async function fetchOfficialWeeklyRivens() {
  try {
    const r = await fetch(WEEKLY_RIVENS_URL, {
      headers: {
        'User-Agent': 'warframe-utility/1.0 (official-tiers)',
        'Accept': 'text/plain, application/json',
      },
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) return [];
    const txt = await r.text();
    return parseWeeklyRivens(txt);
  } catch {
    return [];
  }
}

function buildCategoryItems(rawUsageObj, catKey, rivenByKey, rivenTypeFilter) {
  const entries = Object.entries(rawUsageObj || {});

  // 1. Calcular uso oficial MR 30+ (veteranos Steel Path / Endgame) y Global (ALL)
  const items = entries.map(([name, mrs]) => {
    const allVal = Number(mrs?.ALL || 0);
    const highKeys = Object.keys(mrs || {}).filter((k) => k !== 'ALL' && Number(k) >= 30);
    const highAvg = highKeys.length
      ? highKeys.reduce((acc, k) => acc + Number(mrs[k] || 0), 0) / highKeys.length
      : allVal;
    const exactKey = normWeaponKey(name);
    const baseKey = stripVariant(name);
    return {
      name,
      exactKey,
      baseKey,
      mr30: Math.round(highAvg * 10000) / 100, // porcentaje con 2 decimales
      all: Math.round(allVal * 10000) / 100,
      rivenPop: 0,
      rivenAvg: 0,
      rivenMed: 0,
      isNewWeekly: false,
    };
  });

  // 2. Para familias con varias variantes (ej. Burston vs Burston Prime), hallar el uso máximo de la familia
  const maxFamilyUsage = new Map();
  for (const it of items) {
    const prev = maxFamilyUsage.get(it.baseKey) || 0;
    if (it.mr30 > prev) maxFamilyUsage.set(it.baseKey, it.mr30);
  }

  // 3. Cruzar con datos semanales oficiales de Rivens (weeklyRivensPC.json)
  const matchedRivenKeys = new Set();
  if (catKey !== 'warframes') {
    for (const it of items) {
      const riv = rivenByKey.get(it.exactKey) || rivenByKey.get(it.baseKey);
      if (riv && (!rivenTypeFilter || riv.category === catKey)) {
        const famMax = maxFamilyUsage.get(it.baseKey) || 0;
        const isTopVariant = famMax <= 0 || it.mr30 >= famMax * 0.45;
        it.rivenPop = isTopVariant ? riv.pop : Math.round(riv.pop * 0.25 * 10) / 10;
        it.rivenAvg = riv.avg;
        it.rivenMed = riv.med;
        it.rivenTopVariant = isTopVariant;
        matchedRivenKeys.add(riv.key);
      }
    }

    // 4. Incluir armas nuevas/en tendencia semanal que aún no estén en el reporte anual de uso
    for (const riv of rivenByKey.values()) {
      if (riv.category !== catKey) continue;
      if (matchedRivenKeys.has(riv.key)) continue;
      if (riv.pop < 2) continue;
      items.push({
        name: riv.displayName,
        exactKey: riv.key,
        baseKey: riv.key,
        mr30: 0,
        all: 0,
        rivenPop: riv.pop,
        rivenAvg: riv.avg,
        rivenMed: riv.med,
        rivenTopVariant: true,
        isNewWeekly: true,
      });
    }
  }

  // 5. Calcular puntuación combinada normalizada (0–100):
  //    - Warframes: 100% uso oficial Endgame MR 30+ (no tienen Rivens)
  //    - Armas: 68% uso oficial MR 30+ + 32% demanda semanal oficial de Rivens (pop + valor)
  const maxMr30 = Math.max(...items.map((x) => x.mr30), 0.01);
  const maxPop = Math.max(...items.map((x) => x.rivenPop), 1);

  for (const it of items) {
    const usageNorm = Math.pow(it.mr30 / maxMr30, 0.58) * 100;
    if (catKey === 'warframes') {
      it.score = Math.round(usageNorm * 10) / 10;
    } else {
      const popNorm = it.rivenPop > 0 ? Math.pow(it.rivenPop / maxPop, 0.6) * 100 : 0;
      if (it.isNewWeekly) {
        it.score = Math.round(popNorm * 0.78 * 10) / 10;
      } else {
        it.score = Math.round((usageNorm * 0.68 + popNorm * 0.32) * 10) / 10;
      }
    }
    delete it.exactKey;
    delete it.baseKey;
    delete it.rivenTopVariant;
  }

  items.sort((a, b) => b.score - a.score || b.mr30 - a.mr30 || b.rivenPop - a.rivenPop);
  return items;
}

export async function getOfficialTiersPayload(force = false) {
  const now = Date.now();
  if (!force && cache.payload && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return cache.payload;
  }

  const [usageRes, rivensRaw] = await Promise.all([
    fetchLatestOfficialUsage(),
    fetchOfficialWeeklyRivens(),
  ]);

  if (!usageRes && (!rivensRaw || rivensRaw.length === 0)) {
    if (cache.payload) return { ...cache.payload, _cached: true };
    throw new Error('No se pudo conectar con los registros oficiales de Digital Extremes');
  }

  // Agrupar Rivens semanales por arma base
  const rivenByKey = new Map();
  for (const r of rivensRaw) {
    if (!r.compatibility) continue;
    const cat = rivenTypeToCategory(r.itemType);
    if (!cat) continue;
    const key = normWeaponKey(r.compatibility);
    const prev = rivenByKey.get(key);
    const pop = Number(r.pop) || 0;
    const avg = Math.round(Number(r.avg) || 0);
    const med = Math.round(Number(r.median) || 0);

    if (!prev) {
      rivenByKey.set(key, {
        key,
        displayName: r.compatibility,
        category: cat,
        pop,
        avg,
        med,
        rerolled: !!r.rerolled,
      });
    } else {
      // Preferir los promedios de Rivens rolados (reflejan meta real) y el mayor índice de popularidad
      const useThisPrice = r.rerolled && !prev.rerolled;
      rivenByKey.set(key, {
        ...prev,
        pop: Math.max(prev.pop, pop),
        avg: useThisPrice ? avg : (prev.avg || avg),
        med: useThisPrice ? med : (prev.med || med),
        rerolled: prev.rerolled || !!r.rerolled,
      });
    }
  }

  const usageData = usageRes?.data || {};
  const categories = {
    warframes: buildCategoryItems(usageData.Warframe, 'warframes', rivenByKey, false),
    primary: buildCategoryItems(usageData.Primary, 'primary', rivenByKey, true),
    secondary: buildCategoryItems(usageData.Secondary, 'secondary', rivenByKey, true),
    melee: buildCategoryItems(usageData.Melee, 'melee', rivenByKey, true),
  };

  const payload = {
    meta: {
      live: true,
      usageYear: usageRes?.year || null,
      usageUrl: usageRes?.url || null,
      rivensUrl: WEEKLY_RIVENS_URL,
      weeklyRivensCount: rivensRaw.length,
      updatedAt: new Date(now).toISOString(),
      counts: {
        warframes: categories.warframes.length,
        primary: categories.primary.length,
        secondary: categories.secondary.length,
        melee: categories.melee.length,
      },
    },
    categories,
  };

  cache = { payload, fetchedAt: now };
  return payload;
}

export default async function handler(req, res) {
  try {
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getOfficialTiersPayload(force);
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
