/**
 * MD Depilación Integral — Web Pública & Turnero Online (4 Pasos)
 * Regla clave: Un turno web SOLO se reserva y aparece en admin.html cuando
 * se aprueba el pago de la seña de $5.000 en Mercado Pago.
 */
(function () {
  const S = window.MDStore;
  const PENDING_KEY = 'md_pending_checkout_v1';

  const state = {
    activeTab: 'laser_fem',
    step: 1,
    selectedCategory: 'laser_fem',
    selectedServiceId: null,
    calYear: 2026,
    calMonth: 11,
    selectedDate: null,
    selectedTime: null,
    clientName: '',
    clientPhone: '',
    clientNotes: '',
    lastBooking: null,
    mpReturnStatus: null,
    mpMode: 'offline' // 'offline' | 'sandbox' | 'production'
  };

  const today = new Date();
  state.calYear = today.getFullYear();
  state.calMonth = today.getMonth();

  async function detectMercadoPago() {
    if (window.location.protocol === 'file:') return;
    try {
      const res = await fetch('/api/mp-config');
      if (!res.ok) return;
      const data = await res.json();
      if (data.configured) {
        state.mpMode = data.mode;
        if (state.step === 4) renderBooking();
      }
    } catch {
      state.mpMode = 'offline';
    }
  }

  // Solo al volver de Mercado Pago con mp_status=approved se guarda la reserva como PAGADA ($5.000)
  function handleMercadoPagoReturn() {
    const params = new URLSearchParams(window.location.search);
    const mpStatus = params.get('mp_status');
    const bookingId = params.get('booking_id');
    const paymentId = params.get('payment_id') || params.get('collection_id') || null;
    if (!mpStatus || !bookingId) return;

    const rawDraft = sessionStorage.getItem(PENDING_KEY);
    const draft = rawDraft ? JSON.parse(rawDraft) : null;

    if (mpStatus === 'approved') {
      let saved = S.loadBookings().find(b => b.id === bookingId);
      if (!saved && draft && draft.id === bookingId) {
        try {
          saved = S.addBooking({
            id: draft.id,
            date: draft.date,
            time: draft.time,
            serviceId: draft.serviceId,
            clientName: draft.clientName,
            clientPhone: draft.clientPhone,
            notes: draft.notes,
            status: 'seña_pagada',
            depositPaid: true,
            source: 'web',
            paymentId
          });
        } catch {
          // Si ya existía o se ocupó en paralelo
        }
      }
      sessionStorage.removeItem(PENDING_KEY);
      if (saved) {
        state.lastBooking = saved;
        state.selectedServiceId = saved.serviceId;
        state.selectedDate = saved.date;
        state.selectedTime = saved.time;
        state.mpReturnStatus = 'approved';
      }
    } else if (mpStatus === 'failure' || mpStatus === 'pending') {
      // No se reserva hasta que esté aprobada la seña
      if (draft && draft.id === bookingId) {
        state.selectedServiceId = draft.serviceId;
        state.selectedDate = draft.date;
        state.selectedTime = draft.time;
        state.clientName = draft.clientName || '';
        state.clientPhone = draft.clientPhone || '';
        state.clientNotes = draft.notes || '';
        state.step = 4;
      }
      state.mpReturnStatus = mpStatus;
    }

    window.history.replaceState({}, document.title, window.location.pathname + '#turnos');
  }

  // ================= NAVBAR MOBILE =================
  const mobileToggle = document.getElementById('mobileToggle');
  const navLinks = document.getElementById('navLinks');
  if (mobileToggle && navLinks) {
    mobileToggle.addEventListener('click', () => navLinks.classList.toggle('open'));
    navLinks.querySelectorAll('a').forEach(a => {
      a.addEventListener('click', () => navLinks.classList.remove('open'));
    });
  }

  // ================= PEDICURÍA WHATSAPP LINKS =================
  const waSemi = document.getElementById('waPedicuriaSemi');
  const waTrad = document.getElementById('waPedicuriaTrad');
  if (waSemi) {
    waSemi.href = S.buildWhatsAppUrl(
      'Hola MD Depilación! Quisiera consultar y coordinar turno para Pedicuría Semipermanente ($28.000).'
    );
  }
  if (waTrad) {
    waTrad.href = S.buildWhatsAppUrl(
      'Hola MD Depilación! Quisiera consultar y coordinar turno para Pedicuría Esmalte Tradicional ($25.000).'
    );
  }

  document.querySelectorAll('[data-jump-tab]').forEach(el => {
    el.addEventListener('click', () => {
      state.activeTab = el.getAttribute('data-jump-tab');
      renderCatalog();
    });
  });

  // ================= CATÁLOGO DE SERVICIOS =================
  function renderCatalog() {
    const tabsEl = document.getElementById('catalogTabs');
    const noteEl = document.getElementById('catalogNote');
    const gridEl = document.getElementById('catalogGrid');
    if (!tabsEl || !gridEl) return;

    tabsEl.innerHTML = S.CATEGORIES.map(cat => `
      <button type="button" class="tab-btn ${state.activeTab === cat.id ? 'active' : ''}" data-tab="${cat.id}">
        ${cat.label}
      </button>
    `).join('');

    tabsEl.querySelectorAll('[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeTab = btn.getAttribute('data-tab');
        renderCatalog();
      });
    });

    const catObj = S.CATEGORIES.find(c => c.id === state.activeTab);
    if (catObj && catObj.whatsappOnly) {
      noteEl.innerHTML = `
        <div class="catalog-note">
          <span><strong>Pedicuría sin seña online:</strong> estos servicios se coordinan directamente por WhatsApp.</span>
        </div>`;
    } else if (state.activeTab === 'laser_fem') {
      noteEl.innerHTML = `
        <div class="catalog-note">
          <span><strong>Depilación Definitiva Láser Femenina:</strong> en cada combo te indicamos exactamente qué zonas incluye, junto al valor en Efectivo y Transferencia.</span>
        </div>`;
    } else if (state.activeTab === 'cera_fem') {
      noteEl.innerHTML = `
        <div class="catalog-note">
          <span><strong>Cera Orgánica de Rosa Mosqueta:</strong> suave con pieles sensibles. Todas las Promos 1 a 4 incluyen <strong>bozo de regalo</strong>.</span>
        </div>`;
    } else if (state.activeTab === 'masculino') {
      noteEl.innerHTML = `
        <div class="catalog-note">
          <span><strong>Depilación Masculina:</strong> disponible en <strong>Definitiva Láser</strong> y en <strong>Cera Orgánica de Rosa Mosqueta</strong>, con las zonas detalladas en cada promo.</span>
        </div>`;
    } else {
      noteEl.innerHTML = '';
    }

    const items = S.SERVICES.filter(s => s.category === state.activeTab);
    gridEl.innerHTML = items.map(srv => {
      const priceHtml = srv.priceLabel
        ? `<span class="price-main">${srv.priceLabel}</span><span class="price-sub">A confirmar según zona</span>`
        : srv.priceCash === srv.priceTransfer
          ? `<span class="price-main">${S.formatMoney(srv.priceCash)}</span><span class="price-sub">Efectivo o Transferencia</span>`
          : `<span class="price-main">${S.formatMoney(srv.priceCash)} <small style="font-weight:500;color:var(--text-muted)">Efectivo</small></span>
             <span class="price-sub">${S.formatMoney(srv.priceTransfer)} Transferencia / Débito</span>`;

      const badge = srv.sub
        ? `<span class="service-badge">${srv.sub}</span>`
        : srv.popular
          ? `<span class="service-badge">Más elegido</span>`
          : '';

      const hasZones = srv.zones && srv.zones.length;
      const zonesHtml = hasZones
        ? `<div class="zones-list">${srv.zones.map(z => `<span class="zone-pill">${z}</span>`).join('')}</div>`
        : `<p>${srv.detail}</p>`;

      const actionBtn = srv.whatsappOnly
        ? `<a href="${S.buildWhatsAppUrl(`Hola MD Depilación! Quiero coordinar turno para ${srv.name} (${S.formatMoney(srv.priceCash)}).`)}" target="_blank" rel="noopener" class="btn btn-whatsapp btn-sm">Coordinar por WhatsApp</a>`
        : `<button type="button" class="btn btn-primary btn-sm" data-book-service="${srv.id}">Reservar turno</button>`;

      return `
        <article class="service-card">
          <div>
            <div class="service-card-top">
              <h4>${srv.name}</h4>
              ${badge}
            </div>
            ${zonesHtml}
          </div>
          <div class="service-card-footer">
            <div class="price-stack">${priceHtml}</div>
            ${actionBtn}
          </div>
        </article>
      `;
    }).join('');

    gridEl.querySelectorAll('[data-book-service]').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-book-service');
        const srv = S.getServiceById(id);
        if (!srv) return;
        state.selectedCategory = srv.category;
        state.selectedServiceId = srv.id;
        state.selectedDate = null;
        state.selectedTime = null;
        state.lastBooking = null;
        state.mpReturnStatus = null;
        state.step = 2;
        renderBooking();
        document.getElementById('turnos').scrollIntoView({ behavior: 'smooth' });
      });
    });
  }

  // ================= TURNERO ONLINE (4 PASOS) =================
  function updateSummary() {
    const srv = S.getServiceById(state.selectedServiceId);
    document.getElementById('sumService').textContent = srv ? srv.name : 'Sin seleccionar';
    const sumZones = document.getElementById('sumZones');
    if (sumZones) {
      sumZones.textContent = srv ? (srv.zones ? srv.zones.join(' + ') : srv.detail) : '—';
    }
    document.getElementById('sumPrice').textContent = srv ? S.formatServicePrice(srv) : '—';
    document.getElementById('sumDate').textContent = state.selectedDate ? S.formatDateLong(state.selectedDate) : 'Sin seleccionar';
    document.getElementById('sumTime').textContent = state.selectedTime ? `${state.selectedTime} hs` : 'Sin seleccionar';

    document.querySelectorAll('#bookingStepsBar .step-pill').forEach(pill => {
      const n = Number(pill.getAttribute('data-step'));
      pill.classList.remove('active', 'done');
      if (state.lastBooking) pill.classList.add('done');
      else if (n === state.step) pill.classList.add('active');
      else if (n < state.step) pill.classList.add('done');
    });
  }

  function renderBooking() {
    const main = document.getElementById('bookingMain');
    if (!main) return;
    updateSummary();

    if (state.lastBooking) {
      renderConfirmation(main);
      return;
    }

    if (state.step === 1) renderStep1(main);
    else if (state.step === 2) renderStep2(main);
    else if (state.step === 3) renderStep3(main);
    else if (state.step === 4) renderStep4(main);
  }

  function renderStep1(container) {
    const items = S.SERVICES.filter(s => s.category === state.selectedCategory);
    const isPedicuria = state.selectedCategory === 'pedicuria';

    container.innerHTML = `
      <h3>1. Elegí tu servicio</h3>
      <p style="color:var(--text-muted);font-size:0.92rem;margin:6px 0 18px;">
        Turno general según disponibilidad del gabinete correspondiente (no hace falta elegir profesional).
      </p>

      <div class="field">
        <label for="bkCategory">Categoría</label>
        <select id="bkCategory">
          ${S.CATEGORIES.map(c => `<option value="${c.id}" ${c.id === state.selectedCategory ? 'selected' : ''}>${c.label}</option>`).join('')}
        </select>
      </div>

      ${isPedicuria ? `
        <div class="alert alert-info">
          <strong>Pedicuría sin seña online:</strong> Pedicuría Semipermanente ($28.000) y Tradicional ($25.000) se coordinan directamente por WhatsApp.
          <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;">
            <a href="${S.buildWhatsAppUrl('Hola MD Depilación! Quiero turno para Pedicuría Semipermanente ($28.000).')}" target="_blank" rel="noopener" class="btn btn-brand btn-sm">WhatsApp Pedicuría Semipermanente</a>
            <a href="${S.buildWhatsAppUrl('Hola MD Depilación! Quiero turno para Pedicuría Tradicional ($25.000).')}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">WhatsApp Pedicuría Tradicional</a>
          </div>
        </div>
      ` : `
        <div class="field">
          <label for="bkService">Tratamiento / Combo</label>
          <select id="bkService">
            <option value="">— Seleccioná un servicio —</option>
            ${items.map(s => {
              const zonesLabel = s.zones && s.zones.length ? ` (${s.zones.join(' + ')})` : '';
              return `<option value="${s.id}" ${s.id === state.selectedServiceId ? 'selected' : ''}>${s.name}${zonesLabel} — ${S.formatServicePrice(s)}</option>`;
            }).join('')}
          </select>
        </div>
        <div id="bkServiceDetail"></div>
      `}

      <div class="step-actions">
        <span></span>
        <button type="button" class="btn btn-primary" id="btnNext1" ${(!state.selectedServiceId || isPedicuria) ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
          Elegir día →
        </button>
      </div>
    `;

    const catSel = document.getElementById('bkCategory');
    catSel.addEventListener('change', () => {
      state.selectedCategory = catSel.value;
      state.selectedServiceId = null;
      state.selectedDate = null;
      state.selectedTime = null;
      renderBooking();
    });

    const srvSel = document.getElementById('bkService');
    const detailBox = document.getElementById('bkServiceDetail');
    const srv = S.getServiceById(state.selectedServiceId);
    if (srv && detailBox) {
      const zonesHtml = srv.zones ? `<div class="zones-list" style="margin-bottom:8px;">${srv.zones.map(z => `<span class="zone-pill">${z}</span>`).join('')}</div>` : '';
      detailBox.innerHTML = `
        <div class="alert alert-info">
          <strong>${srv.name}</strong><br/>
          <span>${srv.detail}</span>
          ${zonesHtml}
          <small style="color:var(--text-muted);display:block;margin-top:6px;">
            <strong>Pre-turno:</strong> ${srv.preCare || 'Venir con la zona limpia.'}
          </small>
        </div>`;
    } else if (detailBox && !isPedicuria) {
      detailBox.innerHTML = `
        <div class="step-tips-grid">
          <div class="step-tip-card">
            <strong>Bloques de 30 min</strong>
            Atención de Lunes a Sábados de 9:00 a 20:00 hs de corrido.
          </div>
          <div class="step-tip-card">
            <strong>Sin elegir profesional</strong>
            Turno general según disponibilidad del gabinete correspondiente.
          </div>
          <div class="step-tip-card">
            <strong>Seña vigente el mes</strong>
            $5.000 fijos por Mercado Pago; si reprogramás, sigue vigente todo el mes.
          </div>
        </div>`;
    }

    if (srvSel) {
      srvSel.addEventListener('change', () => {
        state.selectedServiceId = srvSel.value || null;
        state.selectedDate = null;
        state.selectedTime = null;
        renderBooking();
      });
    }

    const nextBtn = document.getElementById('btnNext1');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (!state.selectedServiceId) return;
        state.step = 2;
        renderBooking();
      });
    }
  }

  function renderStep2(container) {
    const srv = S.getServiceById(state.selectedServiceId);
    if (!srv) { state.step = 1; renderBooking(); return; }

    const monthLabel = new Date(state.calYear, state.calMonth, 1).toLocaleDateString('es-AR', {
      month: 'long', year: 'numeric'
    });
    const firstDay = new Date(state.calYear, state.calMonth, 1).getDay();
    const startOffset = (firstDay + 6) % 7;
    const daysInMonth = new Date(state.calYear, state.calMonth + 1, 0).getDate();
    const todayStr = toISODate(new Date());

    let cells = '';
    for (let i = 0; i < startOffset; i++) cells += '<div></div>';
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${state.calYear}-${String(state.calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const isPast = dateStr < todayStr;
      const closed = S.isDayFullyClosed(dateStr);
      const slots = (!isPast && !closed) ? S.getAvailableSlots(dateStr, srv.cabinet) : [];
      const disabled = isPast || closed || slots.length === 0;
      const selected = state.selectedDate === dateStr;

      cells += `
        <button type="button" class="cal-day ${selected ? 'selected' : ''}" data-date="${dateStr}" ${disabled ? 'disabled' : ''}>
          <span>${d}</span>
          ${!disabled ? '<span class="cal-dot" title="Horarios disponibles"></span>' : ''}
        </button>
      `;
    }

    container.innerHTML = `
      <h3>2. Elegí el día</h3>
      <p style="color:var(--text-muted);font-size:0.9rem;margin:6px 0 18px;">
        Atendemos de Lunes a Sábados. Los días marcados con punto tienen horarios libres para <strong>${srv.name}</strong>.
      </p>

      <div class="cal-header">
        <div class="cal-title">${monthLabel}</div>
        <div class="cal-nav">
          <button type="button" id="calPrev" aria-label="Mes anterior">‹</button>
          <button type="button" id="calNext" aria-label="Mes siguiente">›</button>
        </div>
      </div>

      <div class="cal-weekdays">
        <span>Lun</span><span>Mar</span><span>Mié</span><span>Jue</span><span>Vie</span><span>Sáb</span><span>Dom</span>
      </div>
      <div class="cal-grid">${cells}</div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnBack2">← Volver</button>
        <button type="button" class="btn btn-primary" id="btnNext2" ${!state.selectedDate ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
          Ver horarios →
        </button>
      </div>
    `;

    document.getElementById('calPrev').addEventListener('click', () => {
      state.calMonth--;
      if (state.calMonth < 0) { state.calMonth = 11; state.calYear--; }
      renderBooking();
    });
    document.getElementById('calNext').addEventListener('click', () => {
      state.calMonth++;
      if (state.calMonth > 11) { state.calMonth = 0; state.calYear++; }
      renderBooking();
    });

    container.querySelectorAll('.cal-day:not(:disabled)').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedDate = btn.getAttribute('data-date');
        state.selectedTime = null;
        renderBooking();
      });
    });

    document.getElementById('btnBack2').addEventListener('click', () => { state.step = 1; renderBooking(); });
    document.getElementById('btnNext2').addEventListener('click', () => {
      if (!state.selectedDate) return;
      state.step = 3;
      renderBooking();
    });
  }

  function renderStep3(container) {
    const srv = S.getServiceById(state.selectedServiceId);
    const slots = S.getAvailableSlots(state.selectedDate, srv.cabinet);

    container.innerHTML = `
      <h3>3. Elegí tu horario</h3>
      <p style="color:var(--text-muted);font-size:0.9rem;margin:6px 0 8px;">
        Horarios disponibles para el <strong>${S.formatDateLong(state.selectedDate)}</strong> (bloques de 30 min).
      </p>

      ${slots.length === 0 ? `
        <div class="alert alert-danger">No quedan horarios disponibles para este día. Elegí otra fecha.</div>
      ` : `
        <div class="slots-grid">
          ${slots.map(t => `
            <button type="button" class="slot-btn ${state.selectedTime === t ? 'selected' : ''}" data-time="${t}">${t}</button>
          `).join('')}
        </div>
      `}

      <div class="step-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnBack3">← Cambiar día</button>
        <button type="button" class="btn btn-primary" id="btnNext3" ${!state.selectedTime ? 'disabled style="opacity:0.5;cursor:not-allowed;"' : ''}>
          Continuar a datos y seña →
        </button>
      </div>
    `;

    container.querySelectorAll('.slot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedTime = btn.getAttribute('data-time');
        renderBooking();
      });
    });

    document.getElementById('btnBack3').addEventListener('click', () => { state.step = 2; renderBooking(); });
    document.getElementById('btnNext3').addEventListener('click', () => {
      if (!state.selectedTime) return;
      state.step = 4;
      renderBooking();
    });
  }

  function renderStep4(container) {
    const srv = S.getServiceById(state.selectedServiceId);

    const returnAlert = state.mpReturnStatus === 'failure'
      ? '<div class="alert alert-danger">El pago en Mercado Pago no se completó, por lo que el turno <strong>todavía no fue reservado</strong>. Podés intentarlo nuevamente abajo.</div>'
      : state.mpReturnStatus === 'pending'
        ? '<div class="alert alert-info">Tu pago figura pendiente en Mercado Pago. El turno se reserva recién cuando se aprueba la seña de $5.000.</div>'
        : '';

    container.innerHTML = `
      <h3>4. Tus datos y seña ($5.000)</h3>
      <p style="color:var(--text-muted);font-size:0.9rem;margin:6px 0 16px;">
        Completá tus datos y aboná la seña fija de <strong>$5.000</strong> por Mercado Pago para que tu turno quede reservado en agenda.
      </p>

      ${returnAlert}
      <div id="step4Error"></div>

      <div class="form-row">
        <div class="field">
          <label for="bkName">Nombre y Apellido *</label>
          <input type="text" id="bkName" placeholder="Ej: Sofía Martínez" value="${escapeHtml(state.clientName)}" required />
        </div>
        <div class="field">
          <label for="bkPhone">WhatsApp / Teléfono *</label>
          <input type="tel" id="bkPhone" placeholder="Ej: 351 555 1234" value="${escapeHtml(state.clientPhone)}" required />
        </div>
      </div>

      <div class="field">
        <label for="bkNotes">Observaciones (opcional)</label>
        <input type="text" id="bkNotes" placeholder="Ej: 1ra vez, zona extra..." value="${escapeHtml(state.clientNotes)}" />
      </div>

      <div class="alert alert-info" style="font-size:0.86rem;">
        <strong>Indicaciones pre-turno para ${srv.name}:</strong><br/>
        ${srv.preCare || 'Venir con la piel limpia y sin cremas.'}
      </div>

      <div class="mp-card">
        <div class="mp-header">
          <strong style="color:var(--bg-espresso);font-size:1rem;">Seña obligatoria para reservar — $5.000</strong>
          <span class="mp-badge">Mercado Pago</span>
        </div>

        <div class="sena-vigencia-pill">
          ✦ <strong>Importante:</strong> Si cambiás el turno, tu seña de <strong>$5.000 sigue vigente y la podés seguir usando durante todo el mes.</strong>
        </div>

        <p style="font-size:0.84rem;color:var(--text-muted);margin-bottom:14px;">
          El turno queda confirmado en nuestra agenda <strong>únicamente cuando se aprueba el pago</strong> en Mercado Pago.
        </p>

        <button type="button" class="btn btn-mp btn-block" id="btnConfirmMP">
          Pagar seña de $5.000 con Mercado Pago
        </button>
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnBack4">← Cambiar horario</button>
        <span style="font-size:0.8rem;color:var(--text-muted);">Luego del pago te enviamos tu resumen por WhatsApp</span>
      </div>
    `;

    document.getElementById('btnBack4').addEventListener('click', () => {
      state.clientName = document.getElementById('bkName').value;
      state.clientPhone = document.getElementById('bkPhone').value;
      state.clientNotes = document.getElementById('bkNotes').value;
      state.step = 3;
      renderBooking();
    });

    function validateDraft() {
      const name = document.getElementById('bkName').value.trim();
      const phone = document.getElementById('bkPhone').value.trim();
      const notes = document.getElementById('bkNotes').value.trim();
      const errBox = document.getElementById('step4Error');
      if (!name || !phone) {
        errBox.innerHTML = '<div class="alert alert-danger">Por favor completá tu nombre y tu número de WhatsApp.</div>';
        return null;
      }
      const avail = S.getAvailableSlots(state.selectedDate, srv.cabinet);
      if (!avail.includes(state.selectedTime)) {
        errBox.innerHTML = '<div class="alert alert-danger">Ese horario acaba de ocuparse. Por favor elegí otro horario.</div>';
        return null;
      }
      state.clientName = name;
      state.clientPhone = phone;
      state.clientNotes = notes;
      return {
        id: 'MD-' + Math.floor(1000 + Math.random() * 9000),
        date: state.selectedDate,
        time: state.selectedTime,
        serviceId: state.selectedServiceId,
        clientName: name,
        clientPhone: phone,
        notes
      };
    }

    document.getElementById('btnConfirmMP').addEventListener('click', async () => {
      const draft = validateDraft();
      if (!draft) return;
      const errBox = document.getElementById('step4Error');
      const btn = document.getElementById('btnConfirmMP');

      if (window.location.protocol === 'file:' || state.mpMode === 'offline') {
        errBox.innerHTML = '<div class="alert alert-info">Para abrir Mercado Pago real, levantá el servidor con tu token en <code>.env</code> (<code>node server.js</code>). También podés usar el botón de simulación de abajo para probar.</div>';
        return;
      }

      try {
        btn.disabled = true;
        btn.textContent = 'Redirigiendo a Mercado Pago...';
        // Guardamos el borrador SOLO en sessionStorage; NO entra a la agenda hasta pago aprobado
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(draft));

        const mpRes = await fetch('/api/create-preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId: draft.id,
            serviceName: srv.name,
            amount: S.CONFIG.depositAmount,
            clientName: draft.clientName,
            clientPhone: draft.clientPhone,
            date: draft.date,
            time: draft.time
          })
        });
        const mpData = await mpRes.json();
        if (!mpRes.ok || !mpData.checkoutUrl) {
          throw new Error(mpData.error || 'No se pudo iniciar Mercado Pago.');
        }
        window.location.href = mpData.checkoutUrl;
      } catch (err) {
        btn.disabled = false;
        btn.textContent = 'Pagar seña de $5.000 con Mercado Pago';
        errBox.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    });

    const simBtn = document.getElementById('btnSimPaid');
    if (simBtn) {
      simBtn.addEventListener('click', () => {
        const draft = validateDraft();
        if (!draft) return;
        const saved = S.addBooking({
          ...draft,
          status: 'seña_pagada',
          depositPaid: true,
          source: 'web'
        });
        state.lastBooking = saved;
        state.mpReturnStatus = 'approved';
        renderBooking();
      });
    }
  }

  function renderConfirmation(container) {
    const b = state.lastBooking;
    const srv = S.getServiceById(b.serviceId);
    const waText =
      `Hola MD Depilación! Ya reservé y aboné mi seña online:\n` +
      `• Código: ${b.id}\n` +
      `• Nombre: ${b.clientName}\n` +
      `• Servicio: ${srv.name}\n` +
      `• Fecha: ${S.formatDateLong(b.date)}\n` +
      `• Horario: ${b.time} hs\n` +
      `• Seña: $5.000 PAGADA por Mercado Pago\n` +
      (b.notes ? `• Nota: ${b.notes}\n` : '') +
      `¡Muchas gracias!`;

    const waUrl = S.buildWhatsAppUrl(waText);

    container.innerHTML = `
      <div class="alert alert-success">
        <strong>✦ ¡Seña de $5.000 aprobada y turno reservado!</strong> Código: <strong>${b.id}</strong>
      </div>
      <h3>Tu turno ya está confirmado en agenda</h3>
      <p style="color:var(--text-muted);font-size:0.93rem;margin:8px 0 18px;">
        Te esperamos el <strong>${S.formatDateLong(b.date)} a las ${b.time} hs</strong> para <strong>${srv.name}</strong>.
        Recordá que si necesitás cambiarlo, tu seña sigue vigente durante todo el mes.
      </p>

      <div style="display:flex;flex-direction:column;gap:12px;margin-top:20px;">
        <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-block">
          Guardar y enviar resumen por WhatsApp
        </a>
        <button type="button" class="btn btn-outline btn-block" id="btnNewBooking">
          Sacar otro turno
        </button>
      </div>
    `;

    document.getElementById('btnNewBooking').addEventListener('click', () => {
      state.lastBooking = null;
      state.mpReturnStatus = null;
      state.selectedServiceId = null;
      state.selectedDate = null;
      state.selectedTime = null;
      state.step = 1;
      renderBooking();
    });
  }

  function toISODate(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function escapeHtml(str) {
    return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  // Scroll reveal suave para secciones y tarjetas
  function initScrollReveal() {
    const targets = document.querySelectorAll('.reveal, .star-card, .section-header, .booking-shell, .pedicuria-box, .location-card');
    targets.forEach(el => el.classList.add('reveal'));
    if (!('IntersectionObserver' in window)) {
      targets.forEach(el => el.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    targets.forEach(el => obs.observe(el));
  }

  handleMercadoPagoReturn();
  renderCatalog();
  renderBooking();
  detectMercadoPago();
  initScrollReveal();
})();
