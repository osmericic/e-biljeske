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
    document.documentElement.classList.toggle('svijetla', sv);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', sv ? '#F3F5F8' : '#0A0B0E');
    var gumbi = document.querySelectorAll('[data-tema]');
    for (var i = 0; i < gumbi.length; i++) {
      gumbi[i].classList.toggle('active', gumbi[i].getAttribute('data-tema') === iz);
    }
  }
  window.temaPostavi = function(iz) {
    try { localStorage.setItem(KLJUC, iz); } catch (e) {}
    primijeni();
  };

  primijeni();
  document.addEventListener('DOMContentLoaded', function() {
    primijeni();
    document.addEventListener('click', function(e) {
      var b = e.target.closest && e.target.closest('[data-tema]');
      if (b) window.temaPostavi(b.getAttribute('data-tema'));
    });
  });
  setInterval(primijeni, 60000);        /* u 7:00 i 19:00 tema se sama promijeni */
  window.addEventListener('storage', function(e) { if (e.key === KLJUC) primijeni(); });
})();
