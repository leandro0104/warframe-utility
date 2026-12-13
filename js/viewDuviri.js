// Vista interactiva del Mapa Oficial de Duviri (Cuevas, Recursos, Islas por Espiral en Vivo)
import { $, $$, esc, fmt, norm } from './util.js';
import { fetchWorldState, formatCountdown } from './viewStatus.js?v=28.5';

let duviriMapCache = null;

const SPIRALS = {
  joy: {
    id: 'joy',
    name: 'Alegría',
    en: 'Joy',
    icon: '☀️',
    color: '#fbbf24',
    desc: 'Cielo dorado. Archarbor y El Anfiteatro están activos; Prisión de Kullervo está oculta.',
  },
  anger: {
    id: 'anger',
    name: 'Ira',
    en: 'Anger',
    icon: '🔥',
    color: '#ef4444',
    desc: 'Cielo carmesí. Prisión de Kullervo y El Anfiteatro están activos; Archarbor está oculta.',
  },
  envy: {
    id: 'envy',
    name: 'Envidia',
    en: 'Envy',
    icon: '💚',
    color: '#22c55e',
    desc: 'Cielo esmeralda. Archarbor y El Anfiteatro están activos; Prisión de Kullervo está oculta.',
  },
  sorrow: {
    id: 'sorrow',
    name: 'Tristeza',
    en: 'Sorrow',
    icon: '🌧️',
    color: '#38bdf8',
    desc: 'Lluvia azulada. Prisión de Kullervo y Archarbor están ACTIVAS al mismo tiempo; El Anfiteatro está oculto.',
  },
  fear: {
    id: 'fear',
    name: 'Miedo',
    en: 'Fear',
    icon: '🟣',
    color: '#a855f7',
    desc: 'Niebla violeta. Prisión de Kullervo y El Anfiteatro están activos; Archarbor está oculta.',
  },
};

const GROUPS = [
  { key: 'resources', label: '🌿 Recursos de Duviri' },
  { key: 'explore', label: '🗺️ Cuevas, Pesca, Cripta y Viaje' },
  { key: 'activities', label: '🧩 Enigmas y Actividades' },
  { key: 'collectibles', label: '📜 Coleccionables y Códice' },
];

const EXTRA_DUVIRI_RESOURCES = [
  {
    icon: '⛓️',
    name: 'Abrazadera de Pathos',
    where: 'Derrotar al Orowyrm final (10 en Normal · 15 en Camino de Acero)',
    tip: 'Juega "La Historia Solitaria" para carreras de 10–15 min. Los 3 portales opcionales de La Cripta en Experiencia Duviri dan extras.',
  },
  {
    icon: '💠',
    name: 'Médula Rúnica',
    where: 'Exclusiva de La Cripta (El Circuito o Portales de La Cripta)',
    tip: 'Rompe todos los depósitos azulados brillantes entre oleadas dentro de La Cripta (afectado por Potenciador de Recursos).',
  },
  {
    icon: '⚔️',
    name: 'Perdición de Kullervo',
    where: 'Prisión de Kullervo (solo en Espirales de Ira, Tristeza o Miedo)',
    tip: 'Vence a Kullervo (4–8 por duelo) y completa el Orowyrm final para que se guarden en tu inventario.',
  },
  {
    icon: '🪨',
    name: 'Aggripiedra y Lamentus',
    where: 'Toda Duviri (Formaciones rocosas Aggri y enemigos Dax)',
    tip: 'Se acumulan de forma pasiva al destruir rocas brillantes y derrotar patrullas Dax mientras recorres los decretos.',
  },
  {
    icon: '🐟',
    name: 'Colmillo de Fauce y Guijarro Nacarado',
    where: 'Lagos de Pesca (Fauce Dorada — 15 puntos marcados en el mapa)',
    tip: 'Activa el filtro "🐟 Pesca (Fauce Dorada)" arriba; llena la barra de alimentación antes de terminar el temporizador.',
  },
  {
    icon: '💡',
    name: 'Truco clave para no perder el farmeo',
    where: 'Guardar inventario al farmear en solitario',
    tip: 'Cuando termines de recoger Tasoma o plantas en La Experiencia de Duviri, completa al menos 1 Decreto (ej. Komi o cofre rápido) antes de salir para que Warframe guarde todo tu botín.',
  },
];

// Cálculo determinista oficial del ciclo de Duviri (rotación fija cada 2h exactas: Sorrow -> Fear -> Joy -> Anger -> Envy)
const DUVIRI_CYCLE_MS = 2 * 60 * 60 * 1000;
const DUVIRI_ROTATION = ['sorrow', 'fear', 'joy', 'anger', 'envy'];

function computeExactDuviriCycle(nowMs = Date.now()) {
  const bucket = Math.floor(nowMs / DUVIRI_CYCLE_MS);
  const state = DUVIRI_ROTATION[((bucket % 5) + 5) % 5];
  return {
    state,
    activation: new Date(bucket * DUVIRI_CYCLE_MS).toISOString(),
    expiry: new Date((bucket + 1) * DUVIRI_CYCLE_MS).toISOString(),
  };
}

export function duviriMapView(root) {
  let mapData = duviriMapCache;
  let loading = !mapData;
  let loadError = null;

  const initialCycle = computeExactDuviriCycle();
  let liveSpiral = initialCycle.state; // 'joy' | 'anger' | 'envy' | 'sorrow' | 'fear'
  let liveExpiry = initialCycle.expiry;
  let selectedSpiral = 'live'; // 'live' o uno de los 5 espirales
  let filterQ = '';
  let showLandmarks = true;
  let isExpanded = false;

  // Categorías activas por defecto: Tasoma + Entradas de Cuevas (limpio y súper útil al instante)
  const activeCats = new Set(['tasoma', 'cave']);
  let selectedDetail = null; // marcador o landmark seleccionado

  // Estado Pan & Zoom
  const cam = { scale: 1, tx: 0, ty: 0, dragging: false, startX: 0, startY: 0, moved: false };
  let timerInterval = null;

  root.innerHTML = `
    <section class="page-head prime-head-v2">
      <div class="prime-head-top">
        <div>
          <h1>🐉 Mapa Interactivo de Duviri</h1>
          <p>Mapa oficial real de Duviri <b>con todas las cuevas dibujadas</b> y <b>coordenadas exactas</b> de recursos, entradas de cuevas, lagos de Fauce Dorada, portales de La Cripta y las islas que cambian según el <b>Espiral de Emoción en vivo</b>.</p>
        </div>
        <div class="prime-sync-panel" id="duviri-sync-panel"></div>
      </div>
    </section>

    <div class="duviri-spiral-banner" id="duviri-spiral-banner"></div>

    <div class="duviri-workspace" id="duviri-workspace">
      <aside class="duviri-sidebar">
        <div class="duviri-presets">
          <button class="mini-pill on" data-preset="tasoma">🍄 Tasoma + Cuevas</button>
          <button class="mini-pill" data-preset="resources">🌿 Todos los Recursos</button>
          <button class="mini-pill" data-preset="explore">🌀 Cripta + Pesca + Viaje</button>
          <button class="mini-pill" data-preset="puzzles">🦉 Enigmas Búho</button>
          <button class="mini-pill" data-preset="clear">🧹 Limpiar</button>
        </div>

        <input type="search" id="duviri-cat-search" placeholder="🔍 Filtrar recurso o capa (ej. Tasoma, Yao, Cueva…)">

        <label class="duviri-landmark-toggle">
          <input type="checkbox" id="duviri-toggle-landmarks" checked>
          <span>Mostrar Islas de Espiral (Kullervo / Archarbor)</span>
        </label>

        <div class="duviri-cat-groups" id="duviri-cat-groups">
          <div class="notice">⏳ Cargando capas oficiales de Duviri…</div>
        </div>
      </aside>

      <div class="duviri-map-column">
        <div class="duviri-map-toolbar">
          <div class="duviri-zoom-controls">
            <button class="btn ghost sm" id="duviri-zoom-in" title="Acercar">＋</button>
            <button class="btn ghost sm" id="duviri-zoom-out" title="Alejar">－</button>
            <button class="btn ghost sm" id="duviri-zoom-reset" title="Centrar mapa">🎯 Centrar</button>
            <button class="btn ghost sm" id="duviri-expand" title="Expandir mapa">⛶ Expandir</button>
          </div>
          <span class="muted small" id="duviri-map-stats">Cargando mapa oficial…</span>
        </div>

        <div class="duviri-viewport" id="duviri-viewport">
          <div class="duviri-stage" id="duviri-stage">
            <img id="duviri-map-img" class="duviri-map-img" alt="Mapa oficial de Duviri con cuevas" referrerpolicy="no-referrer" draggable="false">
            <div class="duviri-markers-layer" id="duviri-markers-layer"></div>
            <div class="duviri-landmarks-layer" id="duviri-landmarks-layer"></div>
          </div>

          <div class="duviri-popover hidden" id="duviri-popover"></div>

          <div class="duviri-map-hint">🖱️ Rueda para hacer zoom · Arrastra para moverte · Haz clic en cualquier icono</div>
        </div>

        <div class="duviri-active-guide" id="duviri-active-guide"></div>
      </div>
    </div>

    <section class="duviri-cheatsheet">
      <h3>📋 Recursos clave de Duviri sin punto fijo en superficie (y consejos de farmeo)</h3>
      <div class="duviri-cheat-grid">
        ${EXTRA_DUVIRI_RESOURCES.map((r) => `
          <div class="duviri-cheat-card">
            <div class="duviri-cheat-head">
              <span class="duviri-cheat-ico">${r.icon}</span>
              <div>
                <b>${esc(r.name)}</b>
                <small>${esc(r.where)}</small>
              </div>
            </div>
            <p>${esc(r.tip)}</p>
          </div>
        `).join('')}
      </div>
    </section>
  `;

  const viewport = $('#duviri-viewport', root);
  const stage = $('#duviri-stage', root);
  const mapImg = $('#duviri-map-img', root);
  const markersLayer = $('#duviri-markers-layer', root);
  const landmarksLayer = $('#duviri-landmarks-layer', root);
  const popover = $('#duviri-popover', root);

  function getEffectiveSpiral() {
    if (selectedSpiral !== 'live') return selectedSpiral;
    if (!liveExpiry || Date.now() >= new Date(liveExpiry).getTime()) {
      const fresh = computeExactDuviriCycle();
      liveSpiral = fresh.state;
      liveExpiry = fresh.expiry;
    }
    return liveSpiral || computeExactDuviriCycle().state;
  }

  function renderSyncPanel() {
    const panel = $('#duviri-sync-panel', root);
    if (!panel) return;
    const ok = Boolean(mapData?.meta?.live);
    panel.innerHTML = `
      <div class="prime-sync-badge ${ok ? 'is-live' : ''}">
        <span class="${ok ? 'live-pulse' : 'sync-dot-warn'}"></span>
        <div>
          <b>${loading ? 'Cargando mapa oficial…' : ok ? `${fmt(mapData.meta.totalMarkers)} puntos oficiales (Wiki DE)` : 'Error al cargar mapa'}</b>
          <small>${ok ? 'Mapa 2048px con cuevas + Espiral en vivo' : esc(loadError || 'Reintentar')}</small>
        </div>
      </div>
      <a class="btn ghost prime-refresh-btn" href="#/farm">📍 Ver Recursos</a>
    `;
  }

  function renderSpiralBanner() {
    const banner = $('#duviri-spiral-banner', root);
    if (!banner) return;
    const activeId = getEffectiveSpiral();
    const sp = SPIRALS[activeId] || SPIRALS.joy;
    const isLiveMode = selectedSpiral === 'live';

    const landmarks = mapData?.landmarks || [
      { id: 'kullervos_hold', name: 'Prisión de Kullervo', icon: '⚔️', spirals: ['anger', 'sorrow', 'fear'] },
      { id: 'archarbor', name: 'Archarbor', icon: '🏛️', spirals: ['joy', 'envy', 'sorrow'] },
      { id: 'amphitheater', name: 'El Anfiteatro', icon: '🎭', spirals: ['joy', 'envy', 'anger', 'fear'] },
    ];

    banner.style.setProperty('--spiral-color', sp.color);
    banner.innerHTML = `
      <div class="duviri-spiral-top">
        <div class="duviri-spiral-current">
          <span class="duviri-spiral-emoji">${sp.icon}</span>
          <div>
            <div class="duviri-spiral-title-row">
              <b>${isLiveMode ? 'Espiral Activo en Vivo:' : 'Simulando Espiral:'} <span style="color:${sp.color}">${esc(sp.name)} (${esc(sp.en)})</span></b>
              ${isLiveMode && liveExpiry ? `<span class="badge ok" id="duviri-spiral-countdown">⏱️ ${formatCountdown(liveExpiry)}</span>` : ''}
            </div>
            <p class="small muted" style="margin:3px 0 0 0">${esc(sp.desc)}</p>
          </div>
        </div>
        <div class="duviri-spiral-islands">
          ${landmarks.map((lm) => {
            const avail = lm.spirals.includes(activeId);
            return `<span class="duviri-island-pill ${avail ? 'is-on' : 'is-off'}" title="${avail ? 'Disponible en este espiral' : 'No aparece en este espiral'}">${lm.icon} ${esc(lm.name)}: <b>${avail ? 'ACTIVA' : 'Oculta'}</b></span>`;
          }).join('')}
        </div>
      </div>
      <div class="duviri-spiral-switcher">
        <span class="small muted">Cambiar vista de Espiral:</span>
        <button class="mini-pill ${selectedSpiral === 'live' ? 'on' : ''}" data-spiral="live">🔴 En Vivo${liveSpiral ? ` (${SPIRALS[liveSpiral]?.name || liveSpiral})` : ''}</button>
        ${Object.values(SPIRALS).map((s) => `
          <button class="mini-pill ${selectedSpiral === s.id ? 'on' : ''}" data-spiral="${s.id}">${s.icon} ${s.name}</button>
        `).join('')}
      </div>
    `;
  }

  function applyCamera() {
    if (!viewport || !stage) return;
    const vw = viewport.clientWidth || 800;
    const vh = viewport.clientHeight || 640;
    const stageSize = Math.min(vw, vh);
    const scaled = stageSize * cam.scale;

    // Centrar cuando scale === 1, o limitar pan a los bordes del mapa con margen cómodo
    if (cam.scale <= 1.001) {
      cam.scale = 1;
      cam.tx = (vw - stageSize) / 2;
      cam.ty = (vh - stageSize) / 2;
    } else {
      const margin = 90;
      const minX = vw - scaled - margin;
      const maxX = margin;
      const minY = vh - scaled - margin;
      const maxY = margin;
      cam.tx = Math.min(maxX, Math.max(minX, cam.tx));
      cam.ty = Math.min(maxY, Math.max(minY, cam.ty));
    }

    stage.style.width = `${stageSize}px`;
    stage.style.height = `${stageSize}px`;
    stage.style.transform = `translate3d(${cam.tx}px, ${cam.ty}px, 0) scale(${cam.scale})`;
    // Mantener pines nítidos al hacer zoom sin que se vuelvan gigantes
    const inv = 1 / Math.pow(cam.scale, 0.72);
    stage.style.setProperty('--inv-scale', inv.toFixed(3));
  }

  function zoomAt(nextScale, clientX, clientY) {
    const clamped = Math.max(1, Math.min(5.5, nextScale));
    const rect = viewport.getBoundingClientRect();
    const px = (clientX != null ? clientX - rect.left : rect.width / 2);
    const py = (clientY != null ? clientY - rect.top : rect.height / 2);

    const prevScale = cam.scale;
    const ratio = clamped / prevScale;
    cam.tx = px - (px - cam.tx) * ratio;
    cam.ty = py - (py - cam.ty) * ratio;
    cam.scale = clamped;
    applyCamera();
  }

  function renderCategoriesSidebar() {
    const wrap = $('#duviri-cat-groups', root);
    if (!wrap) return;
    if (!mapData) {
      wrap.innerHTML = loadError
        ? `<div class="notice">⚠️ ${esc(loadError)}</div>`
        : `<div class="notice">⏳ Cargando capas oficiales de Duviri…</div>`;
      return;
    }

    const qn = norm(filterQ);
    wrap.innerHTML = GROUPS.map((g) => {
      const cats = mapData.categories.filter((c) => {
        if (c.group !== g.key) return false;
        if (!qn) return true;
        return norm(c.label).includes(qn) || norm(c.en || '').includes(qn) || norm(c.tip || '').includes(qn);
      });
      if (!cats.length) return '';
      return `
        <div class="duviri-cat-group">
          <div class="duviri-cat-group-title">${g.label}</div>
          <div class="duviri-cat-list">
            ${cats.map((c) => {
              const on = activeCats.has(c.id);
              return `
                <button class="duviri-cat-btn ${on ? 'on' : ''}" data-cat="${esc(c.id)}" style="--cat-color:${c.color}" title="${esc(c.tip || c.label)}">
                  <span class="duviri-cat-dot" style="background:${c.color}"></span>
                  <span class="duviri-cat-ico">${c.icon}</span>
                  <span class="duviri-cat-name">${esc(c.label)}</span>
                  <span class="duviri-cat-count">${c.count}</span>
                </button>`;
            }).join('')}
          </div>
        </div>`;
    }).join('') || `<div class="notice">No se encontraron capas para “${esc(filterQ)}”.</div>`;
  }

  function renderActiveGuides() {
    const box = $('#duviri-active-guide', root);
    if (!box || !mapData) return;
    const selectedCats = mapData.categories.filter((c) => activeCats.has(c.id));
    if (!selectedCats.length) {
      box.innerHTML = `<div class="notice" style="margin:0">👆 Activa uno o más recursos en el panel izquierdo (por ejemplo <b>🍄 Extracto de Tasoma</b> o <b>🕳️ Entradas de Cuevas</b>) para ver sus ubicaciones exactas en el mapa.</div>`;
      return;
    }
    box.innerHTML = `
      <div class="duviri-guide-cards">
        ${selectedCats.slice(0, 4).map((c) => `
          <div class="duviri-guide-card" style="border-left-color:${c.color}">
            <b>${c.icon} ${esc(c.label)} <span class="muted small">(${c.count} puntos)</span></b>
            <p>${esc(c.tip || '')}</p>
          </div>
        `).join('')}
      </div>`;
  }

  function renderMarkers() {
    if (!mapData) return;
    const catMap = new Map(mapData.categories.map((c) => [c.id, c]));
    const w = mapData.meta.width || 4000;
    const h = mapData.meta.height || 4000;
    const bottomLeft = mapData.meta.origin !== 'top-left';

    const visible = mapData.markers.filter((m) => activeCats.has(m.c));
    markersLayer.innerHTML = visible.map((m, idx) => {
      const cat = catMap.get(m.c);
      if (!cat) return '';
      const leftPct = (m.x / w) * 100;
      const topPct = bottomLeft ? ((h - m.y) / h) * 100 : (m.y / h) * 100;
      return `<button class="duviri-pin" data-mi="${idx}" data-cat="${esc(m.c)}" data-x="${m.x}" data-y="${m.y}" style="left:${leftPct.toFixed(3)}%;top:${topPct.toFixed(3)}%;--pin-color:${cat.color}" title="${esc(cat.label)}${m.t && m.t.toLowerCase() !== cat.en?.toLowerCase() ? ' · ' + esc(m.t) : ''}"><span>${cat.icon}</span></button>`;
    }).join('');
    markersLayer._visibleList = visible;

    const statsEl = $('#duviri-map-stats', root);
    if (statsEl) {
      statsEl.innerHTML = `Mostrando <b>${visible.length}</b> puntos en el mapa · Zoom: <b>${cam.scale.toFixed(1)}x</b>`;
    }

    // Islas condicionales según el Espiral activo
    const activeSpiralId = getEffectiveSpiral();
    if (!showLandmarks) {
      landmarksLayer.innerHTML = '';
    } else {
      landmarksLayer.innerHTML = (mapData.landmarks || []).map((lm) => {
        const avail = lm.spirals.includes(activeSpiralId);
        const leftPct = (lm.x / w) * 100;
        const topPct = bottomLeft ? ((h - lm.y) / h) * 100 : (lm.y / h) * 100;
        return `
          <button class="duviri-landmark-pin ${avail ? 'is-active' : 'is-locked'}" data-lm="${esc(lm.id)}" style="left:${leftPct.toFixed(3)}%;top:${topPct.toFixed(3)}%">
            <span class="lm-ico">${lm.icon}</span>
            <span class="lm-txt">${esc(lm.name)} <b>${avail ? '● ACTIVA' : '🔒'}</b></span>
          </button>`;
      }).join('');
    }
  }

  function showPopover(html) {
    popover.innerHTML = `<button class="duviri-pop-close" id="duviri-pop-close" aria-label="Cerrar">✕</button>${html}`;
    popover.classList.remove('hidden');
  }

  function hidePopover() {
    popover.classList.add('hidden');
    selectedDetail = null;
  }

  function drawAll() {
    renderSyncPanel();
    renderSpiralBanner();
    renderCategoriesSidebar();
    renderMarkers();
    renderActiveGuides();
    applyCamera();
  }

  async function loadAll() {
    // 1. Sincronizar Espiral de Duviri con la API en vivo (solo si no expiró; si falla o está vencida, prevalece el reloj exacto)
    fetchWorldState().then((ws) => {
      const dc = ws?.duviriCycle;
      const st = dc?.state ? String(dc.state).toLowerCase() : '';
      const expMs = dc?.expiry ? new Date(dc.expiry).getTime() : 0;
      if (SPIRALS[st] && expMs > Date.now()) {
        liveSpiral = st;
        liveExpiry = dc.expiry;
        if (root.isConnected) {
          renderSpiralBanner();
          renderMarkers();
        }
      }
    }).catch(() => {});

    // 2. Cargar mapa y coordenadas oficiales desde /api/duviri-map
    if (!mapData) {
      loading = true;
      renderSyncPanel();
      try {
        const r = await fetch('/api/duviri-map');
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        if (!j || !Array.isArray(j.markers)) throw new Error('Respuesta inválida');
        duviriMapCache = j;
        mapData = j;
      } catch (e) {
        loadError = e.message;
      }
      loading = false;
    }

    if (mapData && root.isConnected) {
      mapImg.src = mapData.mapImage;
      mapImg.onerror = () => {
        if (mapData.fullImage && mapImg.src !== mapData.fullImage) {
          mapImg.src = mapData.fullImage;
        }
      };
      drawAll();
    } else if (root.isConnected) {
      renderSyncPanel();
      renderCategoriesSidebar();
    }
  }

  // ===== INTERACCIÓN PAN & ZOOM =====
  viewport.addEventListener('wheel', (e) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.22 : 0.82;
    zoomAt(cam.scale * factor, e.clientX, e.clientY);
    const statsEl = $('#duviri-map-stats', root);
    if (statsEl && markersLayer._visibleList) {
      statsEl.innerHTML = `Mostrando <b>${markersLayer._visibleList.length}</b> puntos en el mapa · Zoom: <b>${cam.scale.toFixed(1)}x</b>`;
    }
  }, { passive: false });

  viewport.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.duviri-popover') || e.target.closest('.duviri-pin') || e.target.closest('.duviri-landmark-pin')) return;
    cam.dragging = true;
    cam.moved = false;
    cam.startX = e.clientX - cam.tx;
    cam.startY = e.clientY - cam.ty;
    viewport.classList.add('is-dragging');
    viewport.setPointerCapture?.(e.pointerId);
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!cam.dragging) return;
    cam.moved = true;
    cam.tx = e.clientX - cam.startX;
    cam.ty = e.clientY - cam.startY;
    applyCamera();
  });

  const endDrag = () => {
    cam.dragging = false;
    viewport.classList.remove('is-dragging');
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);

  // ===== CLICS Y FILTROS =====
  root.addEventListener('input', (e) => {
    if (e.target.id === 'duviri-cat-search') {
      filterQ = e.target.value;
      renderCategoriesSidebar();
    }
  });

  root.addEventListener('change', (e) => {
    if (e.target.id === 'duviri-toggle-landmarks') {
      showLandmarks = e.target.checked;
      renderMarkers();
    }
  });

  root.addEventListener('click', (e) => {
    if (e.target.closest('#duviri-pop-close')) {
      hidePopover();
      return;
    }

    const spBtn = e.target.closest('[data-spiral]');
    if (spBtn) {
      selectedSpiral = spBtn.dataset.spiral;
      renderSpiralBanner();
      renderMarkers();
      return;
    }

    const presetBtn = e.target.closest('[data-preset]');
    if (presetBtn && mapData) {
      const p = presetBtn.dataset.preset;
      activeCats.clear();
      if (p === 'tasoma') { activeCats.add('tasoma'); activeCats.add('cave'); }
      else if (p === 'resources') { mapData.categories.filter((c) => c.group === 'resources').forEach((c) => activeCats.add(c.id)); }
      else if (p === 'explore') { ['undercroft', 'fishing', 'shop', 'blinkpad'].forEach((id) => activeCats.add(id)); }
      else if (p === 'puzzles') { activeCats.add('puzzle'); activeCats.add('puzzle_coop'); }
      $$('[data-preset]', root).forEach((b) => b.classList.toggle('on', b === presetBtn));
      hidePopover();
      renderCategoriesSidebar();
      renderMarkers();
      renderActiveGuides();
      return;
    }

    const catBtn = e.target.closest('.duviri-cat-btn');
    if (catBtn) {
      const id = catBtn.dataset.cat;
      if (activeCats.has(id)) activeCats.delete(id);
      else activeCats.add(id);
      $$('[data-preset]', root).forEach((b) => b.classList.remove('on'));
      renderCategoriesSidebar();
      renderMarkers();
      renderActiveGuides();
      return;
    }

    if (e.target.closest('#duviri-zoom-in')) { zoomAt(cam.scale * 1.35); renderMarkers(); return; }
    if (e.target.closest('#duviri-zoom-out')) { zoomAt(cam.scale / 1.35); renderMarkers(); return; }
    if (e.target.closest('#duviri-zoom-reset')) { cam.scale = 1; applyCamera(); renderMarkers(); return; }
    if (e.target.closest('#duviri-expand')) {
      isExpanded = !isExpanded;
      $('#duviri-workspace', root)?.classList.toggle('is-expanded', isExpanded);
      const btn = $('#duviri-expand', root);
      if (btn) btn.textContent = isExpanded ? '🗗 Normal' : '⛶ Expandir';
      setTimeout(() => applyCamera(), 50);
      return;
    }

    const lmBtn = e.target.closest('.duviri-landmark-pin');
    if (lmBtn && mapData) {
      const lm = (mapData.landmarks || []).find((x) => x.id === lmBtn.dataset.lm);
      if (lm) {
        const activeId = getEffectiveSpiral();
        const avail = lm.spirals.includes(activeId);
        const spiralNames = lm.spirals.map((s) => SPIRALS[s]?.name || s).join(', ');
        showPopover(`
          <div class="duviri-pop-head">
            <span class="duviri-pop-ico">${lm.icon}</span>
            <div>
              <h4>${esc(lm.name)} <small class="muted">(${esc(lm.en)})</small></h4>
              <span class="badge ${avail ? 'ok' : 'vault'}">${avail ? '✅ ACTIVA en este Espiral' : '🔒 Oculta en este Espiral'}</span>
            </div>
          </div>
          <p class="small" style="margin:8px 0 4px 0"><b>Recompensa clave:</b> ${esc(lm.reward)}</p>
          <p class="small muted" style="margin:0 0 6px 0">${esc(lm.desc)}</p>
          <p class="small" style="margin:0;color:#bae6fd"><b>Espirales donde aparece:</b> ${esc(spiralNames)}</p>
        `);
      }
      return;
    }

    const pinBtn = e.target.closest('.duviri-pin');
    if (pinBtn && mapData) {
      const idx = Number(pinBtn.dataset.mi);
      const m = markersLayer._visibleList?.[idx];
      const cat = mapData.categories.find((c) => c.id === pinBtn.dataset.cat);
      if (m && cat) {
        selectedDetail = m;
        showPopover(`
          <div class="duviri-pop-head">
            <span class="duviri-pop-ico">${cat.icon}</span>
            <div>
              <h4>${esc(cat.label)}</h4>
              <small class="muted">${esc(m.t && m.t.toLowerCase() !== (cat.en || '').toLowerCase() ? m.t : cat.en || '')} · Coord (${m.x}, ${m.y})</small>
            </div>
          </div>
          ${m.d ? `<p class="small" style="margin:8px 0 4px 0;color:#fde68a">📍 ${esc(m.d)}</p>` : ''}
          ${cat.tip ? `<p class="small muted" style="margin:4px 0 0 0">${esc(cat.tip)}</p>` : ''}
        `);
      }
      return;
    }
  });

  // Resize observer + contador en vivo cada segundo
  const onResize = () => { if (root.isConnected) applyCamera(); };
  window.addEventListener('resize', onResize);
  timerInterval = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(timerInterval);
      window.removeEventListener('resize', onResize);
      return;
    }
    const cd = $('#duviri-spiral-countdown', root);
    if (cd && liveExpiry) {
      if (Date.now() >= new Date(liveExpiry).getTime()) {
        const next = computeExactDuviriCycle();
        liveSpiral = next.state;
        liveExpiry = next.expiry;
        renderSpiralBanner();
        renderMarkers();
      } else {
        cd.textContent = `⏱️ ${formatCountdown(liveExpiry)}`;
      }
    }
  }, 1000);

  renderSpiralBanner();
  loadAll();
}
