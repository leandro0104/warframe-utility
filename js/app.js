import { $, D, P } from './util.js';
import './ui.js';
import * as V1 from './views1.js?v=28.5';
import * as V2 from './views2.js?v=28.5';
import { worldStateView, fetchWorldState } from './viewStatus.js?v=28.5';
import { duviriMapView } from './viewDuviri.js?v=28.6';
import { notificationsView, initGlobalSearch, checkBackgroundNotifications } from './tennoTools.js?v=28.5';

// Limpieza de caché de tema previo
try {
  localStorage.removeItem('wf_theme');
  document.documentElement.removeAttribute('data-theme');
} catch (e) {}

const ROUTES = {
  '': V1.home,
  primes: V1.primes,
  status: worldStateView,
  alerts: notificationsView,
  arcanes: V1.arcanes,
  mods: V1.mods,
  tiers: V2.tiers,
  builds: V2.builds,
  farm: V2.farm,
  duviri: duviriMapView,
  plat: V2.platGuide,
  warframes: V2.warframes,
  rivens: V2.rivens,
};
let refresh = null;
const view = $('#view');

async function loadData() {
  // Solo se cargan los auxiliares que ninguna API pública expone directamente
  // (Arcanos, Mods, Warframes, Recursos y Primes se sincronizan en vivo desde /api/*)
  const files = {
    mk: 'market',
    cat: 'catalog',
    relics: 'relics',
    primes: 'primes',
    frames: 'warframes',
    res: 'resources',
    relicfarm: 'relicfarm',
    rivens: 'rivens',
    modimg: 'modimg',
    i18n: 'i18n',
    arbySchedule: 'arbitration_schedule'
  };
  D.arcanes = [];
  D.mods = [];
  await Promise.all(Object.entries(files).map(async ([k, f]) => {
    try {
      D[k] = await (await fetch(`/data/${f}.json`)).json();
    } catch {
      D[k] = {};
    }
  }));
}

async function loadPrices(force = false) {
  try {
    const q = force ? '?refresh=1' : '';
    const j = await (await fetch('/api/prices' + q, { cache: force ? 'no-store' : 'default' })).json();
    if (j.prices && Object.keys(j.prices).length > 0) {
      P.prices = j.prices;
      P.progress = j.progress || P.progress;
      P.meta = j.meta || null;
      return true;
    }
  } catch {}
  try {
    const p = await (await fetch('/data/prices_seed.json')).json();
    P.prices = p;
    P.progress = { done: Object.keys(p).length, total: Object.keys(p).length, running: false };
    P.meta = { live: false, source: 'Respaldo local', updatedAt: null, liveCount: 0, totalCount: Object.keys(p).length };
    return true;
  } catch {}
  return false;
}
P.reloadPrices = async (force = true) => {
  const [ok] = await Promise.all([loadPrices(force), loadLivePrimesCatalog(force)]);
  if (ok && refresh) refresh();
  return ok;
};

// Sincronización en vivo día 0 de Sets Prime, Reliquias, Warframes y Armas nuevas directo de Digital Extremes (/api/primes)
async function loadLivePrimesCatalog(force = false) {
  try {
    const q = force ? '?v=2&refresh=1' : '?v=2';
    const res = await fetch('/api/primes' + q, { cache: force ? 'no-store' : 'default' });
    if (!res.ok) return false;
    const j = await res.json();
    if (!j || !Array.isArray(j.primes)) return false;

    // 1. Fusionar traducciones e iconos de warframe.market
    if (j.i18nExtras) {
      D.i18n = { ...(D.i18n || {}), ...j.i18nExtras };
    }
    if (j.marketExtras) {
      D.mk = { ...(D.mk || {}), ...j.marketExtras };
    }

    // 2. Fusionar reliquias activas nuevas (conservando locaciones de farmeo existentes)
    if (j.relics) {
      D.relics = D.relics || {};
      for (const [relId, relData] of Object.entries(j.relics)) {
        if (!D.relics[relId]) {
          D.relics[relId] = relData;
        } else {
          D.relics[relId] = { ...D.relics[relId], av: true, r: relData.r?.length ? relData.r : D.relics[relId].r };
        }
      }
    }

    // 3. Fusionar Sets Prime nuevos y actualizar estado vaulted/reliquias en vivo
    const existingPrimes = Array.isArray(D.primes) ? D.primes : [];
    const bySet = new Map(existingPrimes.map((p) => [p.set.toLowerCase(), p]));
    let addedPrimes = 0;
    for (const lp of j.primes) {
      const k = lp.set.toLowerCase();
      const prev = bySet.get(k);
      if (!prev) {
        existingPrimes.push(lp);
        bySet.set(k, lp);
        addedPrimes++;
      } else {
        // Actualizar estado vaulted y reliquias con los datos en vivo de hoy
        prev.vaulted = lp.vaulted;
        if (Array.isArray(lp.parts) && lp.parts.length && Array.isArray(prev.parts)) {
          const prevParts = new Map(prev.parts.map((pp) => [pp.slug, pp]));
          for (const lpart of lp.parts) {
            const pp = prevParts.get(lpart.slug);
            if (pp && lpart.relics?.length && (!pp.relics?.length || lpart.relics.some((r) => !pp.relics.some((pr) => pr.id === r.id)))) {
              const seenR = new Set(lpart.relics.map((r) => r.id));
              pp.relics = [...lpart.relics, ...(pp.relics || []).filter((r) => !seenR.has(r.id))].slice(0, 6);
              pp.vaulted = false;
            }
          }
        }
      }
    }
    D.primes = existingPrimes;

    // 4. Fusionar Warframes y Armas nuevas en D.cat (para Builds dinámicas, Rivens y Ctrl+K)
    if (j.catalogExtras) {
      D.cat = D.cat || {};
      const existingLower = new Set(Object.keys(D.cat).map((k) => k.toLowerCase()));
      for (const [name, entry] of Object.entries(j.catalogExtras)) {
        if (!existingLower.has(name.toLowerCase())) {
          D.cat[name] = entry;
          existingLower.add(name.toLowerCase());
        }
      }
    }

    D._livePrimesMeta = j.meta || { live: true, addedPrimes };
    return true;
  } catch {
    return false;
  }
}
window.addEventListener('wf:price-updated', () => {
  if (refresh && !document.activeElement?.matches('input,select')) refresh();
});

function route() {
  const h = (location.hash.replace(/^#\/?/, '') || '').split('/')[0].split('?')[0];
  const fn = ROUTES[h] || ROUTES[''];
  document.querySelectorAll('nav a').forEach((a) => {
    const href = a.getAttribute('href');
    a.classList.toggle('active', href === `#/${h}` || href?.startsWith(`#/${h}?`));
  });
  const el = document.createElement('div');
  view.replaceChildren(el);
  refresh = fn(el) || null;
  scrollTo(0, 0);
}

async function boot() {
  try {
    await Promise.all([loadData(), loadPrices()]);
  } catch (e) {
    view.innerHTML = `<div class="notice">No se pudieron cargar los datos (${e.message}). Ejecuta <code>npm run build-data</code> y reinicia el servidor.</div>`;
    return;
  }
  initGlobalSearch();
  route();
  addEventListener('hashchange', route);

  // Hidratar en vivo día 0 desde DE Public Export (/api/primes + /api/arcanes + /api/mods para Home, Ctrl+K y Builds)
  Promise.allSettled([
    loadLivePrimesCatalog(false),
    fetch('/api/arcanes?v=2').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.arcanes?.length) D.arcanes = j.arcanes; }),
    fetch('/api/mods?v=2').then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.mods?.length) D.mods = j.mods; }),
  ]).then(() => {
    if (refresh && !document.activeElement?.matches('input,select')) refresh();
  });

  // Monitoreo de notificaciones en tiempo real en segundo plano
  fetchWorldState().then(ws => checkBackgroundNotifications(ws)).catch(() => {});
  setInterval(() => {
    fetchWorldState().then(ws => checkBackgroundNotifications(ws)).catch(() => {});
  }, 60000);

  setInterval(async () => {
    if (document.hidden || document.querySelector('.modal-back')) return;
    const before = P.progress.done;
    if (await loadPrices() && refresh && (P.progress.running || P.progress.done !== before) && !document.activeElement?.matches('input,select')) {
      refresh();
    }
  }, 20000);
}
boot();
