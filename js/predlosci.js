/* ============================================================
   e-bilješke – predlošci bilješki (učitavaju se iz data/predlosci.json)
   {Muški|Ženski} – rod · {TOPIC} – tema · {NUM} – redni broj pisane · {SCORE} – bodovi
   ============================================================ */
var TEMPLATES = null;

var predlosciUcitani = fetch('data/predlosci.json', { cache: 'no-cache' })
  .then(function(r) { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then(function(d) {
    TEMPLATES = {};
    Object.keys(d.vrste).forEach(function(k) { TEMPLATES[k] = d.vrste[k].predlosci; });
    return TEMPLATES;
  })
  .catch(function() {
    showToast('Predlošci se ne mogu učitati. Osvježi stranicu.');
  });
