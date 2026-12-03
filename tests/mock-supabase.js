(function(){
  var users = { 'admin@x': {id:'u-admin', pw:'a'}, 'ana@x': {id:'u-ana', pw:'b'} };
  var db = JSON.parse(localStorage.getItem('MOCKDB') || 'null') || {
    profiles: [{id:'u-admin', email:'admin@x', ime:'Slaven O.', is_admin:true, aktivan:true},
               {id:'u-ana', email:'ana@x', ime:null, is_admin:false, aktivan:true}],
    razredi: [], ucenici: [], nastavnik_razred: []
  };
  function save(){ localStorage.setItem('MOCKDB', JSON.stringify(db)); }
  function uid(){ var s = JSON.parse(localStorage.getItem('MOCKSESS')||'null'); return s && s.user.id; }
  function isAdmin(){ return db.profiles.some(function(p){return p.id===uid() && p.is_admin;}); }
  function has(r){ return db.nastavnik_razred.some(function(d){return d.nastavnik_id===uid() && d.razred_id===r;}); }
  function visible(t,row){
    if (isAdmin()) return true;
    if (t==='profiles') return row.id===uid();
    if (t==='razredi') return has(row.id);
    if (t==='ucenici') return has(row.razred_id);
    if (t==='nastavnik_razred') return row.nastavnik_id===uid();
  }
  function Q(t){ this.t=t; this.f=[]; this.op='select'; this.ord=[]; }
  Q.prototype.select=function(){ if(this.op==='insert') this.ret=true; return this; };
  Q.prototype.eq=function(k,v){ this.f.push([k,v]); return this; };
  Q.prototype.order=function(k){ this.ord.push(k); return this; };
  Q.prototype.maybeSingle=function(){ this.single=true; return this; };
  Q.prototype.insert=function(r){ this.op='insert'; this.rows=[].concat(r); return this; };
  Q.prototype.update=function(r){ this.op='update'; this.patch=r; return this; };
  Q.prototype.delete=function(){ this.op='delete'; return this; };
  Q.prototype.then=function(res,rej){
    var self=this, t=this.t, out;
    var match=function(row){ return self.f.every(function(f){return row[f[0]]===f[1];}); };
    if (!uid()) out={data:null,error:{message:'permission denied'}};
    else if (this.op==='select'){
      var d=db[t].filter(function(r){return visible(t,r)&&match(r);});
      this.ord.slice().reverse().forEach(function(k){ d.sort(function(a,b){return String(a[k]).localeCompare(String(b[k]),'hr');}); });
      out={data:this.single?(d[0]||null):d,error:null};
    } else if (!isAdmin()) out={data:null,error:{message:'new row violates row-level security policy'}};
    else if (this.op==='insert'){
      var ins=this.rows.map(function(r){ r=Object.assign({},r); if(!r.id && t!=='nastavnik_razred') r.id='id'+Math.random().toString(36).slice(2,8); db[t].push(r); return r;});
      save(); out={data:ins,error:null};
    } else if (this.op==='update'){
      db[t].forEach(function(r){ if(match(r)) Object.assign(r,self.patch);}); save(); out={data:null,error:null};
    } else {
      db[t]=db[t].filter(function(r){return !match(r);});
      if(t==='razredi'){ var ids=db.razredi.map(function(r){return r.id;}); db.ucenici=db.ucenici.filter(function(u){return ids.indexOf(u.razred_id)>=0;}); }
      save(); out={data:null,error:null};
    }
    return Promise.resolve(out).then(res,rej);
  };
  window.supabase={ createClient:function(){ return {
    auth:{
      getSession:function(){ return Promise.resolve({data:{session:JSON.parse(localStorage.getItem('MOCKSESS')||'null')}}); },
      signInWithPassword:function(c){ var u=users[c.email]; if(!u||u.pw!==c.password) return Promise.resolve({error:{message:'Invalid login credentials'}});
        var s={user:{id:u.id,email:c.email}}; localStorage.setItem('MOCKSESS',JSON.stringify(s)); return Promise.resolve({data:{session:s},error:null}); },
      signOut:function(){ localStorage.removeItem('MOCKSESS'); return Promise.resolve({}); },
      updateUser:function(){ return Promise.resolve({data:{},error:null}); }
    },
    from:function(t){ return new Q(t); }
  };}};
})();
