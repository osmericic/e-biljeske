/* Zamjena za Supabase u testovima: podaci u localStorage, pravila pristupa kao u supabase/*.sql */
(function(){
  var DANAS = new Date().toISOString().slice(0, 10);
  var users = JSON.parse(localStorage.getItem('MOCKUSERS') || 'null') ||
    { 'admin@x': {id:'u-admin', pw:'a'}, 'ana@x': {id:'u-ana', pw:'b'} };
  var db = JSON.parse(localStorage.getItem('MOCKDB') || 'null') || {
    skole: [{id:'s-tssb', naziv:'Tehnička škola Slavonski Brod', mjesto:'Slavonski Brod', kod:'TSSB-TEST', licenca_do:null, aktivna:true}],
    profiles: [{id:'u-admin', email:'admin@x', ime:'Slaven O.', is_admin:true, is_superadmin:true, aktivan:true, skola_id:'s-tssb'},
               {id:'u-ana', email:'ana@x', ime:null, is_admin:false, is_superadmin:false, aktivan:true, skola_id:'s-tssb'}],
    razredi: [], ucenici: [], nastavnik_razred: []
  };
  function save(){ localStorage.setItem('MOCKDB', JSON.stringify(db)); localStorage.setItem('MOCKUSERS', JSON.stringify(users)); }
  function uid(){ var s = JSON.parse(localStorage.getItem('MOCKSESS')||'null'); return s && s.user.id; }
  function me(){ return db.profiles.filter(function(p){return p.id===uid();})[0] || {}; }
  function skola(id){ return db.skole.filter(function(s){return s.id===id;})[0]; }
  function licOk(id){ var s = skola(id); return !!(s && s.aktivna && (!s.licenca_do || s.licenca_do >= DANAS)); }
  function sup(){ var p = me(); return !!(p.is_superadmin && p.aktivan); }
  function adminSkole(sid){ var p = me(); return sup() || !!(p.is_admin && p.aktivan && p.skola_id===sid && licOk(sid)); }
  function razSkola(rid){ var r = db.razredi.filter(function(x){return x.id===rid;})[0]; return r && r.skola_id; }
  function has(rid){ var p = me(), s = razSkola(rid);
    return p.aktivan && p.skola_id===s && licOk(s) && db.nastavnik_razred.some(function(d){return d.nastavnik_id===uid() && d.razred_id===rid;}); }
  function rowSkola(t,row){
    if (t==='skole') return row.id;
    if (t==='profiles' || t==='razredi') return row.skola_id;
    return razSkola(row.razred_id);
  }
  function visible(t,row){
    if (sup()) return true;
    if (t==='skole') return row.id===me().skola_id;
    if (t==='profiles') return row.id===uid() || (row.skola_id && adminSkole(row.skola_id));
    if (adminSkole(rowSkola(t,row))) return true;
    if (t==='razredi') return has(row.id);
    if (t==='ucenici') return has(row.razred_id);
    if (t==='nastavnik_razred') return row.nastavnik_id===uid();
  }
  function canWrite(t,row){ return t==='skole' ? sup() : adminSkole(rowSkola(t,row)); }
  function noviKod(naziv){
    var pref = (naziv||'').split(/\s+/).map(function(w){return w.charAt(0);}).join('').toUpperCase()
      .replace(/[ČĆ]/g,'C').replace(/Š/g,'S').replace(/Ž/g,'Z').replace(/Đ/g,'D').slice(0,4) || 'SK';
    return pref + '-' + Math.random().toString(36).slice(2,6).toUpperCase();
  }

  function Q(t){ this.t=t; this.f=[]; this.op='select'; this.ord=[]; }
  Q.prototype.select=function(){ if(this.op==='insert') this.ret=true; return this; };
  Q.prototype.eq=function(k,v){ this.f.push([k,v]); return this; };
  Q.prototype.order=function(k){ this.ord.push(k); return this; };
  Q.prototype.maybeSingle=function(){ this.single=true; return this; };
  Q.prototype.insert=function(r){ this.op='insert'; this.rows=[].concat(r); return this; };
  Q.prototype.update=function(r){ this.op='update'; this.patch=r; return this; };
  Q.prototype.delete=function(){ this.op='delete'; return this; };
  var DENY = {data:null,error:{message:'new row violates row-level security policy'}};
  Q.prototype.then=function(res,rej){
    var self=this, t=this.t, out;
    var match=function(row){ return self.f.every(function(f){return row[f[0]]===f[1];}); };
    if (!uid()) out={data:null,error:{message:'permission denied'}};
    else if (this.op==='select'){
      var d=db[t].filter(function(r){return visible(t,r)&&match(r);});
      this.ord.slice().reverse().forEach(function(k){ d.sort(function(a,b){return String(a[k]).localeCompare(String(b[k]),'hr');}); });
      out={data:this.single?(d[0]||null):d,error:null};
    } else if (this.op==='insert'){
      var ins=this.rows.map(function(r){ r=Object.assign({},r);
        if(!r.id && t!=='nastavnik_razred') r.id='id'+Math.random().toString(36).slice(2,8);
        if(t==='razredi' && !r.skola_id) r.skola_id=me().skola_id;
        if(t==='skole'){ if(!r.kod) r.kod=noviKod(r.naziv); if(r.aktivna===undefined) r.aktivna=true; }
        return r; });
      var ok = ins.every(function(r){ return canWrite(t,r) &&
        (t!=='nastavnik_razred' || (db.profiles.filter(function(p){return p.id===r.nastavnik_id;})[0]||{}).skola_id===razSkola(r.razred_id)); });
      if (!ok) out=DENY;
      else { ins.forEach(function(r){ db[t].push(r); }); save(); out={data:ins,error:null}; }
    } else {
      var rows=db[t].filter(function(r){return match(r) && visible(t,r);});
      if (!rows.every(function(r){return canWrite(t,r);})) out=DENY;
      else if (this.op==='update'){
        rows.forEach(function(r){ var p=Object.assign({},self.patch);
          if (t==='profiles' && !sup()) { delete p.is_superadmin; delete p.skola_id; }
          Object.assign(r,p); });
        save(); out={data:null,error:null};
      } else {
        db[t]=db[t].filter(function(r){return rows.indexOf(r)<0;});
        if(t==='razredi'){ var ids=db.razredi.map(function(r){return r.id;}); db.ucenici=db.ucenici.filter(function(u){return ids.indexOf(u.razred_id)>=0;}); }
        save(); out={data:null,error:null};
      }
    }
    return Promise.resolve(out).then(res,rej);
  };

  var RPC = {
    provjeri_kod: function(a){ var k=String(a.p_kod||'').trim().toUpperCase();
      var s=db.skole.filter(function(x){return x.kod===k && licOk(x.id);})[0]; return s ? s.naziv : null; },
    moj_status: function(){ var p=me(), s=skola(p.skola_id)||{};
      return { super: sup(), admin: !!(p.is_admin && p.aktivan), aktivan: p.aktivan, skola_id: s.id||null, skola: s.naziv||null,
               kod: (p.is_admin||p.is_superadmin) ? s.kod : null, licenca_do: s.licenca_do||null, licenca_ok: !!s.id && licOk(s.id) }; },
    skole_pregled: function(){ if(!sup()) return [];
      return db.skole.map(function(s){ return Object.assign({}, s, {
        nastavnika: db.profiles.filter(function(p){return p.skola_id===s.id;}).length,
        razreda: db.razredi.filter(function(r){return r.skola_id===s.id;}).length,
        ucenika: db.ucenici.filter(function(u){return razSkola(u.razred_id)===s.id;}).length }); })
        .sort(function(a,b){return a.naziv.localeCompare(b.naziv,'hr');}); },
    skola_novi_kod: function(a){ if(!sup()) throw new Error('Samo glavni administrator.');
      var s=skola(a.s); s.kod=noviKod(s.naziv); save(); return s.kod; }
  };

  window.supabase={ createClient:function(){ return {
    auth:{
      getSession:function(){ return Promise.resolve({data:{session:JSON.parse(localStorage.getItem('MOCKSESS')||'null')}}); },
      signInWithPassword:function(c){ var u=users[c.email]; if(!u||u.pw!==c.password) return Promise.resolve({error:{message:'Invalid login credentials'}});
        var s={user:{id:u.id,email:c.email}}; localStorage.setItem('MOCKSESS',JSON.stringify(s)); return Promise.resolve({data:{session:s},error:null}); },
      signUp:function(c){
        if (users[c.email]) return Promise.resolve({error:{message:'User already registered'}});
        var m=(c.options&&c.options.data)||{}, k=String(m.kod||'').toUpperCase(), sk=null;
        if (k) { sk=db.skole.filter(function(x){return x.kod===k && licOk(x.id);})[0];
          if (!sk) return Promise.resolve({error:{message:'Database error saving new user'}}); }
        var id='u-'+Math.random().toString(36).slice(2,8);
        users[c.email]={id:id,pw:c.password};
        db.profiles.push({id:id,email:c.email,ime:m.ime||null,is_admin:false,is_superadmin:false,aktivan:true,skola_id:sk?sk.id:null});
        save();
        if (localStorage.getItem('MOCKCONFIRM')) return Promise.resolve({data:{session:null,user:{id:id}},error:null});
        var s={user:{id:id,email:c.email}}; localStorage.setItem('MOCKSESS',JSON.stringify(s));
        return Promise.resolve({data:{session:s,user:s.user},error:null}); },
      signOut:function(){ localStorage.removeItem('MOCKSESS'); return Promise.resolve({}); },
      updateUser:function(){ return Promise.resolve({data:{},error:null}); }
    },
    from:function(t){ return new Q(t); },
    rpc:function(fn,args){
      if (fn!=='provjeri_kod' && !uid()) return Promise.resolve({data:null,error:{message:'permission denied'}});
      try { return Promise.resolve({data:RPC[fn](args||{}),error:null}); }
      catch(e){ return Promise.resolve({data:null,error:{message:e.message}}); }
    }
  };}};
})();
