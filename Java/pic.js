const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxIXmJeTjJ9TyeRKbLkKKwoKKq9IWi3BsbHievFPmQoA4FYdFY0O4P_gKIoYbzGUcxv/exec';

// ── SESSION & STATE ──────────────────────────────────────────────
let SESSION = null;
let allTemuan = [];
let allJadwal = [];
let allEmployee = [];
let fotoCloseFiles = [];

// ── NAV CONFIG PER ROLE ──────────────────────────────────
const NAV_CONFIG = {
  PIC: [
    { id: 'overview', icon: '🏠', label: 'Dashboard', section: null },
    { id: 'jadwal', icon: '📅', label: 'Jadwal Inspeksi', section: null },
    { id: 'home', icon: '🌐', label: 'Portal ISAM', section: null },
  ],
  ADMIN: [
    { id: 'overview', icon: '🏠', label: 'Overview', section: null },
    { id: 'jadwal', icon: '📅', label: 'Jadwal Inspeksi', section: null },
    { id: 'master', icon: '🗄️', label: 'Master Data', section: 'ADMIN' },
    { id: 'employee', icon: '👥', label: 'Employee & PIC', section: 'ADMIN' },
    { id: 'home', icon: '🌐', label: 'Portal ISAM', section: null },
  ],
  VIEWER: [
    { id: 'overview', icon: '🏠', label: 'Dashboard', section: null },
    { id: 'jadwal', icon: '📅', label: 'Jadwal Inspeksi', section: null },
    { id: 'home', icon: '🌐', label: 'Portal ISAM', section: null },
  ],
};

// ── INIT ──────────────────────────────────────────────────
window.onload = async () => {
  const raw = localStorage.getItem('msm_session') || sessionStorage.getItem('msm_session');

  if (!raw) {
    window.location.href = 'login.html';
    return;
  }

  try {
    SESSION = JSON.parse(raw);
    const loginAge = (new Date() - new Date(SESSION.login_at)) / 1000 / 60 / 60;
    if (loginAge > 8) {
      localStorage.removeItem('msm_session');
      window.location.href = 'login.html';
      return;
    }
  } catch (e) {
    localStorage.removeItem('msm_session');
    window.location.href = 'login.html';
    return;
  }

  renderSidebar();
  initHamburger();   // ← inisialisasi hamburger
  await loadData();

  // Cek redirect dari email link
  const redirectTarget = (typeof targetInspeksi !== 'undefined' ? targetInspeksi : null)
    || sessionStorage.getItem('redirect_inspeksi');
  if (redirectTarget) {
    sessionStorage.removeItem('redirect_inspeksi');
    const target = allTemuan.find(t => t.inspeksi_id === redirectTarget);
    if (target) {
      openDrawer(target.temuan_id);
      showToast('📋 Membuka temuan dari link email', 'success');
    } else {
      showToast('⚠️ Temuan tidak ditemukan atau sudah closed', 'warn');
    }
  }
};

// ── HAMBURGER / SIDEBAR TOGGLE ────────────────────────────
function initHamburger() {
  // Inject elemen hamburger ke topbar jika belum ada di HTML
  const topbar = document.querySelector('.topbar');
  if (topbar && !document.getElementById('hamburgerBtn')) {
    const btn = document.createElement('button');
    btn.id = 'hamburgerBtn';
    btn.className = 'hamburger';
    btn.setAttribute('aria-label', 'Toggle menu');
    btn.innerHTML = '<span></span><span></span><span></span>';
    btn.onclick = toggleSidebar;
    topbar.insertBefore(btn, topbar.firstChild);
  }

  // Inject overlay jika belum ada di HTML
  if (!document.getElementById('sidebarOverlay')) {
    const overlay = document.createElement('div');
    overlay.id = 'sidebarOverlay';
    overlay.className = 'sidebar-overlay';
    overlay.onclick = closeSidebar;
    document.body.appendChild(overlay);
  }

  // Tutup sidebar saat resize ke desktop
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) {
      closeSidebar();
    }
  });
}

function toggleSidebar() {
  const sidebar  = document.querySelector('.sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const btn      = document.getElementById('hamburgerBtn');

  const isOpen = sidebar.classList.contains('is-open');
  if (isOpen) {
    closeSidebar();
  } else {
    sidebar.classList.add('is-open');
    overlay.classList.add('is-open');
    btn.classList.add('is-open');
    document.body.style.overflow = 'hidden'; // cegah scroll body
  }
}

function closeSidebar() {
  const sidebar  = document.querySelector('.sidebar');
  const overlay  = document.getElementById('sidebarOverlay');
  const btn      = document.getElementById('hamburgerBtn');

  if (sidebar)  sidebar.classList.remove('is-open');
  if (overlay)  overlay.classList.remove('is-open');
  if (btn)      btn.classList.remove('is-open');
  document.body.style.overflow = '';
}

// ── RENDER SIDEBAR ────────────────────────────────────────
function renderSidebar() {
  document.getElementById('userName').textContent = SESSION.nama;
  document.getElementById('userArea').textContent = SESSION.role === 'PIC'
    ? 'Area: ' + (SESSION.subarea_id || 'Semua') : '';

  const roleColors = { PIC: 'role-pic', ADMIN: 'role-admin', VIEWER: 'role-viewer' };
  const roleBadge = document.getElementById('userRoleBadge');
  roleBadge.textContent = SESSION.role;
  roleBadge.className = 'user-role ' + (roleColors[SESSION.role] || 'role-viewer');

  const nav = document.getElementById('navMenu');
  nav.innerHTML = '';
  const items = NAV_CONFIG[SESSION.role] || NAV_CONFIG.VIEWER;
  let lastSection = null;

  items.forEach(item => {
    if (item.section && item.section !== lastSection) {
      nav.innerHTML += `<div class="nav-section">${item.section}</div>`;
      lastSection = item.section;
    }
    const div = document.createElement('div');
    div.className = 'nav-item' + (item.id === 'overview' ? ' active' : '');
    div.innerHTML = `<span class="nav-icon">${item.icon}</span>${item.label}`;
    div.onclick = () => {

  if (item.id === 'home') {
    window.location.href = 'index.html';
    return;
  }

  goPage(item.id, div);

  // Tutup sidebar otomatis setelah pilih menu di mobile
  if (window.innerWidth <= 768) closeSidebar();
};
    nav.appendChild(div);
  });

  document.getElementById('topbarSub').textContent =
    new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  if (SESSION.role !== 'VIEWER') {
    document.getElementById('topbarActions').innerHTML = `
      <a href="form-inspeksi.html" class="btn-sm">📋 <span>Form Inspeksi</span></a>
    `;
  }
}

function goPage(pageId, navEl) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + pageId).classList.add('active');

  if (navEl) {
    navEl.classList.add('active');
  } else {
    const navItems = document.querySelectorAll('.nav-item');
    const items = NAV_CONFIG[SESSION.role] || NAV_CONFIG.VIEWER;
    navItems.forEach((el, i) => {
      if (items[i] && items[i].id === pageId) el.classList.add('active');
    });
  }

  const titles = {
    overview: 'Dashboard', jadwal: 'Jadwal Inspeksi',
    master: 'Master Data', employee: 'Employee & PIC'
  };
  document.getElementById('topbarTitle').textContent = titles[pageId] || 'Dashboard';

  if (pageId === 'jadwal') renderJadwal();
  if (pageId === 'master') renderMaster();
  if (pageId === 'employee') renderEmployee();
}

// ── LOAD DATA ─────────────────────────────────────────────
async function loadData() {
  try {
    const params = new URLSearchParams({ action: 'getTemuan' });
    if (SESSION.role === 'PIC') params.append('pic_nik', SESSION.nik);

    const res = await fetch(APPS_SCRIPT_URL + '?' + params);
    const json = await res.json();
    if (json.status === 'ok') {
      allTemuan = json.data;
    } else {
      allTemuan = getDemoTemuan();
    }
  } catch (e) {
    allTemuan = getDemoTemuan();
  }

  renderStats();
  renderTemuanTable(allTemuan);
  return allTemuan;
}

function renderStats() {
  const open    = allTemuan.filter(t => t.status_temuan === 'OPEN').length;
  const closed  = allTemuan.filter(t => t.status_temuan === 'CLOSED').length;
  const overdue = allTemuan.filter(t => t.sla_status === 'OVERDUE' && t.status_temuan === 'OPEN').length;
  const total   = allTemuan.length;

  const banners = document.getElementById('alertBanners');
  banners.innerHTML = '';
  if (overdue > 0) {
    banners.innerHTML += `<div class="alert-banner ab-danger">⚡ <strong>${overdue} temuan OVERDUE</strong> — melewati batas waktu penyelesaian!</div>`;
  }

  document.getElementById('statGrid').innerHTML = `
    <div class="stat-card red">
      <div class="stat-n" style="color:var(--red)">${open}</div>
      <div class="stat-l">Temuan Open</div>
      <div class="stat-sub" style="color:${overdue > 0 ? 'var(--red)' : 'var(--muted)'}">${overdue} overdue</div>
    </div>
    <div class="stat-card yellow">
      <div class="stat-n" style="color:var(--yellow)">${overdue}</div>
      <div class="stat-l">Overdue</div>
      <div class="stat-sub" style="color:var(--muted)">Lewat batas SLA</div>
    </div>
    <div class="stat-card green">
      <div class="stat-n" style="color:var(--green)">${closed}</div>
      <div class="stat-l">Closed</div>
      <div class="stat-sub" style="color:var(--muted)">${total > 0 ? Math.round(closed / total * 100) : 0}% close rate</div>
    </div>
    <div class="stat-card blue">
      <div class="stat-n" style="color:var(--blue)">${total}</div>
      <div class="stat-l">Total Temuan</div>
      <div class="stat-sub" style="color:var(--muted)">Semua periode</div>
    </div>
  `;
}

function renderTemuanTable(data) {
  document.getElementById('temuanCount').textContent = data.length + ' temuan';

  if (data.length === 0) {
    document.getElementById('temuanTableWrap').innerHTML = `
      <div class="empty">
        <div class="empty-icon">🎉</div>
        <div class="empty-title">Tidak ada temuan</div>
        <div>Semua bersih atau sesuaikan filter</div>
      </div>`;
    return;
  }

  const rows = data.map(t => {
    const isOverdue = t.sla_status === 'OVERDUE' && t.status_temuan === 'OPEN';
    const riskBadge = { CRITICAL: 'b-crit', HIGH: 'b-high', MEDIUM: 'b-med', LOW: 'b-low' }[t.risiko] || 'b-med';
    return `<tr onclick="openDrawer('${t.temuan_id}')" style="cursor:pointer">
      <td class="mono">${t.temuan_id}</td>
      <td>${t.nama_subarea || '—'}</td>
      <td>${t.nama_kategori || '—'}</td>
      <td style="max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${t.pertanyaan}">${t.pertanyaan}</td>
      <td><span class="badge ${riskBadge}">${t.risiko}</span></td>
      <td class="mono" style="color:${isOverdue ? 'var(--red)' : ''}">${t.due_date || '—'}${isOverdue ? ' ⚡' : ''}</td>
      <td>${t.nama_pic || '—'}</td>
      <td><span class="badge ${t.status_temuan === 'OPEN' ? 'b-open' : 'b-closed'}">${t.status_temuan}</span></td>
    </tr>`;
  }).join('');

  document.getElementById('temuanTableWrap').innerHTML = `
    <div style="overflow-x:auto">
      <table>
        <thead><tr>
          <th>ID</th><th>SubArea</th><th>Kategori</th><th>Pertanyaan</th>
          <th>Risiko</th><th>Due Date</th><th>PIC</th><th>Status</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
}

function filterTemuan() {
  const status = document.getElementById('filterStatus').value;
  const risiko = document.getElementById('filterRisiko').value;
  const q = document.getElementById('searchTemuan').value.toLowerCase();

  const filtered = allTemuan.filter(t => {
    if (status && t.status_temuan !== status) return false;
    if (risiko && t.risiko !== risiko) return false;
    if (q && !t.pertanyaan?.toLowerCase().includes(q) &&
             !t.nama_alat?.toLowerCase().includes(q) &&
             !t.nama_subarea?.toLowerCase().includes(q)) return false;
    return true;
  });
  renderTemuanTable(filtered);
}

// ── DRAWER ────────────────────────────────────────────────
function openDrawer(temuan_id) {
  const t = allTemuan.find(x => x.temuan_id === temuan_id);
  if (!t) return;

  const riskBadge = { CRITICAL: 'b-crit', HIGH: 'b-high', MEDIUM: 'b-med', LOW: 'b-low' }[t.risiko] || 'b-med';
  document.getElementById('drawerTitle').textContent = t.temuan_id;
  document.getElementById('drawerBadge').innerHTML = `<span class="badge ${riskBadge}">${t.risiko}</span>`;

  const canClose = (SESSION.role === 'PIC' || SESSION.role === 'ADMIN') && t.status_temuan === 'OPEN';

  document.getElementById('drawerBody').innerHTML = `
    <div class="info-row"><span class="info-key">Pertanyaan</span><span class="info-val">${t.pertanyaan}</span></div>
    <div class="info-row"><span class="info-key">Remarks</span><span class="info-val" style="color:var(--yellow)">${t.remarks_inspector || '—'}</span></div>
    <div class="info-row"><span class="info-key">Alat</span><span class="info-val">${t.nama_alat}${t.no_asset ? ' (' + t.no_asset + ')' : ''}</span></div>
    <div class="info-row"><span class="info-key">Area</span><span class="info-val">${t.nama_area} / ${t.nama_subarea}</span></div>
    <div class="info-row"><span class="info-key">Kategori</span><span class="info-val">${t.nama_kategori}</span></div>
    <div class="info-row"><span class="info-key">Inspektor</span><span class="info-val">${t.nama_inspektor}</span></div>
    <div class="info-row"><span class="info-key">Tanggal</span><span class="info-val">${t.tanggal_temuan}</span></div>
    <div class="info-row"><span class="info-key">Due Date</span><span class="info-val" style="color:${t.sla_status === 'OVERDUE' ? 'var(--red)' : ''}">${t.due_date} ${t.sla_status === 'OVERDUE' ? '⚡ OVERDUE' : ''}</span></div>
    <div class="info-row"><span class="info-key">PIC</span><span class="info-val">${t.nama_pic} ${t.email_pic ? '(' + t.email_pic + ')' : ''}</span></div>
    <div class="info-row"><span class="info-key">Status</span><span class="info-val"><span class="badge ${t.status_temuan === 'OPEN' ? 'b-open' : 'b-closed'}">${t.status_temuan}</span></span></div>

    ${t.status_temuan === 'CLOSED' ? `
    <div style="margin-top:14px;padding:12px;background:rgba(63,185,80,.05);border:1px solid rgba(63,185,80,.2);border-radius:8px">
      <div style="font-size:12px;font-weight:600;color:var(--green);margin-bottom:6px">✅ Closed — ${t.tgl_closed}</div>
      <div style="font-size:12px;color:var(--muted)">${t.tindakan_close}</div>
      ${t.foto_close ? `<div style="font-size:11px;color:var(--blue);margin-top:6px"><a href="${t.foto_close}" target="_blank" style="color:var(--blue)">📷 Lihat foto perbaikan</a></div>` : ''}
    </div>` : ''}

    ${canClose ? `
    <div class="close-section">
      <h4>🔧 Tindak Lanjut & Close</h4>
      <div class="field">
        <label>TINDAKAN PERBAIKAN *</label>
        <textarea id="closeAction" rows="3" placeholder="Jelaskan tindakan yang telah dilakukan..."></textarea>
      </div>
      <div class="field">
        <label>FOTO PERBAIKAN (maks 3)</label>
        <div class="upload-zone" id="uploadZone">
          <input type="file" accept="image/*" multiple onchange="handleFotoClose(this)">
          📸 Upload foto after perbaikan
        </div>
        <div class="photo-row" id="photoPreview"></div>
      </div>
    </div>` : ''}
  `;

  document.getElementById('drawerFooter').innerHTML = canClose ? `
    <button class="btn-sm" onclick="closeDrawer()">Tutup</button>
    <button class="btn-close-temuan" onclick="submitClose('${t.inspeksi_id}')">
      ✅ Close Temuan
    </button>
  ` : `<button class="btn-sm" style="width:100%" onclick="closeDrawer()">Tutup</button>`;

  document.getElementById('drawer').classList.add('open');
  document.getElementById('drawerBg').classList.add('open');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function closeDrawer() {
  document.getElementById('drawer').classList.remove('open');
  document.getElementById('drawerBg').classList.remove('open');
  fotoCloseFiles = [];
}

function handleFotoClose(input) {
  fotoCloseFiles = Array.from(input.files).slice(0, 3);
  const preview = document.getElementById('photoPreview');
  preview.innerHTML = '';
  fotoCloseFiles.forEach(f => {
    const reader = new FileReader();
    reader.onload = e => {
      const img = document.createElement('img');
      img.src = e.target.result;
      img.className = 'photo-thumb';
      preview.appendChild(img);
    };
    reader.readAsDataURL(f);
  });
}

async function submitClose(inspeksi_id) {
  const action = document.getElementById('closeAction')?.value.trim();
  if (!action) { showToast('Isi tindakan perbaikan dulu!', 'error'); return; }

  const btn = document.querySelector('.btn-close-temuan');
  if (btn) { btn.disabled = true; btn.textContent = 'Menyimpan...'; }

  const foto_data = [];
  for (const f of fotoCloseFiles) {
    const compressed = await compressImage(f);
    foto_data.push({ name: f.name, data: compressed.split(',')[1] });
  }

  const payload = {
    action: 'closeTemuan',
    inspeksi_id,
    nik_closer: SESSION.nik,
    tindakan_close: action,
    foto_close_data: foto_data
  };

  try {
    const res = await fetch(APPS_SCRIPT_URL, { method: 'POST', body: JSON.stringify(payload) });
    const json = await res.json();
    if (json.status === 'ok') {
      showToast(`✅ ${json.closed_count} temuan berhasil di-close!`, 'success');
      closeDrawer();
      await loadData();
    } else {
      showToast('Gagal: ' + json.message, 'error');
    }
  } catch (e) {
    allTemuan = allTemuan.map(t => {
      if (t.inspeksi_id === inspeksi_id && t.status_temuan === 'OPEN') {
        return { ...t, status_temuan: 'CLOSED', tindakan_close: action, tgl_closed: new Date().toISOString().split('T')[0] };
      }
      return t;
    });
    showToast('[DEMO] Temuan berhasil di-close!', 'success');
    closeDrawer();
    renderStats();
    filterTemuan();
  }

  if (btn) { btn.disabled = false; btn.textContent = '✅ Close Temuan'; }
}

// ── COMPRESS IMAGE ────────────────────────────────────────
async function compressImage(file, quality = 0.7, maxPx = 1280) {
  return new Promise(resolve => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = e => {
      img.src = e.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxPx || h > maxPx) {
          if (w > h) { h = h / w * maxPx; w = maxPx; }
          else { w = w / h * maxPx; h = maxPx; }
        }
        canvas.width = w; canvas.height = h;
        canvas.getContext('2d').drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
    };
    reader.readAsDataURL(file);
  });
}

// ── JADWAL ────────────────────────────────────────────────
async function renderJadwal() {
  try {
    const res = await fetch(APPS_SCRIPT_URL + '?action=getJadwal');
    const json = await res.json();
    allJadwal = json.data || [];
  } catch (e) { allJadwal = getDemoJadwal(); }

  const statusBadge = { OVERDUE: 'b-overdue', UPCOMING: 'b-upcoming', ON_TIME: 'b-ontime' };
  const rows = allJadwal.map(j => `
    <tr>
      <td>${j.nama_subarea}</td>
      <td>${j.nama_kategori}</td>
      <td class="mono">${j.interval_hari} hari</td>
      <td class="mono">${j.tgl_inspeksi_terakhir || '—'}</td>
      <td class="mono">${j.tgl_inspeksi_due || '—'}</td>
      <td><span class="badge ${statusBadge[j.status_jadwal] || 'b-ontime'}">${j.status_jadwal}</span></td>
      <td>${j.nama_pic || '—'}</td>
    </tr>`).join('');

  document.getElementById('jadwalTableWrap').innerHTML = `
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>SubArea</th><th>Kategori</th><th>Interval</th><th>Terakhir</th><th>Due</th><th>Status</th><th>PIC</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--muted)">Belum ada jadwal</td></tr>'}</tbody>
      </table>
    </div>`;
}

// ── MASTER (Admin) ────────────────────────────────────────
function renderMaster() {
  const masters = [
    { icon: '👥', name: 'Employee & PIC', desc: 'Kelola user & set aktif/cuti', count: '36 user', action: "goPage('employee')" },
    { icon: '🗺️', name: 'Area & SubArea', desc: 'Lokasi tambang', count: '2 area · 17 subarea', action: null },
    { icon: '📋', name: 'Kategori & Pertanyaan', desc: 'Checklist inspeksi', count: '17 kategori · 173 item', action: null },
    { icon: '🔧', name: 'PIC Exception', desc: 'PIC khusus per kategori', count: '7 exception', action: null },
    { icon: '🧰', name: 'Toolbox', desc: 'Tipe, isi & aset toolbox', count: '4 tipe · 317 item', action: null },
    { icon: '⚠️', name: 'SLA & Risiko', desc: 'Batas waktu per risiko', count: '4 level', action: null },
  ];

  document.getElementById('masterGrid').innerHTML = masters.map(m => `
    <div class="master-card" onclick="${m.action ? m.action : "showToast('Kelola langsung di Google Sheets MASTER_v2', 'success')"}">
      <div class="master-icon">${m.icon}</div>
      <div class="master-name">${m.name}</div>
      <div class="master-desc">${m.desc}</div>
      <div class="master-count">${m.count}</div>
    </div>`).join('');

  document.getElementById('logTableWrap').innerHTML = `
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>Waktu</th><th>Aksi</th><th>Oleh</th><th>Detail</th></tr></thead>
        <tbody>
          <tr><td class="mono">Hari ini 08:30</td><td><span class="badge b-open">CREATE_TEMUAN</span></td><td>Inspector</td><td>Temuan baru dari inspeksi</td></tr>
        </tbody>
      </table>
    </div>`;
}

// ── EMPLOYEE (Admin) ──────────────────────────────────────
async function renderEmployee() {
  try {
    const res = await fetch(APPS_SCRIPT_URL + '?action=getMasterData&type=all');
    const json = await res.json();
    if (json.status === 'ok' && json.data) {
      allEmployee = json.data.employee || getDemoEmployee();
    } else {
      allEmployee = getDemoEmployee();
    }
  } catch(e) {
    allEmployee = getDemoEmployee();
  }
  filterEmployee();
}

function getDemoEmployee() {
  return [
    { nik: 'EMP003', nama: 'Zainal', email: 'dimayy17@gmail.com', role: 'PIC', subarea_id: 'SA001', aktif: 'Y' },
    { nik: 'EMP033', nama: 'Abdul Azis', email: 'abdulaziz2037@gmail.com', role: 'ADMIN', subarea_id: 'SA001', aktif: 'Y' },
    { nik: 'EMP035', nama: 'Rifky', email: 'riffky88@gmail.com', role: 'ADMIN', subarea_id: 'SA001', aktif: 'Y' },
    { nik: 'EMP036', nama: 'Amir', email: 'amirk892@gmail.com', role: 'VIEWER', subarea_id: 'SA001', aktif: 'Y' },
  ];
}

function filterEmployee() {
  const q = (document.getElementById('searchEmp')?.value || '').toLowerCase();
  const role = document.getElementById('filterRole')?.value || '';

  const filtered = allEmployee.filter(e => {
    if (role && e.role !== role) return false;
    if (q && !e.nama.toLowerCase().includes(q) && !(e.email || '').toLowerCase().includes(q)) return false;
    return true;
  });

  const rows = filtered.map(e => `
    <tr>
      <td class="mono">${e.nik}</td>
      <td style="font-weight:500">${e.nama}</td>
      <td style="color:${e.email ? 'var(--text)' : 'var(--red)'}">${e.email || '⚠️ Belum ada email'}</td>
      <td>${e.role}</td>
      <td>${e.subarea_id || '—'}</td>
      <td><span class="badge ${e.aktif === 'Y' ? 'b-ontime' : 'b-high'}">${e.aktif === 'Y' ? 'Aktif' : 'Cuti'}</span></td>
      <td>
        <button class="btn-sm" style="font-size:11px;padding:4px 10px"
          onclick="toggleAktif('${e.nik}','${e.aktif === 'Y' ? 'N' : 'Y'}','${e.nama}')">
          ${e.aktif === 'Y' ? 'Set Cuti' : 'Aktifkan'}
        </button>
      </td>
    </tr>`).join('');

  document.getElementById('empTableWrap').innerHTML = `
    <div style="overflow-x:auto">
      <table>
        <thead><tr><th>NIK</th><th>Nama</th><th>Email</th><th>Role</th><th>SubArea</th><th>Status</th><th>Aksi</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--muted)">Tidak ada data</td></tr>'}</tbody>
      </table>
    </div>`;
}

async function toggleAktif(nik, newAktif, nama) {
  try {
    await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ action: 'updateEmployee', nik, aktif: newAktif })
    });
  } catch (e) {}
  allEmployee = allEmployee.map(e => e.nik === nik ? { ...e, aktif: newAktif } : e);
  filterEmployee();
  showToast(`${nama} → ${newAktif === 'Y' ? 'Aktif kembali' : 'Set cuti'}`, 'success');
}

// ── TOAST ─────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  document.getElementById('toastIcon').textContent = type === 'success' ? '✅' : '❌';
  t.className = 'toast show ' + type;
  setTimeout(() => t.classList.remove('show'), 4000);
}

// ── LOGOUT ────────────────────────────────────────────────
function doLogout() {
  localStorage.removeItem('msm_session');
  window.location.href = 'login.html';
}

// ── DEMO DATA ─────────────────────────────────────────────
function getDemoTemuan() {
  return [
    { temuan_id: 'TM-2026-000001', inspeksi_id: 'INS-2026-000043', pertanyaan: 'Frame / Pelindung retak hampir lepas', remarks_inspector: 'Retakan besar sisi kanan', nama_alat: 'Bor Listrik Makita', no_asset: 'AST-042', nama_area: 'KGB', nama_subarea: 'WS HE CIA', nama_kategori: 'Alat Listrik Portable', risiko: 'CRITICAL', due_date: '2026-06-30', sla_status: 'OVERDUE', pic_nik: 'EMP003', nama_pic: 'Zainal', email_pic: 'dimayy17@gmail.com', tanggal_temuan: '2026-06-17', nama_inspektor: 'Dimas Kamaja', status_temuan: 'OPEN', sumber_temuan: 'CHECKLIST', tgl_open: '2026-06-17T08:30:00Z' },
    { temuan_id: 'TM-2026-000002', inspeksi_id: 'INS-2026-000041', pertanyaan: 'APAR — Kondisi Gauge merah', remarks_inspector: 'Gauge di bawah minimum', nama_alat: 'APAR CO2 Unit 3', no_asset: 'AST-091', nama_area: 'KGB', nama_subarea: 'WS Suppeq', nama_kategori: 'APAR', risiko: 'HIGH', due_date: '2026-06-25', sla_status: 'ON_TIME', pic_nik: 'EMP004', nama_pic: 'Yulius', email_pic: '', tanggal_temuan: '2026-06-17', nama_inspektor: 'Ahmad Fauzi', status_temuan: 'OPEN', sumber_temuan: 'CHECKLIST', tgl_open: '2026-06-17T10:00:00Z' },
    { temuan_id: 'TM-2026-000003', inspeksi_id: 'INS-2026-000038', pertanyaan: 'Anak tangga kondisi licin', remarks_inspector: 'Kontaminasi oli di 3 anak tangga', nama_alat: 'Tangga Portable B7', no_asset: 'AST-055', nama_area: 'KGB', nama_subarea: 'WS Tyre', nama_kategori: 'Tangga Portable', risiko: 'MEDIUM', due_date: '2026-06-28', sla_status: 'ON_TIME', pic_nik: 'EMP031', nama_pic: 'Abdul Ajis', email_pic: '', tanggal_temuan: '2026-06-15', nama_inspektor: 'Dimas Kamaja', status_temuan: 'CLOSED', tindakan_close: 'Anak tangga dibersihkan dan ditambah grip anti slip', tgl_closed: '2026-06-16', sumber_temuan: 'CHECKLIST', tgl_open: '2026-06-15T09:00:00Z' },
  ];
}

function getDemoJadwal() {
  return [
    { nama_subarea: 'WS HE CIA', nama_kategori: 'Oil Trap / Washpad', interval_hari: 7, tgl_inspeksi_terakhir: '2026-06-10', tgl_inspeksi_due: '2026-06-17', status_jadwal: 'OVERDUE', nama_pic: 'Zainal' },
    { nama_subarea: 'WS Suppeq', nama_kategori: 'APAR', interval_hari: 30, tgl_inspeksi_terakhir: '2026-05-18', tgl_inspeksi_due: '2026-06-17', status_jadwal: 'UPCOMING', nama_pic: 'Yulius' },
    { nama_subarea: 'WS Tyre', nama_kategori: 'Tangga Portable', interval_hari: 30, tgl_inspeksi_terakhir: '2026-05-20', tgl_inspeksi_due: '2026-06-19', status_jadwal: 'ON_TIME', nama_pic: 'Abdul Ajis' },
  ];
}

function logout() {
  localStorage.removeItem('msm_session');
  sessionStorage.removeItem('msm_session');

  window.location.href = 'login.html';
}

function goHome() {
  window.location.href = 'index.html';
}