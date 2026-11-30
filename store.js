/**
 * MD Depilación Integral — Data Store & Booking Engine
 * Gabinetes en paralelo con bloques de 30 minutos (Lun a Sáb 09:00–20:00).
 * Regla clave: Todos los turnos desde la web solo se reservan y aparecen en el panel
 * una vez aprobada la seña de $5.000 por Mercado Pago (status: 'seña_pagada').
 */

window.MDStore = (function () {
  const STORAGE_KEY = 'md_depilacion_bookings_v3';
  const BLOCKS_KEY = 'md_depilacion_blocks_v3';
  const ADMIN_SESSION_KEY = 'md_depilacion_admin_auth_v1';

  const CONFIG = {
    brandName: 'MD Depilación Integral',
    address: 'Balcarce 451, Nueva Córdoba',
    whatsappNumber: '5493512315455',
    whatsappDisplay: '+54 9 351 231-5455',
    instagram: '@md_depilacion',
    instagramUrl: 'https://www.instagram.com/md_depilacion/',
    depositAmount: 5000,
    hoursLabel: 'Lunes a Sábados de 9:00 a 20:00 hs de corrido',
    adminUser: 'mddepilacion',
    adminPass: 'mddepilacion'
  };

  // Colores de gabinete sin verde (Bronce, Arcilla Rosada, Taupe Pizarra)
  const CABINETS = {
    laser: {
      id: 'laser',
      name: 'Gabinete Láser',
      short: 'Láser',
      color: '#7A523E',
      bg: '#F3E7DE',
      description: 'Depilación Definitiva Láser (Fem/Masc) y Rejuvenecimiento Láser'
    },
    cera: {
      id: 'cera',
      name: 'Gabinete Cera y Cejas',
      short: 'Cera / Cejas',
      color: '#9B6568',
      bg: '#F7EAEA',
      description: 'Cera Orgánica de Rosa Mosqueta y Perfilado/Laminado de Cejas'
    },
    estetica: {
      id: 'estetica',
      name: 'Gabinete Estética y Masajes',
      short: 'Estética',
      color: '#6E635C',
      bg: '#EFECE9',
      description: 'Exilis 360°, Cosmetología y Masajes'
    }
  };

  const PROFESSIONALS = ['Sin asignar', 'Sofi', 'Joy', 'Mary', 'Cande'];

  const TIME_SLOTS = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
    '12:00', '12:30', '13:00', '13:30', '14:00', '14:30',
    '15:00', '15:30', '16:00', '16:30', '17:00', '17:30',
    '18:00', '18:30', '19:00', '19:30'
  ];

  const CATEGORIES = [
    { id: 'laser_fem', label: 'Definitiva Femenina', star: true },
    { id: 'cera_fem', label: 'Cera Orgánica Fem.', star: true },
    { id: 'masculino', label: 'Depilación Masculina', star: true },
    { id: 'exilis', label: 'Exilis 360°', star: true },
    { id: 'cosmetologia', label: 'Cosmetología', star: true },
    { id: 'masajes', label: 'Masajes', star: true },
    { id: 'cejas', label: 'Cejas y Pestañas', star: false },
    { id: 'pedicuria', label: 'Pedicuría (WhatsApp)', star: false, whatsappOnly: true }
  ];

  const SERVICES = [
    // Depilación Definitiva Femenina (con zonas explícitas según flyer)
    {
      id: 'lf-p1', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 1 — Definitiva Femenina',
      zones: ['Media pierna', 'Cavado completo', 'Tira de cola', 'Axila'],
      detail: 'Incluye: Media pierna + cavado completo + tira de cola + axila.',
      priceCash: 27000, priceTransfer: 29000,
      preCare: 'Venir rasurada con maquinita 24 hs antes, piel limpia sin cremas ni desodorante.'
    },
    {
      id: 'lf-p2', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 2 — Definitiva Femenina',
      zones: ['Pierna entera', 'Cavado completo', 'Tira de cola', 'Axila'],
      detail: 'Incluye: Pierna entera + cavado completo + tira de cola + axila.',
      priceCash: 29000, priceTransfer: 31000, popular: true,
      preCare: 'Venir rasurada con maquinita 24 hs antes, piel limpia sin cremas ni desodorante.'
    },
    {
      id: 'lf-p3', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 3 — Definitiva Femenina',
      zones: ['Pierna entera', 'Cavado completo', 'Tira de cola', 'Axila', 'Brazos'],
      detail: 'Incluye: Pierna entera + cavado completo + tira de cola + axila + brazos.',
      priceCash: 31000, priceTransfer: 33000,
      preCare: 'Venir rasurada con maquinita 24 hs antes, piel limpia sin cremas ni desodorante.'
    },
    {
      id: 'lf-p4', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 4 — Definitiva Femenina',
      zones: ['Cavado completo', 'Tira de cola'],
      detail: 'Incluye: Cavado completo + tira de cola.',
      priceCash: 25000, priceTransfer: 27000,
      preCare: 'Venir rasurada con maquinita 24 hs antes, piel limpia sin cremas.'
    },
    {
      id: 'lf-p5', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 5 — Definitiva Femenina',
      zones: ['Cavado completo', 'Tira de cola', 'Axila'],
      detail: 'Incluye: Cavado completo + tira de cola + axila.',
      priceCash: 26000, priceTransfer: 28000,
      preCare: 'Venir rasurada con maquinita 24 hs antes, piel limpia sin cremas ni desodorante.'
    },
    {
      id: 'lf-p6', category: 'laser_fem', cabinet: 'laser',
      name: 'Promo 6 — Rostro Completo Láser',
      zones: ['Rostro completo'],
      detail: 'Incluye: Rostro completo con depilación definitiva láser.',
      priceCash: 20000, priceTransfer: 22000,
      preCare: 'Venir con rostro limpio, sin maquillaje ni protector solar.'
    },

    // Depilación Tradicional — Cera Orgánica de Rosa Mosqueta (Femenina)
    {
      id: 'cf-z1', category: 'cera_fem', cabinet: 'cera',
      name: 'Cavado completo + tira de cola (Cera)',
      zones: ['Cavado completo', 'Tira de cola'],
      detail: 'Cera orgánica de rosa mosqueta, suave y delicada con la piel.',
      priceCash: 22000, priceTransfer: 25000,
      preCare: 'Traer el vello con un largo mínimo de 4–5 mm y evitar cremas o aceites ese día.'
    },
    {
      id: 'cf-z2', category: 'cera_fem', cabinet: 'cera',
      name: 'Cavado completo + tira de cola + axila (Cera)',
      zones: ['Cavado completo', 'Tira de cola', 'Axila'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 24000, priceTransfer: 27000,
      preCare: 'Traer el vello con un largo mínimo de 4–5 mm y evitar desodorante/cremas ese día.'
    },
    {
      id: 'cf-z3', category: 'cera_fem', cabinet: 'cera',
      name: 'Limpieza de cejas + bozo (Cera)',
      zones: ['Cejas', 'Bozo'],
      detail: 'Diseño y depilación suave con cera orgánica de rosa mosqueta.',
      priceCash: 18000, priceTransfer: 21000,
      preCare: 'Venir con la zona limpia y sin maquillaje.'
    },
    {
      id: 'cf-z4', category: 'cera_fem', cabinet: 'cera',
      name: 'Rostro completo (Cera)',
      zones: ['Rostro completo'],
      detail: 'Cera orgánica de rosa mosqueta especial para piel sensible.',
      priceCash: 20000, priceTransfer: 22000,
      preCare: 'Venir con rostro limpio, sin cremas ni maquillaje.'
    },
    {
      id: 'cf-p1', category: 'cera_fem', cabinet: 'cera',
      name: 'Promo 1 Cera Orgánica',
      zones: ['Media pierna', 'Cavado simple', 'Axila', 'Bozo de regalo'],
      detail: 'Incluye bozo de regalo con cera orgánica de rosa mosqueta.',
      priceCash: 26000, priceTransfer: 29000,
      preCare: 'Largo de vello mínimo 4–5 mm. Sin cremas ni aceites corporales.'
    },
    {
      id: 'cf-p2', category: 'cera_fem', cabinet: 'cera',
      name: 'Promo 2 Cera Orgánica',
      zones: ['Pierna entera', 'Cavado simple', 'Axila', 'Bozo de regalo'],
      detail: 'Incluye bozo de regalo con cera orgánica de rosa mosqueta.',
      priceCash: 28000, priceTransfer: 31000,
      preCare: 'Largo de vello mínimo 4–5 mm. Sin cremas ni aceites corporales.'
    },
    {
      id: 'cf-p3', category: 'cera_fem', cabinet: 'cera',
      name: 'Promo 3 Cera Orgánica',
      zones: ['Media pierna', 'Cavado completo', 'Tira de cola', 'Axilas', 'Bozo de regalo'],
      detail: 'Incluye bozo de regalo con cera orgánica de rosa mosqueta.',
      priceCash: 29000, priceTransfer: 32000,
      preCare: 'Largo de vello mínimo 4–5 mm. Sin cremas ni aceites corporales.'
    },
    {
      id: 'cf-p4', category: 'cera_fem', cabinet: 'cera',
      name: 'Promo 4 Cera Orgánica',
      zones: ['Pierna entera', 'Cavado completo', 'Tira de cola', 'Axila', 'Bozo de regalo'],
      detail: 'Incluye bozo de regalo con cera orgánica de rosa mosqueta.',
      priceCash: 31000, priceTransfer: 34000, popular: true,
      preCare: 'Largo de vello mínimo 4–5 mm. Sin cremas ni aceites corporales.'
    },

    // Depilación Masculina (Láser y Cera Orgánica con zonas explícitas)
    {
      id: 'lm-p1', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 1',
      zones: ['Barba / Rostro'],
      detail: 'Incluye: Barba / rostro completo con láser.',
      priceCash: 22000, priceTransfer: 25000,
      preCare: 'Venir rasurado con maquinita 24 hs antes y con piel limpia.'
    },
    {
      id: 'lm-p2', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 2',
      zones: ['Cavado', 'Tira de cola'],
      detail: 'Incluye: Cavado + tira de cola con láser.',
      priceCash: 26000, priceTransfer: 29000,
      preCare: 'Venir rasurado con maquinita 24 hs antes y con piel limpia.'
    },
    {
      id: 'lm-p3', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 3',
      zones: ['Brazos', 'Hombros', 'Axila'],
      detail: 'Incluye: Brazos + hombros + axila con láser.',
      priceCash: 26000, priceTransfer: 29000,
      preCare: 'Venir rasurado con maquinita 24 hs antes, sin desodorante ni cremas.'
    },
    {
      id: 'lm-p4', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 4',
      zones: ['Espalda', 'Brazos'],
      detail: 'Incluye: Espalda + brazos con láser.',
      priceCash: 30000, priceTransfer: 33000,
      preCare: 'Venir rasurado con maquinita 24 hs antes y con piel limpia.'
    },
    {
      id: 'lm-p5', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 5',
      zones: ['Pecho', 'Abdomen', 'Espalda'],
      detail: 'Incluye: Pecho + abdomen + espalda con láser.',
      priceCash: 30000, priceTransfer: 33000, popular: true,
      preCare: 'Venir rasurado con maquinita 24 hs antes y con piel limpia.'
    },
    {
      id: 'lm-p6', category: 'masculino', cabinet: 'laser', sub: 'Láser',
      name: 'Láser Hombres — Promo 6',
      zones: ['Pierna completa', 'Cavado', 'Tira de cola', 'Axila'],
      detail: 'Incluye: Pierna completa + cavado + tira + axila con láser.',
      priceCash: 40000, priceTransfer: 43000,
      preCare: 'Venir rasurado con maquinita 24 hs antes y con piel limpia.'
    },
    {
      id: 'cm-p1', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 1',
      zones: ['Barba / Rostro'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 20000, priceTransfer: 23000,
      preCare: 'Largo de vello mínimo 4–5 mm, piel limpia.'
    },
    {
      id: 'cm-p2', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 2',
      zones: ['Cavado', 'Tira de cola'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 25000, priceTransfer: 28000,
      preCare: 'Largo de vello mínimo 4–5 mm, sin cremas.'
    },
    {
      id: 'cm-p3', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 3',
      zones: ['Brazos', 'Hombros', 'Axila'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 24000, priceTransfer: 27000,
      preCare: 'Largo de vello mínimo 4–5 mm, sin desodorante ni cremas.'
    },
    {
      id: 'cm-p4', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 4',
      zones: ['Espalda', 'Brazos'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 28000, priceTransfer: 31000,
      preCare: 'Largo de vello mínimo 4–5 mm, piel limpia.'
    },
    {
      id: 'cm-p5', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 5',
      zones: ['Pecho', 'Abdomen', 'Espalda'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 28000, priceTransfer: 31000,
      preCare: 'Largo de vello mínimo 4–5 mm, piel limpia.'
    },
    {
      id: 'cm-p6', category: 'masculino', cabinet: 'cera', sub: 'Cera Orgánica',
      name: 'Cera Hombres — Promo 6',
      zones: ['Pierna completa', 'Cavado', 'Tira de cola', 'Axila'],
      detail: 'Cera orgánica de rosa mosqueta.',
      priceCash: 38000, priceTransfer: 41000,
      preCare: 'Largo de vello mínimo 4–5 mm, piel limpia.'
    },

    // Exilis 360°
    { id: 'ex-fac', category: 'exilis', cabinet: 'estetica', name: 'Exilis 360° Facial', detail: 'Ultrasonido + radiofrecuencia. Lifting sin cirugía, rejuvenecimiento, efecto tensor y atenuación de arrugas.', priceLabel: 'Consultar valor', popular: true, preCare: 'Hidratarse bien antes de la sesión y venir sin maquillaje.' },
    { id: 'ex-corp', category: 'exilis', cabinet: 'estetica', name: 'Exilis 360° Corporal', detail: 'Ultrasonido + radiofrecuencia. Modela, reafirma, combate la flacidez y estimula colágeno sin cirugía ni dolor.', priceLabel: 'Consultar valor', preCare: 'Hidratarse bien antes y después de la sesión. Venir con ropa cómoda y sin cremas.' },

    // Cosmetología & Rejuvenecimiento
    { id: 'cos-spa', category: 'cosmetologia', cabinet: 'estetica', name: 'Spa Facial', detail: 'Limpieza + exfoliación + principios activos + hidratación.', priceCash: 25000, priceTransfer: 25000, preCare: 'Venir con rostro limpio, idealmente sin maquillaje.' },
    { id: 'cos-limp', category: 'cosmetologia', cabinet: 'estetica', name: 'Limpieza Facial Profunda', detail: 'Limpieza + exfoliación + mascarilla + principios activos + hidratación.', priceCash: 30000, priceTransfer: 30000, popular: true, preCare: 'Venir con rostro limpio, idealmente sin maquillaje.' },
    { id: 'cos-derm', category: 'cosmetologia', cabinet: 'estetica', name: 'Limpieza Completa + Dermaplaning', detail: 'Limpieza profunda + renovación superficial con dermaplaning para piel luminosa.', priceCash: 32000, priceTransfer: 32000, preCare: 'Evitar ácidos o exfoliantes fuertes 48 hs antes del turno.' },
    { id: 'cos-esp', category: 'cosmetologia', cabinet: 'estetica', name: 'Limpieza de Espalda', detail: 'Higiene profunda, exfoliación e hidratación de espalda.', priceCash: 22000, priceTransfer: 22000, preCare: 'Venir con ropa cómoda y piel limpia.' },
    { id: 'cos-rejuv', category: 'cosmetologia', cabinet: 'laser', name: 'Rejuvenecimiento Facial Láser', detail: 'Estimula colágeno y elastina, combate manchas, arrugas y flacidez con efecto tensor natural.', priceCash: 29000, priceTransfer: 29000, preCare: 'Venir con rostro limpio, sin maquillaje ni exposición solar reciente.' },

    // Masajes
    { id: 'mas-rel', category: 'masajes', cabinet: 'estetica', name: 'Masaje Relajante', detail: 'Ideal para estrés mental y agotamiento. Intensidad suave a media para bajar el ritmo.', priceLabel: 'Consultar valor', preCare: 'Venir con ropa cómoda.' },
    { id: 'mas-desc', category: 'masajes', cabinet: 'estetica', name: 'Masaje Descontracturante', detail: 'Ideal para tensión y dolor puntual en espalda, cuello y hombros. Intensidad media a profunda.', priceLabel: 'Consultar valor', popular: true, preCare: 'Informar a la profesional cualquier lesión o zona sensible.' },
    { id: 'mas-ref', category: 'masajes', cabinet: 'estetica', name: 'Reflexología Podal', detail: 'Equilibrio general, retención y circulación lenta. Alivia tensiones y relaja órganos y sistemas.', priceLabel: 'Consultar valor', preCare: 'Venir con ropa cómoda.' },

    // Cejas y Pestañas
    { id: 'cej-promo', category: 'cejas', cabinet: 'cera', name: 'Promo Lanzamiento: Cejas + Pestañas', zones: ['Perfilado de cejas', 'Laminado de cejas', 'Lifting de pestañas'], detail: 'Perfilado y laminado de cejas + lifting de pestañas.', priceCash: 35000, priceTransfer: 35000, popular: true, preCare: 'Venir sin máscara de pestañas ni maquillaje en la zona de ojos.' },

    // Pedicuría (Solo WhatsApp, sin seña)
    { id: 'ped-semi', category: 'pedicuria', cabinet: null, whatsappOnly: true, name: 'Pedicuría Semipermanente', detail: 'Ablandado de durezas, bisturí y torno en talones, arreglo de uñas, repujado/corte de cutículas, corte/limado/pulido, esmaltado semipermanente e hidratación.', priceCash: 28000, priceTransfer: 28000 },
    { id: 'ped-trad', category: 'pedicuria', cabinet: null, whatsappOnly: true, name: 'Pedicuría Esmalte Tradicional', detail: 'Ablandado de durezas, bisturí y torno en talones, arreglo de uñas, repujado/corte de cutículas, corte/limado/pulido, esmaltado tradicional e hidratación.', priceCash: 25000, priceTransfer: 25000 }
  ];

  // Agenda limpia sin turnos ni bloqueos de prueba
  const SEED_BOOKINGS = [];
  const SEED_BLOCKS = [];
  let cloudEnabled = false;

  async function syncFromCloud() {
    if (window.location.protocol === 'file:') return false;
    try {
      const [bRes, blkRes] = await Promise.all([
        fetch('/api/bookings'),
        fetch('/api/blocks')
      ]);
      if (bRes.ok) {
        const bData = await bRes.json();
        if (bData.configured && Array.isArray(bData.bookings)) {
          cloudEnabled = true;
          saveBookings(bData.bookings);
        }
      }
      if (blkRes.ok) {
        const blkData = await blkRes.json();
        if (blkData.configured && Array.isArray(blkData.blocks)) {
          saveBlocks(blkData.blocks);
        }
      }
      return cloudEnabled;
    } catch {
      return false;
    }
  }

  function pushCloudBooking(method, payload) {
    if (window.location.protocol === 'file:') return Promise.resolve();
    return fetch('/api/bookings', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => {});
  }

  function pushCloudBlock(method, payload, queryId) {
    if (window.location.protocol === 'file:') return Promise.resolve();
    const endpoint = queryId ? `/api/blocks?id=${encodeURIComponent(queryId)}` : '/api/blocks';
    return fetch(endpoint, {
      method,
      headers: { 'Content-Type': 'application/json' },
      ...(payload ? { body: JSON.stringify(payload) } : {})
    }).catch(() => {});
  }

  function loadBookings() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(SEED_BOOKINGS));
      return [...SEED_BOOKINGS];
    }
    try { return JSON.parse(raw); } catch { return [...SEED_BOOKINGS]; }
  }

  function saveBookings(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  function loadBlocks() {
    const raw = localStorage.getItem(BLOCKS_KEY);
    if (!raw) {
      localStorage.setItem(BLOCKS_KEY, JSON.stringify(SEED_BLOCKS));
      return [...SEED_BLOCKS];
    }
    try { return JSON.parse(raw); } catch { return [...SEED_BLOCKS]; }
  }

  function saveBlocks(list) {
    localStorage.setItem(BLOCKS_KEY, JSON.stringify(list));
  }

  function getServiceById(id) {
    return SERVICES.find(s => s.id === id) || null;
  }

  function formatMoney(num) {
    if (typeof num !== 'number') return '';
    return '$' + num.toLocaleString('es-AR');
  }

  function formatServicePrice(service) {
    if (!service) return '';
    if (service.priceLabel) return service.priceLabel;
    if (service.priceCash === service.priceTransfer) return formatMoney(service.priceCash);
    return `${formatMoney(service.priceCash)} Ef. / ${formatMoney(service.priceTransfer)} Transf.`;
  }

  function isSunday(dateStr) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).getDay() === 0;
  }

  function isSlotBlocked(dateStr, timeStr, cabinetId) {
    const blocks = loadBlocks();
    return blocks.some(b =>
      b.date === dateStr &&
      (b.time === 'ALL' || b.time === timeStr) &&
      (b.cabinet === 'ALL' || b.cabinet === cabinetId)
    );
  }

  function isDayFullyClosed(dateStr) {
    if (isSunday(dateStr)) return true;
    const blocks = loadBlocks();
    return blocks.some(b => b.date === dateStr && b.time === 'ALL' && b.cabinet === 'ALL');
  }

  function getAvailableSlots(dateStr, cabinetId, ignoreBookingId = null) {
    if (!dateStr || !cabinetId || isSunday(dateStr)) return [];
    const bookings = loadBookings().filter(
      b => b.date === dateStr && b.cabinet === cabinetId && b.status !== 'cancelado' && b.id !== ignoreBookingId
    );
    const taken = new Set(bookings.map(b => b.time));
    return TIME_SLOTS.filter(t => !taken.has(t) && !isSlotBlocked(dateStr, t, cabinetId));
  }

  function addBooking(data) {
    const service = getServiceById(data.serviceId);
    if (!service || service.whatsappOnly) {
      throw new Error('Este servicio se coordina directamente por WhatsApp.');
    }
    const available = getAvailableSlots(data.date, service.cabinet);
    if (!available.includes(data.time)) {
      throw new Error('Ese horario ya no está disponible en el gabinete correspondiente.');
    }
    const list = loadBookings();
    const booking = {
      id: data.id || ('MD-' + Math.floor(1000 + Math.random() * 9000)),
      date: data.date,
      time: data.time,
      serviceId: service.id,
      cabinet: service.cabinet,
      clientName: data.clientName.trim(),
      clientPhone: data.clientPhone.trim(),
      notes: (data.notes || '').trim(),
      status: data.status || 'seña_pagada',
      professional: data.professional || 'Sin asignar',
      depositPaid: data.depositPaid !== undefined ? data.depositPaid : true,
      source: data.source || 'web',
      paymentId: data.paymentId || null,
      createdAt: new Date().toISOString()
    };
    list.push(booking);
    saveBookings(list);
    pushCloudBooking('POST', booking);
    return booking;
  }

  function updateBooking(id, patch) {
    const list = loadBookings();
    const idx = list.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Turno no encontrado.');
    const current = list[idx];
    const nextService = patch.serviceId ? getServiceById(patch.serviceId) : getServiceById(current.serviceId);
    const nextDate = patch.date || current.date;
    const nextTime = patch.time || current.time;
    const nextStatus = patch.status || current.status;
    const nextCabinet = nextService ? nextService.cabinet : current.cabinet;

    if (nextStatus !== 'cancelado') {
      const avail = getAvailableSlots(nextDate, nextCabinet, id);
      if (!avail.includes(nextTime)) {
        throw new Error(`El horario ${nextTime} del ${nextDate} está ocupado o bloqueado en ${CABINETS[nextCabinet].name}.`);
      }
    }

    list[idx] = { ...current, ...patch, cabinet: nextCabinet };
    saveBookings(list);
    pushCloudBooking('PATCH', list[idx]);
    return list[idx];
  }

  function cancelBooking(id) {
    return updateBooking(id, { status: 'cancelado' });
  }

  function addBlock(block) {
    const list = loadBlocks();
    const item = {
      id: 'BLK-' + Date.now(),
      date: block.date,
      time: block.time || 'ALL',
      cabinet: block.cabinet || 'ALL',
      reason: (block.reason || 'Agenda cerrada').trim()
    };
    list.push(item);
    saveBlocks(list);
    pushCloudBlock('POST', item);
    return item;
  }

  function removeBlock(id) {
    saveBlocks(loadBlocks().filter(b => b.id !== id));
    pushCloudBlock('DELETE', null, id);
  }

  function buildWhatsAppUrl(text) {
    return `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(text)}`;
  }

  function formatDateLong(dateStr) {
    if (!dateStr) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('es-AR', {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  function loginAdmin(user, pass) {
    const ok = user.trim().toLowerCase() === CONFIG.adminUser && pass.trim().toLowerCase() === CONFIG.adminPass;
    if (ok) sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
    return ok;
  }

  function isAdminLoggedIn() {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  }

  function logoutAdmin() {
    sessionStorage.removeItem(ADMIN_SESSION_KEY);
  }

  return {
    CONFIG, CABINETS, PROFESSIONALS, TIME_SLOTS, CATEGORIES, SERVICES,
    syncFromCloud, loadBookings, loadBlocks, getServiceById, formatMoney, formatServicePrice,
    isSunday, isSlotBlocked, isDayFullyClosed, getAvailableSlots,
    addBooking, updateBooking, cancelBooking, addBlock, removeBlock,
    buildWhatsAppUrl, formatDateLong, loginAdmin, isAdminLoggedIn, logoutAdmin
  };
})();
