/* ============================================================
   e-bilješke – pristup samo uz prijavu (e-mail i lozinka)
   Nastavnik se registrira sam, pozivnim kodom svoje škole.
   Bez aktivne licence škole (osim glavnog admina) nema pristupa.
   ============================================================ */
var currentSkolaId = null;
var currentStatus = null;

(function() {
  var registracija = false;

  function gate(show, msg, info) {
    byId('authGate').style.display = show ? 'flex' : 'none';
    document.body.style.overflow = show ? 'hidden' : '';
    var err = byId('gateError');
    err.textContent = msg || '';
    err.style.display = msg ? 'block' : 'none';
    err.classList.toggle('info', !!info);
    if (show && !msg) setTimeout(function() { byId(registracija ? 'gateKod' : 'gateEmail').focus(); }, 50);
  }

  function datum(d) {
    if (!d) return '';
    var p = String(d).split('-');
    return p.length === 3 ? (+p[2]) + '. ' + (+p[1]) + '. ' + p[0] + '.' : d;
  }

  /* Prijava ↔ registracija */
  function postaviNacin(reg) {
    registracija = reg;
    byId('gateReg').style.display = reg ? '' : 'none';
    byId('gateForgot').style.display = reg ? 'none' : '';
    byId('gateTitle').textContent = reg ? 'Registracija u e-bilješke' : 'Prijava u e-bilješke';
    byId('gateSub').textContent = reg ? 'Pozivni kod dobivaš od administratora svoje škole' : 'Bilješke za e-Dnevnik u strukovnim školama';
    byId('gateSwitchTxt').textContent = reg ? 'Već imaš račun?' : 'Nemaš račun?';
    byId('gateSwitch').textContent = reg ? 'Prijavi se' : 'Registriraj se kodom škole';
    byId('gateBtn').querySelector('.gb-tekst').textContent = reg ? 'Registriraj se' : 'Prijavi se';
    byId('gatePass').placeholder = reg ? 'Lozinka (barem 6 znakova)' : 'Lozinka';
    ['gateEmail', 'gatePass'].forEach(function(id) { byId(id).removeAttribute('readonly'); });
    gate(true);
  }
  byId('gateSwitch').addEventListener('click', function() { postaviNacin(!registracija); });

  /* Provjera koda dok se upisuje: prikaže naziv škole */
  var kodTimer = null, kodSkola = null;
  byId('gateKod').addEventListener('input', function() {
    var k = this.value.trim().toUpperCase(), info = byId('gateKodInfo');
    kodSkola = null;
    info.className = 'gate-kod-info';
    info.textContent = '';
    clearTimeout(kodTimer);
    if (k.length < 6) return;
    kodTimer = setTimeout(function() {
      DB.provjeriKod(k).then(function(naziv) {
        if (byId('gateKod').value.trim().toUpperCase() !== k) return;
        kodSkola = naziv || null;
        info.className = 'gate-kod-info ' + (naziv ? 'ok' : 'los');
        info.textContent = naziv ? '✓ ' + naziv : 'Kod nije ispravan ili je licenca škole istekla.';
      }).catch(function() {});
    }, 350);
  });

  function prikaziKorisnika(p, email) {
    var ime = (p && p.ime) || email || '';
    byId('navUser').textContent = ime;
    var av = byId('navAvatar');
    if (av) av.textContent = ime.split(/[\s.@]+/).filter(Boolean).slice(0, 2).map(function(w) { return w.charAt(0).toUpperCase(); }).join('');
    var em = byId('navEmail');
    if (em) em.textContent = email || '';
    byId('navUserBox').style.display = '';
    var st = currentStatus || {};
    byId('adminLink').style.display = (st.admin || st.super) ? '' : 'none';
    var ss = byId('sideSkola');
    if (ss && st.skola) ss.textContent = st.skola;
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
        return DB.status().then(function(st) {
          st = st || {};
          if (!st.super && !st.skola_id) {
            return DB.signOut().then(function() {
              gate(true, 'Račun nije povezan ni s jednom školom. Javi se administratoru svoje škole.');
            });
          }
          if (!st.super && !st.licenca_ok) {
            return DB.signOut().then(function() {
              gate(true, 'Licenca škole ' + (st.skola || '') +
                (st.licenca_do ? ' istekla je ' + datum(st.licenca_do) : ' nije aktivna') +
                '. Javi se administratoru škole ili na slaven.osmericic@gmail.com.');
            });
          }
          currentStatus = st;
          currentSkolaId = st.skola_id || null;
          currentProfile = p;
          prikaziKorisnika(p, sess.user.email);
          if (typeof renderSideRazredi === 'function') DB.razredi(currentSkolaId).then(renderSideRazredi).catch(function() {});
          gate(false);
        });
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
    var kod = byId('gateKod').value.trim().toUpperCase(), ime = byId('gateIme').value.trim();
    if (registracija) {
      if (!kod) { gate(true, 'Upiši pozivni kod škole.'); return; }
      if (!ime) { gate(true, 'Upiši svoje ime i prezime.'); return; }
    }
    if (!email || !pass) { gate(true, 'Upiši e-mail i lozinku.'); return; }
    if (registracija && pass.length < 6) { gate(true, 'Lozinka mora imati barem 6 znakova.'); return; }
    var btn = byId('gateBtn'), tekst = btn.querySelector('.gb-tekst');
    btn.disabled = true; btn.classList.add('ucitava'); tekst.textContent = registracija ? 'Registracija…' : 'Prijava…';
    authBusy = true;
    var korak = registracija
      ? DB.provjeriKod(kod).then(function(naziv) {
          if (!naziv) throw new Error('Pozivni kod škole nije ispravan ili je licenca istekla.');
          return DB.signUp(email, pass, ime, kod);
        }).then(function(sess) {
          if (!sess) {
            postaviNacin(false);
            byId('gateEmail').value = email;
            gate(true, 'Račun je napravljen. Otvori e-mail koji smo ti poslali, potvrdi adresu i zatim se prijavi.', true);
            return 'potvrda';
          }
        })
      : DB.signIn(email, pass);
    korak
      .then(function(r) {
        if (r === 'potvrda') return;
        byId('gatePass').value = '';
        return provjeri().then(function() { if (workMode === 'razred') razredInit(); });
      })
      .catch(function(e) { gate(true, e.message); })
      .then(function() { btn.disabled = false; btn.classList.remove('ucitava'); tekst.textContent = registracija ? 'Registriraj se' : 'Prijavi se'; authBusy = false; });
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
