/* ============================================================
   e-bilješke – pristup samo uz prijavu (e-mail i lozinka)
   Korisnike dodaje administrator u Supabaseu; isključen račun nema pristup.
   ============================================================ */
(function() {
  function gate(show, msg) {
    byId('authGate').style.display = show ? 'flex' : 'none';
    document.body.style.overflow = show ? 'hidden' : '';
    var err = byId('gateError');
    err.textContent = msg || '';
    err.style.display = msg ? 'block' : 'none';
    if (show) setTimeout(function() { byId('gateEmail').focus(); }, 50);
  }

  function prikaziKorisnika(p, email) {
    var ime = (p && p.ime) || email || '';
    byId('navUser').textContent = ime;
    var av = byId('navAvatar');
    if (av) av.textContent = ime.split(/[\s.@]+/).filter(Boolean).slice(0, 2).map(function(w) { return w.charAt(0).toUpperCase(); }).join('');
    var em = byId('navEmail');
    if (em) em.textContent = email || '';
    byId('navUserBox').style.display = '';
    byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
  }

  function provjeri() {
    if (!DB.ready()) { gate(true, 'Aplikacija nije podešena (config.js).'); return Promise.resolve(); }
    return DB.session().then(function(sess) {
      if (!sess) { byId('navUserBox').style.display = 'none'; gate(true); return; }
      return DB.myProfile(sess.user.id).then(function(p) {
        if (!p || p.aktivan === false) {
          return DB.signOut().then(function() {
            gate(true, 'Korisnički račun nije aktivan. Javi se administratoru.');
          });
        }
        currentProfile = p;
        prikaziKorisnika(p, sess.user.email);
        if (typeof renderSideRazredi === 'function') DB.razredi().then(renderSideRazredi).catch(function() {});
        gate(false);
      });
    }).catch(function(e) { gate(true, e.message); });
  }

  /* Lokalni podaci o razredima brišu se pri odjavi (zajednička računala) */
  function obrisiLokalno() {
    try {
      Object.keys(localStorage).forEach(function(k) {
        if (/^ebilje_(rs_|razred$|token$|device$)/.test(k)) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  byId('gateBtn').addEventListener('click', function() {
    var email = byId('gateEmail').value.trim(), pass = byId('gatePass').value;
    if (!email || !pass) { gate(true, 'Upiši e-mail i lozinku.'); return; }
    var btn = byId('gateBtn');
    btn.disabled = true; btn.classList.add('ucitava'); btn.querySelector('.gb-tekst').textContent = 'Prijava…';
    authBusy = true;
    DB.signIn(email, pass)
      .then(function() { byId('gatePass').value = ''; return provjeri(); })
      .then(function() { if (workMode === 'razred') razredInit(); })
      .catch(function(e) { gate(true, e.message); })
      .then(function() { btn.disabled = false; btn.classList.remove('ucitava'); btn.querySelector('.gb-tekst').textContent = 'Prijavi se'; authBusy = false; });
  });
  /* Chrome ne smije sam upisati spremljene podatke: polja su zaključana dok ih korisnik
     ne klikne ili ne počne tipkati, a sve što preglednik ipak upiše briše se */
  var tipkano = false;
  ['gateEmail', 'gatePass'].forEach(function(id) {
    var el = byId(id);
    function otkljucaj() { tipkano = true; el.removeAttribute('readonly'); }
    el.addEventListener('pointerdown', otkljucaj);
    el.addEventListener('keydown', otkljucaj);
  });
  function ocisti() {
    if (tipkano) return;
    byId('gateEmail').value = ''; byId('gatePass').value = '';
  }
  [150, 600, 1500].forEach(function(t) { setTimeout(ocisti, t); });

  byId('gateEmail').addEventListener('keydown', function(e) { if (e.key === 'Enter') { e.preventDefault(); byId('gatePass').focus(); } });
  byId('gateEye').addEventListener('click', function() {
    var p = byId('gatePass'), on = p.type === 'password';
    p.type = on ? 'text' : 'password';
    this.classList.toggle('on', on);
    this.title = on ? 'Sakrij lozinku' : 'Prikaži lozinku';
    p.focus();
  });

  /* Odjava s animacijom: krug se iscrta, pojavi se kvačica i pozdrav */
  byId('navLogout').addEventListener('click', function() {
    if (authBusy) return;
    authBusy = true;
    var anim = byId('odjavaAnim');
    anim.style.display = '';
    document.body.classList.add('odjava-u-tijeku');
    var cekaj = new Promise(function(res) { setTimeout(res, 1100); });
    var odjava = DB.signOut().catch(function() {});
    Promise.all([odjava, cekaj]).then(function() {
      obrisiLokalno();
      anim.classList.add('gotovo');
      byId('oaNaslov').textContent = 'Doviđenja!';
      byId('oaTekst').textContent = 'Uspješno si odjavljen.';
      setTimeout(function() { location.reload(); }, 900);
    });
  });

  /* Odjava ili isključen račun u drugoj kartici */
  DB.onAuthChange(function(uid) { if (!uid && !authBusy) { obrisiLokalno(); location.reload(); } });

  /* stari aktivacijski ključ više se ne koristi */
  try { localStorage.removeItem('ebilje_token'); } catch (e) {}

  var td = byId('tbDate'), tdan = byId('tbDan');
  if (td) {
    var d = new Date();
    var dan = d.toLocaleDateString('hr-HR', { weekday: 'long' });
    if (tdan) tdan.textContent = dan.charAt(0).toUpperCase() + dan.slice(1) + ',';
    td.textContent = d.toLocaleDateString('hr-HR', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  provjeri();
})();
