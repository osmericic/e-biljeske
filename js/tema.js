/* ============================================================
   Tema: automatski (svijetla danju, tamna navečer), svijetla ili tamna.
   Učitava se u <head> da stranica ne bljesne pogrešnom bojom.
   ============================================================ */
(function() {
  var KLJUC = 'ebilje_tema';
  var DAN_OD = 7, NOC_OD = 19;          /* svijetla 7:00–18:59, tamna 19:00–6:59 */

  function izbor() {
    try { return localStorage.getItem(KLJUC) || 'auto'; } catch (e) { return 'auto'; }
  }
  function svijetlaSad(iz) {
    if (iz === 'svijetla') return true;
    if (iz === 'tamna') return false;
    var h = new Date().getHours();
    return h >= DAN_OD && h < NOC_OD;
  }
  function primijeni() {
    var iz = izbor(), sv = svijetlaSad(iz);
    document.documentElement.classList.toggle('tamna', !sv);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', sv ? '#14325A' : '#0B1626');
    var gumbi = document.querySelectorAll('[data-tema]');
    for (var i = 0; i < gumbi.length; i++) {
      gumbi[i].classList.toggle('active', gumbi[i].getAttribute('data-tema') === iz);
    }
  }
  window.temaPostavi = function(iz) {
    try { localStorage.setItem(KLJUC, iz); } catch (e) {}
    primijeni();
  };

  /* Božićno razdoblje: od 1. prosinca do Sveta tri kralja (6. siječnja) */
  var d = new Date(), bozic = d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
  if (/[?&]bozic=(1|0)/.test(location.search)) bozic = /bozic=1/.test(location.search);
  document.documentElement.classList.toggle('bozic', bozic);

  function snijeg() {
    if (!bozic) return;
    var nebo = document.querySelector('.gate-sky');
    if (!nebo || nebo.querySelector('.pahulja')) return;
    for (var i = 0; i < 46; i++) {
      var p = document.createElement('i');
      var vel = 3 + Math.random() * 6;
      p.className = 'pahulja';
      p.style.left = (Math.random() * 100) + '%';
      p.style.width = p.style.height = vel.toFixed(1) + 'px';
      p.style.opacity = (0.45 + Math.random() * 0.5).toFixed(2);
      p.style.animationDuration = (9 + Math.random() * 14).toFixed(1) + 's, ' + (3 + Math.random() * 4).toFixed(1) + 's';
      p.style.animationDelay = (-Math.random() * 20).toFixed(1) + 's, ' + (-Math.random() * 5).toFixed(1) + 's';
      nebo.appendChild(p);
    }
  }

  primijeni();
  document.addEventListener('DOMContentLoaded', function() {
    primijeni();
    snijeg();
    document.addEventListener('click', function(e) {
      var b = e.target.closest && e.target.closest('[data-tema]');
      if (b) window.temaPostavi(b.getAttribute('data-tema'));
    });
  });
  setInterval(primijeni, 60000);        /* u 7:00 i 19:00 tema se sama promijeni */
  window.addEventListener('storage', function(e) { if (e.key === KLJUC) primijeni(); });
})();
