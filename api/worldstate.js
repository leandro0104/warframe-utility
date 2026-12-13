let lastCachedWorldState = null;

function computeExactDuviriCycle(nowMs = Date.now()) {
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
      const data = await r.json();
      if (!data.duviriCycle?.state || new Date(data.duviriCycle.expiry || 0).getTime() <= Date.now()) {
        data.duviriCycle = computeExactDuviriCycle();
      }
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

