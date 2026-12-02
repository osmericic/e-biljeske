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

var A = { me: null, razredi: [], profiles: [], dodjele: [], zanimanja: [], preview: [] };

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
  return DB.myProfile(sess.user.id).then(function(p) {
    if (!p || !p.is_admin) {
      byId('admLogin').style.display = '';
      byId('admMain').style.display = 'none';
      msg('Ovaj račun nema administratorska prava.', true);
      return;
    }
    byId('admLogin').style.display = 'none';
    byId('admMain').style.display = '';
    byId('admWho').textContent = (p.ime || p.email) + ' · administrator';
    msg('');
    return loadAll();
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
});

/* ---------- Učitavanje ---------- */
function loadAll() {
  return Promise.all([
    DB.razredi(), DB.profiles(), DB.dodjele(),
    fetch('data/kurikuli/index.json').then(function(r) { return r.json(); }).catch(function() { return { kurikuli: [] }; })
  ]).then(function(res) {
    A.razredi = res[0]; A.profiles = res[1]; A.dodjele = res[2]; A.zanimanja = res[3].kurikuli || [];
    renderZanimanja(); renderRazredi(); renderRazredSelect(); renderNastavnici();
  }).catch(fail);
}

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
  DB.addRazred({ naziv: naziv, zanimanje_id: byId('rZanimanje').value || null,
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
      (p.id === A.me ? '' : '<div class="cell-sep"></div>' +
      '<div class="cell"><span class="cell-label">Račun aktivan</span>' +
        '<div class="segmented"><button type="button" class="seg-btn' + (p.aktivan ? ' active' : '') + '" data-act="akt" data-v="1">Da</button>' +
        '<button type="button" class="seg-btn' + (!p.aktivan ? ' active' : '') + '" data-act="akt" data-v="0">Ne</button></div></div>') +
      '</div>';
  }).join('');
}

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
  } else if (act === 'akt') {
    var v = b.getAttribute('data-v') === '1';
    DB.updateProfile(nid, { aktivan: v }).then(function() {
      A.profiles.forEach(function(p) { if (p.id === nid) p.aktivan = v; });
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
