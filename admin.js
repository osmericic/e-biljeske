/* ============================================================
   e-bilješke – postavke razreda (samo za administratora)
   ============================================================ */
function byId(id) { return document.getElementById(id); }
function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function showToast(msg) {
  var t = byId('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 2200);
}
function msg(text, isError) {
  var el = byId('admMsg');
  el.textContent = text || '';
  el.className = 'kur-status' + (isError ? ' error' : '');
}
function fail(e) { msg(e.message || String(e), true); }

var A = { me: null, st: {}, skola: null, skole: [], razredi: [], profiles: [], bez: [], dodjele: [], zanimanja: [], preview: [] };
function datum(d) { if (!d) return ''; var p = String(d).split('-'); return p.length === 3 ? (+p[2]) + '. ' + (+p[1]) + '. ' + p[0] + '.' : d; }

/* ---------- Prijava ---------- */
function start() {
  if (!DB.ready()) { msg('Baza nije podešena: upiši anon ključ u config.js.', true); return; }
  DB.session().then(function(sess) {
    if (!sess) { byId('admLogin').style.display = ''; return; }
    return enter(sess);
  }).catch(fail);
}

function enter(sess) {
  A.me = sess.user.id;
  return Promise.all([DB.myProfile(sess.user.id), DB.status()]).then(function(r) {
    var p = r[0], st = r[1] || {};
    var smije = st.super || (st.admin && st.licenca_ok);
    if (!p || !smije) {
      byId('admLogin').style.display = '';
      byId('admMain').style.display = 'none';
      msg(st.admin && !st.licenca_ok ? 'Licenca škole je istekla – postavke nisu dostupne.'
                                     : 'Ovaj račun nema administratorska prava.', true);
      return;
    }
    A.st = st;
    A.skola = st.skola_id;
    byId('admLogin').style.display = 'none';
    byId('admMain').style.display = '';
    byId('admWho').textContent = (p.ime || p.email) + (st.super ? ' · glavni administrator' : ' · administrator škole');
    byId('admTabSkole').style.display = st.super ? '' : 'none';
    msg('');
    return (st.super ? loadSkole() : Promise.resolve()).then(function() {
      if (!st.super) A.skole = [{ id: st.skola_id, naziv: st.skola, kod: st.kod }];
      renderSkolaBar();
      return loadAll();
    });
  });
}

byId('admLoginBtn').addEventListener('click', function() {
  var err = byId('admLoginError');
  err.textContent = '';
  A.loggingIn = true;
  DB.signIn(byId('admEmail').value.trim(), byId('admPass').value)
    .then(function(sess) { byId('admPass').value = ''; return enter(sess); })
    .catch(function(e) { err.textContent = e.message; })
    .then(function() { A.loggingIn = false; });
});
byId('admPass').addEventListener('keydown', function(e) { if (e.key === 'Enter') byId('admLoginBtn').click(); });
byId('admLogout').addEventListener('click', function() {
  A.loggingOut = true;
  DB.signOut().then(function() { location.reload(); });
});

/* ---------- Kartice ---------- */
byId('admTabs').addEventListener('click', function(e) {
  var b = e.target.closest('.seg-btn');
  if (!b) return;
  var all = byId('admTabs').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) {
    all[i].classList.toggle('active', all[i] === b);
    byId('tab-' + all[i].getAttribute('data-tab')).style.display = all[i] === b ? '' : 'none';
  }
  if (b.getAttribute('data-tab') === 'ucenici') loadUcenici();
  if (b.getAttribute('data-tab') === 'skole') loadSkole().then(renderSkole);
});
function otvoriKarticu(tab) { byId('admTabs').querySelector('[data-tab="' + tab + '"]').click(); }

/* ---------- Učitavanje ---------- */
function loadAll() {
  return Promise.all([
    DB.razredi(A.skola), DB.profiles(), DB.dodjele(),
    fetch('data/kurikuli/index.json').then(function(r) { return r.json(); }).catch(function() { return { kurikuli: [] }; })
  ]).then(function(res) {
    A.razredi = res[0];
    A.profiles = res[1].filter(function(p) { return p.skola_id === A.skola; });
    A.bez = A.st.super ? res[1].filter(function(p) { return !p.skola_id; }) : [];
    var ids = A.razredi.map(function(r) { return r.id; });
    A.dodjele = res[2].filter(function(d) { return ids.indexOf(d.razred_id) >= 0; });
    A.zanimanja = res[3].kurikuli || [];
    renderZanimanja(); renderRazredi(); renderRazredSelect(); renderNastavnici();
    if (byId('tab-ucenici').style.display !== 'none') loadUcenici();
  }).catch(fail);
}

/* ---------- Škola s kojom se radi ---------- */
function trenutnaSkola() { return A.skole.filter(function(s) { return s.id === A.skola; })[0] || {}; }

function renderSkolaBar() {
  var sk = trenutnaSkola(), sel = byId('admSkola');
  if (A.st.super) {
    sel.style.display = '';
    sel.innerHTML = A.skole.map(function(s) {
      return '<option value="' + s.id + '">' + esc(s.naziv) + (s.mjesto ? ' (' + esc(s.mjesto) + ')' : '') + '</option>';
    }).join('');
    sel.value = A.skola;
    byId('admSkolaNaziv').textContent = '';
  } else {
    sel.style.display = 'none';
    byId('admSkolaNaziv').textContent = sk.naziv || '';
  }
  byId('admKod').textContent = sk.kod || '–';
  byId('nKod').textContent = sk.kod || '';
  byId('admSkolaMeta').textContent = sk.naziv || 'e-bilješke';
  var ss = byId('sideSkola');
  if (ss) ss.textContent = A.st.skola || 'za strukovne škole';
}

byId('admSkola').addEventListener('change', function() { otvoriSkolu(this.value); });
function otvoriSkolu(id) {
  A.skola = id;
  renderSkolaBar();
  byId('uList').innerHTML = '';
  return loadAll();
}

byId('admKodCopy').addEventListener('click', function() {
  var k = byId('admKod').textContent;
  if (!k || k === '–') return;
  (navigator.clipboard ? navigator.clipboard.writeText(k) : Promise.reject())
    .then(function() { showToast('Kod ' + k + ' je kopiran.'); })
    .catch(function() { showToast('Kod: ' + k); });
});

/* ---------- Škole (glavni admin) ---------- */
function loadSkole() {
  return DB.skole().then(function(rows) { A.skole = rows || []; }).catch(fail);
}

function licencaOpis(s) {
  if (!s.aktivna) return { t: 'isključena', c: 'los' };
  if (!s.licenca_do) return { t: 'bez isteka', c: 'ok' };
  var dana = Math.round((new Date(s.licenca_do) - new Date(new Date().toISOString().slice(0, 10))) / 864e5);
  if (dana < 0) return { t: 'istekla ' + datum(s.licenca_do), c: 'los' };
  if (dana <= 30) return { t: 'ističe ' + datum(s.licenca_do) + ' (za ' + dana + ' d.)', c: 'upoz' };
  return { t: 'vrijedi do ' + datum(s.licenca_do), c: 'ok' };
}

function renderSkole() {
  byId('sCount').textContent = '(' + A.skole.length + ')';
  byId('sList').innerHTML = A.skole.map(function(s) {
    var l = licencaOpis(s);
    return '<div class="card skola-kartica' + (s.id === A.skola ? ' otvorena' : '') + '" data-id="' + s.id + '">' +
      '<div class="cell">' +
        '<span class="ucenik-ime">' + esc(s.naziv) + (s.mjesto ? ' <span class="kur-status" style="padding:0">· ' + esc(s.mjesto) + '</span>' : '') + '</span>' +
        '<span class="lic-chip ' + l.c + '">' + l.t + '</span>' +
      '</div>' +
      '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Pozivni kod</span>' +
        '<span class="kod-box"><code>' + esc(s.kod) + '</code>' +
        '<button type="button" class="link-btn" data-act="kopiraj">Kopiraj</button>' +
        '<button type="button" class="link-btn" data-act="kod">Novi kod</button></span></div>' +
      '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Nastavnika ' + s.nastavnika + ' · razreda ' + s.razreda + ' · učenika ' + s.ucenika + '</span></div>' +
      '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Licenca do</span>' +
        '<span class="kod-box"><input type="date" class="kur-select login-input" data-act="do" value="' + esc(s.licenca_do || '') + '">' +
        '<button type="button" class="link-btn" data-act="plus">+1 godina</button></span></div>' +
      '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Škola aktivna</span>' +
        '<div class="segmented"><button type="button" class="seg-btn' + (s.aktivna ? ' active' : '') + '" data-act="akt" data-v="1">Da</button>' +
        '<button type="button" class="seg-btn' + (!s.aktivna ? ' active' : '') + '" data-act="akt" data-v="0">Ne</button></div></div>' +
      '<div class="kur-actions"><button type="button" class="type-btn active" data-act="otvori">Otvori školu</button></div>' +
      '</div>';
  }).join('') || '<p class="kur-status">Još nema škola.</p>';
}

function sljedeci31(d) {   /* kraj školske godine: 31. kolovoza */
  var g = d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear();
  return g + '-08-31';
}
byId('sDo').value = sljedeci31(new Date());

byId('sDodaj').addEventListener('click', function() {
  var naziv = byId('sNaziv').value.trim();
  if (!naziv) { showToast('Upiši naziv škole.'); return; }
  DB.addSkola({ naziv: naziv, mjesto: byId('sMjesto').value.trim() || null, licenca_do: byId('sDo').value || null })
    .then(function() { byId('sNaziv').value = ''; byId('sMjesto').value = ''; showToast('Škola dodana.'); return loadSkole(); })
    .then(function() { renderSkole(); renderSkolaBar(); })
    .catch(fail);
});

byId('sList').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act]');
  if (!b || b.tagName === 'INPUT') return;
  var id = b.closest('.card').getAttribute('data-id');
  var s = A.skole.filter(function(x) { return x.id === id; })[0];
  var act = b.getAttribute('data-act'), posao;
  if (act === 'kopiraj') {
    (navigator.clipboard ? navigator.clipboard.writeText(s.kod) : Promise.reject())
      .then(function() { showToast('Kod ' + s.kod + ' je kopiran.'); }).catch(function() { showToast('Kod: ' + s.kod); });
    return;
  }
  if (act === 'otvori') { otvoriSkolu(id).then(function() { otvoriKarticu('razredi'); }); return; }
  if (act === 'kod') {
    if (!confirm('Napraviti novi pozivni kod za ' + s.naziv + '? Stari kod više neće raditi za nove registracije.')) return;
    posao = DB.noviKod(id).then(function(k) { showToast('Novi kod: ' + k); });
  } else if (act === 'plus') {
    var od = s.licenca_do && s.licenca_do > new Date().toISOString().slice(0, 10) ? new Date(s.licenca_do) : new Date();
    var nova = new Date(od); nova.setFullYear(nova.getFullYear() + 1);
    var str = s.licenca_do ? nova.toISOString().slice(0, 10) : sljedeci31(new Date());
    posao = DB.updateSkola(id, { licenca_do: str }).then(function() { showToast('Licenca produljena do ' + datum(str) + '.'); });
  } else if (act === 'akt') {
    posao = DB.updateSkola(id, { aktivna: b.getAttribute('data-v') === '1' });
  }
  if (posao) posao.then(loadSkole).then(function() { renderSkole(); renderSkolaBar(); }).catch(fail);
});

byId('sList').addEventListener('change', function(e) {
  if (e.target.getAttribute('data-act') !== 'do') return;
  var id = e.target.closest('.card').getAttribute('data-id');
  DB.updateSkola(id, { licenca_do: e.target.value || null })
    .then(function() { showToast(e.target.value ? 'Licenca vrijedi do ' + datum(e.target.value) + '.' : 'Licenca bez isteka.'); })
    .then(loadSkole).then(function() { renderSkole(); renderSkolaBar(); }).catch(fail);
});

function zanimanjeNaziv(id) {
  var z = A.zanimanja.filter(function(x) { return x.id === id; })[0];
  return z ? z.naziv : '';
}

function renderZanimanja() {
  var sel = byId('rZanimanje');
  sel.innerHTML = '<option value="">– bez zanimanja –</option>' + A.zanimanja.map(function(z) {
    return '<option value="' + esc(z.id) + '">' + esc(z.naziv) + '</option>';
  }).join('');
}

/* ---------- Razredi ---------- */
function renderRazredi() {
  byId('rCount').textContent = '(' + A.razredi.length + ')';
  var list = byId('rList');
  if (!A.razredi.length) { list.innerHTML = '<p class="kur-status" style="padding-top:12px">Još nema razreda.</p>'; return; }
  list.innerHTML = A.razredi.map(function(r) {
    var n = A.dodjele.filter(function(d) { return d.razred_id === r.id; }).length;
    return '<div class="ucenik" data-id="' + r.id + '">' +
      '<div class="ucenik-top"><span class="ucenik-ime">' + esc(r.naziv) + '</span>' +
      '<button type="button" class="link-btn" data-act="del" style="color:var(--red)">Obriši</button></div>' +
      '<div class="kur-status" style="padding:0">' + esc(zanimanjeNaziv(r.zanimanje_id) || 'zanimanje nije odabrano') +
      ' · ' + esc(r.skolska_godina) + ' · nastavnika: ' + n + '</div></div>';
  }).join('');
}

byId('rDodaj').addEventListener('click', function() {
  var naziv = byId('rNaziv').value.trim();
  if (!naziv) { showToast('Upiši oznaku razreda.'); return; }
  DB.addRazred({ naziv: naziv, skola_id: A.skola, zanimanje_id: byId('rZanimanje').value || null,
                 skolska_godina: byId('rGodina').value.trim() || '2026./2027.' })
    .then(function() { byId('rNaziv').value = ''; showToast('Razred dodan.'); return loadAll(); })
    .catch(fail);
});

byId('rList').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act="del"]');
  if (!b) return;
  var id = b.closest('.ucenik').getAttribute('data-id');
  var r = A.razredi.filter(function(x) { return x.id === id; })[0];
  if (!confirm('Obrisati razred ' + r.naziv + ' zajedno sa svim njegovim učenicima? Ovo se ne može vratiti.')) return;
  DB.deleteRazred(id).then(function() { showToast('Razred obrisan.'); return loadAll(); }).catch(fail);
});

/* ---------- Učenici ---------- */
function renderRazredSelect() {
  var sel = byId('uRazred');
  var cur = sel.value;
  sel.innerHTML = A.razredi.map(function(r) {
    return '<option value="' + r.id + '">' + esc(r.naziv) + ' (' + esc(r.skolska_godina) + ')</option>';
  }).join('');
  if (cur) sel.value = cur;
  sel.disabled = !A.razredi.length;
}
byId('uRazred').addEventListener('change', loadUcenici);

var uceniciCache = [];
function loadUcenici() {
  var rid = byId('uRazred').value;
  if (!rid) { byId('uList').innerHTML = ''; return; }
  DB.ucenici(rid).then(function(rows) { uceniciCache = rows; renderUcenici(); }).catch(fail);
}

function renderUcenici() {
  byId('uCount').textContent = '(' + uceniciCache.length + ')';
  var list = byId('uList');
  if (!uceniciCache.length) { list.innerHTML = '<p class="kur-status" style="padding-top:12px">Nema upisanih učenika.</p>'; return; }
  list.innerHTML = uceniciCache.map(function(u, i) {
    return '<div class="ucenik" data-id="' + u.id + '"><div class="ucenik-top" style="margin:0;align-items:center">' +
      '<span class="ucenik-ime"><span class="ucenik-rb">' + (i + 1) + '.</span>' + esc(u.prezime) + ' ' + esc(u.ime) + '</span>' +
      '<span><button type="button" class="g-btn" data-act="spol">' + (u.spol === 'Z' ? 'Ž' : 'M') + '</button> ' +
      '<button type="button" class="link-btn" data-act="del" style="color:var(--red);margin-left:8px">Obriši</button></span>' +
      '</div></div>';
  }).join('');
}

byId('uList').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act]');
  if (!b) return;
  var id = b.closest('.ucenik').getAttribute('data-id');
  var u = uceniciCache.filter(function(x) { return x.id === id; })[0];
  if (b.getAttribute('data-act') === 'spol') {
    var novi = u.spol === 'Z' ? 'M' : 'Z';
    DB.updateUcenik(id, { spol: novi }).then(function() { u.spol = novi; renderUcenici(); }).catch(fail);
  } else {
    if (!confirm('Obrisati učenika ' + u.prezime + ' ' + u.ime + '?')) return;
    DB.deleteUcenik(id).then(loadUcenici).catch(fail);
  }
});

var uFormat = 'pi';
byId('uFormat').addEventListener('click', function(e) {
  var b = e.target.closest('.seg-btn');
  if (!b) return;
  var all = byId('uFormat').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.toggle('active', all[i] === b);
  uFormat = b.getAttribute('data-value');
  if (A.preview.length) byId('uPregled').click();
});

/* Redak iz e-Dnevnika: "1. Horvat Luka", "Horvat\tLuka", "Horvat Luka (ponavljač)" … */
function parseLine(line) {
  /* Kopirano iz tablice (stupci odvojeni tabulatorom): stupac prezime, stupac ime */
  var cols = line.split('\t').map(function(c) { return c.trim(); })
                 .filter(function(c) { return c && !/^\d+[.)]?$/.test(c); });
  if (cols.length >= 2) {
    var pr = uFormat === 'pi' ? cols[0] : cols[1], im = uFormat === 'pi' ? cols[1] : cols[0];
    return { prezime: pr, ime: im, spol: pogodiSpol(im) };
  }
  var t = line.replace(/\(.*?\)/g, ' ').replace(/^\s*\d+[.)]?\s*/, '').replace(/[\t;,]+/g, ' ')
              .replace(/\s+/g, ' ').trim();
  if (!t || /^\d+$/.test(t)) return null;
  var p = t.split(' ');
  if (p.length < 2) return null;
  var ime, prezime;
  if (uFormat === 'pi') { ime = p[p.length - 1]; prezime = p.slice(0, -1).join(' '); }
  else { ime = p[0]; prezime = p.slice(1).join(' '); }
  return { prezime: prezime, ime: ime, spol: pogodiSpol(ime) };
}

byId('uPregled').addEventListener('click', function() {
  A.preview = byId('uPaste').value.split(/\r?\n/).map(parseLine).filter(Boolean);
  var box = byId('uPreview');
  if (!A.preview.length) {
    box.innerHTML = '<p class="kur-status error" style="padding-top:4px">Nije prepoznat nijedan učenik.</p>';
    byId('uSpremi').disabled = true;
    return;
  }
  box.innerHTML = '<div class="cell-sep"></div>' + A.preview.map(function(u, i) {
    return '<div class="ucenik" data-i="' + i + '"><div class="ucenik-top" style="margin:0;align-items:center">' +
      '<span class="ucenik-ime"><span class="ucenik-rb">' + (i + 1) + '.</span>' +
      '<b>' + esc(u.prezime) + '</b> ' + esc(u.ime) + '</span>' +
      '<button type="button" class="g-btn" data-act="spol">' + (u.spol === 'Z' ? 'Ž' : 'M') + '</button></div></div>';
  }).join('') + '<p class="kur-status" style="padding-top:8px">Prezime je podebljano. Provjeri spol prije spremanja.</p>';
  byId('uSpremi').disabled = false;
});

byId('uPreview').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act="spol"]');
  if (!b) return;
  var u = A.preview[parseInt(b.closest('.ucenik').getAttribute('data-i'), 10)];
  u.spol = u.spol === 'Z' ? 'M' : 'Z';
  b.textContent = u.spol === 'Z' ? 'Ž' : 'M';
});

byId('uSpremi').addEventListener('click', function() {
  var rid = byId('uRazred').value;
  if (!rid || !A.preview.length) return;
  var start = uceniciCache.length;
  var rows = A.preview.map(function(u, i) {
    return { razred_id: rid, prezime: u.prezime, ime: u.ime, spol: u.spol, redni_broj: start + i + 1 };
  });
  DB.addUcenici(rows).then(function() {
    showToast('Spremljeno učenika: ' + rows.length);
    A.preview = []; byId('uPaste').value = ''; byId('uPreview').innerHTML = '';
    byId('uSpremi').disabled = true;
    loadUcenici();
  }).catch(fail);
});

/* ---------- Uvoz Excel datoteke iz e-Dnevnika ---------- */
var XLSX_URL = 'https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js';
var xImport = [];   /* [{ razred: {...} | null, oznaka: '1.B', rows: [{prezime, ime, spol, rb, postoji}] }] */

function loadXlsx() {
  if (window.XLSX) return Promise.resolve(window.XLSX);
  return new Promise(function(res, rej) {
    var s = document.createElement('script');
    s.src = XLSX_URL;
    s.onload = function() { res(window.XLSX); };
    s.onerror = function() { rej(new Error('Ne mogu učitati čitač Excel datoteka. Provjeri internetsku vezu.')); };
    document.head.appendChild(s);
  });
}

function normRazred(t) {
  var m = String(t || '').match(/(\d)\s*\.?\s*([A-Za-zČĆŽŠĐčćžšđ])\b/);
  return m ? (m[1] + '.' + m[2].toUpperCase()) : null;
}
function nRaz(naziv) { return String(naziv || '').replace(/[\s.]/g, '').toUpperCase(); }
function kljuc(p, i) { return (p + '|' + i).toLowerCase().replace(/\s+/g, ' ').trim(); }

byId('xFile').addEventListener('change', function() {
  var f = this.files && this.files[0];
  if (!f) return;
  byId('xPreview').innerHTML = '<p class="kur-status" style="padding-top:8px">Čitam datoteku…</p>';
  byId('xSpremi').disabled = true;
  Promise.all([loadXlsx(), f.arrayBuffer()]).then(function(r) {
    var wb = r[0].read(r[1], { type: 'array' });
    var groups = [];
    wb.SheetNames.forEach(function(name) {
      var rows = r[0].utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
      var hi = -1, cP = -1, cI = -1, cR = -1, oznaka = normRazred(name);
      for (var i = 0; i < Math.min(rows.length, 15); i++) {
        var low = rows[i].map(function(c) { return String(c).trim().toLowerCase(); });
        if (!oznaka) oznaka = normRazred(rows[i].join(' '));
        if (low.indexOf('prezime') >= 0 && low.indexOf('ime') >= 0) {
          hi = i; cP = low.indexOf('prezime'); cI = low.indexOf('ime');
          cR = low.findIndex(function(c) { return /^r\.?\s*br/.test(c); });
          break;
        }
      }
      if (hi < 0) return;
      var list = [];
      for (var j = hi + 1; j < rows.length; j++) {
        var p = String(rows[j][cP]).trim(), im = String(rows[j][cI]).trim();
        if (!p || !im) continue;
        if (/ispisan/i.test(p + ' ' + im)) continue;
        im = im.replace(/\s*\(.*?\)\s*/g, ' ').trim();
        list.push({ prezime: p, ime: im, spol: pogodiSpol(im),
                    rb: cR >= 0 ? parseInt(rows[j][cR], 10) || null : null });
      }
      if (!list.length) return;
      var raz = A.razredi.filter(function(x) { return oznaka && nRaz(x.naziv) === nRaz(oznaka); })[0] || null;
      if (!raz && wb.SheetNames.length === 1) {
        raz = A.razredi.filter(function(x) { return x.id === byId('uRazred').value; })[0] || null;
      }
      groups.push({ razred: raz, oznaka: oznaka || name, rows: list });
    });
    if (!groups.length) throw new Error('U datoteci nisam našao stupce „Prezime” i „Ime”.');
    /* označi učenike koji su već upisani */
    return Promise.all(groups.map(function(g) {
      if (!g.razred) return null;
      return DB.ucenici(g.razred.id).then(function(ex) {
        var keys = ex.map(function(u) { return kljuc(u.prezime, u.ime); });
        g.rows.forEach(function(u) { u.postoji = keys.indexOf(kljuc(u.prezime, u.ime)) >= 0; });
        g.ukupnoPrije = ex.length;
      });
    })).then(function() { xImport = groups; renderXPreview(); });
  }).catch(function(e) {
    byId('xPreview').innerHTML = '<p class="kur-status error" style="padding-top:8px">' + esc(e.message) + '</p>';
  });
});

function renderXPreview() {
  var html = '', novih = 0;
  xImport.forEach(function(g, gi) {
    var n = g.rows.filter(function(u) { return !u.postoji; }).length;
    if (g.razred) novih += n;
    html += '<div class="x-group">' + esc(g.oznaka) + ' → ' +
      (g.razred ? esc(g.razred.naziv) + ' · novih ' + n + ', već upisano ' + (g.rows.length - n)
                : '<span style="color:var(--red)">razred ne postoji – prvo ga dodaj na kartici Razredi</span>') + '</div>';
    g.rows.forEach(function(u, i) {
      html += '<div class="ucenik' + (u.postoji ? ' postoji' : '') + '" data-g="' + gi + '" data-i="' + i + '">' +
        '<div class="ucenik-top" style="margin:0;align-items:center">' +
        '<span class="ucenik-ime"><span class="ucenik-rb">' + (u.rb || i + 1) + '.</span>' +
        esc(u.prezime) + ' ' + esc(u.ime) + (u.postoji ? ' <span class="kur-status" style="padding:0">(već upisan)</span>' : '') + '</span>' +
        (u.postoji ? '' : '<button type="button" class="g-btn" data-act="spol">' + (u.spol === 'Z' ? 'Ž' : 'M') + '</button>') +
        '</div></div>';
    });
  });
  byId('xPreview').innerHTML = html + '<p class="kur-status" style="padding-top:8px">Provjeri spol prije spremanja (dodir na M/Ž).</p>';
  byId('xSpremi').disabled = novih === 0;
  byId('xSpremi').textContent = novih ? 'Spremi uvezene učenike (' + novih + ')' : 'Nema novih učenika';
}

byId('xPreview').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act="spol"]');
  if (!b) return;
  var row = b.closest('.ucenik');
  var u = xImport[+row.getAttribute('data-g')].rows[+row.getAttribute('data-i')];
  u.spol = u.spol === 'Z' ? 'M' : 'Z';
  b.textContent = u.spol === 'Z' ? 'Ž' : 'M';
});

byId('xSpremi').addEventListener('click', function() {
  var rows = [];
  xImport.forEach(function(g) {
    if (!g.razred) return;
    var next = (g.ukupnoPrije || 0);
    g.rows.forEach(function(u) {
      if (u.postoji) return;
      next++;
      rows.push({ razred_id: g.razred.id, prezime: u.prezime, ime: u.ime, spol: u.spol, redni_broj: u.rb || next });
    });
  });
  if (!rows.length) return;
  byId('xSpremi').disabled = true;
  DB.addUcenici(rows).then(function() {
    showToast('Uvezeno učenika: ' + rows.length);
    var first = xImport.filter(function(g) { return g.razred; })[0];
    xImport = []; byId('xPreview').innerHTML = ''; byId('xFile').value = '';
    byId('xSpremi').textContent = 'Spremi uvezene učenike';
    if (first) byId('uRazred').value = first.razred.id;
    loadUcenici();
  }).catch(function(e) { byId('xSpremi').disabled = false; fail(e); });
});

/* ---------- Nastavnici ---------- */
function renderNastavnici() {
  var box = byId('nList');
  if (!A.profiles.length) { box.innerHTML = '<p class="kur-status">Nema korisnika.</p>'; return; }
  box.innerHTML = A.profiles.map(function(p) {
    var checks = A.razredi.map(function(r) {
      var on = A.dodjele.some(function(d) { return d.nastavnik_id === p.id && d.razred_id === r.id; });
      return '<button type="button" class="type-btn' + (on ? ' active' : '') + '" data-act="raz" data-r="' + r.id + '">' +
             esc(r.naziv) + '</button>';
    }).join('');
    return '<div class="card" data-id="' + p.id + '">' +
      '<div class="cell cell-col">' +
        '<span class="cell-label">' + esc(p.email) + (p.is_admin ? ' · administrator' : '') + '</span>' +
        '<input type="text" class="kur-select login-input" data-act="ime" placeholder="Ime i prezime nastavnika" value="' + esc(p.ime) + '">' +
      '</div><div class="cell-sep"></div>' +
      '<div class="cell cell-col"><span class="cell-label">Razredi</span>' +
        '<div class="type-grid">' + (checks || '<span class="kur-status" style="padding:0">Prvo dodaj razrede.</span>') + '</div></div>' +
      (p.id === A.me || p.is_superadmin ? '' : '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Račun aktivan</span>' +
        '<div class="segmented"><button type="button" class="seg-btn' + (p.aktivan ? ' active' : '') + '" data-act="akt" data-v="1">Da</button>' +
        '<button type="button" class="seg-btn' + (!p.aktivan ? ' active' : '') + '" data-act="akt" data-v="0">Ne</button></div></div>' +
      '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Administrator škole</span>' +
        '<div class="segmented"><button type="button" class="seg-btn' + (p.is_admin ? ' active' : '') + '" data-act="adm" data-v="1">Da</button>' +
        '<button type="button" class="seg-btn' + (!p.is_admin ? ' active' : '') + '" data-act="adm" data-v="0">Ne</button></div></div>') +
      '</div>';
  }).join('');
  /* korisnici koji nisu ni u jednoj školi (npr. dodani ručno u Supabaseu) – vidi samo glavni admin */
  byId('nBez').innerHTML = A.bez.length ? '<div class="section-label">Bez škole <span class="label-opt">(' + A.bez.length + ')</span></div>' +
    A.bez.map(function(p) {
      return '<div class="card" data-id="' + p.id + '"><div class="cell">' +
        '<span class="cell-label">' + esc(p.ime ? p.ime + ' · ' : '') + esc(p.email) + '</span>' +
        '<button type="button" class="link-btn" data-act="uskolu">Dodaj u ovu školu</button></div></div>';
    }).join('') : '';
}

byId('nBez').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act="uskolu"]');
  if (!b) return;
  DB.updateProfile(b.closest('.card').getAttribute('data-id'), { skola_id: A.skola })
    .then(function() { showToast('Nastavnik dodan u školu.'); return loadAll(); }).catch(fail);
});

byId('nList').addEventListener('click', function(e) {
  var b = e.target.closest('[data-act]');
  if (!b) return;
  var nid = b.closest('.card').getAttribute('data-id');
  var act = b.getAttribute('data-act');
  if (act === 'raz') {
    var rid = b.getAttribute('data-r');
    var on = b.classList.contains('active');
    (on ? DB.oduzmi(nid, rid) : DB.dodijeli(nid, rid)).then(function() {
      b.classList.toggle('active', !on);
      if (on) A.dodjele = A.dodjele.filter(function(d) { return !(d.nastavnik_id === nid && d.razred_id === rid); });
      else A.dodjele.push({ nastavnik_id: nid, razred_id: rid });
      renderRazredi();
    }).catch(fail);
  } else if (act === 'akt' || act === 'adm') {
    var v = b.getAttribute('data-v') === '1', polje = act === 'akt' ? 'aktivan' : 'is_admin', patch = {};
    patch[polje] = v;
    DB.updateProfile(nid, patch).then(function() {
      A.profiles.forEach(function(p) { if (p.id === nid) p[polje] = v; });
      renderNastavnici();
    }).catch(fail);
  }
});

byId('nList').addEventListener('change', function(e) {
  if (e.target.getAttribute('data-act') !== 'ime') return;
  var nid = e.target.closest('.card').getAttribute('data-id');
  DB.updateProfile(nid, { ime: e.target.value.trim() || null })
    .then(function() { showToast('Ime spremljeno.'); }).catch(fail);
});

/* Ako se u drugoj kartici netko drugi prijavi ili odjavi, ova stranica se osvježi */
DB.onAuthChange(function(uid) {
  if (A.loggingIn || A.loggingOut) return;
  if (uid !== (A.me || null)) location.reload();
});

start();
