import { $, $$, esc, D, P, img, imgM, imgC, fmt, plat, platBtn, price, chance, rar, slugImg, srcList, modImg, debounce, norm, t } from './util.js';
import { TYPE_ES, translateLocation } from './lang.js';
import { formatCountdown, fetchWorldState, translateStreamTitle, getTwitchDropsSchedule, formatChileDateTime, formatChileTimeRange } from './viewStatus.js?v=28.5';

const relicChip = (r) => `<button class="chip relic ${r.rar?.toLowerCase()}" data-act="relic" data-relic="${esc(r.id)}" title="${esc(r.id)} · ${esc(r.rar)} · ${chance(r.ch)}${r.av ? '' : ' · vaulted'}">${esc(r.id)}<small>${chance(r.ch)}</small></button>`;

function partImg(p, set) {
  return slugImg(p.slug) || (set.img ? imgC(set.img) : '');
}
const setImg = (s) => slugImg(s.slug) || (s.img ? imgC(s.img) : '');

function priceStatus() {
  const { done, total, running } = P.progress;
  if (!total) return '';
  const pct = Math.round((done / total) * 100);
  return running && pct < 100
    ? `<div class="notice">⏳ Cargando precios en vivo de warframe.market… <b>${pct}%</b> (${done}/${total}). Se actualizan solos.<div class="bar"><span style="width:${pct}%"></span></div></div>`
    : '';
}

// ========================= PRIME SETS / PARTES =========================
export function primes(root) {
  const S = { tab: 'sets', type: 'all', vault: 'all', q: '', sort: 'price', limit: 36 };
  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>💎 Partes Prime que más valen</h1>
          <p>Precios y volumen diario sincronizados en vivo desde <b>warframe.market</b> con nombres en español, ducados y reliquias. Toca una reliquia para ver dónde farmearla o toca un precio para abrir vendedores conectados ahora mismo.</p>
        </div>
        <div class="prime-sync-panel" id="prime-sync-panel"></div>
      </div>
    </section>
    <div class="status"></div>
    <div class="prime-kpi-grid" id="prime-kpis"></div>
    <div class="prime-toolbar-v2">
      <div class="prime-toolbar-row">
        <div class="seg" data-k="tab">
          <button data-v="sets" class="on">💎 Sets completos</button>
          <button data-v="parts">🧩 Piezas sueltas</button>
        </div>
        <div class="seg prime-type-seg" data-k="type">
          <button data-v="all" class="on">Todo</button>
          <button data-v="warframe">🛡️ Warframes</button>
          <button data-v="weapon">🔫 Armas</button>
          <button data-v="companion">🐾 Compañeros</button>
          <button data-v="archwing">🪽 Archwing</button>
        </div>
      </div>
      <div class="prime-toolbar-row">
        <select data-k="vault">
          <option value="all">🔒 Vaulted y disponibles</option>
          <option value="vaulted">🔒 Solo Vaulted (más caros)</option>
          <option value="av">✅ Solo Disponibles ahora</option>
        </select>
        <select data-k="sort">
          <option value="price">💰 Mayor precio (Platino)</option>
          <option value="volume">🔥 Más vendidos hoy (Demanda)</option>
          <option value="ducats">🪙 Más ducados</option>
          <option value="ratio">⚖️ Mejor ratio Ducados/Plat</option>
          <option value="spread">📈 Mayor ganancia armando set</option>
        </select>
        <input type="search" data-k="q" placeholder="Buscar en español o inglés (ej. Saryn, Rhino, Cedo, Gauss…)">
      </div>
    </div>
    <div class="results"></div>`;

  const setPrice = (s) => (s.slug ? price(s.slug) : null);
  const setVol = (s) => (s.slug ? (P.prices[s.slug]?.vol || 0) : 0);
  const partVol = (p) => (p.slug ? (P.prices[p.slug]?.vol || 0) : 0);
  const partsSum = (s) => s.parts.reduce((a, p) => a + (price(p.slug) || 0), 0);
  const setDucats = (s) => s.parts.reduce((x, p) => x + (p.d || 0), 0);

  function renderSyncPanel() {
    const panel = $('#prime-sync-panel', root);
    if (!panel) return;
    const m = P.meta;
    let timeTxt = '';
    if (m?.updatedAt) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date(m.updatedAt)) + ' hrs (CL)';
      } catch {}
    }
    const isLive = !!m?.live;
    panel.innerHTML = `
      <div class="prime-sync-badge ${isLive ? 'is-live' : ''}">
        <span class="${isLive ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${isLive ? 'En vivo · warframe.market' : 'Modo caché local'}</b>
          <small>${isLive ? `${fmt(m.liveCount)} ítems Prime · ${timeTxt}` : 'Toca actualizar para sincronizar'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-primes">🔄 Actualizar</button>
    `;
  }

  function renderKpis(list) {
    const kpiBox = $('#prime-kpis', root);
    if (!kpiBox) return;
    const allSets = list.length ? list : D.primes;
    const topSet = allSets.slice().sort((a, b) => (setPrice(b) ?? -1) - (setPrice(a) ?? -1))[0];
    const allParts = [];
    for (const s of allSets) for (const p of s.parts) allParts.push({ s, p, pr: price(p.slug), vol: partVol(p) });
    const topPart = allParts.slice().sort((a, b) => (b.pr ?? -1) - (a.pr ?? -1))[0];
    const hotSet = allSets.slice().sort((a, b) => setVol(b) - setVol(a))[0];
    const bestDuc = allParts
      .filter((x) => x.pr && x.pr > 0 && x.p.d > 0)
      .sort((a, b) => (b.p.d / b.pr) - (a.p.d / a.pr))[0];

    kpiBox.innerHTML = `
      <div class="prime-kpi-card gold">
        <span class="kpi-label">🏆 Set más valioso</span>
        <div class="kpi-main">
          <b>${topSet ? esc(t(topSet.set, topSet.set)) : '—'}</b>
          ${topSet ? platBtn(topSet.slug, setPrice(topSet)) : ''}
        </div>
        <small class="muted">${topSet ? (topSet.vaulted ? '🔒 Vaulted' : '✅ Disponible') : ''}</small>
      </div>
      <div class="prime-kpi-card cyan">
        <span class="kpi-label">💎 Pieza suelta más cara</span>
        <div class="kpi-main">
          <b>${topPart ? esc(t(topPart.p.name, topPart.p.name)) : '—'}</b>
          ${topPart ? platBtn(topPart.p.slug, topPart.pr) : ''}
        </div>
        <small class="muted">${topPart ? esc(t(topPart.s.set, topPart.s.set)) : ''}</small>
      </div>
      <div class="prime-kpi-card fire">
        <span class="kpi-label">🔥 Mayor demanda hoy</span>
        <div class="kpi-main">
          <b>${hotSet ? esc(t(hotSet.set, hotSet.set)) : '—'}</b>
          ${hotSet ? platBtn(hotSet.slug, setPrice(hotSet)) : ''}
        </div>
        <small class="muted">${hotSet && setVol(hotSet) ? `${fmt(setVol(hotSet))} ventas hoy en market` : 'Sincronizando volumen…'}</small>
      </div>
      <div class="prime-kpi-card ok">
        <span class="kpi-label">🪙 Mejor Ducados / Plat</span>
        <div class="kpi-main">
          <b>${bestDuc ? esc(t(bestDuc.p.name, bestDuc.p.name)) : '—'}</b>
          ${bestDuc ? platBtn(bestDuc.p.slug, bestDuc.pr) : ''}
        </div>
        <small class="muted">${bestDuc ? `${bestDuc.p.d} ducados · ${(bestDuc.p.d / bestDuc.pr).toFixed(1)} duc/pl` : '—'}</small>
      </div>
    `;
  }

  function draw() {
    renderSyncPanel();
    $('.status', root).innerHTML = priceStatus();
    const q = norm(S.q);
    let list = D.primes.filter((s) => {
      const matchType = (S.type === 'all' || s.type === S.type);
      if (!matchType) return false;
      if (!q) return true;
      const sEs = norm(t(s.set, s.set));
      const sEn = norm(s.set);
      return sEs.includes(q) || sEn.includes(q) || s.parts.some((p) => {
        const pEs = norm(t(p.name, p.name));
        return pEs.includes(q) || norm(p.name).includes(q);
      });
    });

    if (S.vault === 'vaulted') list = list.filter((s) => s.vaulted);
    if (S.vault === 'av') list = list.filter((s) => !s.vaulted);

    renderKpis(list);
    const res = $('.results', root);

    if (S.tab === 'sets') {
      list.sort((a, b) => {
        if (S.sort === 'ducats') return setDucats(b) - setDucats(a);
        if (S.sort === 'volume') return setVol(b) - setVol(a) || ((setPrice(b) ?? 0) - (setPrice(a) ?? 0));
        if (S.sort === 'ratio') {
          const ra = (setPrice(a) ? setDucats(a) / setPrice(a) : 0);
          const rb = (setPrice(b) ? setDucats(b) / setPrice(b) : 0);
          return rb - ra;
        }
        if (S.sort === 'spread') {
          const sa = (setPrice(a) || 0) - partsSum(a);
          const sb = (setPrice(b) || 0) - partsSum(b);
          return sb - sa;
        }
        return (setPrice(b) ?? partsSum(b)) - (setPrice(a) ?? partsSum(a));
      });
      const shownSets = list.slice(0, S.limit);
      const moreSetsBtn = list.length > S.limit
        ? `<div class="mods-load-more-wrap"><button class="btn ghost" id="btn-primes-more">Mostrar más sets Prime (+36 · quedan ${fmt(list.length - S.limit)})</button></div>`
        : '';
      res.innerHTML = `<div class="prime-summary-line"><span class="muted small">Mostrando <b>${shownSets.length}</b> de <b>${list.length}</b> sets Prime · Toca cualquier precio para abrir las órdenes en vivo de warframe.market</span></div>
        <div class="grid cards prime-grid-v2">${shownSets.map((s, idx) => setCard(s, idx + 1)).join('')}</div>${moreSetsBtn}`;
    } else {
      let parts = [];
      for (const s of list) for (const p of s.parts) parts.push({ s, p, pr: price(p.slug), vol: partVol(p), yvol: P.prices[p.slug]?.yvol || 0 });
      if (q) parts = parts.filter((x) => norm(t(x.p.name, x.p.name)).includes(q) || norm(x.p.name).includes(q) || norm(t(x.s.set, x.s.set)).includes(q));
      const ratio = (x) => (x.pr ? (x.p.d || 0) / x.pr : 0);
      parts.sort((a, b) => {
        if (S.sort === 'ducats') return (b.p.d || 0) - (a.p.d || 0);
        if (S.sort === 'ratio') return ratio(b) - ratio(a);
        if (S.sort === 'volume') return (b.vol - a.vol) || ((b.pr ?? -1) - (a.pr ?? -1));
        return (b.pr ?? -1) - (a.pr ?? -1);
      });
      res.innerHTML = `
        <div class="prime-summary-line"><span class="muted small">Mostrando <b>${Math.min(parts.length, 150)}</b> de <b>${parts.length}</b> piezas Prime sueltas</span></div>
        <div class="prime-table-wrap">
          <table class="tbl big prime-tbl-v2">
            <thead>
              <tr>
                <th>#</th>
                <th></th>
                <th>Pieza (Español)</th>
                <th>Precio vivo</th>
                <th>Demanda hoy</th>
                <th>Ducados</th>
                <th>Reliquias (mejor prob. primero)</th>
              </tr>
            </thead>
            <tbody>
              ${parts.slice(0, 150).map(({ s, p, pr, vol }, idx) => {
                const dRatio = pr && p.d ? (p.d / pr).toFixed(1) : null;
                return `<tr class="${idx < 3 ? 'top-row' : ''}">
                  <td><span class="rank-pill ${idx < 3 ? 'rank-' + (idx + 1) : ''}">#${idx + 1}</span></td>
                  <td>${img(partImg(p, s), 'ti', p.name)}</td>
                  <td>
                    <b>${esc(t(p.name, p.name))}</b>
                    ${s.vaulted ? '<span class="badge vault">🔒 Vaulted</span>' : '<span class="badge ok">Disponible</span>'}
                    <br><small class="muted">${esc(t(s.set, s.set))}</small>
                  </td>
                  <td>${platBtn(p.slug, pr)}</td>
                  <td>${vol > 0 ? `<span class="vol-pill ${vol >= 40 ? 'hot' : ''}">🔥 ${fmt(vol)}/día</span>` : '<span class="muted small">—</span>'}</td>
                  <td>${p.d ? `<span class="duc">${p.d}</span>${dRatio ? `<br><small class="muted">${dRatio} d/p</small>` : ''}` : '—'}</td>
                  <td class="chips">${p.relics.slice(0, 5).map(relicChip).join('')}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>`;
    }
  }

  function setCard(s, rank) {
    const sp = setPrice(s);
    const sum = partsSum(s);
    const vol = setVol(s);
    const duc = setDucats(s);
    const diff = (sp != null && sum > 0) ? (sp - sum) : null;
    const setNameEs = t(s.set, s.set);
    const showEnSub = setNameEs.toLowerCase() !== s.set.toLowerCase();

    return `<article class="card prime prime-v2 ${s.vaulted ? 'is-vaulted' : 'is-available'} ${rank <= 3 ? 'is-top-' + rank : ''}">
      <header class="prime-v2-head">
        <div class="prime-v2-art">
          <span class="prime-rank-badge ${rank <= 3 ? 'rank-' + rank : ''}">#${rank}</span>
          ${img(setImg(s), 'big-img', s.set)}
        </div>
        <div class="prime-v2-title">
          <h3>${esc(setNameEs)}</h3>
          ${showEnSub ? `<small class="muted prime-en-sub">${esc(s.set)}</small>` : ''}
          <div class="meta">
            ${s.vaulted ? '<span class="badge vault">🔒 Vaulted</span>' : '<span class="badge ok">✅ Disponible</span>'}
            <span class="badge type">${esc(TYPE_ES[s.type] || s.type)}</span>
            ${vol > 0 ? `<span class="vol-pill ${vol >= 40 ? 'hot' : ''}" title="Ventas completadas hoy en warframe.market">🔥 ${fmt(vol)} hoy</span>` : ''}
          </div>
        </div>
        <div class="price-col prime-v2-price">
          <small>Precio Set</small>
          ${platBtn(s.slug, sp)}
          ${sum ? `<small class="prime-spread ${diff > 0 ? 'pos' : diff < 0 ? 'neg' : ''}" title="Suma comprando las piezas por separado">Piezas: ${fmt(sum)}p ${diff != null && diff !== 0 ? `(${diff > 0 ? '+' : ''}${diff}p)` : ''}</small>` : ''}
          ${duc ? `<small class="muted">🪙 ${fmt(duc)} duc</small>` : ''}
        </div>
      </header>
      <ul class="parts prime-v2-parts">
        ${s.parts.slice().sort((a, b) => (price(b.slug) ?? -1) - (price(a.slug) ?? -1)).map((p) => {
          const pPr = price(p.slug);
          const pVol = partVol(p);
          return `<li>
            ${img(partImg(p, s), 'pi', p.name)}
            <div class="pn">
              <div class="pn-top">
                <b>${esc(t(p.name, p.name))}</b>
                ${pVol >= 10 ? `<span class="part-vol-mini" title="Ventas hoy">🔥${fmt(pVol)}</span>` : ''}
              </div>
              <div class="chips">${p.relics.slice(0, 4).map(relicChip).join('')}</div>
            </div>
            <div class="pp">${platBtn(p.slug, pPr)}${p.d ? `<span class="duc">${p.d}</span>` : ''}</div>
          </li>`;
        }).join('')}
      </ul>
    </article>`;
  }

  root.addEventListener('input', debounce((e) => { const k = e.target.dataset.k; if (k) { S[k] = e.target.value; S.limit = 36; draw(); } }, 150));
  root.addEventListener('change', (e) => { const k = e.target.dataset.k; if (k && e.target.tagName === 'SELECT') { S[k] = e.target.value; S.limit = 36; draw(); } });
  root.addEventListener('click', async (e) => {
    if (e.target.closest('#btn-primes-more')) {
      S.limit += 36;
      draw();
      return;
    }
    const refBtn = e.target.closest('#btn-refresh-primes');
    if (refBtn && P.reloadPrices) {
      refBtn.disabled = true;
      refBtn.textContent = '⏳ Sincronizando…';
      await P.reloadPrices(true);
      refBtn.disabled = false;
      draw();
      return;
    }
    const b = e.target.closest('.seg button');
    if (!b) return;
    S[b.parentElement.dataset.k] = b.dataset.v;
    S.limit = 36;
    $$('button', b.parentElement).forEach((x) => x.classList.toggle('on', x === b));
    draw();
  });
  draw();
  return draw;
}

// ========================= ARCANOS (OFICIAL EN VIVO) =========================
let liveArcanesCache = null;
let liveArcanesPrices = {};

const ARCANE_SOURCES = [
  { key: 'all', label: '🌐 Todas las fuentes' },
  { key: 'eidolon', label: '🌙 Eidolons (Cetus)' },
  { key: 'steelpath', label: '⚔️ Acólitos (Camino de Acero)' },
  { key: 'zariman', label: '🚀 Zariman (Cavalero)' },
  { key: 'sanctum', label: '👁️ Sanctum Anatomica' },
  { key: 'hollvania', label: '📼 1999 (Höllvania)' },
  { key: 'duviri', label: '🐉 Duviri (Circuito / Cripta)' },
  { key: 'railjack', label: '🛸 Railjack (Próxima)' },
  { key: 'syndicate', label: '🏛️ Sindicatos (Cetus / Fortuna)' },
  { key: 'special', label: '✨ Misiones Especiales (Ascensión / Lua / Tyana…)' },
  { key: 'event', label: '☣️ Eventos' },
];

export function arcanes(root) {
  const S = { q: '', type: 'all', rarity: 'all', source: 'all', sort: 'price', limit: 48 };
  let allArcanes = liveArcanesCache?.arcanes || [];
  let liveMeta = liveArcanesCache?.meta || null;
  let loading = !liveArcanesCache;

  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>🔮 Arcanos (Oficial en Vivo)</h1>
          <p>Catálogo oficial sincronizado desde el <b>Public Export de Warframe</b> con nombres y efectos a Rango Máximo <b>100% en español</b>, guía clara de cómo y dónde conseguir cada uno, drops oficiales y precios en vivo de <b>warframe.market</b>.</p>
        </div>
        <div class="prime-sync-panel" id="arcanes-sync-panel"></div>
      </div>
    </section>
    <div class="status"></div>
    <div class="toolbar">
      <select data-k="source">
        ${ARCANE_SOURCES.map((src) => `<option value="${src.key}">${src.label}</option>`).join('')}
      </select>
      <select data-k="type" id="arcane-type-select"><option value="all">Todos los tipos</option></select>
      <select data-k="rarity">
        <option value="all">Toda rareza</option>
        <option value="Legendary">⭐ Legendario</option>
        <option value="Rare">🟡 Raro</option>
        <option value="Uncommon">🔵 Poco común</option>
        <option value="Common">🟤 Común</option>
      </select>
      <select data-k="sort">
        <option value="price">💰 Mayor precio</option>
        <option value="name">🔤 Alfabético (A–Z)</option>
      </select>
      <input type="search" data-k="q" placeholder="🔍 Buscar por nombre, efecto o lugar (ej. Escultor, Railjack, Cavalero, Duviri…)">
    </div>
    <div class="results"></div>`;

  function populateTypes() {
    const sel = $('#arcane-type-select', root);
    if (!sel) return;
    const prev = S.type;
    const types = [...new Set(allArcanes.map((a) => a.type))].filter(Boolean).sort();
    sel.innerHTML = `<option value="all">Todos los tipos (${types.length})</option>` +
      types.map((tk) => `<option value="${esc(tk)}" ${tk === prev ? 'selected' : ''}>${esc(TYPE_ES[tk] || tk)}</option>`).join('');
  }

  function renderSyncPanel() {
    const panel = $('#arcanes-sync-panel', root);
    if (!panel) return;
    let timeTxt = '';
    if (liveMeta?.updatedAt) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(new Date(liveMeta.updatedAt)) + ' hrs (CL)';
      } catch {}
    }
    const isLive = !!liveMeta?.live;
    panel.innerHTML = `
      <div class="prime-sync-badge ${isLive ? 'is-live' : ''}">
        <span class="${isLive ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loading ? 'Sincronizando arcanos oficiales…' : isLive ? `${fmt(allArcanes.length)} arcanos oficiales en vivo` : `${fmt(allArcanes.length)} arcanos (respaldo)`}</b>
          <small>${isLive ? `Public Export ES · ${timeTxt}` : 'Cargando catálogo oficial'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-arcanes" ${loading ? 'disabled' : ''}>${loading ? '⏳ Cargando…' : '🔄 Actualizar'}</button>
    `;
  }

  async function loadLiveArcanes(force = false) {
    if (!force && liveArcanesCache) {
      allArcanes = liveArcanesCache.arcanes;
      liveMeta = liveArcanesCache.meta;
      loading = false;
      populateTypes();
      draw();
    } else {
      loading = true;
      renderSyncPanel();
      try {
        const r = await fetch('/api/arcanes?v=2' + (force ? '&refresh=1' : ''), { cache: force ? 'no-store' : 'default' });
        if (r.ok) {
          const j = await r.json();
          if (j?.arcanes?.length) {
            liveArcanesCache = j;
            allArcanes = j.arcanes;
            liveMeta = j.meta;
            D.arcanes = j.arcanes;
          }
        }
      } catch {}
      loading = false;
      if (root.isConnected) {
        populateTypes();
        draw();
      }
    }

    // En paralelo sincronizar precios reales 48h de los arcanos top
    if (force || !Object.keys(liveArcanesPrices).length) {
      try {
        const r2 = await fetch('/api/plat-live?group=arcanes' + (force ? '&refresh=1' : ''));
        if (r2.ok) {
          const j2 = await r2.json();
          if (j2?.items) {
            liveArcanesPrices = j2.items;
            for (const [slug, st] of Object.entries(j2.items)) {
              if (st.r0 != null) {
                P.prices[slug] = { ...(P.prices[slug] || {}), s: st.r0, vol: Math.round(st.totalVol || 0), live: true, t: Date.now() };
              }
            }
            if (root.isConnected) draw();
          }
        }
      } catch {}
    }
  }

  function arcaneNameEs(a) {
    return a.es || t(a.name, a.name);
  }

  function draw() {
    renderSyncPanel();
    $('.status', root).innerHTML = priceStatus();
    if (loading && !allArcanes.length) {
      $('.results', root).innerHTML = `<div class="notice">⏳ Sincronizando catálogo oficial de Arcanos en vivo desde Digital Extremes…</div>`;
      return;
    }
    const q = norm(S.q);
    let list = allArcanes.filter((a) => {
      if (S.source !== 'all' && a.sourceKey !== S.source) return false;
      if (S.type !== 'all' && a.type !== S.type) return false;
      if (S.rarity !== 'all' && a.rarity !== S.rarity) return false;
      if (!q) return true;
      const esName = norm(arcaneNameEs(a));
      const eff = norm(a.effect || '');
      const how = norm(a.how || '');
      const src = norm(a.sourceLabel || '');
      return esName.includes(q) || norm(a.name).includes(q) || eff.includes(q) || how.includes(q) || src.includes(q);
    });
    list.sort((a, b) => {
      if (S.sort === 'name') return arcaneNameEs(a).localeCompare(arcaneNameEs(b), 'es');
      const pa = liveArcanesPrices[a.slug]?.maxPrice ?? price(a.slug) ?? -1;
      const pb = liveArcanesPrices[b.slug]?.maxPrice ?? price(b.slug) ?? -1;
      return pb - pa || arcaneNameEs(a).localeCompare(arcaneNameEs(b), 'es');
    });

    const shownArcs = list.slice(0, S.limit);
    const moreArcsBtn = list.length > S.limit
      ? `<div class="mods-load-more-wrap"><button class="btn ghost" id="btn-arcanes-more">Mostrar más arcanos (+48 · quedan ${fmt(list.length - S.limit)})</button></div>`
      : '';

    $('.results', root).innerHTML = `
      <div class="prime-summary-line"><span class="muted small">Mostrando <b>${shownArcs.length}</b> de <b>${fmt(list.length)}</b> arcanos oficiales</span></div>
      <div class="grid cards">${shownArcs.map((a) => {
        const nameEs = arcaneNameEs(a);
        const showEn = nameEs.toLowerCase() !== a.name.toLowerCase();
        const lv = a.slug ? liveArcanesPrices[a.slug] : null;
        const pVal = lv?.r0 ?? price(a.slug);
        const wikiHref = a.wiki || `https://wiki.warframe.com/w/${encodeURIComponent(a.name.replace(/ /g, '_'))}`;
        return `<article class="card arcane">
          <header>
            ${img(slugImg(a.slug) || imgC(a.img), 'big-img', a.name)}
            <div>
              <h3>${esc(nameEs)}</h3>
              ${showEn ? `<small class="muted mod-en-sub">${esc(a.name)}</small>` : ''}
              <div class="meta">
                ${rar(a.rarity)}
                <span class="badge type">${esc(TYPE_ES[a.type] || a.type)}</span>
                ${a.sourceLabel ? `<span class="badge ok">${esc(a.sourceLabel)}</span>` : ''}
                ${lv?.maxPrice ? `<span class="badge gold">★ R${lv.maxRank}: ${fmt(lv.maxPrice)}p</span>` : ''}
                ${lv?.totalVol ? `<span class="vol-pill ${lv.totalVol >= 60 ? 'hot' : ''}">🔥 ${fmt(Math.round(lv.totalVol))}/día</span>` : ''}
                ${a.vosfor ? `<span class="badge" title="Valor al disolver con Loid en Sanctum Anatomica">💠 ${a.vosfor} Vosfor</span>` : ''}
              </div>
            </div>
            <div class="price-col">
              <small>${lv?.r0 ? 'R0 (48h)' : 'Precio'}</small>
              ${a.tradable === false ? '<span class="badge vault">No comerciable</span>' : platBtn(a.slug, pVal)}
            </div>
          </header>
          ${a.effect ? `<p class="effect">${esc(a.effect)}</p>` : ''}
          <div class="arcane-how-box">
            <div class="arcane-how-head">
              <h4>📍 Cómo y dónde conseguirlo</h4>
              <a class="mod-wiki-mini" target="_blank" rel="noopener" href="${esc(wikiHref)}">Wiki Oficial ↗</a>
            </div>
            ${a.how ? `<p class="arcane-how-text">${esc(a.how)}</p>` : ''}
            ${(a.drops || []).length ? `<ul class="srcs">${a.drops.slice(0, 5).map((d) => {
              const label = d.raw ? d.l : translateLocation(d.l);
              return `<li><span class="k">🎯</span><span class="w">${esc(label)}</span>${d.c != null ? `<span class="c">${chance(d.c)}</span>` : ''}</li>`;
            }).join('')}</ul>` : (!a.how ? '<p class="muted small">Sin tabla de drop directa (disponible en sindicatos, eventos o Disolución con Vosfor en Sanctum Anatomica).</p>' : '')}
          </div>
        </article>`;
      }).join('')}</div>${moreArcsBtn}`;
  }

  populateTypes();
  root.addEventListener('input', debounce((e) => { const k = e.target.dataset.k; if (k) { S[k] = e.target.value; S.limit = 48; draw(); } }, 150));
  root.addEventListener('change', (e) => { const k = e.target.dataset.k; if (k && e.target.tagName === 'SELECT') { S[k] = e.target.value; S.limit = 48; draw(); } });
  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-arcanes-more')) {
      S.limit += 48;
      draw();
      return;
    }
    if (e.target.closest('#btn-refresh-arcanes')) loadLiveArcanes(true);
  });
  draw();
  loadLiveArcanes(false);
  return draw;
}

// ========================= MODS (CATÁLOGO OFICIAL EN VIVO) =========================
let liveModsCache = null;

const MOD_TYPE_ES = {
  'Warframe Mod': 'Warframe',
  'Primary Mod': 'Primaria (Rifle/Arco)',
  'Shotgun Mod': 'Escopeta',
  'Secondary Mod': 'Secundaria',
  'Melee Mod': 'Cuerpo a Cuerpo',
  'Stance Mod': 'Postura Melee',
  'Posture Mod': 'Postura Compañero',
  'Companion Mod': 'Compañero / Centinela',
  'Archwing Mod': 'Archwing',
  'Arch-Gun Mod': 'Arch-Cañón',
  'Arch-Melee Mod': 'Arch-Melee',
  'Necramech Mod': 'Necramech',
  'Parazon Mod': 'Parazon',
  'Plexus Mod': 'Plexo / Railjack',
  'Railjack Mod': 'Railjack',
  'K-Drive Mod': 'K-Drive',
  'Mod Set Mod': 'Set de Mods',
  'Peculiar Mod': 'Peculiar',
};

const POLARITY_LABEL = {
  madurai: 'Madurai (V)',
  vazarin: 'Vazarin (D)',
  naramon: 'Naramon (—)',
  zenurik: 'Zenurik (=)',
  unairu: 'Unairu (R)',
  penjaga: 'Penjaga (Y)',
  umbra: 'Umbral (U)',
  aura: 'Aura',
  universal: 'Universal',
};

const RARITY_ORDER = { Legendary: 4, Rare: 3, Uncommon: 2, Common: 1 };

export function mods(root) {
  const S = { q: '', rarity: 'all', type: 'all', trade: 'all', sort: 'price', view: 'grid', limit: 60 };
  let liveMeta = liveModsCache?.meta || null;
  let allMods = liveModsCache?.mods || [];
  let loading = !liveModsCache;

  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>🪙 Catálogo Completo de Mods (Oficial en Vivo)</h1>
          <p>Todos los mods oficiales de Warframe sincronizados en vivo desde el <b>Public Export oficial</b> (incluyendo <b>Fibra Umbral</b>, <b>Sacrificiales</b>, <b>Pies Firmes Prime</b>, Arconte, Galvanizados, Aumentos y Posturas) con imágenes HD, efectos a rango máximo y precios en vivo de <b>warframe.market</b>.</p>
        </div>
        <div class="prime-sync-panel" id="mods-sync-panel"></div>
      </div>
    </section>
    <div class="status"></div>
    <div class="prime-toolbar-v2">
      <div class="prime-toolbar-row">
        <div class="seg" id="modviewseg">
          <button data-v="grid" class="on">🎴 Cuadrícula HD</button>
          <button data-v="table">📋 Tabla</button>
        </div>
        <div class="seg" id="modtradeseg">
          <button data-tr="all" class="on">Todos</button>
          <button data-tr="tradable">💰 Comerciables</button>
          <button data-tr="nontradable">🔒 Umbral / Misión / Login</button>
        </div>
      </div>
      <div class="prime-toolbar-row">
        <select data-k="rarity">
          <option value="all">Toda rareza</option>
          <option value="Legendary">⭐ Legendario (Prime / Umbral)</option>
          <option value="Rare">🟡 Raro</option>
          <option value="Uncommon">🔵 Poco común</option>
          <option value="Common">🟤 Común</option>
        </select>
        <select data-k="type" id="mod-type-select">
          <option value="all">Todo tipo</option>
        </select>
        <select data-k="sort">
          <option value="price">💰 Mayor precio (warframe.market)</option>
          <option value="rarity">⭐ Mayor rareza</option>
          <option value="alpha">🔤 Alfabético (A–Z)</option>
          <option value="rank">⚡ Mayor rango máximo</option>
        </select>
        <input type="search" data-k="q" placeholder="🔍 Buscar mod en español o inglés (ej. Fibra Umbral, Sierra, Rabia Ciega…)">
      </div>
    </div>
    <div class="results"></div>`;

  function populateTypes() {
    const sel = $('#mod-type-select', root);
    if (!sel) return;
    const prev = S.type;
    const types = [...new Set(allMods.map((m) => m.type))].filter(Boolean).sort((a, b) =>
      (MOD_TYPE_ES[a] || a).localeCompare(MOD_TYPE_ES[b] || b, 'es')
    );
    sel.innerHTML = `<option value="all">Todo tipo (${types.length})</option>` +
      types.map((tk) => `<option value="${esc(tk)}" ${tk === prev ? 'selected' : ''}>${esc(MOD_TYPE_ES[tk] || TYPE_ES[tk] || tk)}</option>`).join('');
  }

  function renderSyncPanel() {
    const panel = $('#mods-sync-panel', root);
    if (!panel) return;
    let timeTxt = '';
    if (liveMeta?.updatedAt) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(new Date(liveMeta.updatedAt)) + ' hrs (CL)';
      } catch {}
    }
    const isLive = !!liveMeta?.live;
    panel.innerHTML = `
      <div class="prime-sync-badge ${isLive ? 'is-live' : ''}">
        <span class="${isLive ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loading ? 'Sincronizando mods oficiales…' : isLive ? `${fmt(allMods.length)} mods oficiales en vivo` : `${fmt(allMods.length)} mods (respaldo local)`}</b>
          <small>${isLive ? `Public Export ES · ${timeTxt}` : 'Cargando catálogo completo oficial'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-mods" ${loading ? 'disabled' : ''}>${loading ? '⏳ Cargando…' : '🔄 Actualizar'}</button>
    `;
  }

  async function loadLiveMods(force = false) {
    if (!force && liveModsCache) {
      allMods = liveModsCache.mods;
      liveMeta = liveModsCache.meta;
      loading = false;
      populateTypes();
      draw();
      return;
    }
    loading = true;
    renderSyncPanel();
    try {
      const r = await fetch('/api/mods?v=2' + (force ? '&refresh=1' : ''), { cache: force ? 'no-store' : 'default' });
      if (r.ok) {
        const j = await r.json();
        if (j && Array.isArray(j.mods) && j.mods.length) {
          liveModsCache = j;
          allMods = j.mods;
          liveMeta = j.meta;
          D.mods = j.mods;
        }
      }
    } catch {}
    loading = false;
    if (root.isConnected) {
      populateTypes();
      draw();
    }
  }

  function resolveModImageHtml(m, cls) {
    const localOrMod = modImg(m.name);
    const isLocalHd = localOrMod && localOrMod.startsWith('/img/');
    const wfmCard = slugImg(m.slug);
    const wikiCard = m.cardImg || '';
    const rawArt = imgC(m.img);

    // Prioridad: carta local HD -> carta warframe.market -> carta oficial wiki.warframe.com -> arte base CDN
    const candidates = [
      isLocalHd ? localOrMod : '',
      wfmCard,
      wikiCard,
      rawArt,
      !isLocalHd ? localOrMod : '',
    ].filter((u, idx, arr) => u && arr.indexOf(u) === idx);

    if (!candidates.length) return `<span class="${cls} noimg"></span>`;
    const [primary, fb1, fb2] = candidates;
    let onErr = `this.style.visibility='hidden'`;
    if (fb1 && fb2) {
      onErr = `if(!this.dataset.f1){this.dataset.f1=1;this.src='${esc(fb1)}'}else if(!this.dataset.f2){this.dataset.f2=1;this.src='${esc(fb2)}'}else{this.style.visibility='hidden'}`;
    } else if (fb1) {
      onErr = `if(!this.dataset.f1){this.dataset.f1=1;this.src='${esc(fb1)}'}else{this.style.visibility='hidden'}`;
    }
    return `<img class="${cls}" src="${esc(primary)}" alt="${esc(m.es || m.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="${onErr}">`;
  }

  function renderModDrops(m, maxItems = 2) {
    if (m.acq) {
      return `<p class="mod-acq-note">✨ ${esc(m.acq)}</p>`;
    }
    const drops = m.drops || [];
    if (!drops.length) {
      return `<p class="muted small">${m.tradable === false ? 'Recompensa de aventura, tributo diario o evento.' : 'Jefe, evento, Baro Ki’Teer, Sindicatos o Arbitrajes.'}</p>`;
    }
    // Soportar tanto drops en vivo { l, c } como formato legacy { w, t, c }
    if (drops[0] && drops[0].l !== undefined) {
      return `<ul class="srcs">${drops.slice(0, maxItems).map((d) =>
        `<li><span class="k">🎯</span><span class="w">${esc(translateLocation(d.l))}</span>${d.c != null ? `<span class="c">${chance(d.c)}</span>` : ''}</li>`
      ).join('')}</ul>`;
    }
    return srcList(drops.slice(0, maxItems));
  }

  function getModDisplayName(m) {
    return m.es || t(m.name, m.name);
  }

  function draw() {
    renderSyncPanel();
    $('.status', root).innerHTML = priceStatus();
    if (loading && !allMods.length) {
      $('.results', root).innerHTML = `<div class="notice">⏳ Sincronizando catálogo oficial de Mods en vivo desde Digital Extremes…</div>`;
      return;
    }
    const q = norm(S.q);

    let list = allMods.filter((m) => {
      if (S.rarity !== 'all' && m.rarity !== S.rarity) return false;
      if (S.type !== 'all' && m.type !== S.type) return false;
      if (S.trade === 'tradable' && m.tradable === false) return false;
      if (S.trade === 'nontradable' && m.tradable !== false) return false;
      if (!q) return true;
      const mEs = norm(getModDisplayName(m));
      const mEn = norm(m.name);
      const compat = norm(m.compat || '');
      const statsTxt = m.stats ? norm(m.stats.join(' ')) : '';
      return mEs.includes(q) || mEn.includes(q) || compat.includes(q) || statsTxt.includes(q);
    });

    list.sort((a, b) => {
      if (S.sort === 'alpha') return getModDisplayName(a).localeCompare(getModDisplayName(b), 'es');
      if (S.sort === 'rarity') {
        const rd = (RARITY_ORDER[b.rarity] || 0) - (RARITY_ORDER[a.rarity] || 0);
        return rd || ((price(b.slug) || 0) - (price(a.slug) || 0)) || getModDisplayName(a).localeCompare(getModDisplayName(b), 'es');
      }
      if (S.sort === 'rank') return (b.max || 0) - (a.max || 0) || ((price(b.slug) || 0) - (price(a.slug) || 0));
      // Mayor precio primero; luego legendarios/raros alfabéticamente
      const pa = a.tradable === false ? -1 : (price(a.slug) ?? 0);
      const pb = b.tradable === false ? -1 : (price(b.slug) ?? 0);
      if (pb !== pa) return pb - pa;
      const rd = (RARITY_ORDER[b.rarity] || 0) - (RARITY_ORDER[a.rarity] || 0);
      return rd || getModDisplayName(a).localeCompare(getModDisplayName(b), 'es');
    });

    const res = $('.results', root);
    if (!list.length) {
      res.innerHTML = '<div class="notice">No se encontraron mods que coincidan con la búsqueda o filtros seleccionados.</div>';
      return;
    }

    const shown = list.slice(0, S.limit);
    const hasMore = list.length > S.limit;
    const summaryBar = `<div class="prime-summary-line"><span class="muted small">Mostrando <b>${shown.length}</b> de <b>${fmt(list.length)}</b> mods oficiales${q ? ` para “${esc(S.q)}”` : ''}</span></div>`;
    const loadMoreBtn = hasMore
      ? `<div class="mods-load-more-wrap"><button class="btn ghost" id="btn-mods-more">Mostrar más mods (+60 · quedan ${fmt(list.length - S.limit)})</button></div>`
      : '';

    if (S.view === 'grid') {
      res.innerHTML = summaryBar + `<div class="grid mod-showcase-grid">${shown.map((m, i) => {
        const nameEs = getModDisplayName(m);
        const showEn = nameEs.toLowerCase() !== m.name.toLowerCase();
        const isUmbral = /umbral|sacrificial/i.test(m.name) || m.polarity === 'umbra';
        const drainTxt = m.drain != null ? `⚡ ${m.drain}${m.max ? `–${m.drain + m.max}` : ''} · R${m.max || 0}` : (m.max ? `R${m.max}` : '');
        const polTxt = m.polarity ? (POLARITY_LABEL[m.polarity.toLowerCase()] || m.polarity) : '';
        return `<article class="card mod-card-large ${(m.rarity || '').toLowerCase()} ${isUmbral ? 'is-umbral' : ''}">
          <div class="mod-poster-box">
            ${resolveModImageHtml(m, 'mod-full-img')}
            <span class="mod-rank-badge">#${i + 1}</span>
            ${m.tradable === false ? '<span class="mod-nontrade-flag">🔒 No comerciable</span>' : ''}
          </div>
          <div class="mod-info">
            <h3 title="${esc(nameEs)} (${esc(m.name)})">${esc(nameEs)}</h3>
            ${showEn ? `<small class="muted mod-en-sub">${esc(m.name)}</small>` : ''}
            <div class="meta">
              ${rar(m.rarity)}
              <span class="badge type">${esc(MOD_TYPE_ES[m.type] || TYPE_ES[m.type] || m.type || '')}</span>
              ${m.compat ? `<span class="badge">${esc(m.compat)}</span>` : ''}
            </div>
            ${(drainTxt || polTxt) ? `<div class="mod-tech-row">${drainTxt ? `<span>${esc(drainTxt)}</span>` : ''}${polTxt ? `<span>◈ ${esc(polTxt)}</span>` : ''}</div>` : ''}
            ${m.stats?.length ? `<div class="mod-stats-box">${m.stats.map((st) => `<span>• ${esc(st)}</span>`).join('')}</div>` : ''}
            <div class="price-row">
              ${m.tradable === false
                ? `<span class="badge vault">🔒 Solo obtención en juego</span>`
                : `<span class="price-label">Mercado:</span> ${platBtn(m.slug, price(m.slug))}`
              }
              <a class="mod-wiki-mini" href="${esc(m.wiki || `https://wiki.warframe.com/w/${encodeURIComponent(m.name.replace(/ /g, '_'))}`)}" target="_blank" rel="noopener">Wiki ↗</a>
            </div>
            <div class="mod-drops">
              <b>Cómo conseguirlo:</b>
              ${renderModDrops(m, 2)}
            </div>
          </div>
        </article>`;
      }).join('')}</div>` + loadMoreBtn;
    } else {
      res.innerHTML = summaryBar + `<div class="prime-table-wrap"><table class="tbl big mod-table">
        <thead><tr><th>#</th><th>Mod HD</th><th>Nombre & Efecto (Rango Máx.)</th><th>Tipo / Polaridad</th><th>Mercado</th><th>Cómo conseguirlo</th></tr></thead>
        <tbody>${shown.map((m, i) => {
          const nameEs = getModDisplayName(m);
          const showEn = nameEs.toLowerCase() !== m.name.toLowerCase();
          return `<tr>
            <td class="muted">${i + 1}</td>
            <td class="mod-cell">${resolveModImageHtml(m, 'mod-card-img')}</td>
            <td>
              <b>${esc(nameEs)}</b>${showEn ? ` <small class="muted">(${esc(m.name)})</small>` : ''}<br>
              ${rar(m.rarity)} ${m.max ? `<span class="badge">R${m.max}</span>` : ''}
              ${m.stats?.length ? `<div class="small muted" style="margin-top:4px;">${esc(m.stats.join(' · '))}</div>` : ''}
            </td>
            <td>
              <span class="badge type">${esc(MOD_TYPE_ES[m.type] || TYPE_ES[m.type] || m.type || '')}</span>
              ${m.compat ? `<br><small class="muted">${esc(m.compat)}</small>` : ''}
              ${m.polarity ? `<br><small class="muted">◈ ${esc(POLARITY_LABEL[m.polarity.toLowerCase()] || m.polarity)}</small>` : ''}
            </td>
            <td>${m.tradable === false ? '<span class="badge vault">🔒 No comerciable</span>' : platBtn(m.slug, price(m.slug))}</td>
            <td>${renderModDrops(m, 2)}</td>
          </tr>`;
        }).join('')}</tbody></table></div>` + loadMoreBtn;
    }
  }

  populateTypes();

  root.addEventListener('input', debounce((e) => {
    const k = e.target.dataset.k;
    if (k) { S[k] = e.target.value; S.limit = 60; draw(); }
  }, 150));

  root.addEventListener('change', (e) => {
    const k = e.target.dataset.k;
    if (k && e.target.tagName === 'SELECT') { S[k] = e.target.value; S.limit = 60; draw(); }
  });

  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-refresh-mods')) {
      loadLiveMods(true);
      return;
    }
    if (e.target.closest('#btn-mods-more')) {
      S.limit += 60;
      draw();
      return;
    }
    const b = e.target.closest('#modviewseg button');
    if (b) {
      S.view = b.dataset.v;
      $$('#modviewseg button', root).forEach((x) => x.classList.toggle('on', x === b));
      draw();
      return;
    }
    const tr = e.target.closest('#modtradeseg button');
    if (tr) {
      S.trade = tr.dataset.tr;
      S.limit = 60;
      $$('#modtradeseg button', root).forEach((x) => x.classList.toggle('on', x === tr));
      draw();
    }
  });

  draw();
  loadLiveMods(false);
  return draw;
}

// ========================= HOME =========================
function drawHomeCascade(el, ws) {
  if (!ws || !ws.fissures) return;
  const now = Date.now();
  const activeFissures = (ws.fissures || []).filter((f) => f.expiry && new Date(f.expiry).getTime() > now);
  const isCascade = (f) => /cascade|cascada/i.test(f.missionType || '') || /cascade|cascada/i.test(f.missionTypeKey || '') || /tuvul/i.test(f.node || '');
  const spCascade = activeFissures.find((f) => isCascade(f) && f.isHard);
  const normalCascade = activeFissures.find((f) => isCascade(f) && !f.isHard);

  if (spCascade) {
    el.innerHTML = `
      <a href="#/status" class="featured-mission-card cascade-active" style="text-decoration:none; color:inherit; display:flex;">
        <div class="sb-icon">🔥</div>
        <div class="sb-info">
          <div class="sb-tag-row">
            <span class="badge vault pulse-badge">⚡ ¡ACTIVA AHORA!</span>
            <span class="badge vault">⚔️ CAMINO DE ACERO (STEEL PATH)</span>
            <span class="relic-badge ${spCascade.tier}">${spCascade.tier}</span>
          </div>
          <h2>🌀 Cascada del Vacío: Camino de Acero</h2>
          <p><b>Nodo:</b> ${esc(spCascade.node)} · <b>Facción:</b> ${esc(spCascade.enemy)} · <b>Modo:</b> <span class="badge vault">Camino de Acero (+100 Lvl, +100% Drops)</span></p>
          <p class="small muted">¡El mejor método del juego para quemar reliquias a máxima velocidad, acumular Esencia de Acero y arcanos de Zariman!</p>
        </div>
        <div class="sb-timer-box">
          <span class="small muted">Tiempo restante:</span>
          <span class="countdown-large" data-expiry="${esc(spCascade.expiry)}">${formatCountdown(spCascade.expiry)}</span>
        </div>
      </a>
    `;
  } else if (normalCascade) {
    el.innerHTML = `
      <a href="#/status" class="featured-mission-card cascade-normal" style="text-decoration:none; color:inherit; display:flex;">
        <div class="sb-icon">🌀</div>
        <div class="sb-info">
          <div class="sb-tag-row">
            <span class="badge ok pulse-badge">⚡ ¡ACTIVA AHORA!</span>
            <span class="badge ok">🛡️ MODO NORMAL (ESTÁNDAR)</span>
            <span class="relic-badge ${normalCascade.tier}">${normalCascade.tier}</span>
          </div>
          <h2>🌀 Cascada del Vacío: Modo Normal</h2>
          <p><b>Nodo:</b> ${esc(normalCascade.node)} · <b>Facción:</b> ${esc(normalCascade.enemy)} · <b>Modo:</b> <span class="badge ok">Nivel Estándar (Sin modificadores de Acero)</span></p>
          <p class="small muted">Disponible en modo normal para abrir reliquias ${normalCascade.tier}. La variante de Camino de Acero está actualmente en espera.</p>
        </div>
        <div class="sb-timer-box">
          <span class="small muted">Tiempo restante:</span>
          <span class="countdown-large" data-expiry="${esc(normalCascade.expiry)}">${formatCountdown(normalCascade.expiry)}</span>
        </div>
      </a>
    `;
  } else {
    el.innerHTML = `
      <a href="#/status" class="featured-mission-card cascade-inactive" style="text-decoration:none; color:inherit; display:flex;">
        <div class="sb-icon">⏸️</div>
        <div class="sb-info">
          <div class="sb-tag-row">
            <span class="badge">ESTADO: EN ESPERA</span>
          </div>
          <h3>Cascada del Vacío (Zariman): Inactiva en este momento</h3>
          <p class="small muted">No hay fisura activa de Cascada del Vacío en Zariman en este momento. Toca aquí para ver todas las fisuras en vivo en Estado del Mundo.</p>
        </div>
      </a>
    `;
  }
}

export function drawHomeTwitchDrops(el, ws) {
  if (!el) return;
  const now = Date.now();
  const sched = getTwitchDropsSchedule(ws, now);
  const next = sched.nextStream;
  const following = sched.followingStream;
  const nextCL = formatChileDateTime(next.startIso, now);
  const nextRangeCL = formatChileTimeRange(next.startIso, next.endIso);
  const campaignExpCL = sched.primaryCampaign?.expiry ? formatChileDateTime(sched.primaryCampaign.expiry, now) : null;
  const timerIso = next.isLive ? next.endIso : next.startIso;
  const timerMode = next.isLive ? 'end' : 'start';
  const heading = next.isLive
    ? `🔴 En vivo ahora: ${next.title}`
    : `Próximo directo con Drops: ${next.title}`;

  el.innerHTML = `
    <div class="featured-mission-card twitch-drops-highlight" style="display:flex; margin-bottom:18px;">
      <div class="sb-icon">${next.isLive ? '🔴' : '🟣'}</div>
      <div class="sb-info">
        <div class="sb-tag-row">
          ${next.isLive
            ? '<span class="badge vault pulse-badge" style="background:#dc2626; color:#fff; border-color:#fca5a5;">🔴 ¡EN VIVO AHORA CON TWITCH DROPS!</span>'
            : sched.alerts.length > 0
              ? '<span class="badge vault pulse-badge" style="background:#9146ff; color:#fff; border-color:#c084fc;">🟣 ¡TWITCH DROPS ACTIVOS!</span>'
              : '<span class="badge vault" style="background:#9146ff; color:#fff; border-color:#c084fc;">🟣 PRÓXIMO TWITCH DROP OFICIAL</span>'
          }
          <span class="badge" style="border-color:#a855f7; color:#e9d5ff;">🇨🇱 Hora de Chile</span>
          <span class="badge ${next.confirmed ? 'ok' : ''}" style="${next.confirmed ? '' : 'border-color:#c084fc88; color:#e9d5ff;'}">${next.confirmed ? '✅ Confirmado por Warframe' : '📅 ' + esc(next.sourceLabel)}</span>
        </div>
        <h2>${esc(heading)}</h2>

        <div class="twitch-next-box">
          <div class="twitch-next-row">
            <span class="twitch-next-label">${next.isLive ? '🔴 Transmitiendo hoy:' : '📅 Próxima transmisión en vivo:'}</span>
            <span class="twitch-date-pill">
              ${nextCL.relativeDay ? `<span class="twitch-day-badge">${nextCL.relativeDay}</span>` : ''}
              <b>${esc(nextCL.dateOnly)}</b> · <span class="twitch-hour-strong">${esc(nextRangeCL)}</span>
            </span>
          </div>
          <div class="twitch-next-meta">
            <span>📺 <b>Canal:</b> ${esc(next.channelName)}</span>
            <span>🎁 <b>Recompensa:</b> ${esc(next.reward)}</span>
          </div>
          ${following ? (() => {
            const folCL = formatChileDateTime(following.startIso, now);
            const folRangeCL = formatChileTimeRange(following.startIso, following.endIso);
            return `<div class="twitch-sub-schedule">⏭️ <b>Siguiente directo:</b> ${esc(following.title)} — ${folCL.relativeDay ? `<b>${folCL.relativeDay}</b> · ` : ''}${esc(folCL.dateOnly)} · <b>${esc(folRangeCL)}</b></div>`;
          })() : ''}
          ${campaignExpCL ? `
            <div class="twitch-sub-schedule muted">
              📋 Campaña semanal en curso (<i>${esc(sched.primaryCampaign.translations?.es || translateStreamTitle(sched.primaryCampaign.message))}</i>) vigente hasta el <b>${esc(campaignExpCL.full)}</b>.
            </div>
          ` : ''}
        </div>

        <div class="twitch-btn-group">
          <a href="${esc(next.channelUrl)}" target="_blank" rel="noopener" class="btn-twitch">
            ${next.isLive ? '🔴 Ver Directo Ahora ↗' : '🟣 Abrir Canal en Twitch ↗'}
          </a>
          <a href="#/status?tab=streams" class="btn-twitch-secondary">
            📅 Ver Calendario Completo (Chile) →
          </a>
          ${sched.forumLink ? `
            <a href="${esc(sched.forumLink)}" target="_blank" rel="noopener" class="btn-twitch-secondary">
              📋 Ver Recompensas en el Foro ↗
            </a>
          ` : ''}
          <a href="https://www.warframe.com/twitch/link" target="_blank" rel="noopener" class="btn-twitch-secondary">
            ⚙️ Vincular Cuenta ↗
          </a>
        </div>
      </div>
      <div class="sb-timer-box">
        <span class="small muted">${next.isLive ? 'En vivo · Termina en:' : 'Próximo directo en:'}</span>
        <span class="countdown-large" data-expiry="${esc(timerIso)}" data-mode="${timerMode}">${formatCountdown(timerIso, timerMode)}</span>
        <span class="sb-timer-date">📅 ${esc(nextCL.shortDate)} · ${esc(nextCL.timeStr)} (CL)</span>
        ${campaignExpCL ? `<span class="small muted sb-timer-sub">Campaña hasta: ${esc(campaignExpCL.compact)} CL</span>` : ''}
      </div>
    </div>
  `;
}

export function home(root) {
  const cards = [
    ['#/primes', '💎', 'Partes Prime', 'Nombres en español, reliquias y precios'],
    ['#/status', '⚡', 'Estado en Vivo', 'Fisuras, Baro Ki\'Teer, ciclos y camino de acero'],
    ['#/farm', '📍', 'Dónde farmear', 'Recursos oficiales (Duviri, 1999, Sanctum) y Sectores Oscuros'],
    ['#/duviri', '🐉', 'Mapa de Duviri', 'Mapa interactivo oficial con cuevas, recursos y Espiral en vivo'],
    ['#/plat', '💰', 'Platino Rápido', 'Rutas de farmeo y venta de piezas'],
    ['#/tiers', '🏆', 'Tier lists', 'Rankings oficiales de Digital Extremes (MR 30+ y Rivens)'],
    ['#/arcanes', '🔮', 'Arcanos', 'Efectos en español, dónde conseguirlos y valor en platino'],
    ['#/mods', '🪙', 'Mods valiosos', 'Catálogo oficial de mods con cartas HD y precios'],
    ['#/rivens', '🌀', 'Rivens (Agrietados)', 'Mejores stats, negativos y precios reales del mercado'],
    ['#/warframes', '🛡️', 'Conseguir Warframes', 'Probabilidad de piezas y reliquias'],
    ['#/builds', '🛠️', 'Builds', 'Top configuraciones de Warframe y arma en vivo'],
  ];
  root.innerHTML = `
    <section class="hero"><h1>WARFRAME <span>UTILITY</span></h1><p>Herramienta en español para Tenno: precios en vivo de warframe.market, tablas de drop oficiales, estado del mundo en tiempo real (Fisuras/Baro) y guías de farmeo.</p></section>
    
    <!-- ALERTA DESTACADA DE CASCADA DEL VACÍO EN EL INICIO -->
    <div id="home-cascade-highlight">
      <div class="featured-mission-card cascade-inactive" style="opacity:0.8">
        <div class="sb-icon">🌀</div>
        <div class="sb-info">
          <h3>Consultando estado de Cascada del Vacío en tiempo real…</h3>
          <p class="small muted">Verificando fisuras activas en Zariman y Camino de Acero...</p>
        </div>
      </div>
    </div>

    <!-- ALERTA DESTACADA DE TWITCH DROPS EN EL INICIO -->
    <div id="home-twitch-highlight"></div>

    <div class="status"></div>
    <div class="grid tiles">${cards.map(([h, i, tTitle, d]) => `<a class="tile" href="${h}"><span class="ico">${i}</span><b>${tTitle}</b><small>${d}</small></a>`).join('')}</div>
    <div class="results"></div>`;

  // Mostrar de inmediato el próximo directo programado en Hora de Chile y luego sincronizar con la API
  const initialTwitchBox = $('#home-twitch-highlight', root);
  if (initialTwitchBox) drawHomeTwitchDrops(initialTwitchBox, null);

  let latestHomeWs = null;
  fetchWorldState().then((ws) => {
    latestHomeWs = ws;
    const box = $('#home-cascade-highlight', root);
    if (box && ws) drawHomeCascade(box, ws);
    const twitchBox = $('#home-twitch-highlight', root);
    if (twitchBox && ws) drawHomeTwitchDrops(twitchBox, ws);
  }).catch(() => {});

  const homeTimer = setInterval(() => {
    if (!root.isConnected) { clearInterval(homeTimer); return; }
    let needsTwitchRedraw = false;
    const nowTick = Date.now();
    $$('[data-expiry]', root).forEach((el) => {
      const exp = el.dataset.expiry;
      if (!exp) return;
      const expMs = new Date(exp).getTime();
      if (el.closest('#home-twitch-highlight') && Number.isFinite(expMs) && nowTick >= expMs) {
        needsTwitchRedraw = true;
      }
      el.textContent = formatCountdown(exp, el.dataset.mode || 'end');
    });
    if (needsTwitchRedraw) {
      const twitchBox = $('#home-twitch-highlight', root);
      if (twitchBox) drawHomeTwitchDrops(twitchBox, latestHomeWs);
    }
  }, 1000);

  let homeLivePrices = {};
  let homeLiveSynced = false;

  // Sincronizar precios reales 48h para las tiras de Arcanos y Mods del Inicio
  Promise.all(['arcanes', 'corrupt', 'primed'].map((g) =>
    fetch(`/api/plat-live?group=${g}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  )).then((results) => {
    let any = false;
    for (const res of results) {
      if (!res?.items) continue;
      for (const [slug, st] of Object.entries(res.items)) {
        homeLivePrices[slug] = st;
        if (st.r0 != null) {
          P.prices[slug] = { ...(P.prices[slug] || {}), s: st.r0, vol: Math.round(st.totalVol || 0), live: true, t: Date.now() };
          any = true;
        }
      }
    }
    homeLiveSynced = any;
    if (any && root.isConnected) draw();
  }).catch(() => {});

  function draw() {
    $('.status', root).innerHTML = priceStatus();
    const topSets = (D.primes || []).filter((s) => s.slug && price(s.slug) != null).sort((a, b) => price(b.slug) - price(a.slug)).slice(0, 8);
    const topArc = (D.arcanes || [])
      .filter((a) => a.slug && (homeLivePrices[a.slug]?.maxPrice || price(a.slug) != null))
      .sort((a, b) => (homeLivePrices[b.slug]?.maxPrice ?? price(b.slug) ?? 0) - (homeLivePrices[a.slug]?.maxPrice ?? price(a.slug) ?? 0))
      .slice(0, 8);
    const topMods = (D.mods || [])
      .filter((m) => m.slug && m.tradable !== false && (homeLivePrices[m.slug]?.maxPrice || price(m.slug) != null))
      .sort((a, b) => (homeLivePrices[b.slug]?.maxPrice ?? price(b.slug) ?? 0) - (homeLivePrices[a.slug]?.maxPrice ?? price(a.slug) ?? 0))
      .slice(0, 8);

    const liveTag = (isLive) => isLive ? ' <span class="mini-live-tag">EN VIVO</span>' : '';
    const strip = (title, link, items, isLive = false) => `<section class="strip"><div class="strip-h"><h2>${title}${liveTag(isLive)}</h2><a href="${link}">Ver todo →</a></div><div class="mini-grid">${items.join('') || '<p class="muted">Cargando precios…</p>'}</div></section>`;
    const mini = (src, name, slug) => {
      const lv = homeLivePrices[slug];
      const sub = lv?.maxPrice ? `<small class="muted" style="font-size:.68rem;">R${lv.maxRank}: ${fmt(lv.maxPrice)}p</small>` : '';
      return `<div class="mini-card">${img(src, 'mi', name)}<b>${esc(t(name, name))}</b>${platBtn(slug, price(slug))}${sub}</div>`;
    };
    $('.results', root).innerHTML =
      strip('💎 Sets Prime más caros', '#/primes', topSets.map((s) => mini(setImg(s), s.set, s.slug)), !!P.meta?.live) +
      strip('🔮 Arcanos más cotizados', '#/arcanes', topArc.map((a) => mini(slugImg(a.slug) || imgC(a.img), a.es || a.name, a.slug)), homeLiveSynced) +
      strip('🪙 Mods más caros', '#/mods', topMods.map((m) => mini(slugImg(m.slug) || imgC(m.img), m.es || m.name, m.slug)), homeLiveSynced);
  }
  draw();
  return draw;
}
