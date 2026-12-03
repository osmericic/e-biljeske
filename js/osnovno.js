/* ============================================================
   e-bilješke – osnovno: stanje, gradnja bilješke, generiranje, prikaz i kopiranje
   ============================================================ */

/* ------ Stanje aplikacije ------ */
var selectedType      = 'pisana';
var selectedGrade     = 5;
var selectedGender    = 'M';
var selectedPisanaNum = 1;

/* ------ DOM helper ------ */
function byId(id) { return document.getElementById(id); }

/* ------ Zamjena roda {muški|ženski} ------ */
function applyGender(text, gender) {
  return text.replace(/\{([^|{}]+)\|([^|{}]+)\}/g, function(_, m, f) {
    return gender === 'M' ? m : f;
  });
}

/* ------ Gradnja bilješke iz predloška ------ */
function buildNote(template, gender, topic, scoreText, num) {
  var note = applyGender(template, gender);
  note = note.replace(/\{TOPIC\}/g, topic || '—');
  note = note.replace(/\{NUM\}/g, num + '.');
  note = note.replace(/\{SCORE\}/g, scoreText || '');
  note = note.replace(/ {2,}/g, ' ').trim();
  return note;
}

/* ------ Oznake i boje ocjena ------ */
var GRADE_LABELS = {
  5: 'Odličan (5)', 4: 'Vrlo dobar (4)', 3: 'Dobar (3)',
  2: 'Dovoljan (2)', 1: 'Nedovoljan (1)', 0: 'Bez ocjene'
};
var GRADE_COLORS = {
  5: '#22A06B', 4: '#2F7DF6', 3: '#8B5CF6',
  2: '#E89A0C', 1: '#E5484D', 0: '#8E8E93'
};

/* ============================================================
   Event listeneri
   ============================================================ */

/* -- Vrsta vrednovanja -- */
byId('typePills').addEventListener('click', function(e) {
  var btn = e.target.closest('.type-btn');
  if (!btn) return;
  var all = byId('typePills').querySelectorAll('.type-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  selectedType = btn.getAttribute('data-value');
  byId('pisanaSection').style.display = (selectedType === 'pisana') ? '' : 'none';
});

/* -- Redni broj pisane -- */
byId('pisanaNumControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.num-btn');
  if (!btn) return;
  var all = byId('pisanaNumControl').querySelectorAll('.num-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  selectedPisanaNum = parseInt(btn.getAttribute('data-value'), 10);
});

/* -- Ocjena -- */
byId('gradeControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.grade-btn');
  if (!btn) return;
  var all = byId('gradeControl').querySelectorAll('.grade-btn');
  for (var i = 0; i < all.length; i++) {
    all[i].classList.remove('active');
    all[i].style.background = '';
    all[i].style.color = '';
    all[i].style.borderColor = '';
  }
  btn.classList.add('active');
  btn.style.background  = btn.getAttribute('data-color');
  btn.style.color       = '#fff';
  btn.style.borderColor = btn.getAttribute('data-color');
  selectedGrade = parseInt(btn.getAttribute('data-value'), 10);
});

/* -- Bodovi → prijedlog ocjene (ljestvica iz strukovnog kurikula) -- */
function ocjenaIzBodova(bod, max) {
  bod = parseFloat(String(bod).replace(',', '.'));
  max = parseFloat(String(max).replace(',', '.'));
  if (isNaN(bod) || isNaN(max) || max <= 0 || bod < 0) return null;
  var p = bod / max * 100;
  return p >= 90 ? 5 : p >= 77 ? 4 : p >= 63 ? 3 : p >= 50 ? 2 : 1;
}

function postaviOcjenu(g) {
  var btn = byId('gradeControl').querySelector('.grade-btn[data-value="' + g + '"]');
  if (btn && !btn.classList.contains('active')) btn.click();
}

['scoreGot', 'scoreMax'].forEach(function(id) {
  byId(id).addEventListener('input', function() {
    if (typeof workMode !== 'undefined' && workMode === 'razred') {
      if (id === 'scoreMax' && typeof razredPreracunajBodove === 'function') razredPreracunajBodove();
      return;
    }
    var g = ocjenaIzBodova(byId('scoreGot').value, byId('scoreMax').value);
    if (g) postaviOcjenu(g);
  });
});

/* -- Spol -- */
byId('genderControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.seg-btn');
  if (!btn) return;
  var all = byId('genderControl').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  selectedGender = btn.getAttribute('data-value');
});

/* ============================================================
   Generiranje
   ============================================================ */
byId('generateBtn').addEventListener('click', function() {
  if (!TEMPLATES) { showToast('Predlošci se još učitavaju…'); return; }
  var topic = byId('topic').value.trim();
  var errEl = byId('topicError');

  /* Ako je odabran SIU, a tema prazna – tema je naziv SIU-a */
  if (!topic && kurOn && kurCurrentSiu()) {
    topic = kurCurrentSiu().naziv;
    byId('topic').value = topic;
    kurAutoTopic = topic;
  }

  if (!topic) {
    errEl.style.display = 'block';
    byId('topic').focus();
    return;
  }
  errEl.style.display = 'none';

  if (workMode === 'razred') { generateRazred(topic); return; }

  /* Bodovi – samo za pisanu */
  var scoreText = '';
  if (selectedType === 'pisana') {
    var got = byId('scoreGot').value.trim();
    var max = byId('scoreMax').value.trim();
    if (got !== '') {
      scoreText = max !== ''
        ? '\nBodovi: ' + got + '/' + max
        : '\nBodovi: ' + got;
    }
  }

  var templates = TEMPLATES[selectedType][selectedGrade] || TEMPLATES[selectedType][0];

  /* Generiraj i dedupliciraj */
  var seen = {};
  var notes = [];
  var ishodiTxt = kurOn ? ishodiNoteText() : '';
  for (var i = 0; i < templates.length; i++) {
    var note = buildNote(templates[i], selectedGender, topic, scoreText, selectedPisanaNum) + ishodiTxt;
    if (!seen[note]) { seen[note] = true; notes.push(note); }
  }

  renderNotes(notes);
  otvoriBiljeske();
});

/* ============================================================
   Ploča s bilješkama (klizi s desne strane)
   ============================================================ */
function otvoriBiljeske() {
  var n = byId('noteCards').children.length;
  byId('resultsSection').style.display = '';
  byId('notesBackdrop').style.display = '';
  byId('showNotesCount').textContent = n ? '(' + n + ')' : '';
  byId('showNotesBtn').style.display = n ? '' : 'none';
  byId('resultsSection').scrollTop = 0;
}
function zatvoriBiljeske() {
  byId('resultsSection').style.display = 'none';
  byId('notesBackdrop').style.display = 'none';
}
function skriBiljeske() {           /* nova postavka: stare bilješke više ne vrijede */
  zatvoriBiljeske();
  byId('showNotesBtn').style.display = 'none';
}
byId('closeNotesBtn').addEventListener('click', zatvoriBiljeske);
byId('notesBackdrop').addEventListener('click', zatvoriBiljeske);
byId('showNotesBtn').addEventListener('click', otvoriBiljeske);
document.addEventListener('keydown', function(e) {
  if (e.key === 'Escape' && byId('resultsSection').style.display !== 'none') zatvoriBiljeske();
});

/* ============================================================
   Prikaz kartica
   ============================================================ */
function renderNotes(notes) {
  var container = byId('noteCards');
  container.innerHTML = '';
  byId('emptyState').style.display = 'none';
  var tracked = notes.length > 0 && typeof notes[0] === 'object' && notes[0].title;
  byId('noteCards').classList.toggle('razred-notes', !!tracked);
  byId('copyProgress').textContent = '';
  byId('copyProgress').style.display = tracked ? '' : 'none';

  for (var i = 0; i < notes.length; i++) {
    (function(item, idx) {
      if (typeof item === 'string') item = { text: item, grade: selectedGrade };
      var color = GRADE_COLORS[item.grade];
      var label = GRADE_LABELS[item.grade];
      var card = document.createElement('div');
      card.className = 'note-card';

      var hdr = document.createElement('div');
      hdr.className = 'note-header';
      var badge = document.createElement('span');
      badge.className = item.title ? 'note-student' : 'note-badge';
      badge.textContent = item.title || ('Prijedlog ' + (idx + 1));
      hdr.appendChild(badge);
      hdr.insertAdjacentHTML('beforeend',
        '<span class="note-grade-chip" style="--c:' + color + ';background:' + color + '">' + label + '</span>');

      var body = document.createElement('div');
      body.className = 'note-text';
      body.setAttribute('contenteditable', 'true');
      body.setAttribute('spellcheck', 'false');
      body.textContent = item.text;          /* čuva \n kao whitespace:pre-line */

      var footer = document.createElement('div');
      footer.className = 'note-footer';
      var count = document.createElement('span');
      count.className = 'note-count';
      function upd() { var n = body.innerText.trim().length; count.textContent = n + ' ' + znakova(n); }
      upd();
      body.addEventListener('input', upd);

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn-copy';
      copyBtn.innerHTML = COPY_ICON + (tracked ? ' Kopiraj i dalje' : ' Kopiraj');
      copyBtn.addEventListener('click', function() {
        doCopy(body.innerText.trim(), copyBtn, tracked ? function() { markCopied(card); } : null);
      });

      footer.appendChild(count);
      footer.appendChild(copyBtn);
      card.appendChild(hdr);
      card.appendChild(body);
      card.appendChild(footer);
      container.appendChild(card);
    })(notes[i], i);
  }
  if (tracked) updateCopyProgress();
}

/* Hrvatski množinski oblik: 1, 21 znak · 2–4, 22 znaka · 5–20, 25 znakova */
function znakova(n) {
  var d = n % 10, s = n % 100;
  if (d === 1 && s !== 11) return 'znak';
  if (d >= 2 && d <= 4 && (s < 12 || s > 14)) return 'znaka';
  return 'znakova';
}

var COPY_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
  '<rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/>' +
  '<path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" stroke-width="2"/>' +
  '</svg>';
var CHECK_ICON =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
  '<polyline points="20 6 9 17 4 12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';

function updateCopyProgress() {
  var all = byId('noteCards').querySelectorAll('.note-card');
  var done = byId('noteCards').querySelectorAll('.note-card.copied');
  byId('copyProgress').textContent = 'Kopirano ' + done.length + ' / ' + all.length;
  byId('copyProgress').classList.toggle('done', all.length > 0 && done.length === all.length);
}

/* „Kopiraj i dalje”: označi karticu i prijeđi na sljedeću nekopiranu */
function markCopied(card) {
  card.classList.add('copied');
  updateCopyProgress();
  var next = card.nextElementSibling;
  while (next && next.classList.contains('copied')) next = next.nextElementSibling;
  if (!next) {
    var first = byId('noteCards').querySelector('.note-card:not(.copied)');
    next = first;
  }
  if (next) {
    next.scrollIntoView({ behavior: 'smooth', block: 'center' });
    var b = next.querySelector('.btn-copy');
    if (b) setTimeout(function() { b.focus({ preventScroll: true }); }, 300);
  } else {
    showToast('Sve bilješke su kopirane.');
  }
}

/* ============================================================
   Kopiranje u clipboard
   ============================================================ */
function doCopy(text, btn, after) {
  var label = btn.innerHTML;
  function onOk() {
    btn.classList.add('copied');
    btn.innerHTML = CHECK_ICON + ' Kopirano';
    showToast('Kopirano u međuspremnik.');
    if (after) after();
    setTimeout(function() {
      btn.classList.remove('copied');
      btn.innerHTML = label;
    }, 2500);
  }

  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onOk, function() { fallback(text, onOk); });
  } else {
    fallback(text, onOk);
  }
}

function fallback(text, cb) {
  var ta = document.createElement('textarea');
  ta.value = text;
  ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px';
  document.body.appendChild(ta);
  ta.focus(); ta.select();
  try { document.execCommand('copy'); cb(); } catch(e) {}
  document.body.removeChild(ta);
}

/* ============================================================
   Toast
   ============================================================ */
function showToast(msg) {
  var t = byId('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(function() { t.classList.remove('show'); }, 2200);
}

/* ============================================================
   Modal
   ============================================================ */
byId('infoBtn').addEventListener('click', function() {
  byId('modal').style.display = 'flex';
  document.body.style.overflow = 'hidden';
});
function closeModal() {
  byId('modal').style.display = 'none';
  document.body.style.overflow = '';
}
byId('closeModal').addEventListener('click', closeModal);
byId('modalBackdrop').addEventListener('click', closeModal);

