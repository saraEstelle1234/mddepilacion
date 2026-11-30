/**
 * MD Depilación Integral — Panel de Administración Privado
 * Usuario / Contraseña: mddepilacion / mddepilacion
 * Todos los turnos llegados desde la web figuran como PAGADO ($5.000).
 */
(function () {
  const S = window.MDStore;

  function getTodayISO() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  const nowInit = new Date();
  const state = {
    year: nowInit.getFullYear(),
    month: nowInit.getMonth(),
    selectedDate: getTodayISO(),
    filterCabinet: 'ALL',
    filterProfessional: 'ALL',
    viewMode: 'cal' // 'cal' | 'list'
  };

  const loginScreen = document.getElementById('adminLoginScreen');
  const appScreen = document.getElementById('adminAppScreen');
  const loginForm = document.getElementById('adminLoginForm');
  const loginError = document.getElementById('loginError');

  function checkAuth() {
    if (S.isAdminLoggedIn()) {
      loginScreen.style.display = 'none';
      appScreen.style.display = 'block';
      initAdminUI();
    } else {
      loginScreen.style.display = 'flex';
      appScreen.style.display = 'none';
    }
  }

  loginForm.addEventListener('submit', e => {
    e.preventDefault();
    const u = document.getElementById('loginUser').value;
    const p = document.getElementById('loginPass').value;
    if (S.loginAdmin(u, p)) {
      loginError.innerHTML = '';
      checkAuth();
    } else {
      loginError.innerHTML = '<div class="alert alert-danger">Usuario o contraseña incorrectos.</div>';
    }
  });

  document.getElementById('btnLogout').addEventListener('click', () => {
    S.logoutAdmin();
    checkAuth();
  });

  document.querySelectorAll('[data-close-modal]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.getAttribute('data-close-modal')).classList.remove('open');
    });
  });

  let initialized = false;
  function initAdminUI() {
    if (!initialized) {
      initialized = true;
      populateSelects();
      bindEvents();
    }
    renderAll();
    S.syncFromCloud().then(() => renderAll());
  }

  function populateSelects() {
    const bookable = S.SERVICES.filter(s => !s.whatsappOnly);
    const srvOptions = bookable.map(s => {
      const zonesLabel = s.zones && s.zones.length ? ` — ${s.zones.join(' + ')}` : '';
      return `<option value="${s.id}">${s.name}${zonesLabel} (${S.CABINETS[s.cabinet].short})</option>`;
    }).join('');
    document.getElementById('editServiceId').innerHTML = srvOptions;
    document.getElementById('newServiceId').innerHTML = srvOptions;

    const profOptions = S.PROFESSIONALS.map(p => `<option value="${p}">${p}</option>`).join('');
    document.getElementById('editProfessional').innerHTML = profOptions;
    document.getElementById('newProfessional').innerHTML = profOptions;
    document.getElementById('filterProfessional').innerHTML = '<option value="ALL">Todas las profesionales</option>' + profOptions;

    const timeOptions = S.TIME_SLOTS.map(t => `<option value="${t}">${t} hs</option>`).join('');
    document.getElementById('editTime').innerHTML = timeOptions;
    document.getElementById('newTime').innerHTML = timeOptions;

    const blkTime = document.getElementById('blkTime');
    blkTime.innerHTML = '<option value="ALL">Todo el día (Feriado / Cerrado)</option>' + timeOptions;
  }

  function bindEvents() {
    document.getElementById('btnPrevMonth').addEventListener('click', () => {
      state.month--;
      if (state.month < 0) { state.month = 11; state.year--; }
      state.selectedDate = `${state.year}-${String(state.month + 1).padStart(2, '0')}-01`;
      renderAll();
    });

    document.getElementById('btnNextMonth').addEventListener('click', () => {
      state.month++;
      if (state.month > 11) { state.month = 0; state.year++; }
      state.selectedDate = `${state.year}-${String(state.month + 1).padStart(2, '0')}-01`;
      renderAll();
    });

    document.getElementById('filterCabinet').addEventListener('change', e => {
      state.filterCabinet = e.target.value;
      renderAll();
    });

    document.getElementById('filterProfessional').addEventListener('change', e => {
      state.filterProfessional = e.target.value;
      renderAll();
    });

    document.getElementById('viewModeCal').addEventListener('click', () => {
      state.viewMode = 'cal';
      document.getElementById('viewModeCal').classList.add('active');
      document.getElementById('viewModeList').classList.remove('active');
      renderAll();
    });

    document.getElementById('viewModeList').addEventListener('click', () => {
      state.viewMode = 'list';
      document.getElementById('viewModeList').classList.add('active');
      document.getElementById('viewModeCal').classList.remove('active');
      renderAll();
    });

    document.getElementById('btnOpenNewBooking').addEventListener('click', () => {
      document.getElementById('newModalError').innerHTML = '';
      document.getElementById('newBookingForm').reset();
      document.getElementById('newDate').value = state.selectedDate || '2026-12-01';
      document.getElementById('newModal').classList.add('open');
    });

    document.getElementById('newBookingForm').addEventListener('submit', e => {
      e.preventDefault();
      const errBox = document.getElementById('newModalError');
      try {
        const st = document.getElementById('newStatus').value;
        S.addBooking({
          clientName: document.getElementById('newClientName').value,
          clientPhone: document.getElementById('newClientPhone').value,
          serviceId: document.getElementById('newServiceId').value,
          date: document.getElementById('newDate').value,
          time: document.getElementById('newTime').value,
          status: st,
          depositPaid: st === 'seña_pagada',
          source: 'manual',
          professional: document.getElementById('newProfessional').value,
          notes: document.getElementById('newNotes').value
        });
        document.getElementById('newModal').classList.remove('open');
        state.selectedDate = document.getElementById('newDate').value;
        const [y, m] = state.selectedDate.split('-').map(Number);
        state.year = y; state.month = m - 1;
        renderAll();
      } catch (err) {
        errBox.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    });

    document.getElementById('editBookingForm').addEventListener('submit', e => {
      e.preventDefault();
      const errBox = document.getElementById('editModalError');
      const id = document.getElementById('editId').value;
      try {
        const st = document.getElementById('editStatus').value;
        S.updateBooking(id, {
          clientName: document.getElementById('editClientName').value.trim(),
          clientPhone: document.getElementById('editClientPhone').value.trim(),
          serviceId: document.getElementById('editServiceId').value,
          date: document.getElementById('editDate').value,
          time: document.getElementById('editTime').value,
          status: st,
          depositPaid: st === 'seña_pagada',
          professional: document.getElementById('editProfessional').value,
          notes: document.getElementById('editNotes').value.trim()
        });
        document.getElementById('editModal').classList.remove('open');
        renderAll();
      } catch (err) {
        errBox.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
      }
    });

    document.getElementById('btnCancelBooking').addEventListener('click', () => {
      const id = document.getElementById('editId').value;
      if (!confirm('¿Seguro que querés cancelar este turno? El horario volverá a quedar libre en la web.')) return;
      S.cancelBooking(id);
      document.getElementById('editModal').classList.remove('open');
      renderAll();
    });

    document.getElementById('btnOpenBlocks').addEventListener('click', () => {
      document.getElementById('blkDate').value = state.selectedDate || '2026-12-01';
      renderBlocksList();
      document.getElementById('blocksModal').classList.add('open');
    });

    document.getElementById('blockForm').addEventListener('submit', e => {
      e.preventDefault();
      S.addBlock({
        date: document.getElementById('blkDate').value,
        time: document.getElementById('blkTime').value,
        cabinet: document.getElementById('blkCabinet').value,
        reason: document.getElementById('blkReason').value || 'Agenda cerrada'
      });
      document.getElementById('blkReason').value = '';
      renderBlocksList();
      renderAll();
    });
  }

  function getMonthPrefix() {
    return `${state.year}-${String(state.month + 1).padStart(2, '0')}`;
  }

  function getFilteredMonthBookings() {
    const prefix = getMonthPrefix();
    return S.loadBookings()
      .filter(b => b.date.startsWith(prefix))
      .filter(b => state.filterCabinet === 'ALL' || b.cabinet === state.filterCabinet)
      .filter(b => state.filterProfessional === 'ALL' || (b.professional || 'Sin asignar') === state.filterProfessional)
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  }

  function renderAll() {
    const monthLabel = new Date(state.year, state.month, 1).toLocaleDateString('es-AR', {
      month: 'long', year: 'numeric'
    });
    document.getElementById('adminMonthTitle').textContent = monthLabel;

    const monthBookings = getFilteredMonthBookings();
    const activeCount = monthBookings.filter(b => b.status !== 'cancelado').length;
    const paidCount = monthBookings.filter(b => b.status === 'seña_pagada').length;
    const totalDeposits = paidCount * S.CONFIG.depositAmount;
    const cancelledCount = monthBookings.filter(b => b.status === 'cancelado').length;

    document.getElementById('adminStats').innerHTML = `
      <div class="stat-card"><span>Turnos activos del mes</span><strong>${activeCount}</strong></div>
      <div class="stat-card"><span>Pagados (Seña $5.000)</span><strong>${paidCount}</strong></div>
      <div class="stat-card"><span>Total señas del mes</span><strong>${S.formatMoney(totalDeposits)}</strong></div>
      <div class="stat-card"><span>Cancelados</span><strong>${cancelledCount}</strong></div>
    `;

    if (state.viewMode === 'cal') {
      document.getElementById('adminCalView').style.display = 'grid';
      document.getElementById('adminMonthListView').style.display = 'none';
      renderMonthCalendar(monthBookings);
      renderSelectedDay(monthBookings);
    } else {
      document.getElementById('adminCalView').style.display = 'none';
      document.getElementById('adminMonthListView').style.display = 'block';
      renderMonthList(monthBookings);
    }
  }

  function renderMonthCalendar(monthBookings) {
    const grid = document.getElementById('adminCalGrid');
    const firstDay = new Date(state.year, state.month, 1).getDay();
    const startOffset = (firstDay + 6) % 7;
    const daysInMonth = new Date(state.year, state.month + 1, 0).getDate();

    let html = '';
    for (let i = 0; i < startOffset; i++) html += '<div></div>';

    const todayStr = getTodayISO();

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${state.year}-${String(state.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayItems = monthBookings.filter(b => b.date === dateStr && b.status !== 'cancelado');
      const closed = S.isDayFullyClosed(dateStr);
      const selected = state.selectedDate === dateStr;
      const isToday = dateStr === todayStr;

      html += `
        <button type="button" class="admin-cal-day ${selected ? 'selected' : ''} ${closed ? 'closed' : ''} ${isToday ? 'is-today' : ''}" data-day="${dateStr}">
          <span class="admin-day-head">
            <span class="admin-day-num">${d}</span>
            ${isToday ? '<span class="today-badge">HOY</span>' : ''}
          </span>
          ${closed
            ? '<span class="admin-day-count blocked">Cerrado</span>'
            : dayItems.length > 0
              ? `<span class="admin-day-count">${dayItems.length} turno${dayItems.length > 1 ? 's' : ''}</span>`
              : ''}
        </button>
      `;
    }

    grid.innerHTML = html;
    grid.querySelectorAll('[data-day]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedDate = btn.getAttribute('data-day');
        renderAll();
      });
    });
  }

  function renderSelectedDay(monthBookings) {
    const heading = document.getElementById('selectedDayHeading');
    const listEl = document.getElementById('selectedDayList');
    const isToday = state.selectedDate === getTodayISO();
    heading.innerHTML = `${S.formatDateLong(state.selectedDate)} ${isToday ? '<span class="today-badge" style="vertical-align:middle;margin-left:6px;">HOY</span>' : ''}`;

    const blocks = S.loadBlocks().filter(b => b.date === state.selectedDate);
    const items = monthBookings.filter(b => b.date === state.selectedDate);

    let html = '';
    if (blocks.length > 0) {
      html += blocks.map(blk => `
        <div class="alert alert-danger" style="padding:10px 14px;font-size:0.84rem;">
          <strong>Bloqueo:</strong> ${blk.time === 'ALL' ? 'Todo el día' : blk.time + ' hs'} ·
          ${blk.cabinet === 'ALL' ? 'Todos los gabinetes' : S.CABINETS[blk.cabinet].name} — ${blk.reason}
        </div>
      `).join('');
    }

    if (items.length === 0) {
      html += '<p style="color:var(--text-muted);font-size:0.92rem;">No hay turnos cargados para este día.</p>';
    } else {
      html += items.map(renderBookingCard).join('');
    }

    listEl.innerHTML = html;
    bindBookingCardClicks(listEl);
  }

  function renderMonthList(monthBookings) {
    const wrap = document.getElementById('adminMonthListView');
    if (monthBookings.length === 0) {
      wrap.innerHTML = '<p style="color:var(--text-muted);">No hay turnos registrados en este mes.</p>';
      return;
    }

    const grouped = {};
    monthBookings.forEach(b => {
      if (!grouped[b.date]) grouped[b.date] = [];
      grouped[b.date].push(b);
    });

    wrap.innerHTML = Object.keys(grouped).sort().map(dateStr => `
      <div class="month-day-group">
        <h4>${S.formatDateLong(dateStr)} (${grouped[dateStr].filter(x => x.status !== 'cancelado').length} activos)</h4>
        ${grouped[dateStr].map(renderBookingCard).join('')}
      </div>
    `).join('');

    bindBookingCardClicks(wrap);
  }

  function renderBookingCard(b) {
    const srv = S.getServiceById(b.serviceId);
    const cab = S.CABINETS[b.cabinet];
    const statusLabels = {
      seña_pagada: '✦ Pagado ($5.000)',
      manual: 'Cargado manual',
      cancelado: 'Cancelado'
    };

    return `
      <div class="booking-item ${b.status === 'cancelado' ? 'cancelled' : ''}" style="border-left-color: ${cab.color};" data-open-booking="${b.id}">
        <div class="booking-item-head">
          <strong>${b.time} hs · ${b.clientName}</strong>
          <span class="status-chip status-${b.status}">${statusLabels[b.status] || b.status}</span>
        </div>
        <div style="font-size:0.88rem;color:var(--text);margin-bottom:6px;">
          ${srv ? srv.name : b.serviceId}
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:0.78rem;color:var(--text-muted);">
          <span class="cab-chip" style="background:${cab.bg};color:${cab.color};">${cab.short}</span>
          <span>Prof: <strong>${b.professional || 'Sin asignar'}</strong></span>
          <span>Tel: ${b.clientPhone}</span>
          ${b.notes ? `<span>· ${b.notes}</span>` : ''}
        </div>
      </div>
    `;
  }

  function bindBookingCardClicks(container) {
    container.querySelectorAll('[data-open-booking]').forEach(el => {
      el.addEventListener('click', () => openEditModal(el.getAttribute('data-open-booking')));
    });
  }

  function openEditModal(id) {
    const b = S.loadBookings().find(x => x.id === id);
    if (!b) return;
    const srv = S.getServiceById(b.serviceId);

    document.getElementById('editModalError').innerHTML = '';
    document.getElementById('editModalTitle').textContent = `Turno ${b.id}`;
    document.getElementById('editId').value = b.id;
    document.getElementById('editClientName').value = b.clientName;
    document.getElementById('editClientPhone').value = b.clientPhone;
    document.getElementById('editServiceId').value = b.serviceId;
    document.getElementById('editDate').value = b.date;
    document.getElementById('editTime').value = b.time;
    document.getElementById('editStatus').value = b.status;
    document.getElementById('editProfessional').value = b.professional || 'Sin asignar';
    document.getElementById('editNotes').value = b.notes || '';

    const cleanPhone = b.clientPhone.replace(/\D/g, '');
    const waPhone = cleanPhone.startsWith('54') ? cleanPhone : '549' + cleanPhone;
    const msg = `Hola ${b.clientName}! Te escribimos de MD Depilación Integral por tu turno del ${S.formatDateLong(b.date)} a las ${b.time} hs (${srv ? srv.name : ''}).`;
    document.getElementById('editWaBtn').href = `https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`;

    document.getElementById('editModal').classList.add('open');
  }

  function renderBlocksList() {
    const list = S.loadBlocks();
    const el = document.getElementById('activeBlocksList');
    if (list.length === 0) {
      el.innerHTML = '<p style="font-size:0.86rem;color:var(--text-muted);">No hay bloqueos cargados.</p>';
      return;
    }
    el.innerHTML = list.map(b => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border:1px solid var(--border);border-radius:10px;margin-bottom:8px;font-size:0.85rem;">
        <div>
          <strong>${b.date}</strong> · ${b.time === 'ALL' ? 'Todo el día' : b.time + ' hs'}
          (${b.cabinet === 'ALL' ? 'Todos' : S.CABINETS[b.cabinet].short})<br/>
          <span style="color:var(--text-muted);">${b.reason}</span>
        </div>
        <button type="button" class="btn btn-outline btn-sm" data-rm-block="${b.id}">Quitar</button>
      </div>
    `).join('');

    el.querySelectorAll('[data-rm-block]').forEach(btn => {
      btn.addEventListener('click', () => {
        S.removeBlock(btn.getAttribute('data-rm-block'));
        renderBlocksList();
        renderAll();
      });
    });
  }

  checkAuth();
})();
