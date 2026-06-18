/* ============================================================
   ISAM Landing Page — index.js
   Versi : 3.0 — Live stats dari Google Sheets via Apps Script
   ============================================================ */

'use strict';

/* ── GANTI URL INI setelah deploy Apps Script ─────────────────
   Cara dapat URL:
   1. Buka script.google.com → paste Code.gs
   2. Deploy → New Deployment → Web App → Anyone → Deploy
   3. Copy URL deployment, tempel di bawah ini
   ─────────────────────────────────────────────────────────── */
var SHEET_API_URL = 'https://script.google.com/macros/s/AKfycbxo_MlsGdAxGmQEXu-A2xLXaJJB-5kyHjT9ou3ft_VzW6NLlxQbZaI96nc1M4sG0k8/exec';

/* ── Nilai fallback jika API gagal / belum dikonfigurasi ───── */
var STAT_FALLBACK = {
  totalAsset      : 512,
  jenisAlat       : 12,
  picAktif        : 10,
  areaOperasional : 2,
  inspeksiBulanIni: 48,
  passRate        : 73
};

var navbar     = document.getElementById('navbar');
var mobileMenu = document.getElementById('mobile-menu');
var hamburger  = document.getElementById('hamburger');
var toastTimer = null;

/* ── NAVBAR SCROLL EFFECT ── */
window.addEventListener('scroll', function () {
  if (window.scrollY > 40) {
    navbar.classList.add('scrolled');
  } else {
    navbar.classList.remove('scrolled');
  }
  updateActiveNav();
});

/* ── HAMBURGER TOGGLE ── */
hamburger.addEventListener('click', function () {
  mobileMenu.classList.toggle('open');
});

document.querySelectorAll('.mobile-link[data-scroll]').forEach(function (link) {
  link.addEventListener('click', function () {
    mobileMenu.classList.remove('open');
  });
});

/* ── ACTIVE NAV HIGHLIGHT ── */
function updateActiveNav() {
  var sections = ['home', 'dashboard', 'pic-area', 'about', 'contact'];
  var scrollY  = window.scrollY + 100;

  sections.forEach(function (id) {
    var el = document.getElementById('sec-' + id);
    if (!el) return;
    var top    = el.offsetTop;
    var bottom = top + el.offsetHeight;
    var link   = document.querySelector('[data-nav="' + id + '"]');
    if (!link) return;

    if (scrollY >= top && scrollY < bottom) {
      document.querySelectorAll('.nav-link').forEach(function (l) { l.classList.remove('active'); });
      link.classList.add('active');
    }
  });
}

/* ── SMOOTH SCROLL ── */
function scrollSec(id) {
  var el = document.getElementById('sec-' + id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
  if (mobileMenu) mobileMenu.classList.remove('open');
}

/* ── HELPER: baca session ── */
function getSession() {
  try {
    var raw = localStorage.getItem('msm_session') || sessionStorage.getItem('msm_session');
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

/* ── ROLE LABEL ── */
function getRoleLabel(role) {
  if (!role) return '';
  var map = {
    'ADMIN'  : '⚙️ Admin',
    'VIEWER' : '🛡 Safety Captain',
    'PIC'    : '🛠 PIC Area',
  };
  return map[role.toUpperCase()] || role;
}

/* ── SESSION CHECK ── */
function checkSession() {
  var session = getSession();
  if (!session || !session.nama) return;

  document.querySelectorAll('.btn-nav-login, .btn-nav-primary').forEach(function (b) {
    b.style.display = 'none';
  });

  var badge  = document.getElementById('profile-badge');
  var avaEl  = document.getElementById('profile-ava');
  var nameEl = document.getElementById('profile-name');
  var roleEl = document.getElementById('profile-role');

  if (!badge) return;

  var nama    = session.nama || 'User';
  var inisial = nama.split(' ')
    .map(function (w) { return w[0]; })
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (avaEl)  avaEl.textContent  = inisial;
  if (nameEl) nameEl.textContent = nama;
  if (roleEl) roleEl.textContent = getRoleLabel(session.role);
  badge.style.display = 'flex';
}

/* ── GO DASHBOARD ── */
function goDashboard() {
  var session = getSession();
  if (!session) {
    window.location.href = 'login.html';
    return;
  }

  var role = (session.role || '').toUpperCase();
  var map  = {
    'ADMIN'  : 'dashboard.html',
    'VIEWER' : 'dashboard.html',
    'PIC'    : 'pic.html',
  };
  window.location.href = map[role] || 'login.html';
}

/* ============================================================
   FETCH STATS DARI GOOGLE SHEETS (via Apps Script)
   ============================================================ */
function fetchLiveStats() {
  /* Jika URL belum diisi, langsung pakai fallback */
  if (!SHEET_API_URL || SHEET_API_URL.indexOf('GANTI') === 0) {
    applyStats(STAT_FALLBACK);
    return;
  }

  /* Tampilkan indikator loading di semua stat */
  document.querySelectorAll('[data-stat]').forEach(function (el) {
    el.textContent = '…';
  });

  fetch(SHEET_API_URL)
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      if (data.status !== 'ok') throw new Error(data.message || 'API error');

      var stats = {
        /* Total Asset — API kirim null jika belum ada sheet MASTER_ASSET,
           fallback ke nilai hardcode */
        totalAsset      : data.totalAsset       !== null ? data.totalAsset       : STAT_FALLBACK.totalAsset,
        jenisAlat       : data.jenisAlat        !== null ? data.jenisAlat        : STAT_FALLBACK.jenisAlat,
        picAktif        : data.picAktif         !== null ? data.picAktif         : STAT_FALLBACK.picAktif,
        areaOperasional : data.areaOperasional  !== null ? data.areaOperasional  : STAT_FALLBACK.areaOperasional,
        inspeksiBulanIni: data.inspeksiBulanIni !== null ? data.inspeksiBulanIni : STAT_FALLBACK.inspeksiBulanIni,
        /* Pass rate null jika kolom status belum ada di sheet */
        passRate        : data.passRate         !== null ? data.passRate         : STAT_FALLBACK.passRate,
        bulan           : data.bulan            || ''
      };

      applyStats(stats);

      /* Update label bulan di KPI card jika ada */
      var kqDescBulan = document.querySelector('.kq-desc-bulan');
      if (kqDescBulan && stats.bulan) {
        kqDescBulan.textContent = 'Bulan ' + stats.bulan;
      }

      showToast('✅ Data diperbarui dari Google Sheets');
    })
    .catch(function (err) {
      console.warn('[ISAM] Gagal fetch live stats, pakai fallback.', err);
      applyStats(STAT_FALLBACK);
    });
}

/* ── Terapkan stats ke semua elemen [data-stat] ── */
function applyStats(stats) {
  var map = {
    'total-asset'       : { val: stats.totalAsset,       suffix: ''    },
    'jenis-alat'        : { val: stats.jenisAlat,        suffix: ''    },
    'pic-aktif'         : { val: stats.picAktif,         suffix: ''    },
    'area-operasional'  : { val: stats.areaOperasional,  suffix: ' Pit'},
    'inspeksi-bulan-ini': { val: stats.inspeksiBulanIni, suffix: ''    },
    'pass-rate'         : { val: stats.passRate,         suffix: '%'   },
  };

  Object.keys(map).forEach(function (key) {
    var item = map[key];
    /* Update semua elemen yang punya data-stat=key ini
       (bisa ada di hero stats DAN di KPI section sekaligus) */
    document.querySelectorAll('[data-stat="' + key + '"]').forEach(function (el) {
      /* Simpan target untuk animasi counter */
      el.setAttribute('data-count',  item.val);
      el.setAttribute('data-suffix', item.suffix);
      el.textContent = '0';
      animateCounter(el);
    });
  });
}

/* ============================================================
   DOMContentLoaded
   ============================================================ */
document.addEventListener('DOMContentLoaded', function () {
  checkSession();
  updateActiveNav();

  /* Fetch live stats — counter akan jalan setelah data datang */
  fetchLiveStats();

  /* Gallery */
  var galleryGrid = document.querySelector('.gallery-grid');
  if (galleryGrid && typeof galleryData !== 'undefined') {
    galleryData.forEach(function (item) {
      galleryGrid.innerHTML +=
        '<div class="gallery-item">' +
          '<div class="gallery-placeholder" style="height:250px">' +
            '<img src="' + item.image + '" alt="' + item.title + '" class="gallery-img">' +
          '</div>' +
          '<div class="gp-lbl">' + item.title + '</div>' +
        '</div>';
    });
  }
});

/* ── ANIMATED COUNTERS ── */
function initCounters() {
  /* Dipanggil manual jika perlu re-observe;
     fetchLiveStats() sudah memanggil animateCounter langsung */
  var counters = document.querySelectorAll('[data-count]');
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.5 });
  counters.forEach(function (el) { observer.observe(el); });
}

function animateCounter(el) {
  var target = parseInt(el.getAttribute('data-count'), 10);
  var suffix = el.getAttribute('data-suffix') || '';
  if (isNaN(target)) return;
  var start = 0;
  var step  = target / (1400 / 16);
  var timer = setInterval(function () {
    start += step;
    if (start >= target) { start = target; clearInterval(timer); }
    el.textContent = Math.floor(start).toLocaleString('id-ID') + suffix;
  }, 16);
}

/* ── CONTACT FORM ── */
function submitContact(e) {
  e.preventDefault();
  var nama    = document.getElementById('cf-nama').value.trim();
  var email   = document.getElementById('cf-email').value.trim();
  var subject = document.getElementById('cf-subject').value;
  var pesan   = document.getElementById('cf-pesan').value.trim();

  if (!nama || !email || !subject || !pesan) {
    showToast('⚠️ Lengkapi semua field terlebih dahulu!');
    return;
  }

  var btn = document.getElementById('btn-contact-submit');
  btn.disabled    = true;
  btn.textContent = '⏳ Mengirim…';

  setTimeout(function () {
    btn.disabled  = false;
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:14px;height:14px"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg> Kirim Pesan';
    document.getElementById('contact-form').reset();
    showToast('✅ Pesan berhasil dikirim! Kami akan menghubungi Anda segera.');
  }, 1200);
}

/* ── TOAST ── */
function showToast(msg) {
  var el = document.getElementById('toast-el');
  document.getElementById('toast-txt').textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove('show'); }, 3500);
}