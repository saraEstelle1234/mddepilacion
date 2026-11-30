/**
 * MD Depilación Integral — Web Pública & Turnero Online (3 Pasos Rápidos)
 * Paso 1: Categoría + Servicio/Promo (con zonas y precios)
 * Paso 2: Día + Horarios disponibles (en la misma pantalla)
 * Paso 3: Datos + Seña de $5.000 por Mercado Pago (solo se reserva al aprobarse el pago)
 */
(function () {
  const S = window.MDStore;
  const PENDING_KEY = 'md_pending_checkout_v1';

  const state = {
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
    mpMode: 'offline'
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
        if (state.step === 3) renderBooking();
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
          // Ya existía o se ocupó en paralelo
        }
      }
      sessionStorage.removeItem(PENDING_KEY);
      if (saved) {
        state.lastBooking = saved;
        state.selectedServiceId = saved.serviceId;
        state.selectedDate = saved.date;
        state.selectedTime = saved.time;
        state.mpReturnStatus = 'approved';
        setTimeout(() => scrollToBookingTop(), 160);
      }
    } else if (mpStatus === 'failure' || mpStatus === 'pending') {
      if (draft && draft.id === bookingId) {
        state.selectedServiceId = draft.serviceId;
        state.selectedDate = draft.date;
        state.selectedTime = draft.time;
        state.clientName = draft.clientName || '';
        state.clientPhone = draft.clientPhone || '';
        state.clientNotes = draft.notes || '';
        state.step = 3;
      }
      state.mpReturnStatus = mpStatus;
      setTimeout(() => scrollToBookingTop(), 160);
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

  // Saltos desde los 6 Productos Estrella directo al Turnero con esa categoría abierta
  document.querySelectorAll('[data-jump-tab]').forEach(el => {
    el.addEventListener('click', () => {
      state.selectedCategory = el.getAttribute('data-jump-tab');
      state.selectedServiceId = null;
      state.selectedDate = null;
      state.selectedTime = null;
      state.lastBooking = null;
      state.step = 1;
      renderBooking();
    });
  });

  function scrollToBookingTop() {
    const shell = document.querySelector('.booking-shell');
    if (!shell) return;
    const navH = document.querySelector('.navbar')?.offsetHeight || 76;
    const top = shell.getBoundingClientRect().top + window.scrollY - navH - 12;
    window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }

  // Permitir volver a pasos anteriores tocando la barra de pasos
  document.querySelectorAll('#bookingStepsBar .step-pill').forEach(pill => {
    pill.addEventListener('click', () => {
      if (state.lastBooking) return;
      const target = Number(pill.getAttribute('data-step'));
      if (target < state.step) {
        state.step = target;
        renderBooking();
        scrollToBookingTop();
      }
    });
  });

  // ================= TURNERO ONLINE (3 PASOS) =================
  function updateSummary() {
    const srv = S.getServiceById(state.selectedServiceId);
    document.getElementById('sumService').textContent = srv ? srv.name : 'Sin seleccionar';
    const sumZones = document.getElementById('sumZones');
    if (sumZones) {
      sumZones.textContent = srv ? (srv.zones ? srv.zones.join(' · ') : srv.detail) : '—';
    }
    document.getElementById('sumPrice').textContent = srv ? S.formatServicePrice(srv) : '—';

    const sumDateTime = document.getElementById('sumDateTime');
    if (sumDateTime) {
      if (state.selectedDate && state.selectedTime) {
        sumDateTime.textContent = `${S.formatDateLong(state.selectedDate)} · ${state.selectedTime} hs`;
      } else if (state.selectedDate) {
        sumDateTime.textContent = `${S.formatDateLong(state.selectedDate)} (elegí horario)`;
      } else {
        sumDateTime.textContent = 'Sin seleccionar';
      }
    }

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

    const shell = document.querySelector('.booking-shell');
    if (shell) shell.setAttribute('data-step', state.lastBooking ? 'done' : String(state.step));

    if (state.lastBooking) {
      renderConfirmation(main);
      return;
    }

    if (state.step === 1) renderStep1(main);
    else if (state.step === 2) renderStep2(main);
    else if (state.step === 3) renderStep3(main);
  }

  function renderStep1(container) {
    const items = S.SERVICES.filter(s => s.category === state.selectedCategory);
    const isPedicuria = state.selectedCategory === 'pedicuria';

    container.innerHTML = `
      <div>
        <h3>1. Elegí tu servicio</h3>
        <p style="color:var(--text-muted);font-size:0.88rem;margin:4px 0 14px;">
          Tocá una categoría y luego tu promo o tratamiento.
        </p>

        <div class="bk-cat-pills" id="bkCatPills">
          ${S.CATEGORIES.map(c => `
            <button type="button" class="tab-btn ${c.id === state.selectedCategory ? 'active' : ''}" data-cat="${c.id}">
              ${c.label}
            </button>
          `).join('')}
        </div>

        ${isPedicuria ? `
          <div class="alert alert-info" style="margin-top:14px;">
            <strong>Pedicuría sin seña online:</strong> Semipermanente ($28.000) y Tradicional ($25.000) se coordinan directo por WhatsApp.
            <div style="margin-top:12px;display:flex;flex-wrap:wrap;gap:10px;">
              <a href="${S.buildWhatsAppUrl('Hola MD Depilación! Quiero turno para Pedicuría Semipermanente ($28.000).')}" target="_blank" rel="noopener" class="btn btn-brand btn-sm">WhatsApp Semipermanente</a>
              <a href="${S.buildWhatsAppUrl('Hola MD Depilación! Quiero turno para Pedicuría Tradicional ($25.000).')}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">WhatsApp Tradicional</a>
            </div>
          </div>
        ` : `
          <div class="bk-service-grid" id="bkServiceList">
            ${items.map(s => {
              const shortTitle = s.name
                .replace(/\s*—\s*Definitiva Femenina/i, '')
                .replace(/\s*Cera Orgánica/i, '')
                .replace(/\s*\(Cera\)/i, '')
                .trim();
              const subLine = s.zones && s.zones.length ? s.zones.join(' · ') : s.detail;
              const priceShort = s.priceLabel
                ? s.priceLabel
                : s.priceCash === s.priceTransfer
                  ? S.formatMoney(s.priceCash)
                  : `${S.formatMoney(s.priceCash)} <small>/ ${S.formatMoney(s.priceTransfer)} tr.</small>`;
              const selected = s.id === state.selectedServiceId;
              return `
                <button type="button" class="bk-service-option ${selected ? 'selected' : ''}" data-pick-srv="${s.id}">
                  <div class="bk-opt-head">
                    <strong>${shortTitle}</strong>
                    <span class="bk-opt-price">${priceShort}</span>
                  </div>
                  <span class="bk-opt-zones">${subLine}</span>
                </button>
              `;
            }).join('')}
          </div>
        `}
      </div>

      <div class="step-actions">
        <span style="font-size:0.8rem;color:var(--text-muted);">Efectivo / Transferencia</span>
        <button type="button" class="btn btn-primary" id="btnNext1" ${(!state.selectedServiceId || isPedicuria) ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>
          Elegir día y horario →
        </button>
      </div>
    `;

    container.querySelectorAll('[data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedCategory = btn.getAttribute('data-cat');
        state.selectedServiceId = null;
        state.selectedDate = null;
        state.selectedTime = null;
        renderBooking();
      });
    });

    container.querySelectorAll('[data-pick-srv]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedServiceId = btn.getAttribute('data-pick-srv');
        state.selectedDate = null;
        state.selectedTime = null;
        renderBooking();
      });
    });

    const nextBtn = document.getElementById('btnNext1');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (!state.selectedServiceId) return;
        state.step = 2;
        renderBooking();
        scrollToBookingTop();
      });
    }
  }

  // Paso 2 unificado: Calendario + Horarios de 30 min al instante debajo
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

    const daySlots = state.selectedDate ? S.getAvailableSlots(state.selectedDate, srv.cabinet) : [];
    const morningSlots = daySlots.filter(t => t < '14:00');
    const afternoonSlots = daySlots.filter(t => t >= '14:00');

    const renderSlotGroup = (title, list) => list.length ? `
      <div class="slot-group">
        <span class="slot-group-label">${title}</span>
        <div class="slots-grid">
          ${list.map(t => `<button type="button" class="slot-btn ${state.selectedTime === t ? 'selected' : ''}" data-time="${t}">${t}</button>`).join('')}
        </div>
      </div>` : '';

    container.innerHTML = `
      <div>
        <h3>2. Elegí día y horario</h3>
        <p style="color:var(--text-muted);font-size:0.88rem;margin:4px 0 16px;">
          Tocá un día con punto disponible y elegí tu bloque de 30 min.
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

        ${state.selectedDate ? `
          <div class="inline-slots-box" id="inlineSlotsBox">
            <strong style="font-size:0.88rem;color:var(--bg-espresso);text-transform:capitalize;display:block;margin-bottom:10px;">
              Horarios para el ${S.formatDateLong(state.selectedDate)}
            </strong>
            ${daySlots.length === 0
              ? '<div class="alert alert-danger" style="margin-bottom:0;">No quedan horarios libres para este día.</div>'
              : renderSlotGroup('Mañana (9:00 a 13:30)', morningSlots) + renderSlotGroup('Tarde (14:00 a 19:30)', afternoonSlots)
            }
          </div>
        ` : ''}
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnBack2">← Cambiar servicio</button>
        <button type="button" class="btn btn-primary" id="btnNext2" ${(!state.selectedDate || !state.selectedTime) ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>
          Continuar a datos y seña →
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
        const box = document.getElementById('inlineSlotsBox');
        if (box && window.innerWidth <= 720) {
          box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      });
    });

    container.querySelectorAll('.slot-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedTime = btn.getAttribute('data-time');
        renderBooking();
      });
    });

    document.getElementById('btnBack2').addEventListener('click', () => { state.step = 1; renderBooking(); scrollToBookingTop(); });
    document.getElementById('btnNext2').addEventListener('click', () => {
      if (!state.selectedDate || !state.selectedTime) return;
      state.step = 3;
      renderBooking();
      scrollToBookingTop();
    });
  }

  function renderStep3(container) {
    const srv = S.getServiceById(state.selectedServiceId);

    const returnAlert = state.mpReturnStatus === 'failure'
      ? '<div class="alert alert-danger">El pago en Mercado Pago no se completó, por lo que el turno <strong>todavía no fue reservado</strong>. Podés intentarlo nuevamente abajo.</div>'
      : state.mpReturnStatus === 'pending'
        ? '<div class="alert alert-info">Tu pago figura pendiente en Mercado Pago. El turno se reserva recién cuando se aprueba la seña de $5.000.</div>'
        : '';

    container.innerHTML = `
      <div>
        <h3>3. Tus datos y seña ($5.000)</h3>
        <p style="color:var(--text-muted);font-size:0.88rem;margin:4px 0 16px;">
          Completá tus datos y aboná la seña fija de <strong>$5.000</strong> por Mercado Pago para reservar tu turno.
        </p>

        ${returnAlert}
        <div id="step3Error"></div>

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

        <div class="mp-card">
          <div class="mp-header">
            <strong style="color:var(--bg-espresso);font-size:1rem;">Seña obligatoria para reservar — $5.000</strong>
            <span class="mp-badge">Mercado Pago</span>
          </div>

          <div class="sena-vigencia-pill">
            ✦ <strong>Importante:</strong> Si cambiás el turno, tu seña de <strong>$5.000 sigue vigente y la podés seguir usando durante todo el mes.</strong>
          </div>

          <button type="button" class="btn btn-mp btn-block" id="btnConfirmMP">
            Pagar seña de $5.000 con Mercado Pago
          </button>
        </div>
      </div>

      <div class="step-actions">
        <button type="button" class="btn btn-outline btn-sm" id="btnBack3">← Cambiar día / hora</button>
        <span style="font-size:0.8rem;color:var(--text-muted);">Luego del pago te damos el resumen por WhatsApp</span>
      </div>
    `;

    document.getElementById('btnBack3').addEventListener('click', () => {
      state.clientName = document.getElementById('bkName').value;
      state.clientPhone = document.getElementById('bkPhone').value;
      state.clientNotes = document.getElementById('bkNotes').value;
      state.step = 2;
      renderBooking();
      scrollToBookingTop();
    });

    document.getElementById('btnConfirmMP').addEventListener('click', async () => {
      const name = document.getElementById('bkName').value.trim();
      const phone = document.getElementById('bkPhone').value.trim();
      const notes = document.getElementById('bkNotes').value.trim();
      const errBox = document.getElementById('step3Error');
      const btn = document.getElementById('btnConfirmMP');

      if (!name || !phone) {
        errBox.innerHTML = '<div class="alert alert-danger">Por favor completá tu nombre y tu número de WhatsApp.</div>';
        return;
      }

      const avail = S.getAvailableSlots(state.selectedDate, srv.cabinet);
      if (!avail.includes(state.selectedTime)) {
        errBox.innerHTML = '<div class="alert alert-danger">Ese horario acaba de ocuparse. Por favor elegí otro horario.</div>';
        return;
      }

      state.clientName = name;
      state.clientPhone = phone;
      state.clientNotes = notes;

      const draft = {
        id: 'MD-' + Math.floor(1000 + Math.random() * 9000),
        date: state.selectedDate,
        time: state.selectedTime,
        serviceId: state.selectedServiceId,
        clientName: name,
        clientPhone: phone,
        notes
      };

      if (window.location.protocol === 'file:' || state.mpMode === 'offline') {
        errBox.innerHTML = '<div class="alert alert-info">Para pagar con Mercado Pago abrí la web desde el servidor (<code>http://localhost:3000</code> o Vercel con tu token configurado).</div>';
        return;
      }

      try {
        btn.disabled = true;
        btn.textContent = 'Redirigiendo a Mercado Pago...';
        sessionStorage.setItem(PENDING_KEY, JSON.stringify(draft));

        const mpRes = await fetch('/api/create-preference', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bookingId: draft.id,
            serviceId: srv.id,
            cabinet: srv.cabinet,
            serviceName: srv.name,
            amount: S.CONFIG.depositAmount,
            clientName: draft.clientName,
            clientPhone: draft.clientPhone,
            notes: draft.notes,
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
  }

  function buildCalendarLinks(b, srv) {
    const [y, m, d] = b.date.split('-').map(Number);
    const [hh, mm] = b.time.split(':').map(Number);
    const start = new Date(y, m - 1, d, hh, mm, 0);
    const end = new Date(start.getTime() + 30 * 60000);

    const pad = n => String(n).padStart(2, '0');
    const fmt = dt =>
      `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;

    const title = `Turno MD Depilación — ${srv.name}`;
    const location = 'Balcarce 451, Nueva Córdoba, Córdoba';
    const details =
      `Código de reserva: ${b.id}\n` +
      `Servicio: ${srv.name}\n` +
      (srv.zones ? `Zonas: ${srv.zones.join(' · ')}\n` : '') +
      `Seña abonada: $5.000 (se descuenta del total)\n` +
      (srv.preCare ? `Pre-turno: ${srv.preCare}\n` : '') +
      `WhatsApp MD Depilación: +54 9 351 231-5455`;

    const gcalUrl =
      `https://calendar.google.com/calendar/render?action=TEMPLATE` +
      `&text=${encodeURIComponent(title)}` +
      `&dates=${fmt(start)}/${fmt(end)}` +
      `&ctz=America/Argentina/Cordoba` +
      `&location=${encodeURIComponent(location)}` +
      `&details=${encodeURIComponent(details)}`;

    const escIcs = s => String(s).replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//MD Depilacion Integral//Turnos//ES',
      'BEGIN:VEVENT',
      `UID:${b.id}@mddepilacion`,
      `DTSTART;TZID=America/Argentina/Cordoba:${fmt(start)}`,
      `DTEND;TZID=America/Argentina/Cordoba:${fmt(end)}`,
      `SUMMARY:${escIcs(title)}`,
      `LOCATION:${escIcs(location)}`,
      `DESCRIPTION:${escIcs(details)}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      'DESCRIPTION:Recordatorio de tu turno en MD Depilación Integral',
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    return { gcalUrl, icsContent };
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
    const { gcalUrl, icsContent } = buildCalendarLinks(b, srv);
    const calIcon = `<svg class="icon-svg" viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M9 15l2 2 4-4"/></svg>`;
    const waIcon = `<svg class="icon-svg" viewBox="0 0 24 24"><path d="M21 11.5a8.5 8.5 0 0 1-12.6 7.4L3 20.5l1.6-5.2A8.5 8.5 0 1 1 21 11.5z"/><path d="M9.5 9.2c.3-.6.6-.6.9-.6h.6c.2 0 .4.1.5.4l.7 1.7c.1.3 0 .5-.1.7l-.5.6c.5.9 1.2 1.6 2.1 2.1l.6-.5c.2-.2.5-.2.7-.1l1.7.7c.3.1.4.3.4.5v.6c0 .3 0 .6-.6.9-.6.3-1.9.4-3.7-.4-1.8-.8-3.4-2.4-4.2-4.2-.8-1.8-.7-3.1-.4-3.7z"/></svg>`;

    const isIOS = /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    const calButtonHtml = isIOS
      ? `<button type="button" class="btn btn-brand btn-block" id="btnDownloadIcs">${calIcon} Agregar a mi Calendario (iPhone)</button>`
      : `<a href="${gcalUrl}" target="_blank" rel="noopener" class="btn btn-brand btn-block">${calIcon} Agregar a Google Calendar</a>`;

    container.innerHTML = `
      <div>
        <div class="alert alert-success" style="font-size:0.94rem;">
          <strong>✦ ¡Listo! Tu turno ya quedó registrado y la seña de $5.000 fue aprobada.</strong>
        </div>

        <h3 style="margin-bottom:6px;">Comprobante de tu turno · ${b.id}</h3>
        <div class="confirm-ticket">
          <div><span>Servicio</span><strong>${srv.name}</strong></div>
          <div><span>Día y Horario</span><strong style="text-transform:capitalize;">${S.formatDateLong(b.date)} · ${b.time} hs</strong></div>
          <div><span>Dirección</span><strong>Balcarce 451, Nueva Córdoba</strong></div>
          <div><span>Seña abonada</span><strong>$5.000 (vigente todo el mes si cambiás el turno)</strong></div>
        </div>

        <p style="color:var(--text);font-size:0.92rem;font-weight:600;margin:18px 0 10px;">
          Para confirmar tu turno y contactarte con nosotras, tocá acá:
        </p>

        <div style="display:flex;flex-direction:column;gap:10px;">
          <a href="${waUrl}" target="_blank" rel="noopener" class="btn btn-primary btn-block">
            ${waIcon} Confirmar mi turno por WhatsApp
          </a>
          ${calButtonHtml}
          <button type="button" class="btn btn-outline btn-sm btn-block" id="btnNewBooking" style="margin-top:4px;">
            Sacar otro turno
          </button>
        </div>
      </div>
    `;

    const icsBtn = document.getElementById('btnDownloadIcs');
    if (icsBtn) {
      icsBtn.addEventListener('click', () => {
        const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `turno-md-depilacion-${b.date}.ics`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      });
    }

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

  S.syncFromCloud().then(() => {
    handleMercadoPagoReturn();
    renderBooking();
  });
  renderBooking();
  detectMercadoPago();
  initScrollReveal();
})();
