/* ============================================================
   e-bilješke – pristup bazi (razredi, učenici, nastavnici)
   ============================================================ */
var DB = (function() {
  var sb = null;
  try {
    if (window.supabase && typeof SUPABASE_ANON_KEY === 'string' && SUPABASE_ANON_KEY.indexOf('ZALIJEPI') < 0) {
      sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    }
  } catch (e) { sb = null; }

  function need() {
    if (!sb) throw new Error('Baza nije podešena (config.js).');
    return sb;
  }
  function unwrap(res) {
    if (res.error) {
      var m = res.error.message || 'Greška baze.';
      if (/row-level security|permission denied/i.test(m)) {
        m = 'Nemaš ovlasti za ovu radnju. Provjeri jesi li prijavljen kao administrator ' +
            '(prijava vrijedi za cijeli preglednik – i za aplikaciju i za postavke).';
      }
      throw new Error(m);
    }
    return res.data;
  }

  return {
    ready: function() { return !!sb; },

    /* --- prijava --- */
    session: function() {
      if (!sb) return Promise.resolve(null);
      return sb.auth.getSession().then(function(r) { return r.data && r.data.session; });
    },
    signIn: function(email, password) {
      return need().auth.signInWithPassword({ email: email, password: password }).then(function(r) {
        if (r.error) throw new Error(r.error.message === 'Invalid login credentials'
          ? 'Pogrešan e-mail ili lozinka.' : r.error.message);
        return r.data.session;
      });
    },
    signOut: function() { return sb ? sb.auth.signOut() : Promise.resolve(); },
    /* Poziva cb(korisnikId ili null) kad se prijava promijeni – i u drugoj kartici istog preglednika */
    onAuthChange: function(cb) {
      if (!sb || !sb.auth.onAuthStateChange) return;
      sb.auth.onAuthStateChange(function(ev, sess) {
        if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || ev === 'USER_UPDATED') cb(sess ? sess.user.id : null);
      });
    },
    changePassword: function(pw) {
      return need().auth.updateUser({ password: pw }).then(unwrap);
    },
    myProfile: function(uid) {
      return need().from('profiles').select('*').eq('id', uid).maybeSingle().then(unwrap);
    },

    /* --- nastavnik --- */
    razredi: function() {
      return need().from('razredi').select('*').order('naziv').then(unwrap);
    },
    ucenici: function(razredId) {
      return need().from('ucenici').select('*').eq('razred_id', razredId)
        .order('prezime').order('ime').then(unwrap);
    },

    /* --- admin --- */
    addRazred: function(r) { return need().from('razredi').insert(r).select().then(unwrap); },
    updateRazred: function(id, r) { return need().from('razredi').update(r).eq('id', id).then(unwrap); },
    deleteRazred: function(id) { return need().from('razredi').delete().eq('id', id).then(unwrap); },
    addUcenici: function(rows) { return need().from('ucenici').insert(rows).select().then(unwrap); },
    updateUcenik: function(id, u) { return need().from('ucenici').update(u).eq('id', id).then(unwrap); },
    deleteUcenik: function(id) { return need().from('ucenici').delete().eq('id', id).then(unwrap); },
    profiles: function() { return need().from('profiles').select('*').order('email').then(unwrap); },
    updateProfile: function(id, p) { return need().from('profiles').update(p).eq('id', id).then(unwrap); },
    dodjele: function() { return need().from('nastavnik_razred').select('*').then(unwrap); },
    dodijeli: function(nid, rid) {
      return need().from('nastavnik_razred').insert({ nastavnik_id: nid, razred_id: rid }).then(unwrap);
    },
    oduzmi: function(nid, rid) {
      return need().from('nastavnik_razred').delete().eq('nastavnik_id', nid).eq('razred_id', rid).then(unwrap);
    }
  };
})();

/* Spol iz imena: hrvatska imena na -a su uglavnom ženska, osim ovih */
var MUSKA_NA_A = ['luka','nikola','andrija','ilija','matija','toma','jura','joza','kosta','saša','sasa',
  'jakša','jaksa','sava','noa','ivica','mića','mica','pava','mirza','hamza'];
function pogodiSpol(ime) {
  var i = (ime || '').trim().toLowerCase().split(/[\s-]/)[0];
  if (!i) return 'M';
  return (/a$/.test(i) && MUSKA_NA_A.indexOf(i) < 0) ? 'Z' : 'M';
}
