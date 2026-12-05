// Datos estructurales de la Guía de Platino Rápido
// Todos los precios, rangos R0/R5/R10 y volúmenes diarios se sincronizan en vivo desde warframe.market y DE.

export const PLAT_CATEGORIES = [
  { id: 'radar', label: '🔥 Radar Hoy', desc: 'Resumen ejecutivo de lo más rentable en este momento.' },
  { id: 'routes', label: '⭐ Rutas', desc: 'Los mejores métodos por nivel con precios y demanda diaria reales en vivo.' },
  { id: 'mods', label: '🪙 Mods', desc: 'Corruptos, Aumentos, Galvanizados, Arconte y Prime con ganancia real R0 → R10.' },
  { id: 'primes', label: '💎 Primes & Junk', desc: 'Top Sets Prime de hoy y tabla de Prime Junk calculada con precios reales.' },
  { id: 'arcanes', label: '🔮 Arcanos', desc: 'Precios reales R0 y R5 de Eidolon, Zariman y Sanctum Anatomica.' },
  { id: 'special', label: '⚔️ Especiales & Rivens', desc: 'Voidrig, armas Vandal y los Rivens mejor pagados esta semana (DE oficial).' },
  { id: 'tips', label: '💡 Consejos', desc: 'Reglas prácticas de warframe.market para vender rápido sin perder platino.' },
];

export const PLAT_ROUTES = [
  {
    id: 'corrupt',
    liveGroup: 'corrupt',
    level: 'Principiante',
    badgeClass: 'ok',
    title: 'Bóvedas Orokin en Deimos (Mods Corruptos)',
    location: 'Deimos · Horend (Captura) o Terrorem (Supervivencia)',
    gear: 'Titania o Wukong con las 4 Llaves de Dragón equipadas en la rueda de consumibles',
    desc: 'El método más accesible y constante sin requisitos de nivel alto. Las partidas de Captura en Deimos toman 1 a 2 minutos y cada bóveda garantiza un mod corrupto con rotación diaria altísima en warframe.market.',
    items: [
      { name: 'Escudos Catalizadores (Catalyzing Shields)', slug: 'catalyzing_shields', note: 'Esencial para Shield Gating en Steel Path. Demanda altísima.' },
      { name: 'Rabia Ciega (Blind Rage)', slug: 'blind_rage', note: 'Fuerza máxima de habilidad. R10 multiplica su valor con Endo.' },
      { name: 'Intolerante (Narrow Minded)', slug: 'narrow_minded', note: 'Duración máxima. Indispensable en decenas de Warframes.' },
      { name: 'Fortaleza Transitoria (Transient Fortitude)', slug: 'transient_fortitude', note: 'Fuerza alta con mínima penalización. Muy líquido.' },
      { name: 'Ampliado (Overextended)', slug: 'overextended', note: 'Rango máximo para habilidades de área y nukers.' },
      { name: 'Experiencia Fugaz (Fleeting Expertise)', slug: 'fleeting_expertise', note: 'Eficiencia máxima para builds de spam de habilidades.' },
      { name: 'Retardo Crítico (Critical Delay)', slug: 'critical_delay', note: 'Probabilidad crítica clave para rifles primarios.' },
      { name: 'Aceleración Vil (Vile Acceleration)', slug: 'vile_acceleration', note: 'Cadencia de fuego meta en armas Incarnon y rifles.' },
    ],
    strategy: 'Haz Captura en Horend con Titania (su vuelo ignora la penalización de velocidad de la llave). En 1 hora sacas 12 a 15 mods. Si tienes Endo y créditos sobrantes, subir Rabia Ciega / Intolerante / Fortaleza Transitoria a Rango 10 multiplica tu ganancia neta.',
  },
  {
    id: 'syndicates',
    liveGroup: 'syndicates',
    level: 'Principiante',
    badgeClass: 'ok',
    title: 'Aumentos de Sindicatos (Ingreso Pasivo Diario)',
    location: 'Cualquier misión ganando reputación diaria de tus 3 sindicatos aliados',
    gear: 'Cualquier Warframe con lealtad jurada en Sindicatos a Rango 5',
    desc: 'Mientras juegas cualquier modo acumulas reputación diaria automática. Cada 25.000 puntos compras un mod de aumento de Warframe que se vende en minutos sin farmear misiones extra.',
    items: [
      { name: 'Domo estrangulador robador (Pilfering Strangledome)', slug: 'pilfering_strangledome', note: 'Aumento de Khora más pedido para farmeo.' },
      { name: 'Látigo garra acumulativo (Accumulating Whipclaw)', slug: 'accumulating_whipclaw', note: 'Escalado de daño de Khora en endgame.' },
      { name: 'Despojar (Despoil)', slug: 'despoil', note: 'Aumento de Nekros indispensable para escuadrones de botín.' },
      { name: 'Vals de Mesa (Mesa\'s Waltz)', slug: 'mesas_waltz', note: 'Movilidad durante Pacificador de Mesa.' },
      { name: 'Espada Cromática (Chromatic Blade)', slug: 'chromatic_blade', note: 'Aumento rey para Excalibur.' },
      { name: 'Niebla de la Sombra (Shadow Haze)', slug: 'shadow_haze', note: 'Crítico masivo en área para Sevagoth.' },
      { name: 'Guerra Eterna (Eternal War)', slug: 'eternal_war', note: 'Duración infinita de Grito de Guerra de Valkyr.' },
    ],
    strategy: 'No compres los mods por adelantado: publícalos en warframe.market y, cuando un jugador te escriba, ve a la consola de Sindicatos del Orbitador, cómpralo en 5 segundos y entrégalo.',
  },
  {
    id: 'primes',
    liveGroup: 'primes',
    dynamicPrimes: true,
    level: 'Intermedio',
    badgeClass: 'type',
    title: 'Apertura de Reliquias & Fisuras del Vacío (Sets Prime en Vivo)',
    location: 'Fisuras rápidas (Captura / Exterminio) y Cascada del Vacío Omnia (Zariman)',
    gear: 'Warframe rápido (Titania, Gauss, Volt) en escuadrón público de 4 jugadores',
    desc: 'El motor clásico de platino en Warframe. Abriendo reliquias en grupo siempre eliges entre 4 recompensas. Abajo se muestran automáticamente los sets Prime más rentables y demandados HOY en warframe.market.',
    items: [],
    strategy: 'Cuando te falte 1 sola pieza barata para completar un set, cómprala y vende el SET COMPLETO: suele pagarse mejor y venderse mucho más rápido que piezas sueltas. Usa "Radshares" (4 reliquias Radiantes iguales) para asegurar piezas doradas.',
  },
  {
    id: 'galvanized',
    liveGroup: 'galvanized',
    level: 'Intermedio',
    badgeClass: 'type',
    title: 'Arbitrajes: Mods Galvanizados + Endo Ayatan',
    location: 'Alerta de Arbitraje (cambia de nodo cada hora)',
    gear: 'Warframe resistente o con Shield Gate (Revenant, Dante, Kullervo, Gauss)',
    desc: 'Los Arbitrajes entregan Esencia de Vitus por cada rotación. Con 20 Esencias compras un mod Galvanizado en los Árbitros de Hexis (Repetidor), mientras acumulas Esculturas Ayatan para maxear mods R10.',
    items: [
      { name: 'Difusión Galvanizada (Galvanized Diffusion)', slug: 'galvanized_diffusion', note: 'Multidisparo obligatorio para secundarias.' },
      { name: 'Cámara Galvanizada (Galvanized Chamber)', slug: 'galvanized_chamber', note: 'Multidisparo obligatorio para rifles.' },
      { name: 'Infierno Galvanizado (Galvanized Hell)', slug: 'galvanized_hell', note: 'Multidisparo esencial para escopetas.' },
      { name: 'Aptitud Galvanizada (Galvanized Aptitude)', slug: 'galvanized_aptitude', note: 'Daño multiplicativo por estado en rifles.' },
      { name: 'Disparo Galvanizado (Galvanized Shot)', slug: 'galvanized_shot', note: 'Daño por estado en secundarias.' },
      { name: 'Perspicacia Galvanizada (Galvanized Savvy)', slug: 'galvanized_savvy', note: 'Daño por estado en escopetas.' },
    ],
    strategy: 'Aprovecha el Endo de las Esculturas Ayatan para subir tus mods Galvanizados a Rango 10: compara abajo el precio real en vivo de R0 frente a R10 para elegir el que más ganancia deje hoy.',
  },
  {
    id: 'zariman',
    liveGroup: 'arcanes',
    level: 'Intermedio',
    badgeClass: 'type',
    title: 'Cascada del Vacío & Arcanos de Zariman (Chrysalith)',
    location: 'Zariman del Diez-Cero · Cascada del Vacío (Fisura Omnia SP) y Contratos de Cavallero',
    gear: 'Warframe meta para Cascada + Operador con Amp 177/747 y Madurai',
    desc: 'Cascada del Vacío en Camino de Acero (especialmente cuando coincide con Fisura Omnia) es considerado el farm #1 del juego: obtienes simultáneamente arcanos de Zariman, partes Prime y Esencia de Acero.',
    items: [
      { name: 'Muda Aumentada (Molt Augmented)', slug: 'molt_augmented', note: 'El arcano de Fuerza más usado de todo Warframe.' },
      { name: 'Eficiencia de Muda (Molt Efficiency)', slug: 'molt_efficiency', note: 'Duración constante mientras mantengas escudos.' },
      { name: 'Fulgor de Cascadia (Cascadia Flare)', slug: 'cascadia_flare', note: '+480% daño en secundarias con estados ígneos.' },
    ],
    strategy: 'Junta 21 copias para vender en Rango 5 (R5) — siempre revisa abajo el comparativo en vivo entre precio R0 y R5, y disuelve arcanos baratos sobrantes en Vosfor con Loid.',
  },
  {
    id: 'sanctum',
    liveGroup: 'arcanes',
    level: 'Avanzado',
    badgeClass: 'vault',
    title: 'Sanctum Anatomica: Arcanos Melee & Disolución Vosfor',
    location: 'Laboratorios Albrecht en Deimos (Cavia / Arquimedia Profunda / Loid)',
    gear: 'Warframe de alto DPS en Camino de Acero (Dante, Saryn, Kullervo, Sevagoth)',
    desc: 'Células de Netra, Arquimedia Profunda y reputación de Cavia entregan los arcanos cuerpo a cuerpo del meta moderno. Además, Loid permite convertir arcanos sobrantes en Vosfor para abrir colecciones de Eidolon.',
    items: [
      { name: 'Crescendo Melee (Melee Crescendo)', slug: 'melee_crescendo', note: 'Combo x12 permanente para armas de ataque pesado.' },
      { name: 'Duplicado Melee (Melee Duplicate)', slug: 'melee_duplicate', note: 'Duplica golpes críticos amarillos garantizados.' },
      { name: 'Influencia Melee (Melee Influence)', slug: 'melee_influence', note: 'Arcano cuerpo a cuerpo más usado en limpieza de salas.' },
      { name: 'Fortificador Secundario (Secondary Fortifier)', slug: 'secondary_fortifier', note: 'Roba Sobreguardia de Eximus al disparar.' },
    ],
    strategy: 'Crescendo y Duplicado solo caen en Células de Netra / Arquimedia / Vosfor, manteniendo precios mucho más altos que los comprables por reputación. Disuelve tus arcanos sobrantes de Acólitos en paquetes Eidolon con Loid.',
  },
  {
    id: 'eidolons',
    liveGroup: 'arcanes',
    level: 'Avanzado',
    badgeClass: 'vault',
    title: 'Cacería de Tridolon & Paquetes Eidolon (Vosfor)',
    location: 'Tierra · Llanuras de Eidolon (Fase Nocturna de 50 min) o Disolución Vosfor',
    gear: 'Volt Prime, Madurai, Rubico Prime / Zenith / Voidrig',
    desc: 'Capturar la tríada de Eidolons (Teralyst, Gantulyst, Hydrolyst) o abrir paquetes de colección Eidolon con Vosfor entrega los arcanos legendarios más líquidos del juego.',
    items: [
      { name: 'Energizar Arcano (Arcane Energize)', slug: 'arcane_energize', note: 'El arcano legendario con mayor demanda histórica.' },
      { name: 'Gracia Arcana (Arcane Grace)', slug: 'arcane_grace', note: 'Regeneración masiva de salud para tanques.' },
      { name: 'Barrera Arcana (Arcane Barrier)', slug: 'arcane_barrier', note: 'Recarga instantánea de escudos al recibir daño.' },
    ],
    strategy: 'Revisa el Radar en Vivo arriba para saber exactamente cuántos minutos quedan de Noche en Cetus. Vender el set completo a Rango 5 suele tener liquidez diaria muy alta.',
  },
];

export const EXTRA_MODS_LIVE = [
  { name: 'Continuidad Arconte (Archon Continuity)', slug: 'archon_continuity', note: 'Guarnición de Kahl. Añade corrosivo al aplicar toxina.', from: 'Kahl (Stock)' },
  { name: 'Estirar Arconte (Archon Stretch)', slug: 'archon_stretch', note: 'Guarnición de Kahl. Regenera energía con daño eléctrico.', from: 'Kahl (Stock)' },
  { name: 'Intensificación Arconte (Archon Intensify)', slug: 'archon_intensify', note: 'Guarnición de Kahl. +30% Fuerza extra al curar salud.', from: 'Kahl (Stock)' },
  { name: 'Vitalidad Arconte (Archon Vitality)', slug: 'archon_vitality', note: 'Guarnición de Kahl. Duplica procs de Calor en habilidades.', from: 'Kahl (Stock)' },
  { name: 'Flujo Prime (Primed Flow)', slug: 'primed_flow', note: 'Baro Ki’Teer. Energía máxima masiva para casi todo Warframe.', from: 'Baro Ki’Teer' },
  { name: 'Continuidad Prime (Primed Continuity)', slug: 'primed_continuity', note: 'Baro Ki’Teer. +55% duración de habilidad.', from: 'Baro Ki’Teer' },
  { name: 'Destroza Objetivos Prime (Primed Target Cracker)', slug: 'primed_target_cracker', note: 'Baro Ki’Teer. Daño crítico clave en secundarias.', from: 'Baro Ki’Teer' },
  { name: 'Gambito de Pistola Prime (Primed Pistol Gambit)', slug: 'primed_pistol_gambit', note: 'Baro Ki’Teer. Probabilidad crítica clave en secundarias.', from: 'Baro Ki’Teer' },
];

export const SPECIAL_PLAT_ITEMS = [
  { name: 'Set de Necramech Voidrig Completo', slug: 'voidrig_set', note: 'Requisito para La Nueva Guerra. Compradores constantes cada día.' },
  { name: 'Braton Vandal Set', slug: 'braton_vandal_set', note: 'Masacre en el Santuario Élite (Rotación C). Gran valor por rareza.' },
  { name: 'Lato Vandal Set', slug: 'lato_vandal_set', note: 'Masacre en el Santuario Élite (Rotación C). Muy cotizado por coleccionistas.' },
];

export const PRIME_JUNK_RATES = [
  { tier: 'Bronce (Común · 15 Ducados)', ducats: 15, tip: 'Venta masiva en lotes de 6 cuando llega Baro Ki’Teer.' },
  { tier: 'Plata (Poco Común · 45 Ducados)', ducats: 45, tip: 'Muy buscada para completar ducados rápidos.' },
  { tier: 'Oro (Raro · 100 Ducados)', ducats: 100, tip: 'Antes de vender como Junk, revisa si la pieza vale más en warframe.market.' },
];

export const PLAT_TIPS = [
  {
    title: '1. Usa siempre warframe.market (No pierdas horas en el chat)',
    body: 'El chat de comercio suele ofrecer entre 30% y 50% menos del valor real. En warframe.market publicas tus ítems en estado "Online in Game" y recibes susurros automáticos mientras sigues farmeando misiones.',
  },
  {
    title: '2. Iguala o baja 1 pl respecto al vendedor conectado más barato',
    body: 'El volumen diario real manda: si un mod tiene más de 100 ventas diarias y lo pones 1 pl por debajo del vendedor conectado más barato, se vende en pocos minutos.',
  },
  {
    title: '3. Compara Set Completo vs Piezas Sueltas en vivo',
    body: 'Muchos compradores pagan un sobreprecio por ahorrarse 4 intercambios separados. En la pestaña Sets & Basura Prime puedes ver la diferencia exacta en platino hoy entre vender el set completo o las piezas sueltas.',
  },
  {
    title: '4. Aprovecha el pico de Baro Ki’Teer cada 14 días',
    body: 'Los viernes que llega Baro Ki’Teer se dispara la demanda de Prime Junk (lotes de 6 piezas por ducados). Usa el Radar en Vivo para saber exactamente cuándo llega y vender tu stock acumulado.',
  },
  {
    title: '5. Convierte Endo sobrante en Platino (R0 → R10)',
    body: 'En la pestaña Mods en Vivo puedes ver el margen real de hoy entre el precio sin subir (R0) y maxeado (R10) para elegir el mod que mayor platino te devuelva por tu Endo.',
  },
  {
    title: '6. Disuelve Arcanos baratos en Vosfor (Sanctum Anatomica)',
    body: 'Si acumulas arcanos comunes de Acólitos de Camino de Acero, disuélvelos con Loid en Vosfor y canjea colecciones de Eidolon o Necralisk/Duviri según los arcanos R5 mejor pagados hoy.',
  },
];
