/* ============================================================
   Kurikul – zanimanja, moduli, SIU i ishodi (data/kurikuli)
   ============================================================ */
var KUR_BASE    = 'data/kurikuli/';
var kurOn       = false;
var kurIndex    = null;      /* index.json */
var kurCache    = {};        /* id zanimanja -> JSON kurikula */
var kurData     = null;      /* trenutno odabrani kurikul */
var kurAutoTopic = '';       /* tema koju je postavila aplikacija */
var ishodiState = [];        /* 0 bez oznake, 1 ostvaren, 2 djelomično, 3 nije ostvaren */
var ISHOD_LABELS = ['Označi', 'Ostvaren', 'Djelomično', 'Nije ostvaren'];

function kurLoad(key) {
  try { return JSON.parse(localStorage.getItem('ebilje_kur') || '{}')[key]; } catch (e) { return null; }
}
function kurSave(key, val) {
  try {
    var o = JSON.parse(localStorage.getItem('ebilje_kur') || '{}');
    o[key] = val;
    localStorage.setItem('ebilje_kur', JSON.stringify(o));
  } catch (e) {}
}

function kurStatus(msg, isError) {
  var el = byId('kurStatus');
  el.textContent = msg || '';
  el.className = 'kur-status' + (isError ? ' error' : '');
}

function fillSelect(sel, items, selectedValue) {
  sel.innerHTML = '';
  for (var i = 0; i < items.length; i++) {
    var o = document.createElement('option');
    o.value = items[i].value;
    o.textContent = items[i].label;
    sel.appendChild(o);
  }
  sel.disabled = items.length === 0;
  if (selectedValue != null) {
    for (var j = 0; j < items.length; j++) {
      if (String(items[j].value) === String(selectedValue)) { sel.value = items[j].value; break; }
    }
  }
}

/* -- Uključi / isključi -- */
byId('kurModeControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.seg-btn');
  if (!btn) return;
  var all = byId('kurModeControl').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  kurSetMode(btn.getAttribute('data-value') === 'on');
});

function kurSetMode(on) {
  kurOn = on;
  kurSave('on', on);
  byId('kurPanel').style.display = on ? '' : 'none';
  if (!on) {
    byId('ishodiSection').style.display = 'none';
    if (workMode === 'razred') renderUcenici();
    if (kurAutoTopic && byId('topic').value.trim() === kurAutoTopic) byId('topic').value = '';
    kurAutoTopic = '';
    return;
  }
  if (!kurIndex) kurFetchIndex(); else kurRenderSiu();
}

function kurFetchIndex() {
  kurStatus('Učitavanje kurikula…');
  fetch(KUR_BASE + 'index.json', { cache: 'no-cache' })
    .then(function(r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function(data) {
      kurIndex = data.kurikuli || [];
      var items = kurIndex.map(function(k) { return { value: k.id, label: k.naziv }; });
      fillSelect(byId('kurZanimanje'), items, kurLoad('zanimanje'));
      kurStatus('');
      kurSelectZanimanje(byId('kurZanimanje').value);
    })
    .catch(function() { kurStatus('Kurikuli se ne mogu učitati. Provjeri internetsku vezu.', true); });
}

function kurSelectZanimanje(id) {
  kurSave('zanimanje', id);
  if (kurCache[id]) { kurData = kurCache[id]; kurRenderRazred(); return; }
  var meta = null;
  for (var i = 0; i < kurIndex.length; i++) if (kurIndex[i].id === id) meta = kurIndex[i];
  if (!meta) return;
  kurStatus('Učitavanje kurikula…');
  fetch(KUR_BASE + id + '.json', { cache: 'no-cache' })
    .then(function(r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function(data) {
      kurCache[id] = data;
      if (byId('kurZanimanje').value !== id) return;
      kurData = data;
      kurStatus('');
      kurRenderRazred();
    })
    .catch(function() { kurStatus('Kurikul se ne može učitati.', true); });
}

function kurRenderRazred() {
  var seen = {}, items = [], hasIzborni = false;
  kurData.moduli.forEach(function(m) {
    if (m.razred == null) { hasIzborni = true; return; }
    if (!seen[m.razred]) { seen[m.razred] = true; items.push({ value: String(m.razred), label: m.razred + '. razred' }); }
  });
  items.sort(function(a, b) { return a.value - b.value; });
  if (hasIzborni) items.push({ value: 'izb', label: 'Izborni moduli (bez razreda)' });
  fillSelect(byId('kurRazred'), items, kurLoad('razred'));
  kurRenderModul();
}

function kurModuliZaRazred() {
  var r = byId('kurRazred').value;
  return kurData.moduli.filter(function(m) {
    return r === 'izb' ? m.razred == null : String(m.razred) === r;
  });
}

function kurRenderModul() {
  kurSave('razred', byId('kurRazred').value);
  var items = kurModuliZaRazred().map(function(m) {
    var extra = [];
    if (m.status === 'izborni') extra.push('izborni');
    if (m.grupa) extra.push(m.grupa);
    return { value: m.id, label: m.naziv + (extra.length ? ' (' + extra.join(', ') + ')' : '') };
  });
  fillSelect(byId('kurModul'), items, kurLoad('modul'));
  kurRenderSiuSelect();
}

function kurCurrentModul() {
  if (!kurData) return null;
  var id = byId('kurModul').value;
  for (var i = 0; i < kurData.moduli.length; i++) if (kurData.moduli[i].id === id) return kurData.moduli[i];
  return null;
}

function kurCurrentSiu() {
  var m = kurCurrentModul();
  if (!m) return null;
  var id = byId('kurSiu').value;
  for (var i = 0; i < m.siu.length; i++) if (m.siu[i].id === id) return m.siu[i];
  return null;
}

function kurRenderSiuSelect() {
  kurSave('modul', byId('kurModul').value);
  var m = kurCurrentModul();
  var items = m ? m.siu.map(function(s) {
    return { value: s.id, label: s.naziv + (s.csvet ? ' – ' + s.csvet + ' CSVET' : '') };
  }) : [];
  fillSelect(byId('kurSiu'), items, kurLoad('siu'));
  kurRenderSiu();
}

function kurRenderSiu() {
  kurSave('siu', byId('kurSiu').value);
  var s = kurCurrentSiu();
  var list = byId('ishodiList');
  list.innerHTML = '';
  ishodiState = [];
  if (!s) { byId('ishodiSection').style.display = 'none'; return; }

  /* Tema = naziv SIU-a, osim ako je nastavnik upisao svoju */
  var cur = byId('topic').value.trim();
  if (!cur || cur === kurAutoTopic) {
    byId('topic').value = s.naziv;
    kurAutoTopic = s.naziv;
    byId('topicError').style.display = 'none';
  }

  if (!s.ishodi.length) {
    var p = document.createElement('p');
    p.className = 'kur-status';
    p.style.paddingTop = '12px';
    p.textContent = s.napomena || 'Za ovaj SIU nema razrađenih ishoda.';
    list.appendChild(p);
  }
  s.ishodi.forEach(function(x, i) {
    ishodiState.push(0);
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ishod-item';
    b.setAttribute('data-state', '0');
    b.setAttribute('data-idx', i);
    b.innerHTML = '<span class="ishod-mark"></span><span class="ishod-text"></span>';
    b.querySelector('.ishod-mark').textContent = ISHOD_LABELS[0];
    b.querySelector('.ishod-text').textContent = x.ishod;
    if (x.dobar) b.title = 'Uz ocjenu 4 ili 5 u bilješku ide razina „dobar”:\n' + x.dobar;
    list.appendChild(b);
  });
  byId('ishodiSection').style.display = workMode === 'single' ? '' : 'none';
  if (workMode === 'razred') { razredResetIshodi(); renderUcenici(); }
}

function ishodSetState(btn, st) {
  var i = parseInt(btn.getAttribute('data-idx'), 10);
  ishodiState[i] = st;
  btn.setAttribute('data-state', String(st));
  btn.querySelector('.ishod-mark').textContent = ISHOD_LABELS[st];
}

byId('ishodiList').addEventListener('click', function(e) {
  var btn = e.target.closest('.ishod-item');
  if (!btn) return;
  var i = parseInt(btn.getAttribute('data-idx'), 10);
  ishodSetState(btn, (ishodiState[i] + 1) % 4);
});

byId('ishodiAllBtn').addEventListener('click', function() {
  var all = byId('ishodiList').querySelectorAll('.ishod-item');
  for (var i = 0; i < all.length; i++) ishodSetState(all[i], 1);
});
byId('ishodiClearBtn').addEventListener('click', function() {
  var all = byId('ishodiList').querySelectorAll('.ishod-item');
  for (var i = 0; i < all.length; i++) ishodSetState(all[i], 0);
});

byId('kurZanimanje').addEventListener('change', function() { kurSelectZanimanje(this.value); });
byId('kurRazred').addEventListener('change', kurRenderModul);
byId('kurModul').addEventListener('change', kurRenderSiuSelect);
byId('kurSiu').addEventListener('change', kurRenderSiu);

/* -- Tekst ishoda za bilješku -- */
function ishodiNoteText(states, grade) {
  states = states || ishodiState;
  if (grade == null) grade = selectedGrade;
  var s = kurCurrentSiu();
  if (!s) return '';
  var grp = { 1: [], 2: [], 3: [] };
  for (var i = 0; i < s.ishodi.length; i++) {
    var st = states[i];
    if (!st) continue;
    /* Za ocjene 4 i 5 ostvareni ishod opisuje se razinom »dobar« iz kurikula (bogatiji opis) */
    var src = (st === 1 && grade >= 4 && s.ishodi[i].dobar) ? s.ishodi[i].dobar : s.ishodi[i].ishod;
    var t = src.replace(/[.;\s]+$/, '');
    if (!/^.[A-ZČĆŽŠĐ0-9]/.test(t)) t = t.charAt(0).toLowerCase() + t.slice(1);
    grp[st].push(t);
  }
  var parts = [];
  if (grp[1].length) parts.push('Ostvareni ishodi: ' + grp[1].join('; ') + '.');
  if (grp[2].length) parts.push('Djelomično ostvareni ishodi: ' + grp[2].join('; ') + '.');
  if (grp[3].length) parts.push('U daljnjem radu usmjerit će se na: ' + grp[3].join('; ') + '.');
  return parts.length ? '\n' + parts.join('\n') : '';
}

/* -- Vrati zadnji odabir -- */
if (kurLoad('on')) {
  var kb = byId('kurModeControl').querySelectorAll('.seg-btn');
  for (var ki = 0; ki < kb.length; ki++) kb[ki].classList.toggle('active', kb[ki].getAttribute('data-value') === 'on');
  kurSetMode(true);
}


/* Odabir razreda (npr. 1.E – Tehničar za računarstvo) sam postavlja zanimanje i razred kurikula */
function kurPostaviPremaRazredu(r) {
  if (!r || !r.zanimanje_id) return;
  var m = String(r.naziv || '').match(/[1-5]/);
  kurSave('zanimanje', r.zanimanje_id);
  if (m) kurSave('razred', m[0]);
  if (!kurOn || !kurIndex) return;
  var zSel = byId('kurZanimanje');
  if (zSel.value !== r.zanimanje_id) {
    zSel.value = r.zanimanje_id;
    kurSelectZanimanje(r.zanimanje_id);
  } else if (m && byId('kurRazred').value !== m[0] && kurData) {
    kurRenderRazred();
  }
}
