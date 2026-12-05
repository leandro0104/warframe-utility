import { pricesSeed } from './prices_seed.js';

const WFINFO_URL = 'https://api.warframestat.us/wfinfo/prices/';
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutos

let cache = {
  prices: null,
  meta: null,
  fetchedAt: 0,
};

function toSlug(name = '') {
  return name
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

async function fetchLivePrices(force = false) {
  const now = Date.now();
  if (!force && cache.prices && (now - cache.fetchedAt) < CACHE_TTL_MS) {
    return { prices: cache.prices, meta: cache.meta };
  }

  // Base: precios semilla (cubre mods, arcanos y respaldo offline)
  const merged = {};
  for (const [k, v] of Object.entries(pricesSeed || {})) {
    merged[k] = { ...v };
  }

  let liveCount = 0;
  let liveOk = false;

  try {
    const r = await fetch(WFINFO_URL, {
      headers: {
        'User-Agent': 'warframe-utility/1.0 (live-prices)',
        'Accept': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
    });

    if (r.ok) {
      const wfList = await r.json();
      if (Array.isArray(wfList) && wfList.length > 0) {
        for (const item of wfList) {
          const avg = Number(item.custom_avg);
          if (!item.name || !Number.isFinite(avg) || avg <= 0) continue;
          const vol = Number(item.today_vol) || 0;
          const yvol = Number(item.yesterday_vol) || 0;
          const slug = toSlug(item.name);

          const applyEntry = (targetSlug) => {
            const prev = merged[targetSlug] || {};
            merged[targetSlug] = {
              ...prev,
              s: Math.max(1, Math.round(avg)),
              avg: Math.round(avg * 10) / 10,
              vol,
              yvol,
              n: Math.max(vol, prev.n || 0),
              t: now,
              live: true,
            };
          };

          applyEntry(slug);
          // Alias para partes de Warframe/Compañeros cuyo slug no termina en _blueprint (ej. saryn_prime_chassis)
          if (slug.endsWith('_blueprint')) {
            const noBp = slug.replace(/_blueprint$/, '');
            if (noBp && (merged[noBp] || /_(chassis|neuroptics|systems|harness|wings|cerebrum|carapace)$/.test(noBp))) {
              applyEntry(noBp);
            }
          }
          liveCount++;
        }
        liveOk = liveCount > 0;
      }
    }
  } catch (e) {
    console.warn('WFInfo live prices fetch failed, using fallback:', e.message);
  }

  const totalCount = Object.keys(merged).length;
  const meta = {
    live: liveOk,
    source: liveOk ? 'warframe.market (WFInfo en vivo)' : 'Caché local de respaldo',
    updatedAt: new Date(now).toISOString(),
    liveCount,
    totalCount,
  };

  if (liveOk || !cache.prices) {
    cache = { prices: merged, meta, fetchedAt: now };
  }

  return { prices: cache.prices, meta: cache.meta };
}

export default async function handler(req, res) {
  const force = req.query?.refresh === '1' || req.query?.refresh === 'true';
  const { prices, meta } = await fetchLivePrices(force);
  const count = Object.keys(prices).length;

  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader(
    'Cache-Control',
    force ? 'no-cache, no-store' : 'public, max-age=60, s-maxage=300, stale-while-revalidate=600'
  );
  return res.status(200).json({
    progress: { done: count, total: count, cycleStart: 0, running: false },
    meta,
    prices,
  });
}
