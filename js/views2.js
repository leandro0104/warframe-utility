import { $, $$, esc, D, P, img, imgM, imgC, fmt, plat, platBtn, price, chance, rar, slugImg, srcList, srcLine, modImg, debounce, norm, wikiLink, overframeSearch, t } from './util.js';
import { openModal } from './ui.js';
import { TIERS, TIER_COLORS } from './tiers.js';
import { FRAME_BUILDS, WEAPON_BUILDS } from './builds.js?v=27.4';
import { DARK_SECTOR_SURVIVALS, RESOURCE_GUIDE } from './darksector.js?v=27.6';
import { PLAT_CATEGORIES, PLAT_ROUTES, EXTRA_MODS_LIVE, SPECIAL_PLAT_ITEMS, PRIME_JUNK_RATES, PLAT_TIPS } from './platData.js?v=26.7';
import { renderRivenStrategyView } from './rivenStrategy.js?v=27.3';
import { TYPE_ES, translateNode } from './lang.js';
import { fetchWorldState, formatCountdown } from './viewStatus.js?v=28.5';

const catImg = (name) => (D.cat[name] ? imgC(D.cat[name].img) : '');

// ========================= TIERS (OFICIAL EN VIVO DE + CURADAS) =========================
let officialTiersCache = null;

const OFFICIAL_TIER_COLORS = {
  'S+': 'linear-gradient(135deg,#ff2e63,#e11d48)',
  S: 'linear-gradient(135deg,#ff6b35,#ea580c)',
  A: 'linear-gradient(135deg,#f59e0b,#d97706)',
  B: 'linear-gradient(135deg,#22c55e,#16a34a)',
  C: 'linear-gradient(135deg,#38bdf8,#0284c7)',
};

const TIER_CATS = [
  { key: 'warframes', label: '🛡️ Warframes', official: true },
  { key: 'primary', label: '🔫 Primarias', official: true },
  { key: 'secondary', label: '🔫 Secundarias', official: true },
  { key: 'melee', label: '⚔️ Cuerpo a Cuerpo', official: true },
  { key: 'sentinels', label: '🤖 Centinelas', official: false },
  { key: 'companions', label: '🐾 Compañeros', official: false },
];

export function tiers(root) {
  let cur = 'warframes';
  let mode = 'combined'; // combined | mr30 | all | weekly
  let variantFilter = 'all'; // all | special
  let q = '';
  let liveData = officialTiersCache;
  let loading = !liveData;
  let loadError = null;

  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>🏆 Tier Lists Oficiales de Warframe</h1>
          <p>Rankings sincronizados automáticamente desde los registros oficiales públicos de <b>Digital Extremes</b>: estadísticas oficiales de uso por Rango de Maestría (<b>MR 30+ / Steel Path</b>) combinadas con la <b>demanda semanal oficial de Rivens PC</b> (actualizada cada semana).</p>
        </div>
        <div class="prime-sync-panel" id="tiers-sync-panel"></div>
      </div>
    </section>

    <div class="tiers-controls-v2">
      <div class="seg wrap" id="tier-cat-seg">
        ${TIER_CATS.map((c) => `<button data-k="${c.key}" class="${c.key === cur ? 'on' : ''}">${c.label}${c.official ? ' <span class="mini-live-tag">OFICIAL</span>' : ''}</button>`).join('')}
      </div>
      <div class="tiers-subbar" id="tiers-subbar"></div>
    </div>

    <div class="results"></div>`;

  async function fetchTiers(force = false) {
    if (!force && officialTiersCache) {
      liveData = officialTiersCache;
      loading = false;
      draw();
      return;
    }
    loading = true;
    loadError = null;
    draw();
    try {
      const r = await fetch('/api/tiers' + (force ? '?refresh=1' : ''), { cache: force ? 'no-store' : 'default' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json();
      if (j && j.categories) {
        officialTiersCache = j;
        liveData = j;
      } else {
        throw new Error('Respuesta inválida');
      }
    } catch (e) {
      loadError = e.message;
    } finally {
      loading = false;
      draw();
    }
  }

  function renderSyncPanel() {
    const panel = $('#tiers-sync-panel', root);
    if (!panel) return;
    const m = liveData?.meta;
    let timeTxt = '';
    if (m?.updatedAt) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago',
          day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date(m.updatedAt)) + ' hrs (CL)';
      } catch {}
    }
    panel.innerHTML = `
      <div class="prime-sync-badge ${m?.live ? 'is-live' : ''}">
        <span class="${m?.live ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loading ? 'Consultando Digital Extremes…' : m?.live ? `Oficial DE · Uso ${m.usageYear || ''} + Rivens Semanales` : 'Modo respaldo local'}</b>
          <small>${m?.live ? `Actualizado: ${timeTxt}` : loadError ? 'Sin conexión a DE, mostrando respaldo' : 'Sincronización automática'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-tiers" ${loading ? 'disabled' : ''}>${loading ? '⏳ Cargando…' : '🔄 Actualizar'}</button>
    `;
  }

  function renderSubbar() {
    const bar = $('#tiers-subbar', root);
    if (!bar) return;
    const isOfficialCat = TIER_CATS.find((c) => c.key === cur)?.official;
    if (!isOfficialCat) {
      bar.innerHTML = `
        <div class="tiers-info-pill">ℹ️ Digital Extremes no publica estadísticas oficiales para compañeros; se muestra lista curada por la comunidad.</div>
        <input type="search" id="tier-search" value="${esc(q)}" placeholder="Buscar compañero o centinela…">
      `;
      return;
    }
    const isWeapon = cur !== 'warframes';
    if (!isWeapon && mode === 'weekly') mode = 'combined';
    bar.innerHTML = `
      <div class="seg" id="tier-mode-seg">
        <button data-m="combined" class="${mode === 'combined' ? 'on' : ''}">${isWeapon ? '🔥 Meta Actual (MR30+ + Semanal)' : '🔥 Meta Endgame (MR 30+)'}</button>
        ${isWeapon ? `<button data-m="mr30" class="${mode === 'mr30' ? 'on' : ''}">👑 Uso Veteranos MR 30+</button>` : ''}
        <button data-m="all" class="${mode === 'all' ? 'on' : ''}">🌍 Uso Global (Todos MR)</button>
        ${isWeapon ? `<button data-m="weekly" class="${mode === 'weekly' ? 'on' : ''}">📈 Tendencia Esta Semana (Rivens DE)</button>` : ''}
      </div>
      <select id="tier-variant-filter">
        <option value="all" ${variantFilter === 'all' ? 'selected' : ''}>Todas las versiones</option>
        <option value="special" ${variantFilter === 'special' ? 'selected' : ''}>✨ Solo Prime / Kuva / Tenet / Coda / Umbra</option>
      </select>
      <input type="search" id="tier-search" value="${esc(q)}" placeholder="Buscar en español o inglés (ej. Torid, Saryn, Okina…)">
    `;
  }

  function itemMetricValue(it, activeMode) {
    if (activeMode === 'mr30') return it.mr30 || 0;
    if (activeMode === 'all') return it.all || 0;
    if (activeMode === 'weekly') return (it.rivenPop || 0) * 1000 + (it.rivenAvg || 0);
    return it.score || 0;
  }

  function bucketOfficialItems(sortedList, searching) {
    // Dividir en tiers S+, S, A, B, C según ranking oficial real
    const buckets = { 'S+': [], S: [], A: [], B: [], C: [] };
    sortedList.forEach((it, idx) => {
      const rank = it._rank || (idx + 1);
      if (rank <= 6) buckets['S+'].push(it);
      else if (rank <= 18) buckets.S.push(it);
      else if (rank <= 40) buckets.A.push(it);
      else if (rank <= 70) buckets.B.push(it);
      else if (searching || rank <= 115) buckets.C.push(it);
    });
    return buckets;
  }

  function drawOfficial() {
    const res = $('.results', root);
    const rawList = liveData?.categories?.[cur];
    if (!rawList || rawList.length === 0) {
      if (loading) {
        res.innerHTML = `<div class="notice">⏳ Descargando estadísticas oficiales desde los servidores de Digital Extremes…</div>`;
        return;
      }
      drawCuratedFallback();
      return;
    }

    const isWeapon = cur !== 'warframes';
    const activeMode = (!isWeapon && mode === 'weekly') ? 'combined' : mode;

    // 1. Ordenar el universo completo según el modo oficial elegido para conservar el ranking real (#1, #2, #3...)
    let ranked = rawList.slice();
    if (activeMode === 'weekly') {
      ranked = ranked.filter((x) => (x.rivenPop || 0) > 0);
    }
    ranked.sort((a, b) => itemMetricValue(b, activeMode) - itemMetricValue(a, activeMode));
    ranked = ranked.map((x, idx) => ({ ...x, _rank: idx + 1 }));

    // 2. Aplicar filtros de variante y búsqueda conservando el rango oficial real
    const qn = norm(q);
    let filtered = ranked;
    if (variantFilter === 'special') {
      filtered = filtered.filter((x) => /\b(prime|kuva|tenet|coda|umbra|vandal|wraith|prisma|sancti|rakta|secura|synoid|telos|vaykor)\b/i.test(x.name));
    }
    if (qn) {
      filtered = filtered.filter((x) => norm(t(x.name, x.name)).includes(qn) || norm(x.name).includes(qn));
    }

    const top3 = filtered.slice(0, 3);
    const buckets = bucketOfficialItems(filtered, !!qn);
    const modeDesc = {
      combined: isWeapon
        ? `Ranking oficial automático combinando <b>Uso de Veteranos MR 30+ (DE ${liveData.meta.usageYear})</b> + <b>Demanda Semanal Oficial de Rivens PC</b> (actualizado cada semana).`
        : `Ranking oficial automático basado en el <b>% de uso real en jugadores MR 30+ / Legendarios</b> publicado por Digital Extremes (${liveData.meta.usageYear}).`,
      mr30: `Ordenado estrictamente por el <b>% de uso oficial en jugadores Veteranos (Rango de Maestría 30 a Legendario)</b> — refleja el meta real de Camino de Acero / Endgame.`,
      all: `Ordenado por el <b>% de uso oficial global</b> sumando todos los Rangos de Maestría en Warframe.`,
      weekly: `Ordenado estrictamente por la <b>popularidad y volumen real de intercambio de Rivens esta semana</b> según el archivo oficial semanal de Digital Extremes (<code>weeklyRivensPC.json</code>).`,
    }[activeMode];

    const renderItemCard = (it) => {
      const nameEs = t(it.name, it.name);
      const primaryStat = activeMode === 'all'
        ? `${it.all.toFixed(2)}% global`
        : activeMode === 'weekly'
          ? `🔥 Pop ${it.rivenPop}`
          : it.mr30 > 0
            ? `${it.mr30.toFixed(2)}% MR30+`
            : '🆕 Semanal';
      const secondaryStat = isWeapon && it.rivenPop > 0
        ? (activeMode === 'weekly'
          ? (it.rivenAvg ? `~${fmt(it.rivenAvg)}p avg` : `${it.mr30.toFixed(1)}% uso`)
          : `🔥 Pop ${it.rivenPop}${it.rivenAvg ? ` · ${fmt(it.rivenAvg)}p` : ''}`)
        : (!isWeapon ? `${it.all.toFixed(2)}% global` : '');

      return `<a class="titem titem-v2 ${it.isNewWeekly ? 'is-new-weekly' : ''}" href="${esc(wikiLink(it.name))}" target="_blank" rel="noopener" title="${esc(nameEs)} (${esc(it.name)}) · #${it._rank} oficial · MR30+: ${it.mr30}% · Global: ${it.all}%${it.rivenPop ? ` · Riven semanal Pop: ${it.rivenPop} (avg ${it.rivenAvg}p)` : ''}">
        <span class="titem-rank">#${it._rank}</span>
        ${img(catImg(it.name), 'tier-img', it.name)}
        <span class="titem-name">${esc(nameEs)}</span>
        <span class="titem-stat">${esc(primaryStat)}</span>
        ${secondaryStat ? `<span class="titem-substat">${esc(secondaryStat)}</span>` : ''}
      </a>`;
    };

    const medals = ['🥇', '🥈', '🥉'];
    res.innerHTML = `
      <p class="muted small" style="margin:6px 0 12px 0;">${modeDesc} · Mostrando <b>${filtered.length}</b> de <b>${ranked.length}</b> registros oficiales.</p>

      ${!qn && top3.length > 0 ? `
        <div class="tier-podium">
          ${top3.map((it, idx) => {
            const nameEs = t(it.name, it.name);
            return `<a class="podium-card podium-${idx + 1}" href="${esc(wikiLink(it.name))}" target="_blank" rel="noopener">
              <div class="podium-medal">${medals[idx]} <span>TOP #${it._rank}</span></div>
              <div class="podium-body">
                ${img(catImg(it.name), 'podium-img', it.name)}
                <div class="podium-info">
                  <b>${esc(nameEs)}</b>
                  <div class="podium-metrics">
                    ${it.mr30 > 0 ? `<span class="badge ok">👑 ${it.mr30.toFixed(2)}% MR30+</span>` : ''}
                    ${it.all > 0 ? `<span class="badge">🌍 ${it.all.toFixed(2)}% Global</span>` : ''}
                    ${isWeapon && it.rivenPop > 0 ? `<span class="badge gold">🔥 Riven Pop ${it.rivenPop}${it.rivenAvg ? ` · ~${fmt(it.rivenAvg)}p` : ''}</span>` : ''}
                  </div>
                </div>
              </div>
            </a>`;
          }).join('')}
        </div>
      ` : ''}

      <div class="tierlist tierlist-v2">
        ${Object.entries(buckets).filter(([, list]) => list.length > 0).map(([tierLetter, list]) => `
          <div class="tier-row tier-row-v2">
            <div class="tier-label" style="background:${OFFICIAL_TIER_COLORS[tierLetter]}">
              <span>${tierLetter}</span>
              <small>${list.length}</small>
            </div>
            <div class="tier-items">${list.map(renderItemCard).join('')}</div>
          </div>
        `).join('') || '<div class="notice">No se encontraron ítems con ese filtro.</div>'}
      </div>

      <div class="tiers-footnote muted small">
        📡 Fuentes oficiales sincronizadas automáticamente:
        ${liveData.meta.usageUrl ? `<a href="${esc(liveData.meta.usageUrl)}" target="_blank" rel="noopener">Digital Extremes Usage Data ${liveData.meta.usageYear} ↗</a>` : 'DE Usage Data'} ·
        <a href="${esc(liveData.meta.rivensUrl)}" target="_blank" rel="noopener">Digital Extremes Weekly Rivens PC (actualización semanal) ↗</a>
      </div>
    `;
  }

  function drawCuratedFallback() {
    const g = TIERS[cur];
    if (!g) return;
    const qn = norm(q);
    $('.results', root).innerHTML = `
      <p class="muted">${esc(g.note)}</p>
      <div class="tierlist">
        ${Object.entries(g.tiers).map(([tierLetter, list]) => {
          const items = qn ? list.filter((n) => norm(t(n, n)).includes(qn) || norm(n).includes(qn)) : list;
          if (!items.length) return '';
          return `<div class="tier-row">
            <div class="tier-label" style="background:${TIER_COLORS[tierLetter]}">${tierLetter}</div>
            <div class="tier-items">${items.map((name) => {
              const nameEs = t(name, name);
              return `<a class="titem" href="${esc(wikiLink(name))}" target="_blank" rel="noopener" title="${esc(nameEs)} (${esc(name)})">${img(catImg(name), 'tier-img', name)}<span>${esc(nameEs)}</span></a>`;
            }).join('')}</div>
          </div>`;
        }).join('')}
      </div>`;
  }

  function draw() {
    renderSyncPanel();
    renderSubbar();
    const isOfficialCat = TIER_CATS.find((c) => c.key === cur)?.official;
    if (isOfficialCat) drawOfficial();
    else drawCuratedFallback();
  }

  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-refresh-tiers')) {
      fetchTiers(true);
      return;
    }
    const cb = e.target.closest('#tier-cat-seg button');
    if (cb) {
      cur = cb.dataset.k;
      $$('#tier-cat-seg button', root).forEach((x) => x.classList.toggle('on', x === cb));
      draw();
      return;
    }
    const mb = e.target.closest('#tier-mode-seg button');
    if (mb) {
      mode = mb.dataset.m;
      draw();
      return;
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'tier-variant-filter') {
      variantFilter = e.target.value;
      draw();
    }
  });

  root.addEventListener('input', debounce((e) => {
    if (e.target.id === 'tier-search') {
      q = e.target.value;
      const isOfficialCat = TIER_CATS.find((c) => c.key === cur)?.official;
      if (isOfficialCat) drawOfficial();
      else drawCuratedFallback();
    }
  }, 140));

  draw();
  fetchTiers(false);
}

// ========================= BUILDS (ARSENAL OFICIAL EN VIVO + TIERS DE) =========================
let buildsLiveModsMap = null;
let buildsLiveModsMeta = null;
let buildsHydratePromise = null;

const POLARITY_GLYPHS = {
  madurai: { sym: 'V', label: 'Madurai (V)' },
  vazarin: { sym: 'D', label: 'Vazarin (D)' },
  naramon: { sym: '—', label: 'Naramon (—)' },
  zenurik: { sym: '=', label: 'Zenurik (=)' },
  unairu: { sym: 'R', label: 'Unairu (R)' },
  penjaga: { sym: 'Y', label: 'Penjaga (Y)' },
  umbra: { sym: 'U', label: 'Umbra (U)' },
  universal: { sym: 'O', label: 'Universal (O)' },
};

function hydrateBuildsLiveData() {
  if (buildsLiveModsMap && officialTiersCache) return Promise.resolve();
  if (buildsHydratePromise) return buildsHydratePromise;
  const tasks = [];
  if (!buildsLiveModsMap) {
    tasks.push(
      fetch('/api/mods?v=2')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j && Array.isArray(j.mods)) {
            const map = new Map();
            for (const m of j.mods) {
              if (m?.name) map.set(m.name.toLowerCase(), m);
            }
            buildsLiveModsMap = map;
            buildsLiveModsMeta = j.meta || { live: true, count: j.mods.length };
            if (!D.mods?.length) D.mods = j.mods;
          }
        })
        .catch(() => {})
    );
  }
  if (!D.arcanes?.length) {
    tasks.push(
      fetch('/api/arcanes?v=2')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (j?.arcanes?.length) D.arcanes = j.arcanes; })
        .catch(() => {})
    );
  }
  if (!officialTiersCache) {
    tasks.push(
      fetch('/api/tiers')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j && j.categories) officialTiersCache = j;
        })
        .catch(() => {})
    );
  }
  buildsHydratePromise = Promise.all(tasks).finally(() => {
    buildsHydratePromise = null;
  });
  return buildsHydratePromise;
}

const officialRankIndexCache = new WeakMap();

function getOfficialRankIndex(tiersData) {
  if (!tiersData?.categories) return null;
  if (officialRankIndexCache.has(tiersData)) return officialRankIndexCache.get(tiersData);
  const idx = { warframes: new Map(), primary: new Map(), secondary: new Map(), melee: new Map() };
  for (const catKey of ['warframes', 'primary', 'secondary', 'melee']) {
    const raw = tiersData.categories[catKey];
    if (!Array.isArray(raw)) continue;
    const sorted = raw.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    sorted.forEach((it, i) => {
      const rank = i + 1;
      const tier = rank <= 6 ? 'S+' : rank <= 18 ? 'S' : rank <= 40 ? 'A' : rank <= 70 ? 'B' : 'C';
      idx[catKey].set(it.name.toLowerCase(), {
        rank,
        tier,
        mr30: it.mr30 || 0,
        all: it.all || 0,
        rivenPop: it.rivenPop || 0,
        rivenAvg: it.rivenAvg || 0,
        score: it.score || 0,
        matchedName: it.name,
      });
    });
  }
  officialRankIndexCache.set(tiersData, idx);
  return idx;
}

function getOfficialMetaForBuild(name, slot) {
  const idx = getOfficialRankIndex(officialTiersCache);
  if (!idx) return null;
  const catKey = !slot ? 'warframes' : slot === 'Primary' ? 'primary' : slot === 'Secondary' ? 'secondary' : slot === 'Melee' ? 'melee' : null;
  if (!catKey || !idx[catKey]) return null;
  const map = idx[catKey];
  const low = name.toLowerCase();
  if (!slot) {
    // Para Warframes, comparar versión Prime, Umbra y base y tomar el mejor ranking oficial
    const candidates = [map.get(low + ' prime'), map.get(low + ' umbra'), map.get(low)].filter(Boolean);
    if (!candidates.length) return null;
    candidates.sort((a, b) => a.rank - b.rank);
    return candidates[0];
  }
  return map.get(low) || map.get(low.replace(/ prime$/i, '')) || null;
}

function lookupModInfo(name) {
  const low = String(name || '').toLowerCase();
  const liveMod = buildsLiveModsMap?.get(low) || null;
  const staticMod = (D.mods || []).find((x) => x.name.toLowerCase() === low) || null;
  const imgRec = D.modimg ? D.modimg[low] : null;
  return { liveMod, staticMod, imgRec, modData: liveMod || staticMod };
}

function lookupArcaneInfo(name) {
  const low = String(name || '').toLowerCase();
  return (D.arcanes || []).find((x) => x.name.toLowerCase() === low) || null;
}

function calcBuildCost(buildObj, slot) {
  const isWeapon = Boolean(slot);
  const modNames = [];
  if (slot === 'Melee') {
    if (buildObj.stance) modNames.push(buildObj.stance);
    if (buildObj.exilus) modNames.push(buildObj.exilus);
  } else if (isWeapon) {
    if (buildObj.exilus) modNames.push(buildObj.exilus);
  } else {
    if (buildObj.aura) modNames.push(buildObj.aura);
    if (buildObj.exilus) modNames.push(buildObj.exilus);
  }
  for (const m of (buildObj.mods || []).slice(0, 8)) {
    if (m) modNames.push(m);
  }

  let total = 0;
  let pricedCount = 0;
  const seen = new Set();

  for (const mn of modNames) {
    const key = mn.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const { imgRec, modData } = lookupModInfo(mn);
    const slug = imgRec?.s || modData?.slug || null;
    const p = slug ? price(slug) : null;
    if (p != null && p > 0) {
      total += p;
      pricedCount++;
    }
  }

  const maxArcanes = isWeapon ? 1 : 2;
  for (const an of (buildObj.arcanes || []).slice(0, maxArcanes)) {
    if (!an) continue;
    const arc = lookupArcaneInfo(an);
    const p = arc?.slug ? price(arc.slug) : null;
    if (p != null && p > 0) {
      total += p;
      pricedCount++;
    }
  }

  return { total: Math.round(total), pricedCount };
}

function wfModSlot(name, slotType = 'normal', isAura = false, isExilus = false) {
  if (!name) {
    return `<div class="wf-mod-slot empty">
      <div class="wf-slot-top-bar">
        <span class="wf-slot-type-badge">${isAura ? '⚡ AURA' : slotType === 'tennokai' ? '◈ TENNOKAI' : isExilus ? '◈ EXILUS' : 'MOD'}</span>
      </div>
      <div class="wf-mod-img-wrap empty">
        <span class="muted small">Vacío</span>
      </div>
    </div>`;
  }
  const { imgRec: m, modData } = lookupModInfo(name);
  const nameEs = modData?.es || t(name, name);

  // Prioridad de imagen HD: carta local verificada -> carta oficial HD de wiki.warframe.com -> CDN WFCD
  const localOrLegacy = modImg(name);
  const wikiCard = modData?.cardImg || '';
  const cdnImg = modData?.img ? imgC(modData.img) : '';
  const primaryImg = localOrLegacy || wikiCard || cdnImg;
  const fallbackImg = primaryImg === localOrLegacy ? (wikiCard || cdnImg) : (primaryImg === wikiCard ? cdnImg : '');

  const modSlug = m?.s || modData?.slug || null;
  const itemPrice = modSlug ? price(modSlug) : null;

  // Determinar Rareza y Tipo de Marco
  const isArchon = /archon/i.test(name);
  const isPrime = /primed/i.test(name);
  const isUmbral = /umbral|sacrificial/i.test(name);
  const isGalv = /galvanized/i.test(name);
  let rarity = (m?.r || modData?.rarity || 'rare').toLowerCase();

  let frameClass = rarity;
  if (isArchon) frameClass = 'archon';
  else if (isPrime) frameClass = 'prime';
  else if (isUmbral) frameClass = 'umbral';
  else if (isAura) frameClass = 'aura';

  const maxRank = Number.isFinite(modData?.max)
    ? modData.max
    : (isPrime || isUmbral || isArchon || isGalv || /blind rage|narrow minded|transient fortitude|overextended/i.test(name) ? 10 : 5);

  const isBonusCapacity = isAura || slotType === 'stance';

  // Costo de Drenaje REAL calculado desde Public Export oficial (con polaridad coincidente)
  let drain = 7;
  if (Number.isFinite(modData?.drain)) {
    const baseAbs = Math.abs(modData.drain);
    if (isBonusCapacity) {
      drain = (baseAbs + maxRank) * 2;
    } else {
      drain = Math.ceil((baseAbs + maxRank) / 2);
    }
  } else if (isAura) {
    drain = 14;
  } else if (slotType === 'stance') {
    drain = 10;
  } else if (isPrime || isUmbral || isArchon || /blind rage|transient fortitude|narrow minded/i.test(name)) {
    drain = 8;
  } else if (/ampliado|overextended|streamline/i.test(name)) {
    drain = 6;
  } else if (/catalyzing|catalizador|whipclaw|látigo|strangledome|domo|equilibrio|equilibrium/i.test(name)) {
    drain = 9;
  }

  // Polaridad oficial
  const polKey = String(modData?.polarity || '').toLowerCase();
  const pol = POLARITY_GLYPHS[polKey] || { sym: '=', label: 'Polaridad coincidente' };

  // Ícono de ranura superior
  let slotLabel = 'MOD';
  if (isAura) slotLabel = '⚡ AURA';
  else if (slotType === 'tennokai') slotLabel = '◈ TENNOKAI';
  else if (isExilus) slotLabel = '◈ EXILUS';
  else if (slotType === 'stance') slotLabel = '⚔️ POSTURA';
  else if (slotType === 'precept') slotLabel = '🐾 PRECEPTO';

  // Puntos de rango iluminados
  const dotsHtml = maxRank > 0
    ? `<div class="wf-slot-rank-dots">${Array(Math.min(maxRank, 10)).fill('<span>•</span>').join('')}</div>`
    : '';

  const drainBadge = isBonusCapacity ? `+${drain} ${pol.sym}` : `${drain} ${pol.sym}`;
  const statsTip = Array.isArray(modData?.stats) && modData.stats.length
    ? `\n${modData.stats.join(' · ')}`
    : '';
  const drainTitle = isBonusCapacity
    ? `Bonificación de capacidad (+${drain}) · ${pol.label}`
    : `Drenaje con polaridad (${drain}) · ${pol.label}`;

  const imgHtml = primaryImg
    ? `<img class="wf-slot-mod-img" src="${esc(primaryImg)}" alt="${esc(name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer" ${fallbackImg ? `data-fb="${esc(fallbackImg)}" onerror="if(this.dataset.fb){const u=this.dataset.fb;this.dataset.fb='';this.src=u;}else{this.classList.add('ph');}"` : `onerror="this.classList.add('ph')"`}>`
    : `<span class="ph wf-slot-mod-img" aria-hidden="true"></span>`;

  return `
    <div class="wf-mod-slot ${frameClass} ${isExilus ? 'is-exilus' : ''}" title="${esc(nameEs)} (${esc(name)})${esc(statsTip)}">
      <div class="wf-slot-top-bar">
        <span class="wf-slot-type-badge ${isAura ? 'aura' : isExilus ? 'exilus' : ''}">${slotLabel}</span>
        <span class="wf-slot-drain matched" title="${esc(drainTitle)}">${esc(drainBadge)}</span>
      </div>

      <!-- El MOD visible en todo su esplendor (carta completa en alta resolución) -->
      <div class="wf-mod-img-wrap">
        ${imgHtml}
      </div>

      <div class="wf-slot-bottom-info">
        <span class="wf-slot-name">${esc(nameEs)}</span>
        ${dotsHtml}
        ${itemPrice != null ? `<span class="wf-slot-price">${fmt(itemPrice)}p</span>` : ''}
      </div>
    </div>
  `;
}

function wfArcaneSlot(name) {
  if (!name) return `<div class="wf-arcane-slot empty"><div class="arcane-glyph-pedestal empty"></div><span class="arcane-label-name">Sin arcano</span></div>`;
  const nameEs = t(name, name);
  const arcData = lookupArcaneInfo(name);
  const imgSrc = slugImg(arcData?.slug) || imgC(arcData?.img) || modImg(name);
  const itemPrice = arcData?.slug ? price(arcData.slug) : null;
  const effTip = arcData?.eff ? `\n${arcData.eff}` : '';

  return `
    <div class="wf-arcane-slot" title="${esc(nameEs)} (${esc(name)})${esc(effTip)}">
      <div class="arcane-glyph-pedestal">
        <div class="arcane-glyph-inner">
          ${imgSrc ? `<img class="arcane-ico-img" src="${esc(imgSrc)}" alt="${esc(name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : '<span class="arcane-default-icon">🔮</span>'}
        </div>
      </div>
      <span class="arcane-label-name">${esc(nameEs)}</span>
      <div class="arcane-rank-diamonds" title="Rango 5 (Máximo)">
        <span>◆</span><span>◆</span><span>◆</span><span>◆</span><span>◆</span>
      </div>
      ${itemPrice != null ? `<span class="arcane-slot-price">${fmt(itemPrice)}p</span>` : ''}
    </div>
  `;
}

function renderArcanesColumn(arcanes, isWeapon, emptyText = 'Arma / Bestia sin ranuras de Arcano') {
  const list = Array.isArray(arcanes) ? arcanes.filter(Boolean) : [];
  if (!list.length) {
    return `
      <div class="wf-arcanes-column is-empty">
        <span class="wf-arcanes-header-label">SIN ARCANOS</span>
        <div class="wf-arcane-empty-slot"><span class="muted small">${esc(emptyText)}</span></div>
      </div>`;
  }
  if (isWeapon) {
    // Las armas en Warframe tienen exactamente 1 ranura de Arcano; el 2.º sugerido se muestra como alternativa
    const altName = list[1] || null;
    const altArc = altName ? lookupArcaneInfo(altName) : null;
    const altPrice = altArc?.slug ? price(altArc.slug) : null;
    return `
      <div class="wf-arcanes-column is-single-arcane">
        <span class="wf-arcanes-header-label" title="Las armas en Warframe tienen 1 ranura de Arcano">ARCANO (1)</span>
        ${wfArcaneSlot(list[0])}
        ${altName ? `
          <div class="wf-arcane-alt-pill" title="Arcano alternativo recomendado para este arma (${esc(altName)})">
            <span class="alt-lbl">Alt:</span>
            <span class="alt-name">${esc(t(altName, altName))}</span>
            ${altPrice != null ? `<span class="alt-price">${fmt(altPrice)}p</span>` : ''}
          </div>` : ''}
      </div>`;
  }
  return `
    <div class="wf-arcanes-column">
      <span class="wf-arcanes-header-label" title="Los Warframes tienen 2 ranuras de Arcano">ARCANOS (2)</span>
      ${list.slice(0, 2).map(wfArcaneSlot).join('')}
    </div>`;
}

const SHARD_NAMES_ES = {
  crimson: 'Carmesí',
  amber: 'Ámbar',
  azure: 'Celeste',
  violet: 'Violeta',
  emerald: 'Esmeralda',
  topaz: 'Topacio',
};

function renderGearArsenalBoard(gear, parentNameEs) {
  let topSlotsHtml = '';
  if (gear.slot === 'Primary' || gear.slot === 'Secondary') {
    if (gear.exilus) {
      topSlotsHtml = `
        <div class="wf-top-slots-row is-weapon-top">
          <div class="wf-slot-container exilus-container">
            ${wfModSlot(gear.exilus, 'exilus', false, true)}
          </div>
        </div>`;
    }
  } else if (gear.slot === 'Melee') {
    if (gear.stance || gear.exilus) {
      topSlotsHtml = `
        <div class="wf-top-slots-row ${!gear.stance ? 'is-weapon-top' : ''}">
          ${gear.stance ? `
            <div class="wf-slot-container aura-container">
              ${wfModSlot(gear.stance, 'stance', false, false)}
            </div>` : ''}
          ${gear.exilus ? `
            <div class="wf-slot-container exilus-container">
              ${wfModSlot(gear.exilus, 'tennokai', false, true)}
            </div>` : ''}
        </div>`;
    }
  } else if (gear.slot === 'Companion') {
    topSlotsHtml = `
      <div class="wf-top-slots-row">
        <div class="wf-slot-container aura-container">
          ${wfModSlot(gear.aura || 'Venari Bodyguard', 'precept', true, false)}
        </div>
        <div class="wf-slot-container exilus-container">
          ${wfModSlot(gear.exilus || 'Primed Animal Instinct', 'exilus', false, true)}
        </div>
      </div>`;
  } else {
    topSlotsHtml = `
      <div class="wf-top-slots-row">
        <div class="wf-slot-container aura-container">
          ${wfModSlot(gear.aura || 'Steel Charge', 'aura', true, false)}
        </div>
        <div class="wf-slot-container exilus-container">
          ${wfModSlot(gear.exilus || 'Power Drift', 'exilus', false, true)}
        </div>
      </div>`;
  }

  const modsGridHtml = `
    <div class="wf-main-mods-grid">
      ${(gear.mods || []).slice(0, 8).map((modName) => wfModSlot(modName, 'normal')).join('')}
    </div>`;

  const isWeaponGear = gear.slot === 'Primary' || gear.slot === 'Secondary' || gear.slot === 'Melee';
  const arcanesHtml = renderArcanesColumn(gear.arcanes, isWeaponGear);

  let incarnonHtml = '';
  if (gear.incarnon && gear.incarnon.length) {
    incarnonHtml = `
      <div class="wf-incarnon-box">
        <div class="wf-synergy-title">🧬 Evoluciones Incarnon recomendadas (eduiy16):</div>
        <div class="wf-incarnon-grid">
          ${gear.incarnon.map((evo) => `
            <div class="incarnon-evo-pill">
              <span class="evo-diamond">◈</span>
              <span class="evo-text">${esc(evo)}</span>
            </div>`).join('')}
        </div>
      </div>`;
  }

  let elementsHtml = '';
  if (gear.elements) {
    elementsHtml = `
      <div class="wf-synergy-row">
        <div class="wf-synergy-chip elements">
          <span class="chip-badge">🔥 Combinación Elemental & Estados</span>
          <div class="chip-content">
            <span class="chip-ability">${esc(gear.elements)}</span>
          </div>
        </div>
      </div>`;
  }

  return `
    <div class="wf-arsenal-board">
      <div class="wf-mods-cluster">
        ${topSlotsHtml}
        ${modsGridHtml}
      </div>
      ${arcanesHtml}
    </div>

    ${(elementsHtml || incarnonHtml) ? `
      <div class="wf-synergies-panel">
        ${elementsHtml}
        ${incarnonHtml}
      </div>` : ''}

    ${gear.notes ? `
      <div class="build-strategy-box gear-strategy">
        <h4>💡 Sinergia con ${esc(parentNameEs)} & Mecánicas (eduiy16)</h4>
        <p>${esc(gear.notes)}</p>
      </div>` : ''}
  `;
}

function pickMeleeStance(name, type = '') {
  const s = `${name || ''} ${type || ''}`.toLowerCase();
  if (/nikana|syam|skiajati|dragon nikana/.test(s)) return 'Blind Justice';
  if (/glaive|xoris|cerata|falcor|halikar|kestrel|orvius|pathocyst/.test(s)) return 'Astral Twilight';
  if (/tonfa|kronen|praedos|ohma|boltace/.test(s)) return 'Sovereign Outcast';
  if (/dual dagger|okina|fang|ether dagger|nepheri/.test(s)) return 'Spinning Needle';
  if (/dual sword|dual ichor|dual keres|dual kamas|nami skyla|dual raza|dual zoren|twin krohkur/.test(s)) return 'Swirling Tiger';
  if (/scythe|hate|reaper|hesper|anku|harmony|caustacyst|ether reaper/.test(s)) return 'Reaping Spiral';
  if (/heavy blade|gram|galatine|paracesis|vitrica|tenet exec|scindo|masseter|zenistar|\bwar\b/.test(s)) return 'Cleaving Whirlwind';
  if (/polearm|orthos|guandao|lesion|kesheg|sydon|edun|cassowar/.test(s)) return 'Shimmering Blight';
  if (/hammer|magistar|fragor|jat kittag|sampotes|shildeg|volnus|sibear|ekhein|arc[a ]?titron/.test(s)) return 'Crushing Ruin';
  if (/claw|venka|ripkas|keratinos/.test(s)) return 'Vermilion Storm';
  if (/whip|atterax|scoliac|lecta/.test(s)) return 'Burning Wasp';
  if (/gunblade|redeemer|stropha|vastilok|sarpa/.test(s)) return 'High Noon';
  if (/dagger|karyst|ceramic|innodem|rumblejack|dark dagger|baza/.test(s)) return 'Pointed Wind';
  if (/staff|\bbo\b|tipedo|amphis|broken scepter|cadus/.test(s)) return 'Clashing Forest';
  if (/machete|nami solo|slaytra|gazal|prova/.test(s)) return 'Cyclone Kraken';
  if (/rapier|destreza|endura/.test(s)) return 'Vulpine Mask';
  if (/sword and shield|silva|ack|sigma|agendus|cobra|argo/.test(s)) return 'Final Harbinger';
  if (/fist|sparring|kogake|obex|furax|tekko|hirudo|korrudo|ankyr/.test(s)) return "Gaia's Tragedy";
  return 'Swooping Falcon';
}

function getDynamicWeaponBuild(name, catItem) {
  const isShotgun = catItem.type === 'Shotgun';
  const isSecondary = catItem.cat === 'Secondary';
  const isMelee = catItem.cat === 'Melee';
  const cc = catItem.cc || 0.15;
  const sc = catItem.sc || 0.15;
  const isCrit = cc >= 0.18;

  let mods = [];
  let exilus = '';
  let stance = '';
  let elements = 'Viral + Cortante';
  let arcanes = ['Primary Merciless'];
  let slot = catItem.cat || 'Primary';

  if (isShotgun) {
    exilus = 'Fatal Acceleration';
    arcanes = ['Primary Merciless', 'Primary Deadhead'];
    if (isCrit) {
      mods = ['Galvanized Hell', 'Galvanized Savvy', 'Critical Deceleration', 'Primed Ravage', 'Hunter Munitions', 'Toxic Barrage', 'Frigid Blast', 'Shotgun Elementalist'];
    } else {
      mods = ['Galvanized Hell', 'Galvanized Savvy', 'Primed Point Blank', 'Scattering Inferno', 'Toxic Barrage', 'Frigid Blast', 'Blaze', 'Shotgun Elementalist'];
      elements = 'Viral + Fuego';
    }
  } else if (isSecondary) {
    exilus = 'Lethal Momentum';
    arcanes = ['Secondary Merciless', 'Secondary Fortifier'];
    if (isCrit) {
      mods = ['Galvanized Diffusion', 'Galvanized Shot', 'Lethal Torrent', 'Primed Target Cracker', 'Primed Pistol Gambit', 'Pistol Pestilence', 'Frostbite', 'Pistol Elementalist'];
    } else {
      mods = ['Galvanized Diffusion', 'Galvanized Shot', 'Lethal Torrent', 'Pistol Pestilence', 'Scorch', 'Frostbite', 'Jolt', 'Pistol Elementalist'];
      elements = 'Corrosivo + Fuego + Frío';
    }
  } else if (isMelee) {
    exilus = "Discipline's Merit";
    stance = pickMeleeStance(name, catItem.type);
    arcanes = sc >= 0.2 ? ['Melee Influence', 'Melee Exposure'] : ['Melee Duplicate', 'Melee Exposure'];
    if (isCrit && sc < 0.2) {
      mods = ['Blood Rush', 'Weeping Wounds', 'Organ Shatter', 'Condition Overload', 'Gladiator Might', 'Primed Fever Strike', 'North Wind', 'Primed Reach'];
    } else {
      mods = ['Condition Overload', 'Blood Rush', 'Weeping Wounds', 'Organ Shatter', 'Berserker Fury', 'Primed Reach', 'Shocking Touch', 'Melee Elementalist'];
      elements = 'Electricidad Propagada en 20m (Melee Influence) + Estado';
    }
  } else {
    // Primary Rifle / Bow / Sniper / Launcher
    exilus = 'Vigilante Supplies';
    arcanes = ['Primary Deadhead', 'Primary Merciless'];
    if (isCrit) {
      mods = ['Galvanized Chamber', 'Galvanized Aptitude', 'Critical Delay', 'Vital Sense', 'Hunter Munitions', 'Malignant Force', 'Rime Rounds', 'Rifle Elementalist'];
    } else {
      mods = ['Galvanized Chamber', 'Galvanized Aptitude', 'Serration', 'Malignant Force', 'High Voltage', 'Rime Rounds', 'Primed Shred', 'Rifle Elementalist'];
      elements = 'Corrosivo + Frío + Estados';
    }
  }

  const statCrit = Math.round(cc * 100);
  const statStatus = Math.round(sc * 100);

  return {
    name: name,
    slot: slot,
    role: `Build Meta Optimizada (${catItem.type || slot} · ${statCrit}% Crítico / ${statStatus}% Estado)`,
    author: 'Motor Dinámico Meta SP',
    videoUrl: null,
    exilus: exilus,
    stance: stance,
    mods: mods,
    arcanes: arcanes,
    elements: elements,
    notes: `Configuración competitiva calculada automáticamente según las estadísticas base de ${catItem.type || slot} de ${name} (${statCrit}% Prob. Crítica, ${catItem.cm ? catItem.cm.toFixed(1) + 'x' : '2.0x'} Multiplicador, ${statStatus}% Estado). Optimizada con mods Galvanizados, Tennokai y Elementalistas vigentes.`
  };
}

export function builds(root) {
  const S = { tab: 'frames', q: '', weaponSlot: 'all', sort: 'meta', limit: 8 };
  const lazyGearMap = new Map();
  let lastFilteredList = [];
  root.innerHTML = `<section class="page-head prime-head-v2">
    <div class="prime-head-top">
      <div>
        <h1>🛠️ Top builds</h1>
        <p>Distribución oficial del Arsenal de Warframe con <b>drenaje y polaridad reales</b> desde Public Export, <b>Tier oficial en vivo de Digital Extremes</b> y <b>costo estimado en Platinum</b>. Pasa el cursor por cualquier mod para ampliarlo y ver sus estadísticas.</p>
      </div>
      <div class="prime-sync-panel" id="builds-sync-panel"></div>
    </div>
  </section>
  <div class="toolbar builds-toolbar">
    <div class="seg" id="builds-tab-seg">
      <button data-v="frames" class="on">🛡️ Warframes (${FRAME_BUILDS.length})</button>
      <button data-v="weapons">⚔️ Armas (${WEAPON_BUILDS.length}+)</button>
    </div>
    <div class="seg builds-slot-seg" id="builds-slot-seg" style="display:none">
      <button data-slot="all" class="on">Todas</button>
      <button data-slot="Primary">Primarias</button>
      <button data-slot="Secondary">Secundarias</button>
      <button data-slot="Melee">Melee</button>
    </div>
    <select id="builds-sort" class="builds-sort-select" title="Ordenar builds">
      <option value="meta">🔥 Top Meta Oficial Hoy (DE)</option>
      <option value="curated">📋 Orden Curado</option>
      <option value="alpha">🔤 Alfabético (A–Z)</option>
    </select>
    <input type="search" placeholder="Buscar Warframe o arma en español…" data-k="q">
  </div>
  <div class="results"></div>`;

  function renderBuildsSyncPanel() {
    const panel = $('#builds-sync-panel', root);
    if (!panel) return;
    const hasTiers = Boolean(officialTiersCache?.categories);
    const hasMods = Boolean(buildsLiveModsMap?.size);
    const allLive = hasTiers && hasMods;
    panel.innerHTML = `
      <div class="prime-sync-badge ${allLive ? 'is-live' : ''}">
        <span class="${allLive ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${allLive ? 'Arsenal en Vivo (DE + Mods + Market)' : 'Sincronizando datos oficiales…'}</b>
          <small>${hasTiers ? `Tiers DE ${officialTiersCache.meta?.usageYear || ''}` : 'Cargando Tiers DE'} · ${hasMods ? `${fmt(buildsLiveModsMap.size)} mods oficiales` : 'Cargando Public Export'}</small>
        </div>
      </div>`;
  }

  function renderBuildCardItem(x, itemIdx) {
    const bs = x.builds || [x];
    const nameEs = t(x.name, x.name);
    const isPrimeAvail = !x.slot && D.cat[x.name + ' Prime'] ? x.name + ' Prime' : null;
    const officialMeta = getOfficialMetaForBuild(x.name, x.slot);
    return bs.map((b, bIdx) => {
      const hasLoadout = b.loadout && b.loadout.length > 0;
      const buildCost = calcBuildCost(b, x.slot);
      // Shards HTML con imágenes oficiales del juego
      let shardsHtml = '';
      if (b.shards && b.shards.length) {
        shardsHtml = `
          <div class="wf-shards-wrapper">
            <div class="wf-synergy-title">💎 Fragmentos de Arconte recomendados (5 ranuras):</div>
            <div class="wf-shards-grid">
              ${b.shards.map((s) => {
                const shardType = (s.type || 'crimson').toLowerCase();
                const shardImgSrc = `/img/shards/${s.tau ? 'tauforged_' : ''}${shardType}.png`;
                const shardLabel = SHARD_NAMES_ES[shardType] || shardType;
                return `
                  <div class="shard-chip ${shardType}" title="${s.tau ? 'Tauforjado: ' : ''}${esc(s.stat)}">
                    <img class="shard-img-icon" src="${shardImgSrc}" alt="${shardLabel}" loading="lazy" decoding="async">
                    <div class="shard-info-wrap">
                      <span class="shard-type-title ${shardType}">${s.tau ? '<span class="tau-star" title="Tauforjado">★ TAUFORJADO</span> ' : ''}${shardLabel}</span>
                      <span class="shard-text">${esc(s.stat)}</span>
                    </div>
                  </div>`;
              }).join('')}
            </div>
          </div>`;
      }

      // Helminth & Focus HTML
      let helminthFocusHtml = '';
      if (b.helminth || b.focus) {
        helminthFocusHtml = `
          <div class="wf-synergy-row">
            ${b.helminth ? `
              <div class="wf-synergy-chip helminth">
                <span class="chip-badge">🧬 Helminto</span>
                <div class="chip-content">
                  <span class="chip-ability">${esc(b.helminth.ability)}</span>
                  <span class="chip-replaces">Reemplaza: <b>${esc(b.helminth.replaces)}</b></span>
                </div>
              </div>` : ''}
            ${b.focus ? `
              <div class="wf-synergy-chip focus">
                <span class="chip-badge">🌀 Escuela de Enfoque</span>
                <div class="chip-content">
                  <span class="chip-focus-name">${esc(b.focus)}</span>
                </div>
              </div>` : ''}
          </div>`;
      }

      // Elementos & Incarnon HTML para Armas
      let elementsHtml = '';
      if (b.elements) {
        elementsHtml = `
          <div class="wf-synergy-row">
            <div class="wf-synergy-chip elements">
              <span class="chip-badge">🔥 Combinación Elemental & Estados</span>
              <div class="chip-content">
                <span class="chip-ability">${esc(b.elements)}</span>
              </div>
            </div>
          </div>`;
      }

      let incarnonHtml = '';
      if (b.incarnon && b.incarnon.length) {
        incarnonHtml = `
          <div class="wf-incarnon-box">
            <div class="wf-synergy-title">🧬 Evoluciones Incarnon recomendadas:</div>
            <div class="wf-incarnon-grid">
              ${b.incarnon.map((evo) => `
                <div class="incarnon-evo-pill">
                  <span class="evo-diamond">◈</span>
                  <span class="evo-text">${esc(evo)}</span>
                </div>`).join('')}
            </div>
          </div>`;
      }

      // Video link / Creator credit (solo si es un video real verificado de YouTube)
      const isRealVideo = b.videoUrl && (b.videoUrl.includes('watch?v=') || b.videoUrl.includes('youtu.be/'));
      const videoBtn = isRealVideo ? `
        <a class="btn btn-eduiy" target="_blank" rel="noopener" href="${esc(b.videoUrl)}">
          <span class="yt-play-icon">▶</span> Guía en video por ${esc(b.author || 'eduiy16')} en YouTube ↗
        </a>` : '';

      // Ranuras superiores según el tipo de equipamiento (Aura / Postura / Exilus / Tennokai)
      let topSlotsHtml = '';
      if (x.slot === 'Primary' || x.slot === 'Secondary') {
        topSlotsHtml = `
          <div class="wf-top-slots-row is-weapon-top">
            <div class="wf-slot-container exilus-container">
              ${wfModSlot(b.exilus || (x.slot === 'Primary' ? 'Vigilante Supplies' : 'Lethal Momentum'), 'exilus', false, true)}
            </div>
          </div>`;
      } else if (x.slot === 'Melee') {
        topSlotsHtml = `
          <div class="wf-top-slots-row">
            <div class="wf-slot-container aura-container">
              ${wfModSlot(b.stance || pickMeleeStance(x.name), 'stance', false, false)}
            </div>
            <div class="wf-slot-container exilus-container">
              ${wfModSlot(b.exilus || "Discipline's Merit", 'tennokai', false, true)}
            </div>
          </div>`;
      } else {
        topSlotsHtml = `
          <div class="wf-top-slots-row">
            <div class="wf-slot-container aura-container">
              ${wfModSlot(b.aura || 'Brief Respite', 'aura', true, false)}
            </div>
            <div class="wf-slot-container exilus-container">
              ${wfModSlot(b.exilus || 'Primed Sure Footed', 'exilus', false, true)}
            </div>
          </div>`;
      }

      const tierBadgeHtml = officialMeta
        ? `<span class="badge build-tier-badge" style="background:${OFFICIAL_TIER_COLORS[officialMeta.tier] || OFFICIAL_TIER_COLORS.B}" title="Ranking oficial de Digital Extremes para ${esc(officialMeta.matchedName)}: #${officialMeta.rank} en su categoría · Uso MR30+: ${officialMeta.mr30.toFixed(2)}% · Global: ${officialMeta.all.toFixed(2)}%${officialMeta.rivenPop ? ` · Riven Semanal Pop ${officialMeta.rivenPop}` : ''}">🏆 Tier ${esc(officialMeta.tier)} DE · #${officialMeta.rank}${officialMeta.mr30 > 0 ? ` (${officialMeta.mr30.toFixed(2)}% MR30+)` : ''}</span>`
        : '';

      const costBadgeHtml = buildCost.total > 0
        ? `<span class="badge build-cost-badge" title="Costo estimado sumando precios en vivo de warframe.market de ${buildCost.pricedCount} mods y arcanos comerciables de esta build">💰 ~${fmt(buildCost.total)}p</span>`
        : '';

      const arcanesColHtml = renderArcanesColumn(
        b.arcanes && b.arcanes.length ? b.arcanes : (x.slot === 'Melee' ? ['Melee Influence'] : x.slot === 'Secondary' ? ['Secondary Merciless'] : ['Primary Merciless']),
        Boolean(x.slot)
      );

      // Registrar paneles de loadout para renderizado bajo demanda (evita cientos de imágenes ocultas en el DOM)
      const lazyPanelsHtml = hasLoadout ? b.loadout.map((gear, idx) => {
        const gKey = `${itemIdx}-${bIdx}-${idx}`;
        lazyGearMap.set(gKey, { gear, nameEs });
        return `<div class="wf-gear-panel" data-gear-id="gear-${idx}" data-gear-key="${esc(gKey)}"></div>`;
      }).join('') : '';

      return `<article class="card build build-showcase">
        <header class="build-hero">
          <div class="build-avatar-box">
            ${img(catImg(x.name) || catImg(x.name + ' Prime'), 'build-avatar-img', x.name)}
          </div>
          <div class="build-title-area">
            <div class="meta">
              <span class="badge ${x.slot ? 'type' : 'ok'}">${x.slot ? esc(TYPE_ES[x.slot] || x.slot) : '⭐ Warframe Meta'}</span>
              ${tierBadgeHtml}
              ${costBadgeHtml}
              ${isPrimeAvail ? `<span class="badge vault">Versión Prime disponible</span>` : ''}
              <span class="badge ok">${esc(b.role)}</span>
              ${b.author ? `<span class="badge eduiy-badge">Guía por ${esc(b.author)}</span>` : ''}
              ${hasLoadout ? `<span class="badge tier-s" title="Incluye armas exaltadas, compañeros y stat-sticks">Kit Completo (${1 + b.loadout.length} Builds)</span>` : ''}
            </div>
            <h2>${esc(nameEs)}</h2>
            <h4 class="build-name-tag">Configuración: <span>${esc(b.name)}</span></h4>
          </div>
        </header>

        ${hasLoadout ? `
          <div class="wf-kit-selector">
            <div class="wf-kit-header">
              <span class="wf-kit-title">🎒 EQUIPO COMPLETO DEL CONJUNTO (${1 + b.loadout.length} BUILDS):</span>
              <span class="wf-kit-hint">Haz clic para ver la build detallada de cada componente:</span>
            </div>
            <div class="wf-kit-pills">
              <button class="wf-kit-pill on" data-target="gear-main">
                <span class="kit-icon">🛡️</span>
                <div class="kit-info">
                  <span class="kit-name">${esc(nameEs)}</span>
                  <span class="kit-badge">Warframe Principal</span>
                </div>
              </button>
              ${b.loadout.map((gear, idx) => `
                <button class="wf-kit-pill" data-target="gear-${idx}">
                  <span class="kit-icon">${gear.icon || '⚔️'}</span>
                  <div class="kit-info">
                    <span class="kit-name">${esc(gear.name)}</span>
                    <span class="kit-badge">${esc(gear.type || 'Equipamiento')}</span>
                  </div>
                </button>
              `).join('')}
            </div>
          </div>` : ''}

        <div class="build-body">
          <!-- PANEL PRINCIPAL -->
          <div class="wf-gear-panel active" data-gear-id="gear-main">
            <div class="build-section-label">⚡ Arsenal de ${esc(nameEs)} — Pasa el cursor sobre la carta de cualquier mod para ampliarla y ver sus estadísticas oficiales</div>

            <div class="wf-arsenal-board">
              <div class="wf-mods-cluster">
                ${topSlotsHtml}

                <div class="wf-main-mods-grid">
                  ${b.mods.slice(0, 8).map((modName) => wfModSlot(modName, 'normal')).join('')}
                </div>
              </div>

              ${arcanesColHtml}
            </div>

            ${(helminthFocusHtml || shardsHtml || elementsHtml || incarnonHtml) ? `
              <div class="wf-synergies-panel">
                ${helminthFocusHtml}
                ${elementsHtml}
                ${incarnonHtml}
                ${shardsHtml}
              </div>` : ''}

            <div class="build-strategy-box">
              <h4>💡 ${x.slot ? 'Guía de Disparo & Mecánicas' : 'Estrategia de Combate & Rotación Endgame'}${b.author ? ` (${esc(b.author)})` : ''}</h4>
              <p>${esc(b.notes)}</p>
            </div>
          </div>

          ${lazyPanelsHtml}
        </div>

        <footer>
          ${videoBtn}
          <a class="btn ghost" target="_blank" rel="noopener" href="${overframeSearch(x.name)}">Ver más variantes en Overframe ↗</a>
          <a class="btn ghost" target="_blank" rel="noopener" href="${esc(wikiLink(x.name))}">Wiki Oficial ↗</a>
        </footer>
      </article>`;
    }).join('');
  }

  function renderLoadMoreBar(shownCount, totalCount) {
    if (shownCount >= totalCount) return '';
    const remaining = totalCount - shownCount;
    const nextStep = Math.min(8, remaining);
    return `
      <div class="mods-load-more-wrap builds-load-more-wrap" id="builds-load-more-wrap">
        <button class="btn" id="btn-builds-more">➕ Mostrar ${nextStep} builds más (${remaining} restantes)</button>
        ${remaining > 8 ? `<button class="btn ghost" id="btn-builds-all">Ver todas (${totalCount})</button>` : ''}
      </div>`;
  }

  function draw() {
    renderBuildsSyncPanel();
    const slotSeg = $('#builds-slot-seg', root);
    if (slotSeg) slotSeg.style.display = S.tab === 'weapons' ? '' : 'none';

    const q = norm(S.q);
    let list = (S.tab === 'frames' ? FRAME_BUILDS : WEAPON_BUILDS).filter((x) => {
      if (S.tab === 'weapons' && S.weaponSlot !== 'all' && x.slot !== S.weaponSlot) return false;
      if (!q) return true;
      const esName = norm(t(x.name, x.name));
      const matchMain = esName.includes(q) || norm(x.name).includes(q);
      if (matchMain) return true;
      if (x.builds) {
        return x.builds.some((b) => {
          if (b.loadout) {
            return b.loadout.some((g) => norm(g.name).includes(q) || norm(g.type || '').includes(q));
          }
          return false;
        });
      }
      return false;
    });

    if (S.tab === 'weapons' && q) {
      const knownNames = new Set(list.map((w) => w.name.toLowerCase()));
      const catMatches = Object.keys(D.cat || {}).filter((k) => {
        const item = D.cat[k];
        if (!item || (item.cat !== 'Primary' && item.cat !== 'Secondary' && item.cat !== 'Melee')) return false;
        if (S.weaponSlot !== 'all' && item.cat !== S.weaponSlot) return false;
        const normKey = norm(k);
        const normEs = norm(t(k, k));
        return (normKey.includes(q) || normEs.includes(q)) && !knownNames.has(k.toLowerCase());
      });

      catMatches.slice(0, 16).forEach((k) => {
        list.push(getDynamicWeaponBuild(k, D.cat[k]));
      });
    }

    // Ordenamiento elegido (Meta oficial DE en vivo, curado o alfabético)
    list = list.slice();
    if (S.sort === 'alpha') {
      list.sort((a, b) => t(a.name, a.name).localeCompare(t(b.name, b.name), 'es'));
    } else if (S.sort === 'meta' && officialTiersCache?.categories) {
      list.sort((a, b) => {
        const ma = getOfficialMetaForBuild(a.name, a.slot);
        const mb = getOfficialMetaForBuild(b.name, b.slot);
        const ra = ma ? ma.rank : 9999;
        const rb = mb ? mb.rank : 9999;
        if (ra !== rb) return ra - rb;
        return t(a.name, a.name).localeCompare(t(b.name, b.name), 'es');
      });
    }

    lastFilteredList = list;
    lazyGearMap.clear();

    const shown = list.slice(0, S.limit);
    const cards = shown.map((x, idx) => renderBuildCardItem(x, idx)).join('');

    const summaryBar = list.length ? `
      <div class="prime-summary-line">
        <span class="muted small">Mostrando <b>${shown.length}</b> de <b>${list.length}</b> builds ${S.tab === 'frames' ? 'de Warframes' : 'de Armas'} · Carga progresiva activa para un scroll fluido</span>
      </div>` : '';

    const extraInfo = S.tab === 'weapons' && !q ? `
      <div class="notice" style="margin-bottom:14px">
        💡 <b>Catálogo Meta Actualizado:</b> Mostrando las <b>${WEAPON_BUILDS.length} armas top</b> curadas y cruzadas en vivo con el <b>Ranking Oficial de Digital Extremes</b>. También puedes buscar cualquiera de las +600 armas de Warframe arriba para generar su build optimizada al instante.
      </div>` : '';

    const extra = q && !list.length ? `<div class="notice">No se encontró ningún arma o Warframe para “${esc(S.q)}”. <a target="_blank" rel="noopener" href="${overframeSearch(S.q)}">Buscar en Overframe ↗</a></div>` : '';
    $('.results', root).innerHTML = extraInfo + summaryBar + extra + `<div class="builds-container" id="builds-container">${cards}</div>` + renderLoadMoreBar(shown.length, list.length);
  }

  function appendMoreBuilds(count) {
    const container = $('#builds-container', root);
    if (!container) {
      S.limit += count;
      draw();
      return;
    }
    const prevCount = Math.min(S.limit, lastFilteredList.length);
    S.limit = Math.min(lastFilteredList.length, S.limit + count);
    const nextSlice = lastFilteredList.slice(prevCount, S.limit);
    if (nextSlice.length) {
      const html = nextSlice.map((x, i) => renderBuildCardItem(x, prevCount + i)).join('');
      container.insertAdjacentHTML('beforeend', html);
    }
    const summaryEl = $('.prime-summary-line .muted', root);
    if (summaryEl) {
      summaryEl.innerHTML = `Mostrando <b>${S.limit}</b> de <b>${lastFilteredList.length}</b> builds ${S.tab === 'frames' ? 'de Warframes' : 'de Armas'} · Carga progresiva activa para un scroll fluido`;
    }
    const oldBar = $('#builds-load-more-wrap', root);
    if (oldBar) {
      const nextBar = renderLoadMoreBar(S.limit, lastFilteredList.length);
      if (nextBar) oldBar.outerHTML = nextBar;
      else oldBar.remove();
    }
  }

  root.addEventListener('input', debounce((e) => { if (e.target.dataset.k) { S.q = e.target.value; S.limit = 8; draw(); } }, 150));
  root.addEventListener('change', (e) => {
    if (e.target.id === 'builds-sort') {
      S.sort = e.target.value;
      S.limit = 8;
      draw();
    }
  });
  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-builds-more')) {
      appendMoreBuilds(8);
      return;
    }
    if (e.target.closest('#btn-builds-all')) {
      appendMoreBuilds(lastFilteredList.length);
      return;
    }
    const pill = e.target.closest('.wf-kit-pill');
    if (pill) {
      const card = pill.closest('.build-showcase');
      if (!card) return;
      const targetId = pill.dataset.target;
      card.querySelectorAll('.wf-kit-pill').forEach((p) => p.classList.toggle('on', p === pill));
      card.querySelectorAll('.wf-gear-panel').forEach((panel) => {
        const isTarget = panel.dataset.gearId === targetId;
        if (isTarget && panel.dataset.gearKey && !panel.dataset.gearLoaded) {
          const entry = lazyGearMap.get(panel.dataset.gearKey);
          if (entry) {
            const { gear, nameEs } = entry;
            panel.innerHTML = `
              <div class="wf-gear-panel-header">
                <div class="gear-header-left">
                  <span class="gear-header-icon">${gear.icon || '⚔️'}</span>
                  <div>
                    <h3>${esc(gear.name)}</h3>
                    <span class="gear-sub-type">${esc(gear.type || 'Equipamiento')}</span>
                  </div>
                </div>
                ${gear.elements ? `
                  <div class="wf-synergy-chip elements compact">
                    <span class="chip-badge">🔥 Elementos</span>
                    <span class="chip-ability">${esc(gear.elements)}</span>
                  </div>` : ''}
              </div>
              <div class="build-section-label">⚡ Arsenal de ${esc(gear.name)} — Pasa el cursor sobre la carta de cualquier mod para ampliarla</div>
              ${renderGearArsenalBoard(gear, nameEs)}`;
            panel.dataset.gearLoaded = '1';
          }
        }
        panel.classList.toggle('active', isTarget);
      });
      return;
    }
    const slotBtn = e.target.closest('#builds-slot-seg button');
    if (slotBtn) {
      S.weaponSlot = slotBtn.dataset.slot;
      S.limit = 8;
      $$('#builds-slot-seg button', root).forEach((x) => x.classList.toggle('on', x === slotBtn));
      draw();
      return;
    }
    const b = e.target.closest('#builds-tab-seg button');
    if (!b) return;
    S.tab = b.dataset.v;
    S.limit = 8;
    $$('#builds-tab-seg button', root).forEach((x) => x.classList.toggle('on', x === b));
    draw();
  });

  const hadLiveBefore = Boolean(buildsLiveModsMap && officialTiersCache);
  draw();
  if (!hadLiveBefore) {
    hydrateBuildsLiveData().then(() => {
      if (document.body.contains(root)) draw();
    });
  }
  return draw;
}

// ========================= FARM (recursos OFICIALES EN VIVO + Dark Sectors + reliquias) =========================
let liveResourcesCache = null;

const FARM_REGIONS = [
  { key: 'all', label: '🌐 Todos' },
  { key: 'guides', label: '⭐ Guías Top' },
  { key: 'duviri', label: '🐉 Duviri' },
  { key: 'hollvania', label: '📼 1999 (Höllvania)' },
  { key: 'sanctum', label: '👁️ Sanctum' },
  { key: 'zariman', label: '🚀 Zariman' },
  { key: 'openworld', label: '🌿 Mundos Abiertos' },
  { key: 'railjack', label: '🛸 Railjack' },
  { key: 'origin', label: '🪐 Sistema Origen' },
];

const FARM_REGION_LABELS = {
  duviri: '🐉 Duviri',
  hollvania: '📼 1999 (Höllvania)',
  sanctum: '👁️ Sanctum Anatomica',
  zariman: '🚀 Zariman Ten Zero',
  openworld: '🌿 Mundo Abierto',
  railjack: '🛸 Railjack',
  origin: '🪐 Sistema Origen',
};

function mergeResourcesWithStatic(liveList) {
  const staticList = Array.isArray(D.res) ? D.res : [];
  const staticByKey = new Map(staticList.map((r) => [r.name.toLowerCase(), r]));
  const merged = [];
  const seen = new Set();

  if (Array.isArray(liveList) && liveList.length) {
    for (const lr of liveList) {
      const key = lr.name.toLowerCase();
      seen.add(key);
      const st = staticByKey.get(key);
      merged.push({
        ...lr,
        localImg: st?.localImg,
        mi: st?.mi,
        img: lr.img || st?.img,
        missions: (lr.missions && lr.missions.length) ? lr.missions : (st?.missions || []),
        enemies: (lr.enemies && lr.enemies.length) ? lr.enemies : (st?.enemies || []),
      });
    }
  }

  for (const st of staticList) {
    const key = st.name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      ...st,
      region: /lanthorn/i.test(st.name) ? 'zariman' : /isos/i.test(st.name) ? 'railjack' : /pyrol/i.test(st.name) ? 'openworld' : 'origin',
    });
  }

  // Poner primero los que tienen guía curada cuando están en el mismo nivel, luego alfabético ES
  merged.sort((a, b) => {
    const ga = RESOURCE_GUIDE[a.name] ? 0 : 1;
    const gb = RESOURCE_GUIDE[b.name] ? 0 : 1;
    if (ga !== gb) return ga - gb;
    const na = a.es || t(a.name, RESOURCE_GUIDE[a.name]?.nameEs || a.name);
    const nb = b.es || t(b.name, RESOURCE_GUIDE[b.name]?.nameEs || b.name);
    return na.localeCompare(nb, 'es');
  });
  return merged;
}

export function farm(root) {
  let allResources = liveResourcesCache?.resources ? mergeResourcesWithStatic(liveResourcesCache.resources) : [];
  let liveMeta = liveResourcesCache?.meta || null;
  let loading = !liveResourcesCache;
  let tab = 'res';
  let region = 'all';
  let q = '';
  let curName = 'Orokin Cell';
  let tier = 'Lith';

  root.innerHTML = `<section class="page-head prime-head-v2">
    <div class="prime-head-top">
      <div>
        <h1>📍 Dónde farmear (Recursos Oficiales en Vivo & Sectores Oscuros)</h1>
        <p>Catálogo completo sincronizado desde el <b>Public Export oficial de Warframe</b> (Duviri, 1999 Höllvania, Sanctum, Zariman, Mundos Abiertos y Sistema Origen) + <b>guías de supervivencia con bonus (+10% a +35%)</b>.</p>
      </div>
      <div class="prime-sync-panel" id="farm-sync-panel"></div>
    </div>
  </section>
  <div class="seg wrap" id="mainseg">
    <button data-v="res" class="on">📦 Recursos & Guías (${allResources.length})</button>
    <button data-v="darksectors">⭐ Nodos de Supervivencia con Bonus (+35%)</button>
    <button data-v="relic">Reliquias por era</button>
  </div>
  <div class="results"></div>`;

  function resDisplayName(r) {
    if (!r) return 'Recurso';
    return r.es || t(r.name, RESOURCE_GUIDE[r.name]?.nameEs || r.name);
  }

  function renderFarmSyncPanel() {
    const panel = $('#farm-sync-panel', root);
    if (!panel) return;
    let timeTxt = '';
    if (liveMeta?.updatedAt) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
        }).format(new Date(liveMeta.updatedAt)) + ' hrs (CL)';
      } catch {}
    }
    panel.innerHTML = `
      <div class="prime-sync-badge ${liveMeta?.live ? 'is-live' : ''}">
        <span class="${liveMeta?.live ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loading ? 'Sincronizando recursos oficiales…' : liveMeta?.live ? `${fmt(allResources.length)} Recursos Oficiales (DE)` : `Catálogo base (${allResources.length})`}</b>
          <small>${liveMeta?.live ? `Public Export ES · ${timeTxt}` : 'Cargando Duviri, 1999, Sanctum y más…'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-farm" ${loading ? 'disabled' : ''}>${loading ? '⏳' : '🔄 Actualizar'}</button>`;

    const tabBtn = $('#mainseg button[data-v="res"]', root);
    if (tabBtn) tabBtn.textContent = `📦 Recursos & Guías (${allResources.length})`;
  }

  async function loadLiveResources(force = false) {
    if (!force && liveResourcesCache) {
      allResources = mergeResourcesWithStatic(liveResourcesCache.resources);
      liveMeta = liveResourcesCache.meta;
      loading = false;
      draw();
      return;
    }
    loading = true;
    renderFarmSyncPanel();
    try {
      const r = await fetch('/api/resources?v=2' + (force ? '&refresh=1' : ''), { cache: force ? 'no-store' : 'default' });
      if (r.ok) {
        const j = await r.json();
        if (j && Array.isArray(j.resources) && j.resources.length) {
          liveResourcesCache = j;
          allResources = mergeResourcesWithStatic(j.resources);
          liveMeta = j.meta;
        }
      }
    } catch {}
    loading = false;
    if (document.body.contains(root)) draw();
  }

  function renderDropsList(items, isMission) {
    if (!items || !items.length) {
      return `<p class="muted small">${isMission ? 'Sin misiones directas en la tabla de drops (se obtiene explorando la zona o rompiendo nodos/contenedores).' : 'Sin enemigos específicos en la tabla de drops (cae de depósitos, plantas o contenedores del mapa).'}</p>`;
    }
    // Soportar tanto formato enriquecido de D.res (con mode/rot) como formato oficial de /api/resources
    const hasRichMeta = items.some((x) => x.mode || x.rot || x.x);
    if (hasRichMeta) return srcList(items);
    return `<ul class="srcs">${items.map((d) => `
      <li>
        <span class="k">${isMission ? '🎯' : '☠️'}</span>
        <span class="w">${esc(translateNode(d.w || ''))}</span>
        ${d.c != null ? `<span class="c">${chance(d.c)}</span>` : ''}
      </li>`).join('')}</ul>`;
  }

  function draw() {
    renderFarmSyncPanel();
    const res = $('.results', root);
    if (tab === 'darksectors') {
      res.innerHTML = `
        <article class="card wide">
          <header><div><h3>🔥 Sectores Oscuros (Dark Sector Survival) con Bonificación de Recursos</h3>
          <p class="muted">Las misiones de Sector Oscuro enfrentan oleadas constantes de Infestados y otorgan una <b>bonificación nativa de recursos</b> de hasta el +35% (aditiva con Potenciadores y Camino de Acero).</p></div></header>
          <table class="tbl big">
            <thead><tr><th>Planeta & Nodo</th><th>Bonus Drop</th><th>Facción</th><th>Recursos Clave</th><th>Consejos & Estrategia</th></tr></thead>
            <tbody>
              ${DARK_SECTOR_SURVIVALS.map((s) => `<tr>
                <td><b>${esc(s.planet)} · ${esc(s.node)}</b></td>
                <td><span class="badge ok"><b>${esc(s.bonus)}</b></span></td>
                <td>${esc(s.faction)}</td>
                <td><b>${s.keyDrops.map(d => `<span class="badge">${esc(d)}</span>`).join(' ')}</b></td>
                <td><small>${esc(s.tip)}</small></td>
              </tr>`).join('')}
            </tbody>
          </table>
        </article>`;
      return;
    }

    if (tab === 'relic') {
      res.innerHTML = `<div class="seg wrap">${['Lith', 'Meso', 'Neo', 'Axi', 'Requiem'].map((tierKey) => `<button data-t="${tierKey}" class="${tierKey === tier ? 'on' : ''}">${tierKey}</button>`).join('')}</div>
      <article class="card wide"><header><div class="relic-ico ${tier}">${tier}</div><div><h3>Mejores nodos para reliquias ${tier}</h3><p class="muted small">Probabilidad acumulada de reliquias ${tier} por rotación (≈100% asegura prácticamente una reliquia en esa rotación).</p></div></header>
      <ul class="srcs">${(D.relicfarm[tier] || []).map((f) => `<li><span class="k">🎯</span><span class="w">${esc(f.w)} (${esc(f.mode)}${f.rot ? ' · rot. ' + esc(f.rot) : ''}) <small>${f.n} reliquias distintas</small></span><span class="c">${f.c}%</span></li>`).join('')}</ul></article>`;
      return;
    }

    if (loading && !allResources.length) {
      res.innerHTML = `<div class="notice">⏳ Sincronizando catálogo oficial de Recursos en vivo desde Digital Extremes…</div>`;
      return;
    }

    const qn = norm(q);
    const filtered = allResources.filter((r) => {
      if (region === 'guides' && !RESOURCE_GUIDE[r.name]) return false;
      if (region !== 'all' && region !== 'guides' && r.region !== region) return false;
      if (!qn) return true;
      return (
        norm(resDisplayName(r)).includes(qn) ||
        norm(r.name).includes(qn) ||
        norm(r.location || '').includes(qn) ||
        norm(r.desc || '').includes(qn)
      );
    });

    let cur = filtered.find((r) => r.name === curName) || filtered[0] || allResources.find((r) => r.name === curName) || allResources[0];
    if (cur) curName = cur.name;

    const guide = cur?.name ? RESOURCE_GUIDE[cur.name] : null;
    const resNameEs = resDisplayName(cur);
    const showEn = cur && resNameEs.toLowerCase() !== cur.name.toLowerCase();
    const curImg = cur ? (cur.localImg || (cur.mi ? imgM(cur.mi) : imgC(cur.img))) : '';
    const regionLabel = cur?.region ? (FARM_REGION_LABELS[cur.region] || '🪐 Sistema Origen') : '';
    const curWiki = cur?.wiki || (cur ? wikiLink(cur.name) : '#');

    res.innerHTML = `
      <div class="farm-controls">
        <div class="seg wrap" id="farm-region-seg">
          ${FARM_REGIONS.map((rg) => `<button data-rg="${rg.key}" class="${rg.key === region ? 'on' : ''}">${rg.label}</button>`).join('')}
        </div>
        <div class="farm-search-row">
          <input type="search" id="farm-search" value="${esc(q)}" placeholder="🔍 Buscar cualquier recurso en español o inglés (ej. Tasoma, Pathos, Estela, Höllvania, Célula…)">
          <span class="muted small farm-count-pill"><b>${filtered.length}</b> de <b>${allResources.length}</b> recursos</span>
        </div>
      </div>

      ${filtered.length ? `
        <div class="reslist farm-reslist-scroll">${filtered.map((r) => {
          const rEs = resDisplayName(r);
          const rImg = r.localImg || (r.mi ? imgM(r.mi) : imgC(r.img));
          const hasGuide = Boolean(RESOURCE_GUIDE[r.name]);
          return `<button class="resbtn ${r.name === cur?.name ? 'on' : ''} ${hasGuide ? 'has-guide' : ''}" data-r="${esc(r.name)}" title="${esc(rEs)} (${esc(r.name)})${r.location ? ' · ' + esc(r.location) : ''}">
            ${img(rImg, 'ri', r.name)}
            <span>${esc(rEs)}</span>
            ${hasGuide ? '<span class="res-star" title="Tiene guía de escuadrón recomendada">★</span>' : ''}
          </button>`;
        }).join('')}</div>` : `<div class="notice">No se encontraron recursos para “${esc(q)}” en esta zona. Prueba seleccionando <b>🌐 Todos</b>.</div>`}

      ${cur ? `
        ${guide ? `
        <article class="card wide highlight-farm">
          <header><div class="relic-ico Axi">⭐</div><div>
            <h3>Mejor punto de farmeo: ${esc(resNameEs)}</h3>
            <p><b>${esc(guide.best)}</b> — <span class="badge ok">${esc(guide.bonus)}</span></p>
          </div></header>
          <div class="two">
            <div>
              <h4>Estrategia & Escuadrón sugerido</h4>
              <p class="effect">${esc(guide.loadout)}</p>
              ${guide.steelPath ? `<p class="muted small"><b>Camino de Acero:</b> ${esc(guide.steelPath)}</p>` : ''}
            </div>
            <div>
              <h4>Alternativas de farmeo</h4>
              <p class="muted">${esc(guide.alt)}</p>
              <p class="small"><b>Facción:</b> ${esc(guide.faction)}</p>
            </div>
          </div>
        </article>` : ''}

        <article class="card wide">
          <header>
            ${img(curImg, 'big-img', cur.name)}
            <div style="flex:1;min-width:0">
              <div class="meta" style="margin-bottom:4px">
                ${regionLabel ? `<span class="badge type">${esc(regionLabel)}</span>` : ''}
                ${cur.type && cur.type !== 'Resource' ? `<span class="badge">${esc(cur.type === 'Gem' ? '💎 Mineral / Gema' : cur.type === 'Plant' ? '🌱 Planta' : cur.type)}</span>` : ''}
                ${cur.tradable ? `<span class="badge ok">💱 Comerciable</span>` : ''}
              </div>
              <h3>${esc(resNameEs)}${showEn ? ` <small class="muted">(${esc(cur.name)})</small>` : ''}</h3>
              ${cur.location ? `<p class="farm-loc-pill">📍 <b>Ubicación oficial (DE):</b> ${esc(cur.location)}</p>` : ''}
              ${cur.desc ? `<p class="farm-desc">${esc(cur.desc)}</p>` : ''}
            </div>
            <a class="btn ghost" target="_blank" rel="noopener" href="${esc(curWiki)}">Wiki Oficial ↗</a>
          </header>
          <div class="two">
            <div><h4>🎯 Misiones, contratos y alijos</h4>${renderDropsList(cur.missions, true)}</div>
            <div><h4>☠️ Enemigos y contenedores</h4>${renderDropsList(cur.enemies, false)}</div>
          </div>
        </article>` : ''}`;

    // Mantener el foco si el usuario está escribiendo en el buscador
    if (document.activeElement?.id !== 'farm-search' && root._keepFarmFocus) {
      const inp = $('#farm-search', root);
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
      root._keepFarmFocus = false;
    }
  }

  root.addEventListener('input', debounce((e) => {
    if (e.target.id === 'farm-search') {
      q = e.target.value;
      root._keepFarmFocus = true;
      draw();
    }
  }, 160));

  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-refresh-farm')) {
      loadLiveResources(true);
      return;
    }
    const sb = e.target.closest('#mainseg button');
    if (sb) {
      tab = sb.dataset.v;
      $$('#mainseg button', root).forEach((x) => x.classList.toggle('on', x === sb));
      return draw();
    }
    const rgb = e.target.closest('#farm-region-seg button');
    if (rgb) {
      region = rgb.dataset.rg;
      return draw();
    }
    const rb = e.target.closest('.resbtn');
    if (rb) {
      curName = rb.dataset.r;
      return draw();
    }
    const tb = e.target.closest('[data-t]');
    if (tb) {
      tier = tb.dataset.t;
      draw();
    }
  });

  draw();
  loadLiveResources(false);
}

// ========================= WARFRAMES =========================
const FALLBACK = {
  Excalibur: 'Warframe inicial (se elige al comenzar). También en Marte · War (Teniente Lech Kril).',
  Mag: 'Warframe inicial. También en Fobos · Iliad (El Sargento).',
  Volt: 'Warframe inicial o se compran sus planos en el Laboratorio Tenno del Clan (Dojo).',
  'Excalibur Umbra': 'Recompensa de la misión de historia "El Sacrificio" (The Sacrifice).',
  Banshee: 'Planos disponibles en el Laboratorio Tenno del Clan (Dojo).',
  Nezha: 'Planos disponibles en el Laboratorio Tenno del Clan (Dojo).',
  Wukong: 'Planos disponibles en el Laboratorio Tenno del Clan (Dojo).',
  Zephyr: 'Planos disponibles en el Laboratorio Tenno del Clan (Dojo).',
  Dagath: 'Sindicato de los Seis en el Dojo de Clan (con Balizas Abisales).',
  Kullervo: 'Se compra con la Penitencia de Kullervo en el calabozo de Duviri.',
  Grendel: 'Balizas de Arbitraje compradas en repetidores de Arbitraje.',
  Vauban: 'Comprado con Créditos de Onda Nocturna (Nightwave).',
};

let liveFramesCache = null;

export function warframes(root) {
  const S = { q: '', kind: 'all' };
  let framesList = liveFramesCache?.frames || [];
  let liveMeta = liveFramesCache?.meta || null;
  let loading = !liveFramesCache;

  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>🛡️ Cómo conseguir cada Warframe (Oficial en Vivo)</h1>
          <p>Catálogo completo sincronizado automáticamente desde el <b>Public Export oficial de Warframe</b> (incluye automáticamente cada Warframe y Prime nuevo) con estadísticas, habilidades, estado <b>Vaulted</b>, reliquias y drops.</p>
        </div>
        <div class="prime-sync-panel" id="frames-sync-panel"></div>
      </div>
    </section>
    <div class="toolbar">
      <select data-k="kind">
        <option value="all">Todos (Base y Prime)</option>
        <option value="base">Solo Base</option>
        <option value="prime">Solo Prime</option>
        <option value="available_prime">Prime Disponibles (No Vaulted)</option>
        <option value="vaulted">Solo Prime Vaulted 🔒</option>
      </select>
      <input type="search" placeholder="🔍 Buscar Warframe en español o inglés…" data-k="q">
    </div>
    <div class="results"></div>`;

  function renderSyncPanel() {
    const panel = $('#frames-sync-panel', root);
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
          <b>${loading ? 'Sincronizando Warframes oficiales…' : isLive ? `${fmt(framesList.length)} Warframes oficiales en vivo` : `${fmt(framesList.length)} Warframes (respaldo)`}</b>
          <small>${isLive ? `Public Export ES · ${timeTxt}` : 'Cargando catálogo oficial'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-frames" ${loading ? 'disabled' : ''}>${loading ? '⏳ Cargando…' : '🔄 Actualizar'}</button>
    `;
  }

  async function loadLiveFrames(force = false) {
    if (!force && liveFramesCache) {
      framesList = liveFramesCache.frames;
      liveMeta = liveFramesCache.meta;
      loading = false;
      draw();
      return;
    }
    loading = true;
    renderSyncPanel();
    try {
      const r = await fetch('/api/warframes?v=2' + (force ? '&refresh=1' : ''), { cache: force ? 'no-store' : 'default' });
      if (r.ok) {
        const j = await r.json();
        if (j?.frames?.length) {
          // Para Primes usar las reliquias y estado Vaulted en vivo; para base conservar fuentes detalladas de D.frames
          const staticByName = new Map((D.frames || []).map((f) => [f.name.toLowerCase(), f]));
          const merged = j.frames.map((lf) => {
            const st = staticByName.get(lf.name.toLowerCase());
            const hasLiveRelics = lf.prime && Array.isArray(lf.parts) && lf.parts.some((p) => p.relics?.length);
            return {
              ...lf,
              parts: hasLiveRelics ? lf.parts : ((st?.parts?.length ? st.parts : lf.parts) || []),
            };
          });
          liveFramesCache = { meta: j.meta, frames: merged };
          framesList = merged;
          liveMeta = j.meta;
          D.frames = merged;
        }
      }
    } catch {}
    loading = false;
    if (root.isConnected) draw();
  }

  function draw() {
    renderSyncPanel();
    if (loading && !framesList.length) {
      $('.results', root).innerHTML = `<div class="notice">⏳ Sincronizando catálogo oficial de Warframes en vivo desde Digital Extremes…</div>`;
      return;
    }
    const q = norm(S.q);
    const list = framesList.filter((f) => {
      if (S.kind === 'base' && f.prime) return false;
      if (S.kind === 'prime' && !f.prime) return false;
      if (S.kind === 'available_prime' && (!f.prime || f.vaulted)) return false;
      if (S.kind === 'vaulted' && !f.vaulted) return false;
      if (!q) return true;
      const fEs = norm(f.es || t(f.name, f.name));
      return fEs.includes(q) || norm(f.name).includes(q);
    });

    $('.results', root).innerHTML = `
      <div class="prime-summary-line"><span class="muted small">Mostrando <b>${list.length}</b> de <b>${framesList.length}</b> Warframes oficiales</span></div>
      <div class="grid tiles small">${list.map((f) => {
        const fNameEs = f.es || t(f.name, f.name);
        const fImg = !f.img ? '' : /^https?:\/\//i.test(f.img) ? f.img : imgC(f.img);
        return `<button class="tile frame" data-f="${esc(f.name)}">${img(fImg, 'fi', f.name)}<b>${esc(fNameEs)}</b>${f.prime ? `<span class="badge ${f.vaulted ? 'vault' : 'ok'}">${f.vaulted ? '🔒 Vaulted' : 'Prime'}</span>` : ''}</button>`;
      }).join('')}</div>`;
  }

  root.addEventListener('input', debounce((e) => { if (e.target.dataset.k) { S[e.target.dataset.k] = e.target.value; draw(); } }, 150));
  root.addEventListener('change', (e) => { if (e.target.dataset.k && e.target.tagName === 'SELECT') { S[e.target.dataset.k] = e.target.value; draw(); } });
  root.addEventListener('click', (e) => {
    if (e.target.closest('#btn-refresh-frames')) {
      loadLiveFrames(true);
      return;
    }
    const targetElement = e.target.closest('[data-f]');
    if (targetElement) showFrame(framesList.find((f) => f.name === targetElement.dataset.f));
  });
  draw();
  loadLiveFrames(false);
}

function showFrame(f) {
  if (!f) return;
  const c = D.cat[f.name] || {};
  const frameNameEs = f.es || t(f.name, f.name);
  const hp = f.hp ?? c.hp;
  const sh = f.sh ?? c.sh;
  const ar = f.ar ?? c.ar;
  const en = f.en ?? c.en;
  const desc = f.desc || c.desc || '';
  const abilities = f.abilities || c.abilities || [];

  const renderPartSources = (p) => {
    if (p.src?.length) return srcList(p.src);
    if (p.relics?.length) {
      return `<div class="chips">${p.relics.map((r) => `<button class="chip relic ${r.rar?.toLowerCase()}" data-act="relic" data-relic="${esc(r.id)}">${esc(r.id)}<small>${chance(r.ch)}</small></button>`).join('')}</div>`;
    }
    if (p.drops?.length) {
      return `<ul class="srcs">${p.drops.slice(0, 5).map((d) => `<li><span class="k">🎯</span><span class="w">${esc(d.l)}</span>${d.c != null ? `<span class="c">${chance(d.c)}</span>` : ''}</li>`).join('')}</ul>`;
    }
    return '<p class="muted small">Consulta la wiki oficial o el mercado del juego para este componente.</p>';
  };

  const parts = (f.parts || []).length
    ? f.parts.map((p) => `<div class="partbox"><h4>${esc(t(p.name, p.name))} ${p.vaulted ? '<span class="badge vault">Vaulted</span>' : ''}</h4>${renderPartSources(p)}</div>`).join('')
    : `<p class="muted">${esc(FALLBACK[f.name] || 'No figura en las tablas directas de misión (Mercado, Dojo, aventura o evento especial). Consulta la wiki para el método exacto.')}</p>`;
  const prim = f.prime ? D.primes.find((s) => s.set === f.name) : null;
  const fImg = !f.img ? '' : /^https?:\/\//i.test(f.img) ? f.img : imgC(f.img);

  openModal(`<div class="m-head">${img(fImg, 'm-img', f.name)}<div><h2>${esc(frameNameEs)}</h2>
    <p class="muted">${esc(desc)}</p>
    <p class="statrow"><span>❤️ ${hp ?? '—'}</span><span>🛡️ ${sh ?? '—'}</span><span>🪖 ${ar ?? '—'}</span><span>⚡ ${en ?? '—'}</span>${f.price ? `<span>🏭 ${fmt(f.price)} créditos</span>` : ''}</p></div></div>
    ${prim?.slug ? `<p>Valor del set Prime en mercado (en vivo): ${platBtn(prim.slug, price(prim.slug))}</p>` : ''}
    ${f.passive ? `<p class="small muted"><b>Pasiva:</b> ${esc(f.passive)}</p>` : ''}
    <h3>Componentes y planos</h3>${parts}
    ${abilities.length ? `<h3>Habilidades</h3><ul class="abil">${abilities.map((a) => `<li><b>${esc(a.n)}</b><br><small class="muted">${esc((a.d || '').slice(0, 180))}</small></li>`).join('')}</ul>` : ''}
    <p><a class="btn" target="_blank" rel="noopener" href="${esc(f.wiki || wikiLink(f.name))}">Wiki oficial ↗</a> <a class="btn ghost" target="_blank" rel="noopener" href="${overframeSearch(f.name)}">Builds ↗</a></p>`, 'wide');
}

// ========================= RIVENS =========================
const RIVEN_GUIDE = {
  rifle: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Multidisparo', 'Velocidad de disparo', 'Probabilidad de estado'], neg: ['Zoom', 'Retroceso', 'Daño vs facción', 'Munición máxima', 'Impacto/Perforación'], note: 'Combo ideal: 2-3 positivos como Prob. Crítica + Daño Crítico + Multidisparo, y Zoom o Retroceso como negativo inofensivo.' },
  pistol: { pos: ['Probabilidad crítica', 'Daño crítico', 'Multidisparo', 'Daño', 'Velocidad de disparo'], neg: ['Zoom', 'Retroceso', 'Munición máxima', 'Daño vs facción'], note: 'Para armas cebadoras (Primer) o Peacemaker de Mesa.' },
  shotgun: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Probabilidad de estado', 'Multidisparo'], neg: ['Zoom', 'Retroceso', 'Recarga lenta', 'Daño vs facción'], note: 'En escopetas el multidisparo y el estado suelen multiplicar enormemente el daño.' },
  melee: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Velocidad de ataque', 'Daño de combo inicial', 'Probabilidad de estado', 'Alcance'], neg: ['Daño de remate', 'Duración de combo (si usas Naramon)', 'Daño de deslizamiento', 'Daño vs facción'], note: 'Alcance y daño crítico son especialmente buscados en cuerpo a cuerpo.' },
  archgun: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Multidisparo'], neg: ['Zoom', 'Retroceso', 'Munición máxima'], note: '' },
  kitgun: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Multidisparo', 'Velocidad de disparo'], neg: ['Zoom', 'Retroceso', 'Munición'], note: '' },
  zaw: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Velocidad de ataque', 'Alcance'], neg: ['Daño de remate', 'Duración de combo'], note: '' },
  companion_weapon: { pos: ['Probabilidad crítica', 'Daño crítico', 'Daño', 'Multidisparo'], neg: ['Zoom', 'Retroceso'], note: '' },
};

const ATTR_ES = {
  critical_chance: 'Probabilidad crítica',
  critical_damage: 'Daño crítico',
  damage: 'Daño',
  multishot: 'Multidisparo',
  fire_rate_slash_attack_speed: 'Cadencia / Velocidad',
  status_chance: 'Prob. de estado',
  status_duration: 'Duración de estado',
  range: 'Alcance',
  punch_through: 'Atravesar',
  reload_speed: 'Velocidad de recarga',
  magazine_capacity: 'Capacidad de cargador',
  ammo_maximum: 'Munición máxima',
  zoom: 'Zoom',
  weapon_recoil: 'Retroceso',
  slash_damage: 'Cortante',
  puncture_damage: 'Perforación',
  impact_damage: 'Impacto',
  heat_damage: 'Calor',
  cold_damage: 'Frío',
  electricity_damage: 'Electricidad',
  toxin_damage: 'Toxina',
  damage_vs_grineer: 'Daño vs Grineer',
  damage_vs_corpus: 'Daño vs Corpus',
  damage_vs_infested: 'Daño vs Infestados',
  initial_combo: 'Combo inicial',
  combo_duration: 'Duración de combo',
  finisher_damage: 'Daño de remate',
};

const attrName = (u) => ATTR_ES[u] || D.rivens.attrs[u]?.n || u.replace(/_/g, ' ');

function attrVal(a) {
  const unit = D.rivens.attrs[a.u]?.unit;
  const v = Math.abs(a.v);
  const sign = a.pos ? '+' : '-';
  if (unit === 'multiply') return `x${a.v}`;
  if (unit === 'seconds') return `${sign}${v}s`;
  return `${sign}${v}${unit === 'percent' ? '%' : ''}`;
}
const attrChip = (a) => `<span class="attr ${a.pos ? 'pos' : 'neg'}">${esc(attrName(a.u))} <b>${esc(attrVal(a))}</b></span>`;

export function rivens(root) {
  renderRivenStrategyView(root, 'torid');
}

// ========================= PLAT GUIDE (CONSEGUIR PLATINO RÁPIDO EN VIVO) =========================
const platLiveCache = {
  items: {},
  loadedGroups: new Set(),
  pendingGroups: new Set(),
  updatedAt: null,
};

export function platGuide(root) {
  const S = { tab: 'radar', q: '', modSort: 'r0', primeSort: 'hot', level: 'all' };
  let wsState = null;
  let weeklyRivens = [];
  let loadingLive = false;

  root.innerHTML = `
    <section class="plat-hero-v3">
      <div class="plat-hero-copy">
        <span class="plat-eyebrow">💰 MERCADO EN VIVO · WARFRAME.MARKET & DIGITAL EXTREMES</span>
        <h1>Conseguir Platino Rápido</h1>
        <p>Precios reales de ventas cerradas (48h) en <b>Rango 0</b> y <b>Rango Máximo</b>, volumen diario real y radar en vivo del servidor para farmear siempre lo que más rinde hoy.</p>
      </div>
      <div class="prime-sync-panel" id="plat-sync-panel"></div>
    </section>

    <!-- RADAR EN TIEMPO REAL DEL SERVIDOR -->
    <section class="plat-radar-shell" id="plat-server-radar">
      <div class="plat-radar-grid">
        <div class="plat-radar-card"><span class="muted small">⏳ Consultando estado del servidor en vivo…</span></div>
      </div>
    </section>

    <!-- NAVEGACIÓN ELEGANTE + BUSCADOR -->
    <div class="plat-nav-v3">
      <div class="seg wrap plat-seg-v3" id="plat-seg">
        ${PLAT_CATEGORIES.map((c) => `<button data-tab="${c.id}" class="${c.id === S.tab ? 'on' : ''}">${esc(c.label)}</button>`).join('')}
      </div>
      <div class="plat-search-wrap">
        <input type="search" placeholder="🔍 Buscar mod, set prime, arcano, ruta o riven…" data-k="q">
      </div>
    </div>

    <div class="results plat-results-v3" id="plat-results"></div>
  `;

  async function ensureGroups(groups, force = false) {
    const toLoad = groups.filter((g) => force || (!platLiveCache.loadedGroups.has(g) && !platLiveCache.pendingGroups.has(g)));
    if (!toLoad.length) return;
    loadingLive = true;
    renderSyncPanel();
    for (const g of toLoad) {
      platLiveCache.pendingGroups.add(g);
      try {
        const r = await fetch(`/api/plat-live?group=${encodeURIComponent(g)}${force ? '&refresh=1' : ''}`, {
          cache: force ? 'no-store' : 'default',
        });
        if (r.ok) {
          const j = await r.json();
          if (j?.items) {
            Object.assign(platLiveCache.items, j.items);
            platLiveCache.loadedGroups.add(g);
            platLiveCache.updatedAt = j.meta?.updatedAt || new Date().toISOString();
            for (const [slug, st] of Object.entries(j.items)) {
              if (st.r0 != null) {
                P.prices[slug] = { ...(P.prices[slug] || {}), s: st.r0, vol: Math.round(st.totalVol || 0), live: true, t: Date.now() };
              }
            }
          }
        }
      } catch {}
      platLiveCache.pendingGroups.delete(g);
      if (root.isConnected) draw();
    }
    loadingLive = false;
    if (root.isConnected) renderSyncPanel();
  }

  async function loadServerAndRivens(force = false) {
    fetchWorldState().then((ws) => {
      wsState = ws;
      if (root.isConnected) renderServerRadar();
    }).catch(() => {});

    try {
      if (!force && officialTiersCache?.categories) {
        extractWeeklyRivens(officialTiersCache);
      } else {
        const r = await fetch('/api/tiers' + (force ? '?refresh=1' : ''));
        if (r.ok) {
          const j = await r.json();
          if (j?.categories) {
            officialTiersCache = j;
            extractWeeklyRivens(j);
          }
        }
      }
      if (root.isConnected) draw();
    } catch {}
  }

  function extractWeeklyRivens(tiersPayload) {
    const all = [
      ...(tiersPayload.categories.primary || []).map((x) => ({ ...x, slot: 'Primaria' })),
      ...(tiersPayload.categories.secondary || []).map((x) => ({ ...x, slot: 'Secundaria' })),
      ...(tiersPayload.categories.melee || []).map((x) => ({ ...x, slot: 'Melee' })),
    ];
    const seen = new Set();
    const out = [];
    all
      .filter((x) => (x.rivenPop || 0) >= 8 && (x.rivenAvg || 0) >= 120)
      .sort((a, b) => (b.rivenAvg * Math.sqrt(b.rivenPop)) - (a.rivenAvg * Math.sqrt(a.rivenPop)))
      .forEach((x) => {
        const fam = x.name.toLowerCase().replace(/^(kuva|tenet|coda|sancti|prisma|rakta|secura|synoid|telos|vaykor)\s+/i, '').replace(/\s+(prime|wraith|vandal)$/i, '').trim();
        if (seen.has(fam)) return;
        seen.add(fam);
        out.push(x);
      });
    weeklyRivens = out.slice(0, 15);
  }

  function renderSyncPanel() {
    const panel = $('#plat-sync-panel', root);
    if (!panel) return;
    const ts = platLiveCache.updatedAt || P.meta?.updatedAt;
    let timeTxt = '';
    if (ts) {
      try {
        timeTxt = new Intl.DateTimeFormat('es-CL', {
          timeZone: 'America/Santiago',
          hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
        }).format(new Date(ts)) + ' hrs (CL)';
      } catch {}
    }
    const countLive = Object.keys(platLiveCache.items).length + (P.meta?.liveCount || 0);
    const isLive = countLive > 0;
    panel.innerHTML = `
      <div class="prime-sync-badge ${isLive ? 'is-live' : ''}">
        <span class="${isLive ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loadingLive ? 'Sincronizando ventas 48h…' : isLive ? 'Precios reales en vivo (48h)' : 'Sincronizando warframe.market…'}</b>
          <small>${isLive ? `warframe.market + DE · ${timeTxt}` : 'Consultando mercado en vivo'}</small>
        </div>
      </div>
      <button class="btn ghost prime-refresh-btn" id="btn-refresh-plat" ${loadingLive ? 'disabled' : ''}>${loadingLive ? '⏳ Cargando…' : '🔄 Actualizar'}</button>
    `;
  }

  function renderServerRadar() {
    const box = $('#plat-server-radar', root);
    if (!box || !wsState) return;
    const now = Date.now();

    const activeFissures = (wsState.fissures || []).filter((f) => f.expiry && new Date(f.expiry).getTime() > now);
    const isCascade = (f) => /cascade|cascada/i.test(f.missionType || '') || /tuvul/i.test(f.node || '');
    const spCascade = activeFissures.find((f) => isCascade(f) && f.isHard);
    const normCascade = activeFissures.find((f) => isCascade(f) && !f.isHard);

    const cetus = wsState.cetusCycle || {};
    const isNight = cetus.isDay === false;

    const baro = wsState.voidTrader || {};
    const baroTarget = baro.active ? baro.expiry : baro.activation;

    const arby = wsState.arbitration || {};

    // Recomendación inteligente automática según lo que está activo en el servidor ahora mismo
    let recIcon = '💎';
    let recTitle = 'Abre Reliquias o Bóvedas en Deimos';
    let recDetail = 'Buen momento para farmear Sets Prime de alta demanda o Mods Corruptos de venta rápida.';
    if (spCascade) {
      recIcon = '🔥';
      recTitle = '¡Cascada del Vacío (Camino de Acero) activa ahora!';
      recDetail = 'Aprovecha ahora: farmeas Arcanos de Zariman + partes Prime + Esencia de Acero al mismo tiempo.';
    } else if (isNight) {
      recIcon = '🌙';
      recTitle = 'Fase Nocturna en Cetus activa ahora';
      recDetail = 'Ideal para cacería de Tridolon (Arcanos legendarios) mientras dure la noche.';
    } else if (baro.active) {
      recIcon = '🪙';
      recTitle = 'Baro Ki’Teer está en el Repetidor ahora';
      recDetail = 'Momento pico para vender tu Basura Prime (Prime Junk) por platino inmediato.';
    } else if (normCascade) {
      recIcon = '🌀';
      recTitle = 'Cascada del Vacío activa en Zariman';
      recDetail = 'Excelente para acumular Arcanos de Zariman y abrir reliquias rápido.';
    }

    box.innerHTML = `
      <div class="plat-rec-banner">
        <span class="plat-rec-ico">${recIcon}</span>
        <div class="plat-rec-text">
          <span class="plat-rec-kicker">RECOMENDACIÓN AHORA MISMO</span>
          <b>${esc(recTitle)}</b>
          <span class="muted small"> — ${esc(recDetail)}</span>
        </div>
        <a href="#/status" class="plat-rec-link">Ver Estado en Vivo →</a>
      </div>

      <div class="plat-radar-grid">
        <a href="#/status" class="plat-radar-card ${spCascade ? 'is-hot' : normCascade ? 'is-ok' : ''}">
          <div class="radar-top">
            <span class="radar-title">🌀 Cascada del Vacío</span>
            <span class="radar-pill ${spCascade ? 'hot' : normCascade ? 'ok' : ''}">${spCascade ? 'SP ACTIVA' : normCascade ? 'ACTIVA' : 'En espera'}</span>
          </div>
          <b>${spCascade ? 'Camino de Acero activo' : normCascade ? 'Fisura Normal activa' : 'Sin fisura en Zariman'}</b>
          <small class="muted">${(spCascade || normCascade) ? `Quedan <span class="radar-cd" data-expiry="${esc((spCascade || normCascade).expiry)}">${formatCountdown((spCascade || normCascade).expiry)}</span>` : 'Rota automáticamente cada hora'}</small>
        </a>

        <a href="#/status" class="plat-radar-card ${isNight ? 'is-hot' : ''}">
          <div class="radar-top">
            <span class="radar-title">🌙 Cetus · Eidolons</span>
            <span class="radar-pill ${isNight ? 'hot' : ''}">${isNight ? 'NOCHE' : 'Día'}</span>
          </div>
          <b>${isNight ? 'Tridolon disponible' : 'Esperando noche'}</b>
          <small class="muted">${cetus.expiry ? `${isNight ? 'Termina en' : 'Noche en'} <span class="radar-cd" data-expiry="${esc(cetus.expiry)}">${formatCountdown(cetus.expiry)}</span>` : 'Ciclo de Llanuras'}</small>
        </a>

        <a href="#/status" class="plat-radar-card ${baro.active ? 'is-gold' : ''}">
          <div class="radar-top">
            <span class="radar-title">🪙 Baro Ki’Teer</span>
            <span class="radar-pill ${baro.active ? 'gold' : ''}">${baro.active ? 'EN REPETIDOR' : 'En viaje'}</span>
          </div>
          <b>${baro.active ? 'Pico de Prime Junk' : 'Guarda Basura Prime'}</b>
          <small class="muted">${baroTarget ? `${baro.active ? 'Se va en' : 'Llega en'} <span class="radar-cd" data-expiry="${esc(baroTarget)}">${formatCountdown(baroTarget)}</span>` : 'Cada 14 días'}</small>
        </a>

        <a href="#/status" class="plat-radar-card is-ok">
          <div class="radar-top">
            <span class="radar-title">⚡ Arbitraje actual</span>
            <span class="radar-pill ok">Vitus + Endo</span>
          </div>
          <b>${esc(translateNode(arby.node || 'Mapa Estelar'))}</b>
          <small class="muted">${esc(arby.type || 'Misión Infinita')}${arby.expiry ? ` · <span class="radar-cd" data-expiry="${esc(arby.expiry)}">${formatCountdown(arby.expiry)}</span>` : ''}</small>
        </a>
      </div>
    `;
  }

  function getTopPrimeSetsLive(limit = 12, sortMode = 'hot') {
    const sets = (D.primes || []).filter((s) => s.slug && price(s.slug) > 0).map((s) => {
      const sp = price(s.slug);
      const vol = P.prices[s.slug]?.vol || 0;
      const sum = s.parts.reduce((a, p) => a + (price(p.slug) || 0), 0);
      const spread = sum > 0 ? sp - sum : 0;
      const hotScore = sp * Math.sqrt(Math.max(vol, 1));
      return { s, sp, vol, sum, spread, hotScore };
    });
    sets.sort((a, b) => {
      if (sortMode === 'price') return b.sp - a.sp;
      if (sortMode === 'vol') return b.vol - a.vol || b.sp - a.sp;
      if (sortMode === 'spread') return b.spread - a.spread || b.sp - a.sp;
      return b.hotScore - a.hotScore;
    });
    return sets.slice(0, limit);
  }

  function computeLivePrimeJunk(ducatTier) {
    const pricesList = [];
    for (const s of (D.primes || [])) {
      for (const p of (s.parts || [])) {
        if (p.d === ducatTier) {
          const pr = price(p.slug);
          if (pr && pr > 0) pricesList.push(pr);
        }
      }
    }
    if (!pricesList.length) return null;
    pricesList.sort((a, b) => a - b);
    const slice = pricesList.slice(0, Math.max(5, Math.floor(pricesList.length * 0.25)));
    const avgLow = Math.round((slice.reduce((a, b) => a + b, 0) / slice.length) * 10) / 10;
    const perPartMin = Math.max(1, Math.floor(avgLow));
    const perPartMax = Math.max(perPartMin + 1, Math.ceil(avgLow + (ducatTier === 100 ? 2 : 1)));
    return {
      perPart: `${perPartMin} – ${perPartMax} pl`,
      batch6: `${perPartMin * 6} – ${perPartMax * 6} pl`,
      floorSample: avgLow,
    };
  }

  function renderItemChip(item) {
    const slug = item.slug;
    const it = slug ? D.mk[slug] : null;
    const imgSrc = item.imgOverride || slugImg(slug) || (item.name ? modImg(item.name) : '');
    const live = slug ? platLiveCache.items[slug] : null;
    const p = live?.r0 ?? (slug ? price(slug) : null);
    const vol = live?.totalVol ?? (slug ? (P.prices[slug]?.vol || 0) : 0);
    const nameEs = it?.n ? t(it.n, item.name) : item.name;
    const hasMax = live && live.maxRank != null && live.maxPrice != null && live.maxPrice > (p || 0);
    const isArcane = live?.maxRank === 5 && /arcane|molt|cascadia|melee_|secondary_/i.test(slug || '');
    const endoDelta = (hasMax && !isArcane && p != null) ? (live.maxPrice - p) : null;

    return `
      <div class="plat-card-v3">
        <div class="plat-card-main">
          <div class="plat-card-art">
            ${img(imgSrc, 'plat-item-img', nameEs)}
          </div>
          <div class="plat-card-body">
            <div class="plat-card-title-row">
              <span class="plat-item-name">${esc(nameEs)}</span>
              ${item.from ? `<span class="plat-source-tag">${esc(item.from)}</span>` : ''}
            </div>
            <p class="plat-item-note">${esc(item.note || '')}</p>
          </div>
          <div class="plat-card-cta">
            ${slug ? platBtn(slug, p, '') : ''}
            <small class="${live?.live || P.prices[slug]?.live ? 'live-micro' : 'muted'}">${live?.live ? '● R0 · 48h' : P.prices[slug]?.live ? '● En vivo' : 'Ver ofertas'}</small>
          </div>
        </div>
        ${(vol > 0 || hasMax) ? `
          <div class="plat-card-foot">
            <div class="plat-foot-metrics">
              ${vol > 0 ? `<span class="plat-metric-vol ${vol >= 60 ? 'is-hot' : ''}" title="Ventas cerradas promedio por día en warframe.market">🔥 ${fmt(Math.round(vol))}/día</span>` : ''}
              ${hasMax ? `<span class="plat-metric-max" title="Precio real en rango máximo (ventas cerradas 48h)">★ R${live.maxRank}: <b>${fmt(live.maxPrice)}p</b>${endoDelta && endoDelta > 10 ? ` <em>+${fmt(endoDelta)}p Endo</em>` : ''}</span>` : ''}
            </div>
            ${slug ? `<button class="plat-foot-link" data-act="orders" data-slug="${esc(slug)}">Ofertas ↗</button>` : ''}
          </div>
        ` : ''}
      </div>
    `;
  }

  function renderPrimeSetChip(entry) {
    const { s, sp, vol, sum, spread } = entry;
    const setNameEs = t(s.set, s.set);
    const setImgSrc = slugImg(s.slug) || (s.img ? imgC(s.img) : '');
    return `
      <div class="plat-card-v3 is-prime-card">
        <div class="plat-card-main">
          <div class="plat-card-art is-gold">
            ${img(setImgSrc, 'plat-item-img', setNameEs)}
          </div>
          <div class="plat-card-body">
            <div class="plat-card-title-row">
              <span class="plat-item-name">${esc(setNameEs)}</span>
              <span class="plat-source-tag ${s.vaulted ? 'is-vault' : 'is-ok'}">${s.vaulted ? '🔒 Vaulted' : 'Disponible'}</span>
            </div>
            <p class="plat-item-note">Set completo · ${s.parts.length} componentes</p>
          </div>
          <div class="plat-card-cta">
            ${platBtn(s.slug, sp, '')}
            <small class="live-micro">● En vivo</small>
          </div>
        </div>
        <div class="plat-card-foot">
          <div class="plat-foot-metrics">
            ${vol > 0 ? `<span class="plat-metric-vol ${vol >= 40 ? 'is-hot' : ''}">🔥 ${fmt(vol)} ventas hoy</span>` : ''}
            ${sum > 0 ? `<span class="plat-metric-spread ${spread > 0 ? 'pos' : ''}">Piezas: ${fmt(sum)}p ${spread !== 0 ? `(${spread > 0 ? '+' : ''}${spread}p)` : ''}</span>` : ''}
          </div>
          <button class="plat-foot-link" data-act="orders" data-slug="${esc(s.slug)}">Ofertas ↗</button>
        </div>
      </div>
    `;
  }

  function routeLiveRangeBadge(route) {
    if (route.dynamicPrimes) {
      const top = getTopPrimeSetsLive(8, 'hot');
      if (!top.length) return 'Precios en vivo';
      const minP = Math.min(...top.map((x) => x.sp));
      const maxP = Math.max(...top.map((x) => x.sp));
      return `💰 Sets hoy: ${fmt(minP)} – ${fmt(maxP)} pl`;
    }
    const vals = (route.items || []).map((it) => platLiveCache.items[it.slug]?.r0 ?? price(it.slug)).filter((v) => v != null && v > 0);
    const maxVals = (route.items || []).map((it) => platLiveCache.items[it.slug]?.maxPrice).filter((v) => v != null && v > 0);
    const totalVol = (route.items || []).reduce((acc, it) => acc + (platLiveCache.items[it.slug]?.totalVol || 0), 0);
    if (!vals.length) return 'Consultando mercado…';
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const maxHi = maxVals.length ? Math.max(...maxVals) : null;
    return `💰 Hoy R0: ${lo}–${hi}p${maxHi ? ` · Hasta ${maxHi}p max` : ''}${totalVol >= 20 ? ` · 🔥 ${fmt(Math.round(totalVol))} ventas/día` : ''}`;
  }

  function draw() {
    renderSyncPanel();
    const q = norm(S.q);
    const container = $('#plat-results', root);
    let html = '';

    if (S.tab === 'radar') {
      ensureGroups(['corrupt', 'arcanes']);
      const topPrimes = getTopPrimeSetsLive(6, 'hot');
      const allLiveMods = [
        ...PLAT_ROUTES.filter((r) => r.liveGroup === 'corrupt' || r.liveGroup === 'galvanized').flatMap((r) => r.items),
        ...EXTRA_MODS_LIVE,
      ];
      const topMods = allLiveMods
        .map((m) => ({ ...m, _p: platLiveCache.items[m.slug]?.r0 ?? price(m.slug) ?? 0, _vol: platLiveCache.items[m.slug]?.totalVol ?? 0, _max: platLiveCache.items[m.slug]?.maxPrice ?? 0 }))
        .sort((a, b) => (b._max || b._p) * Math.sqrt(Math.max(b._vol, 1)) - (a._max || a._p) * Math.sqrt(Math.max(a._vol, 1)))
        .slice(0, 6);

      const arcaneItems = PLAT_ROUTES.filter((r) => r.liveGroup === 'arcanes').flatMap((r) => r.items);
      const topArcanes = arcaneItems
        .map((a) => ({ ...a, _r5: platLiveCache.items[a.slug]?.maxPrice ?? (price(a.slug) || 0), _vol: platLiveCache.items[a.slug]?.totalVol ?? 0 }))
        .sort((a, b) => b._r5 - a._r5)
        .slice(0, 6);

      html = `
        <div class="plat-radar-sections">
          <article class="card wide">
            <header class="plat-sec-head">
              <div>
                <h3>💎 Top 6 Sets Prime Más Rentables HOY (Precio × Demanda real)</h3>
                <p class="muted small">Calculado en vivo con los precios y volumen de ventas completadas hoy en warframe.market.</p>
              </div>
              <button class="btn ghost small-btn" data-jump-tab="primes">Ver todos + Prime Junk →</button>
            </header>
            <div class="plat-items-grid">${topPrimes.map(renderPrimeSetChip).join('')}</div>
          </article>

          <article class="card wide">
            <header class="plat-sec-head">
              <div>
                <h3>🪙 Top Mods Más Líquidos & Ganancia con Endo (48h reales)</h3>
                <p class="muted small">Incluye precio en vivo R0, precio real maxeado a R10 y ventas reales por día.</p>
              </div>
              <button class="btn ghost small-btn" data-jump-tab="mods">Ver todos los Mods →</button>
            </header>
            <div class="plat-items-grid">${topMods.map(renderItemChip).join('')}</div>
          </article>

          <article class="card wide">
            <header class="plat-sec-head">
              <div>
                <h3>🔮 Top Arcanos Mejor Pagados Hoy (R0 y R5 reales)</h3>
                <p class="muted small">Precios reales cerrados en las últimas 48h de Eidolon, Sanctum Anatomica y Zariman.</p>
              </div>
              <button class="btn ghost small-btn" data-jump-tab="arcanes">Ver todos los Arcanos →</button>
            </header>
            <div class="plat-items-grid">${topArcanes.map(renderItemChip).join('')}</div>
          </article>

          ${weeklyRivens.length ? `
            <article class="card wide">
              <header class="plat-sec-head">
                <div>
                  <h3>🌀 Top 6 Rivens Mejor Pagados ESTA SEMANA (Registro Oficial DE)</h3>
                  <p class="muted small">Datos oficiales semanales de Digital Extremes (<code>weeklyRivensPC.json</code>). Si te sale un Riven de estas armas, vale una fortuna.</p>
                </div>
                <button class="btn ghost small-btn" data-jump-tab="special">Ver Top 15 Rivens →</button>
              </header>
              <div class="plat-rivens-grid">
                ${weeklyRivens.slice(0, 6).map((rv, idx) => `
                  <a class="plat-riven-card" href="#/rivens">
                    <span class="rank-pill ${idx < 3 ? 'rank-' + (idx + 1) : ''}">#${idx + 1}</span>
                    ${img(catImg(rv.name), 'plat-item-img', rv.name)}
                    <div class="plat-riven-info">
                      <b>${esc(t(rv.name, rv.name))}</b>
                      <small class="muted">${esc(rv.slot)} · 🔥 Pop ${rv.rivenPop}</small>
                    </div>
                    <div class="plat-riven-price">
                      <span class="plat"><b>~${fmt(rv.rivenAvg)}</b><i class="coin"></i></span>
                      <small class="muted">mediana ${fmt(rv.rivenMed)}p</small>
                    </div>
                  </a>
                `).join('')}
              </div>
            </article>
          ` : ''}
        </div>
      `;
    } else if (S.tab === 'routes') {
      ensureGroups(['corrupt', 'syndicates', 'galvanized', 'arcanes']);
      const filteredRoutes = PLAT_ROUTES.filter((r) => {
        if (S.level !== 'all' && r.level !== S.level) return false;
        if (!q) return true;
        return norm(r.title).includes(q) || norm(r.desc).includes(q) || norm(r.location).includes(q) || (r.items || []).some((it) => norm(it.name).includes(q));
      });

      const levelFilterBar = `
        <div class="plat-level-bar">
          <span class="muted small">Filtrar por tu nivel:</span>
          <div class="seg" id="plat-level-seg">
            <button data-lv="all" class="${S.level === 'all' ? 'on' : ''}">Todos</button>
            <button data-lv="Principiante" class="${S.level === 'Principiante' ? 'on' : ''}">🌱 Principiante</button>
            <button data-lv="Intermedio" class="${S.level === 'Intermedio' ? 'on' : ''}">⚡ Intermedio</button>
            <button data-lv="Avanzado" class="${S.level === 'Avanzado' ? 'on' : ''}">🔥 Avanzado</button>
          </div>
        </div>
      `;

      html = levelFilterBar + (filteredRoutes.map((r) => `
        <article class="card wide plat-route-card plat-route-v3">
          <header class="plat-route-header">
            <div class="plat-route-head-left">
              <div class="meta">
                <span class="badge ${r.badgeClass}">${esc(r.level)}</span>
                <span class="plat-range-pill">${esc(routeLiveRangeBadge(r))}</span>
              </div>
              <h3>${esc(r.title)}</h3>
            </div>
          </header>

          <p class="plat-route-desc">${esc(r.desc)}</p>

          <div class="plat-route-meta-grid">
            <div class="plat-meta-box"><span>📍 Ubicación</span><b>${esc(r.location)}</b></div>
            <div class="plat-meta-box"><span>🛡️ Equipamiento ideal</span><b>${esc(r.gear)}</b></div>
          </div>

          <div class="plat-items-section-title">Artículos clave · precios reales hoy</div>
          <div class="plat-items-grid plat-grid-v3">
            ${r.dynamicPrimes
              ? getTopPrimeSetsLive(8, 'hot').map(renderPrimeSetChip).join('')
              : (r.items || []).map(renderItemChip).join('')}
          </div>

          <div class="plat-strategy-v3">
            <span class="plat-strat-kicker">💡 ESTRATEGIA DE OPTIMIZACIÓN</span>
            <p>${esc(r.strategy)}</p>
          </div>
        </article>
      `).join('') || '<div class="notice">No se encontraron rutas con ese filtro.</div>');
    } else if (S.tab === 'mods') {
      ensureGroups(['corrupt', 'syndicates', 'galvanized', 'primed']);
      const allModItems = [];
      PLAT_ROUTES.filter((r) => ['corrupt', 'syndicates', 'galvanized'].includes(r.liveGroup)).forEach((r) => {
        (r.items || []).forEach((it) => {
          if (!allModItems.some((x) => x.slug === it.slug)) allModItems.push({ ...it, from: r.title.split(':')[0].split('(')[0].trim() });
        });
      });
      EXTRA_MODS_LIVE.forEach((m) => {
        if (!allModItems.some((x) => x.slug === m.slug)) allModItems.push(m);
      });

      let filtered = allModItems.filter((m) => !q || norm(m.name).includes(q) || norm(m.note).includes(q) || norm(m.from || '').includes(q));
      filtered.sort((a, b) => {
        const la = platLiveCache.items[a.slug];
        const lb = platLiveCache.items[b.slug];
        const pa = la?.r0 ?? price(a.slug) ?? 0;
        const pb = lb?.r0 ?? price(b.slug) ?? 0;
        if (S.modSort === 'endo') {
          const ea = (la?.maxPrice && pa) ? (la.maxPrice - pa) : 0;
          const eb = (lb?.maxPrice && pb) ? (lb.maxPrice - pb) : 0;
          return eb - ea || pb - pa;
        }
        if (S.modSort === 'vol') return (lb?.totalVol || 0) - (la?.totalVol || 0) || pb - pa;
        if (S.modSort === 'max') return (lb?.maxPrice || pb) - (la?.maxPrice || pa);
        return pb - pa;
      });

      html = `
        <article class="card wide">
          <header class="plat-sec-head">
            <div>
              <h3>🪙 Mods Más Rentables en Vivo (Ventas cerradas 48h)</h3>
              <p class="muted small">Compara en tiempo real el precio R0, el precio maxeado a R10 y cuántas copias se venden al día para convertir tu Endo en platino.</p>
            </div>
            <div class="seg" id="plat-mod-sort">
              <button data-ms="r0" class="${S.modSort === 'r0' ? 'on' : ''}">💰 Mayor R0</button>
              <button data-ms="endo" class="${S.modSort === 'endo' ? 'on' : ''}">⚡ Mayor Ganancia Endo</button>
              <button data-ms="vol" class="${S.modSort === 'vol' ? 'on' : ''}">🔥 Más Vendidos/día</button>
            </div>
          </header>
          <div class="plat-items-grid">${filtered.map(renderItemChip).join('')}</div>
        </article>
      `;
    } else if (S.tab === 'primes') {
      let sets = getTopPrimeSetsLive(163, S.primeSort);
      if (q) {
        sets = sets.filter((x) => norm(t(x.s.set, x.s.set)).includes(q) || norm(x.s.set).includes(q));
      }
      html = `
        <article class="card wide">
          <header class="plat-sec-head">
            <div>
              <h3>💎 Sets Prime Más Rentables HOY (En Vivo)</h3>
              <p class="muted small">Sincronizado en tiempo real con warframe.market. Compara el precio del set completo frente a la suma de sus piezas sueltas.</p>
            </div>
            <div class="seg" id="plat-prime-sort">
              <button data-ps="hot" class="${S.primeSort === 'hot' ? 'on' : ''}">🔥 Top Rentables Hoy</button>
              <button data-ps="price" class="${S.primeSort === 'price' ? 'on' : ''}">💰 Más Caros</button>
              <button data-ps="vol" class="${S.primeSort === 'vol' ? 'on' : ''}">📈 Más Vendidos Hoy</button>
              <button data-ps="spread" class="${S.primeSort === 'spread' ? 'on' : ''}">⚖️ Mayor Bonus Set</button>
            </div>
          </header>
          <div class="plat-items-grid">${sets.slice(0, 18).map(renderPrimeSetChip).join('')}</div>
        </article>

        <article class="card wide">
          <header>
            <div>
              <h3>⚖️ Cotización Real de "Prime Junk" (Calculada en Vivo Hoy)</h3>
              <p class="muted small">Calculado automáticamente con el piso actual de precios de piezas Prime de 15, 45 y 100 ducados en warframe.market.</p>
            </div>
          </header>
          <table class="tbl">
            <thead><tr><th>Rareza / Ducados</th><th>Lote de 6 partes (Hoy)</th><th>Por pieza (Hoy)</th><th>Consejo de Venta</th></tr></thead>
            <tbody>
              ${PRIME_JUNK_RATES.map((j) => {
                const liveJ = computeLivePrimeJunk(j.ducats);
                return `<tr>
                  <td><b>${esc(j.tier)}</b></td>
                  <td><span class="badge ok">${liveJ ? esc(liveJ.batch6) : 'Calculando…'}</span></td>
                  <td><b>${liveJ ? esc(liveJ.perPart) : '—'}</b></td>
                  <td><small class="muted">${esc(j.tip)}</small></td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </article>
      `;
    } else if (S.tab === 'arcanes') {
      ensureGroups(['arcanes']);
      const allArcanes = [];
      PLAT_ROUTES.filter((r) => r.liveGroup === 'arcanes').forEach((r) => {
        (r.items || []).forEach((it) => {
          if (!allArcanes.some((x) => x.slug === it.slug)) allArcanes.push({ ...it, from: r.title.split(':')[0].split('(')[0].trim() });
        });
      });
      const filteredArcanes = allArcanes
        .filter((a) => !q || norm(a.name).includes(q) || norm(a.note).includes(q) || norm(a.from || '').includes(q))
        .sort((a, b) => {
          const ma = platLiveCache.items[a.slug]?.maxPrice ?? price(a.slug) ?? 0;
          const mb = platLiveCache.items[b.slug]?.maxPrice ?? price(b.slug) ?? 0;
          return mb - ma;
        });

      html = `
        <article class="card wide">
          <header>
            <div>
              <h3>🔮 Arcanos Más Valiosos HOY (Ordenados por precio real R5)</h3>
              <p class="muted small">Precios reales cerrados en las últimas 48h en warframe.market (R0 suelto y R5 completo de 21 copias) + ventas diarias.</p>
            </div>
          </header>
          <div class="plat-items-grid">${filteredArcanes.map(renderItemChip).join('')}</div>
          <div class="build-strategy-box plat-strategy-box">
            <h4>💡 Truco de Disolución de Arcanos en Vosfor (Sanctum Anatomica)</h4>
            <p>Habla con <b>Loid</b> en el Sanctum Anatomica de Deimos y usa <i>Disolución de Arcanos</i>. Puedes desintegrar arcanos baratos de Acólitos de Camino de Acero y canjear paquetes de colección (como <b>Eidolon</b> o <b>Necralisk</b>) según los arcanos R5 mejor pagados hoy en la lista superior.</p>
          </div>
        </article>
      `;
    } else if (S.tab === 'special') {
      ensureGroups(['special']);
      const filteredSpecial = SPECIAL_PLAT_ITEMS.filter((s) => !q || norm(s.name).includes(q) || norm(s.note).includes(q));
      const filteredRivens = weeklyRivens.filter((rv) => !q || norm(rv.name).includes(q) || norm(t(rv.name, rv.name)).includes(q));

      html = `
        <article class="card wide">
          <header>
            <div>
              <h3>⚔️ Necramechs & Armas Vandal (Precios Reales 48h)</h3>
              <p class="muted small">Sets comerciales fuera de reliquias con precio real y volumen de ventas en warframe.market.</p>
            </div>
          </header>
          <div class="plat-items-grid">${filteredSpecial.map(renderItemChip).join('')}</div>
        </article>

        <article class="card wide">
          <header>
            <div>
              <h3>🌀 Top Rivens Mejor Pagados ESTA SEMANA (Digital Extremes Oficial)</h3>
              <p class="muted small">Extraído automáticamente del reporte oficial semanal de intercambios de PC (<code>weeklyRivensPC.json</code>). Excelente referencia para saber qué Rivens velados/rolados dejarse para vender caro.</p>
            </div>
          </header>
          ${filteredRivens.length ? `
            <div class="plat-rivens-grid">
              ${filteredRivens.map((rv, idx) => `
                <a class="plat-riven-card" href="#/rivens">
                  <span class="rank-pill ${idx < 3 ? 'rank-' + (idx + 1) : ''}">#${idx + 1}</span>
                  ${img(catImg(rv.name), 'plat-item-img', rv.name)}
                  <div class="plat-riven-info">
                    <b>${esc(t(rv.name, rv.name))}</b>
                    <small class="muted">${esc(rv.slot)} · 🔥 Pop semanal: ${rv.rivenPop}</small>
                  </div>
                  <div class="plat-riven-price">
                    <span class="plat"><b>~${fmt(rv.rivenAvg)}</b><i class="coin"></i></span>
                    <small class="muted">mediana ${fmt(rv.rivenMed)}p</small>
                  </div>
                </a>
              `).join('')}
            </div>
          ` : '<div class="notice">⏳ Cargando reporte semanal oficial de Rivens de Digital Extremes…</div>'}
        </article>
      `;
    } else if (S.tab === 'tips') {
      const filteredTips = PLAT_TIPS.filter((tip) => !q || norm(tip.title).includes(q) || norm(tip.body).includes(q));
      html = `
        <div class="plat-tips-container">
          ${filteredTips.map((tip) => `
            <article class="card plat-tip-card">
              <h3>${esc(tip.title)}</h3>
              <p>${esc(tip.body)}</p>
            </article>
          `).join('')}
        </div>
      `;
    }

    container.innerHTML = html;
  }

  const radarTimer = setInterval(() => {
    if (!root.isConnected) { clearInterval(radarTimer); return; }
    $$('#plat-server-radar [data-expiry]', root).forEach((el) => {
      const exp = el.dataset.expiry;
      if (exp) el.textContent = formatCountdown(exp);
    });
  }, 1000);

  root.addEventListener('input', debounce((e) => {
    if (e.target.dataset.k === 'q') {
      S.q = e.target.value;
      draw();
    }
  }, 150));

  root.addEventListener('click', async (e) => {
    const refBtn = e.target.closest('#btn-refresh-plat');
    if (refBtn) {
      const groupsByTab = {
        radar: ['corrupt', 'arcanes'],
        routes: ['corrupt', 'syndicates', 'galvanized', 'arcanes'],
        mods: ['corrupt', 'syndicates', 'galvanized', 'primed'],
        arcanes: ['arcanes'],
        special: ['special'],
      };
      if (P.reloadPrices) P.reloadPrices(true);
      loadServerAndRivens(true);
      await ensureGroups(groupsByTab[S.tab] || ['corrupt', 'arcanes'], true);
      return;
    }

    const jump = e.target.closest('[data-jump-tab]');
    if (jump) {
      S.tab = jump.dataset.jumpTab;
      $$('#plat-seg button', root).forEach((x) => x.classList.toggle('on', x.dataset.tab === S.tab));
      draw();
      return;
    }

    const ms = e.target.closest('#plat-mod-sort button');
    if (ms) {
      S.modSort = ms.dataset.ms;
      draw();
      return;
    }

    const ps = e.target.closest('#plat-prime-sort button');
    if (ps) {
      S.primeSort = ps.dataset.ps;
      draw();
      return;
    }

    const lv = e.target.closest('#plat-level-seg button');
    if (lv) {
      S.level = lv.dataset.lv;
      draw();
      return;
    }

    const b = e.target.closest('#plat-seg button');
    if (!b) return;
    S.tab = b.dataset.tab;
    $$('#plat-seg button', root).forEach((x) => x.classList.toggle('on', x === b));
    draw();
  });

  draw();
  loadServerAndRivens(false);
  return draw;
}
