// Endpoint en vivo para la sección "Conseguir Platino Rápido":
// Consulta estadísticas reales de ventas cerradas de las últimas 48h en warframe.market
// obteniendo precio real en Rango 0, precio real en Rango Máximo (R5/R10) y volumen diario real.

const WFM_V1 = 'https://api.warframe.market/v1/items';
const UA = 'warframe-utility/1.0 (plat-live)';
const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutos por grupo

export const PLAT_LIVE_GROUPS = {
  corrupt: [
    'blind_rage', 'narrow_minded', 'transient_fortitude', 'overextended',
    'fleeting_expertise', 'critical_delay', 'vile_acceleration', 'catalyzing_shields',
  ],
  syndicates: [
    'pilfering_strangledome', 'accumulating_whipclaw', 'despoil',
    'mesas_waltz', 'chromatic_blade', 'shadow_haze', 'eternal_war',
  ],
  galvanized: [
    'galvanized_diffusion', 'galvanized_chamber', 'galvanized_hell',
    'galvanized_aptitude', 'galvanized_shot', 'galvanized_savvy',
  ],
  primed: [
    'archon_continuity', 'archon_stretch', 'archon_intensify', 'archon_vitality',
    'primed_flow', 'primed_continuity', 'primed_target_cracker', 'primed_pistol_gambit',
  ],
  arcanes: [
    'arcane_energize', 'arcane_grace', 'arcane_barrier',
    'melee_influence', 'melee_crescendo', 'melee_duplicate', 'secondary_fortifier',
    'molt_augmented', 'molt_efficiency', 'cascadia_flare',
  ],
  special: [
    'voidrig_set', 'braton_vandal_set', 'lato_vandal_set',
  ],
};

const groupCache = new Map();

async function fetchSlugStats48h(slug) {
  try {
    const r = await fetch(`${WFM_V1}/${encodeURIComponent(slug)}/statistics`, {
      headers: { 'User-Agent': UA, Language: 'en', Platform: 'pc', Accept: 'application/json' },
      signal: AbortSignal.timeout(6500),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const h48 = j?.payload?.statistics_closed?.['48hours'] || [];
    const h90 = j?.payload?.statistics_closed?.['90days'] || [];
    const rows = h48.length ? h48 : h90.slice(-14);
    const divisor = h48.length ? 2 : 7;

    if (!rows.length) return null;

    const byRank = new Map();
    for (const row of rows) {
      const hasRank = row.mod_rank !== undefined && row.mod_rank !== null;
      const rk = hasRank ? Number(row.mod_rank) : -1;
      const vol = Number(row.volume) || 0;
      const med = Number(row.median ?? row.avg_price ?? 0);
      if (!byRank.has(rk)) byRank.set(rk, { vol: 0, weighted: 0, last: med });
      const b = byRank.get(rk);
      b.vol += vol;
      b.weighted += med * vol;
      if (med > 0) b.last = med;
    }

    const avgOf = (b) => (b ? Math.max(1, Math.round(b.vol > 0 ? b.weighted / b.vol : b.last)) : null);
    const dailyVol = (b) => (b ? Math.round((b.vol / divisor) * 10) / 10 : 0);

    // Ítem sin rango (sets como Voidrig, Braton Vandal, Lato Vandal)
    if (byRank.has(-1) && byRank.size === 1) {
      const b = byRank.get(-1);
      return {
        slug,
        r0: avgOf(b),
        r0Vol: dailyVol(b),
        maxRank: null,
        maxPrice: null,
        maxVol: 0,
        totalVol: dailyVol(b),
        live: true,
      };
    }

    const ranks = [...byRank.keys()].filter((k) => k >= 0).sort((a, b) => a - b);
    const r0Key = ranks.includes(0) ? 0 : ranks[0];
    const maxKey = ranks.length > 1 ? ranks[ranks.length - 1] : null;
    const r0Bucket = byRank.get(r0Key);
    const maxBucket = maxKey != null && maxKey > 0 ? byRank.get(maxKey) : null;

    const r0 = avgOf(r0Bucket);
    const maxPrice = maxBucket ? avgOf(maxBucket) : null;
    const r0Vol = dailyVol(r0Bucket);
    const maxVol = dailyVol(maxBucket);
    const totalVol = Math.round((r0Vol + maxVol) * 10) / 10;

    return {
      slug,
      r0,
      r0Vol,
      maxRank: maxKey,
      maxPrice,
      maxVol,
      totalVol,
      live: true,
    };
  } catch {
    return null;
  }
}

async function fetchSlugsInBatches(slugs, concurrency = 3) {
  const results = {};
  for (let i = 0; i < slugs.length; i += concurrency) {
    const slice = slugs.slice(i, i + concurrency);
    const settled = await Promise.all(slice.map((s) => fetchSlugStats48h(s)));
    for (const item of settled) {
      if (item && item.slug) results[item.slug] = item;
    }
    if (i + concurrency < slugs.length) {
      await new Promise((r) => setTimeout(r, 220));
    }
  }
  return results;
}

export async function getPlatLiveGroup(groupName = 'corrupt', force = false) {
  const key = PLAT_LIVE_GROUPS[groupName] ? groupName : 'corrupt';
  const now = Date.now();
  const hit = groupCache.get(key);
  if (!force && hit && (now - hit.fetchedAt) < CACHE_TTL_MS) {
    return hit.payload;
  }

  const slugs = PLAT_LIVE_GROUPS[key];
  const items = await fetchSlugsInBatches(slugs, 3);
  const liveCount = Object.keys(items).length;

  const payload = {
    group: key,
    meta: {
      live: liveCount > 0,
      source: 'warframe.market (ventas cerradas 48h)',
      updatedAt: new Date(now).toISOString(),
      liveCount,
      requestedCount: slugs.length,
    },
    items,
  };

  if (liveCount > 0 || !hit) {
    groupCache.set(key, { payload, fetchedAt: now });
  }
  return groupCache.get(key).payload;
}

export default async function handler(req, res) {
  try {
    const group = String(req.query?.group || 'corrupt').toLowerCase();
    const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
    const payload = await getPlatLiveGroup(group, force);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      force ? 'no-cache, no-store' : 'public, max-age=180, s-maxage=900, stale-while-revalidate=3600'
    );
    return res.status(200).json(payload);
  } catch (e) {
    return res.status(502).json({ error: e.message });
  }
}
