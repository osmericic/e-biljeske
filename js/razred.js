/* ============================================================
   Cijeli razred – prijava nastavnika i bilješke za sve učenike
   ============================================================ */
var workMode       = 'single';
var razredUcenici  = [];
var razredState    = {};     /* id učenika -> { g: null|0..5, bod: '', ish: [] } */
var currentRazredId = null;
var currentProfile = null;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

byId('workModeControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.seg-btn');
  if (!btn) return;
  var all = byId('workModeControl').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  setWorkMode(btn.getAttribute('data-value'));
});

function setWorkMode(mode) {
  workMode = mode;
  try { localStorage.setItem('ebilje_mode', mode); } catch (e) {}
  var raz = mode === 'razred';
  var tb = byId('tbTitle');
  if (tb) tb.textContent = raz ? 'Bilješke za cijeli razred' : 'Bilješke za jednog učenika';
  if (typeof oznaciSideRazred === 'function') oznaciSideRazred();
  byId('singleSection').style.display = raz ? 'none' : '';
  byId('razredSection').style.display = raz ? '' : 'none';
  byId('ishodiSection').style.display = (!raz && kurOn && kurCurrentSiu()) ? '' : 'none';
  byId('scoreGot').style.display = raz ? 'none' : '';
  byId('scoreSep').style.display = raz ? 'none' : '';
  byId('scoreLabel').textContent = raz ? 'Ukupno bodova' : 'Ostvareno / Ukupno';
  byId('resultsSection').style.display = 'none';
  byId('emptyState').style.display = '';
  if (!raz) byId('uceniciBlock').style.display = 'none';
  else if (razredUcenici.length) byId('uceniciBlock').style.display = '';
  if (raz) razredInit();
}

function razredStatus(msg, isError) {
  var el = byId('razredStatus');
  el.textContent = msg || '';
  el.className = 'kur-status' + (isError ? ' error' : '');
}

/* -- Prijava -- */
function razredInit() {
  if (!DB.ready()) {
    byId('loginCard').style.display = 'none';
    byId('razredCard').style.display = '';
    byId('whoAmI').textContent = '';
    byId('logoutBtn').style.display = 'none';
    byId('razredSelect').disabled = true;
    razredStatus('Unos za cijeli razred još nije podešen (config.js).', true);
    return;
  }
  DB.session().then(function(sess) {
    if (!sess) { showLogin(); return; }
    return afterLogin(sess);
  }).catch(function(err) { showLogin(); byId('loginError').textContent = err.message; });
}

function showLogin() {
  byId('loginCard').style.display = '';
  byId('razredCard').style.display = 'none';
  byId('uceniciBlock').style.display = 'none';
  byId('adminLink').style.display = 'none';
}

function afterLogin(sess) {
  byId('loginCard').style.display = 'none';
  byId('razredCard').style.display = '';
  byId('logoutBtn').style.display = '';
  byId('whoAmI').textContent = sess.user.email;
  return DB.myProfile(sess.user.id).then(function(p) {
    currentProfile = p;
    if (p && p.ime) byId('whoAmI').textContent = p.ime;
    byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
    if (p && p.aktivan === false) { razredStatus('Korisnički račun je isključen.', true); return; }
    return loadRazredi();
  });
}

byId('loginBtn').addEventListener('click', function() {
  var email = byId('loginEmail').value.trim();
  var pass  = byId('loginPass').value;
  var err   = byId('loginError');
  err.textContent = '';
  if (!email || !pass) { err.textContent = 'Upiši e-mail i lozinku.'; return; }
  var btn = byId('loginBtn');
  btn.disabled = true; btn.textContent = 'Prijava…';
  authBusy = true;
  DB.signIn(email, pass)
    .then(function(sess) { byId('loginPass').value = ''; return afterLogin(sess); })
    .catch(function(e) { err.textContent = e.message; })
    .then(function() { btn.disabled = false; btn.textContent = 'Prijava'; authBusy = false; });
});
byId('loginPass').addEventListener('keydown', function(e) { if (e.key === 'Enter') byId('loginBtn').click(); });

byId('logoutBtn').addEventListener('click', function() {
  authBusy = true;
  DB.signOut().then(function() {
    authBusy = false;
    currentProfile = null; razredUcenici = []; razredState = {}; currentRazredId = null;
    byId('uceniciList').innerHTML = '';
    showLogin();
  });
});

/* -- Razredi i učenici -- */
function loadRazredi() {
  razredStatus('Učitavanje razreda…');
  return DB.razredi().then(function(rows) {
    razrediCache = rows;
    renderSideRazredi(rows);
    var items = rows.map(function(r) {
      return { value: r.id, label: r.naziv + (r.skolska_godina ? ' (' + r.skolska_godina + ')' : '') };
    });
    var last = null;
    try { last = localStorage.getItem('ebilje_razred'); } catch (e) {}
    fillSelect(byId('razredSelect'), items, last);
    if (!rows.length) {
      razredStatus('Nemaš dodijeljen nijedan razred. Javi se administratoru.');
      byId('uceniciBlock').style.display = 'none';
      return;
    }
    razredStatus('');
    return loadUcenici(byId('razredSelect').value);
  }).catch(function(e) { razredStatus(e.message, true); });
}

byId('razredSelect').addEventListener('change', function() { loadUcenici(this.value); });

/* Popis razreda u bočnoj traci – klik otvara razred u načinu „Cijeli razred” */
function renderSideRazredi(rows) {
  var nav = byId('sideRazredi');
  if (!nav) return;
  razrediCache = rows || razrediCache;
  byId('sideRazrediLabel').style.display = (rows && rows.length) ? '' : 'none';
  nav.innerHTML = (rows || []).map(function(r) {
    return '<button type="button" class="side-item side-razred' +
      (workMode === 'razred' && r.id === currentRazredId ? ' active' : '') + '" data-rid="' + esc(r.id) + '">' +
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M8 4v5"/></svg>' +
      '<span>' + esc(r.naziv) + '</span><em>' + esc((r.skolska_godina || '').replace(/\.$/, '')) + '</em></button>';
  }).join('');
}
function oznaciSideRazred() {
  var b = document.querySelectorAll('#sideRazredi .side-razred');
  for (var i = 0; i < b.length; i++) {
    b[i].classList.toggle('active', workMode === 'razred' && b[i].getAttribute('data-rid') === currentRazredId);
  }
}
if (byId('sideRazredi')) byId('sideRazredi').addEventListener('click', function(e) {
  var b = e.target.closest('.side-razred');
  if (!b) return;
  var rid = b.getAttribute('data-rid');
  if (workMode !== 'razred') {
    try { localStorage.setItem('ebilje_razred', rid); } catch (x) {}
    byId('workModeControl').querySelector('[data-value="razred"]').click();
  } else if (rid !== currentRazredId) {
    byId('razredSelect').value = rid;
    loadUcenici(rid);
  }
});

function stateKey(rid) { return 'ebilje_rs_' + rid; }
var RAZRED_TRAJANJE_MS = 8 * 60 * 60 * 1000;
var razrediCache = [];

function loadUcenici(rid) {
  currentRazredId = rid;
  try { localStorage.setItem('ebilje_razred', rid); } catch (e) {}
  razredStatus('Učitavanje učenika…');
  return DB.ucenici(rid).then(function(rows) {
    razredUcenici = rows;
    razredState = {};
    try {
      /* Odabiri se pamte najviše 8 sati od zadnje promjene */
      var zap = JSON.parse(localStorage.getItem(stateKey(rid)) || 'null');
      if (zap && zap.t && Date.now() - zap.t < RAZRED_TRAJANJE_MS) razredState = zap.s || {};
      else localStorage.removeItem(stateKey(rid));
    } catch (e) {}
    var raz = (razrediCache || []).filter(function(r) { return r.id === rid; })[0];
    if (raz && typeof kurPostaviPremaRazredu === 'function') kurPostaviPremaRazredu(raz);
    if (raz && workMode === 'razred' && byId('tbTitle')) byId('tbTitle').textContent = raz.naziv + ' – bilješke za cijeli razred';
    oznaciSideRazred();
    razredStatus('');
    renderUcenici();
  }).catch(function(e) { razredStatus(e.message, true); });
}

function saveRazredState() {
  if (!currentRazredId) return;
  try { localStorage.setItem(stateKey(currentRazredId), JSON.stringify({ t: Date.now(), s: razredState })); } catch (e) {}
}

function stOf(id) {
  if (!razredState[id]) razredState[id] = { g: null, bod: '', ish: [] };
  return razredState[id];
}

function razredResetIshodi() {
  Object.keys(razredState).forEach(function(k) { razredState[k].ish = []; });
  saveRazredState();
}

function ishodiCount(st) {
  return (st.ish || []).filter(function(x) { return x; }).length;
}

var focusedUcenik = null;

function renderUcenici() {
  var list = byId('uceniciList');
  list.innerHTML = '';
  byId('uceniciBlock').style.display = (razredUcenici.length && workMode === 'razred') ? '' : 'none';
  byId('uceniciCount').textContent = razredUcenici.length ? '(' + razredUcenici.length + ')' : '';
  if (currentRazredId && !razredUcenici.length) razredStatus('U ovom razredu još nema upisanih učenika.');
  var siu = kurOn ? kurCurrentSiu() : null;
  var pisana = selectedType === 'pisana';
  list.classList.toggle('s-bodovima', pisana);
  list.classList.toggle('s-ishodima', !!(siu && siu.ishodi.length));

  var head = document.createElement('div');
  head.className = 'u-grid u-head';
  head.innerHTML = '<span>R. br.</span><span>Učenik</span><span>Ocjena</span>' +
    '<span class="u-bod">Bodovi</span><span class="u-ish">Ishodi</span>';
  list.appendChild(head);

  razredUcenici.forEach(function(u, i) {
    var st = stOf(u.id);
    var row = document.createElement('div');
    row.className = 'ucenik' + ((st.g !== null || ishodiCount(st)) ? ' odabran' : '') +
                    (focusedUcenik === u.id ? ' focus' : '');
    row.setAttribute('data-id', u.id);

    var grades = '';
    [['–', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5]].forEach(function(g) {
      var on = st.g === g[1];
      grades += '<button type="button" tabindex="-1" class="g-btn' + (on ? ' active' : '') + '" data-g="' + g[1] + '"' +
        (on ? ' style="background:' + GRADE_COLORS[g[1]] + ';border-color:' + GRADE_COLORS[g[1]] + '"' : '') +
        ' title="' + (g[1] ? 'Ocjena ' + g[1] : 'Bez ocjene') + '">' + g[0] + '</button>';
    });
    var bod = pisana ? '<input type="number" class="bod-input" placeholder="–" min="0" max="999" value="' + esc(st.bod) + '">' : '';
    var ishBtn = '', ishBox = '';
    if (siu && siu.ishodi.length) {
      ishBtn = '<button type="button" tabindex="-1" class="ucenik-ishodi-btn">' + ishodiCount(st) + '/' + siu.ishodi.length + ' ▾</button>';
      ishBox = '<div class="ucenik-ishodi" style="display:none"></div>';
    }
    row.innerHTML =
      '<div class="u-grid">' +
        '<span class="ucenik-rb">' + (u.redni_broj || i + 1) + '.</span>' +
        '<span class="ucenik-ime">' + esc(u.prezime) + ' ' + esc(u.ime) + '</span>' +
        '<span class="ucenik-row">' + grades + '</span>' +
        '<span class="u-bod">' + bod + '</span>' +
        '<span class="u-ish">' + ishBtn + '</span>' +
      '</div>' + ishBox;
    list.appendChild(row);
  });
}

function setFocusUcenik(id, scroll) {
  focusedUcenik = id;
  var rows = byId('uceniciList').querySelectorAll('.ucenik');
  for (var i = 0; i < rows.length; i++) {
    var on = rows[i].getAttribute('data-id') === id;
    rows[i].classList.toggle('focus', on);
    if (on && scroll) rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function applyGrade(row, val) {
  var st = stOf(row.getAttribute('data-id'));
  st.g = val;
  var all = row.querySelectorAll('.g-btn');
  for (var i = 0; i < all.length; i++) {
    var on = parseInt(all[i].getAttribute('data-g'), 10) === st.g;
    all[i].classList.toggle('active', on);
    all[i].style.background = on ? GRADE_COLORS[st.g] : '';
    all[i].style.borderColor = on ? GRADE_COLORS[st.g] : '';
  }
  row.classList.toggle('odabran', st.g !== null || ishodiCount(st) > 0);
  saveRazredState();
}

/* Tipkovnica: 1–5 ocjena, 0 bez ocjene, Del briše, ↑/↓ pomiče, I otvara ishode */
document.addEventListener('keydown', function(e) {
  if (workMode !== 'razred' || !razredUcenici.length) return;
  var t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  var ids = razredUcenici.map(function(u) { return u.id; });
  var idx = ids.indexOf(focusedUcenik);
  var row = idx >= 0 ? byId('uceniciList').querySelector('.ucenik[data-id="' + focusedUcenik + '"]') : null;
  var k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    e.preventDefault();
    var n = idx < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, idx + (k === 'ArrowDown' ? 1 : -1)));
    setFocusUcenik(ids[n], true);
    return;
  }
  if (!row) return;
  if (/^[0-5]$/.test(k)) {
    e.preventDefault();
    applyGrade(row, parseInt(k, 10));
    if (idx < ids.length - 1) setFocusUcenik(ids[idx + 1], true);
  } else if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault();
    applyGrade(row, null);
  } else if (k === 'i' || k === 'I') {
    var b = row.querySelector('.ucenik-ishodi-btn');
    if (b) { e.preventDefault(); b.click(); }
  }
});

function renderUcenikIshodi(row, u) {
  var siu = kurCurrentSiu();
  var st = stOf(u.id);
  var box = row.querySelector('.ucenik-ishodi');
  box.innerHTML = '';
  siu.ishodi.forEach(function(x, i) {
    var s = st.ish[i] || 0;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ishod-item';
    b.setAttribute('data-state', String(s));
    b.setAttribute('data-idx', i);
    b.innerHTML = '<span class="ishod-mark"></span><span class="ishod-text"></span>';
    b.querySelector('.ishod-mark').textContent = ISHOD_LABELS[s];
    b.querySelector('.ishod-text').textContent = x.ishod;
    if (x.dobar) b.title = 'Uz ocjenu 4 ili 5 u bilješku ide razina „dobar”:\n' + x.dobar;
    box.appendChild(b);
  });
  var act = document.createElement('div');
  act.className = 'kur-actions';
  act.innerHTML = '<button type="button" class="type-btn" data-act="all">Sve ostvareno</button>' +
                  '<button type="button" class="type-btn" data-act="clear">Očisti</button>';
  box.appendChild(act);
}

function refreshIshodiBtn(row, st) {
  var siu = kurCurrentSiu();
  var btn = row.querySelector('.ucenik-ishodi-btn');
  var open = row.querySelector('.ucenik-ishodi').style.display !== 'none';
  if (btn && siu) btn.textContent = ishodiCount(st) + '/' + siu.ishodi.length + ' ' + (open ? '▴' : '▾');
  row.classList.toggle('odabran', st.g !== null || ishodiCount(st) > 0);
}

byId('uceniciList').addEventListener('click', function(e) {
  var row = e.target.closest('.ucenik');
  if (!row) return;
  var id = row.getAttribute('data-id');
  var u = razredUcenici.filter(function(x) { return x.id === id; })[0];
  var st = stOf(id);

  if (!e.target.closest('.ucenik-ishodi')) setFocusUcenik(id, false);
  var g = e.target.closest('.g-btn');
  if (g) {
    var val = parseInt(g.getAttribute('data-g'), 10);
    applyGrade(row, st.g === val ? null : val);
    return;
  }

  if (e.target.closest('.ucenik-ishodi-btn')) {
    var box = row.querySelector('.ucenik-ishodi');
    var open = box.style.display === 'none';
    if (open) renderUcenikIshodi(row, u);
    box.style.display = open ? '' : 'none';
    refreshIshodiBtn(row, st);
    return;
  }

  var item = e.target.closest('.ishod-item');
  var act = e.target.closest('[data-act]');
  if (item || act) {
    var n = kurCurrentSiu().ishodi.length;
    while (st.ish.length < n) st.ish.push(0);
    if (item) {
      var k = parseInt(item.getAttribute('data-idx'), 10);
      st.ish[k] = (st.ish[k] + 1) % 4;
      item.setAttribute('data-state', String(st.ish[k]));
      item.querySelector('.ishod-mark').textContent = ISHOD_LABELS[st.ish[k]];
    } else {
      var v = act.getAttribute('data-act') === 'all' ? 1 : 0;
      for (var j = 0; j < n; j++) st.ish[j] = v;
      renderUcenikIshodi(row, u);
    }
    refreshIshodiBtn(row, st);
    saveRazredState();
  }
});

byId('uceniciList').addEventListener('input', function(e) {
  if (!e.target.classList.contains('bod-input')) return;
  var row = e.target.closest('.ucenik');
  var st = stOf(row.getAttribute('data-id'));
  st.bod = e.target.value.trim();
  var g = ocjenaIzBodova(st.bod, byId('scoreMax').value);
  if (g) applyGrade(row, g); else saveRazredState();
});

byId('razredClearBtn').addEventListener('click', function() {
  razredState = {};
  saveRazredState();
  renderUcenici();
});

/* Vrsta vrednovanja mijenja prikaz bodova po učeniku */
byId('typePills').addEventListener('click', function() {
  if (workMode === 'razred') renderUcenici();
});

/* -- Generiranje za razred -- */
function generateRazred(topic) {
  var max = byId('scoreMax').value.trim();
  var items = [];
  razredUcenici.forEach(function(u, idx) {
    var st = stOf(u.id);
    var hasIsh = kurOn && ishodiCount(st) > 0;
    if (st.g === null && !hasIsh) return;
    var g = st.g === null ? 0 : st.g;
    var templates = TEMPLATES[selectedType][g] || TEMPLATES[selectedType][0];
    var tpl = templates[idx % templates.length];          /* susjedni učenici dobivaju različite formulacije */
    var scoreText = '';
    if (selectedType === 'pisana' && st.bod) scoreText = '\nBodovi: ' + st.bod + (max ? '/' + max : '');
    var text = buildNote(tpl, u.spol || 'M', topic, scoreText, selectedPisanaNum) +
               (hasIsh ? ishodiNoteText(st.ish, g) : '');
    items.push({ text: text, grade: g, title: u.prezime + ' ' + u.ime });
  });
  if (!items.length) { showToast('Nijednom učeniku nije odabrana ocjena ni ishod.'); return; }
  renderNotes(items);
  byId('resultsSection').style.display = '';
  setTimeout(function() {
    byId('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 80);
}

/* -- Promjena prijave u drugoj kartici: osvježi prikaz razreda -- */
var authBusy = false;
DB.onAuthChange(function(uid) {
  if (authBusy) return;
  var cur = currentProfile ? currentProfile.id : null;
  if (uid === cur) return;
  currentProfile = null; razredUcenici = []; razredState = {}; currentRazredId = null;
  byId('uceniciList').innerHTML = '';
  byId('adminLink').style.display = 'none';
  if (workMode === 'razred') razredInit();
  else if (uid) DB.myProfile(uid).then(function(p) {
    currentProfile = p;
    byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
  }).catch(function() {});
});

/* -- Admin poveznica i zadnji način rada -- */
if (DB.ready()) {
  DB.session().then(function(sess) {
    if (!sess) return;
    return DB.myProfile(sess.user.id).then(function(p) {
      currentProfile = p;
      byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
    });
  }).catch(function() {});
}
try {
  if (localStorage.getItem('ebilje_mode') === 'razred') {
    var wb = byId('workModeControl').querySelectorAll('.seg-btn');
    for (var wi = 0; wi < wb.length; wi++) wb[wi].classList.toggle('active', wb[wi].getAttribute('data-value') === 'razred');
    setWorkMode('razred');
  }
} catch (e) {}

/* Promjena ukupnog broja bodova preračunava predložene ocjene svih učenika */
function razredPreracunajBodove() {
  var max = byId('scoreMax').value;
  var rows = byId('uceniciList').querySelectorAll('.ucenik');
  for (var i = 0; i < rows.length; i++) {
    var st = stOf(rows[i].getAttribute('data-id'));
    var g = st.bod ? ocjenaIzBodova(st.bod, max) : null;
    if (g) applyGrade(rows[i], g);
  }
}
