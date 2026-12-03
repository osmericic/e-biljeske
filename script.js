/* ============================================================
   e-bilješke – generator bilješki za e-dnevnik
   ============================================================ */

/* ============================================================
   Licenciranje
   ============================================================ */
var FUNCTION_URL = 'https://mlvyddoovkgnuophxhnc.supabase.co/functions/v1/validate-license';

function getDeviceId() {
  var id = localStorage.getItem('ebilje_device');
  if (!id) {
    id = 'D' + Date.now().toString(36).toUpperCase() +
         Math.random().toString(36).substr(2, 8).toUpperCase();
    localStorage.setItem('ebilje_device', id);
  }
  return id;
}

function getToken() {
  try {
    var raw = localStorage.getItem('ebilje_token');
    if (!raw) return null;
    var t = JSON.parse(raw);
    if (!t.expires_at || new Date(t.expires_at) < new Date()) {
      localStorage.removeItem('ebilje_token');
      return null;
    }
    return t;
  } catch(e) { return null; }
}

function saveToken(expires_at) {
  localStorage.setItem('ebilje_token', JSON.stringify({ expires_at: expires_at }));
}

/* Provjeri licencu pri pokretanju */
(function checkLicense() {
  if (getToken()) return;
  byId('activationOverlay').style.display = 'flex';
  document.body.style.overflow = 'hidden';
})();

/* Aktivacija */
byId('activateBtn').addEventListener('click', function() {
  var code   = byId('activateCode').value.trim().toUpperCase();
  var errEl  = byId('activateError');
  var btn    = byId('activateBtn');

  errEl.style.display = 'none';
  if (!code) {
    errEl.textContent = 'Unesite aktivacijski kod.';
    errEl.style.display = 'block';
    return;
  }

  btn.disabled    = true;
  btn.textContent = 'Provjera…';

  fetch(FUNCTION_URL, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ code: code, device_id: getDeviceId() })
  })
  .then(function(r) { return r.json(); })
  .then(function(data) {
    if (data.valid) {
      saveToken(data.expires_at);
      byId('activationOverlay').style.display = 'none';
      document.body.style.overflow = '';
      showToast('Licenca je aktivirana.');
    } else {
      errEl.textContent    = data.message || 'Nevažeći aktivacijski kod.';
      errEl.style.display  = 'block';
      btn.disabled         = false;
      btn.textContent      = 'Aktiviraj';
    }
  })
  .catch(function() {
    errEl.textContent   = 'Greška veze. Provjeri internet i pokušaj ponovno.';
    errEl.style.display = 'block';
    btn.disabled        = false;
    btn.textContent     = 'Aktiviraj';
  });
});

byId('activateCode').addEventListener('keydown', function(e) {
  if (e.key === 'Enter') byId('activateBtn').click();
});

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

/* ============================================================
   Predlošci bilješki
   {Muški|Ženski}  – rod
   {TOPIC}         – tema
   {NUM}           – redni broj pisane provjere (1–5)
   {SCORE}         – bodovi (\nBodovi: X/Y  ili  prazan string)
   ============================================================ */
var TEMPLATES = {
  pisana: {
    5: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {ostvario|ostvarila} izvrsne rezultate, točno i potpuno odgovarajući na sva pitanja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} izvrsno razumijevanje gradiva, a odgovori su potpuni i točni.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je s lakoćom {riješio|riješila} sve zadatke i pokazuje sigurno vladanje gradivom.{SCORE}"
    ],
    4: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {ostvario|ostvarila} vrlo dobre rezultate i točno {riješio|riješila} većinu zadataka.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je točno {odgovorio|odgovorila} na većinu pitanja i pokazuje dobro razumijevanje gradiva.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} dobro vlada gradivom; daljnjim uvježbavanjem složenijih zadataka može postići odličan rezultat.{SCORE}"
    ],
    3: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {usvojio|usvojila} osnovno gradivo i uspješno rješava temeljne zadatke; sljedeći je korak uvježbavanje složenijih sadržaja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je točno {odgovorio|odgovorila} na osnovna pitanja; preciznijim radom na složenijim zadacima postići će bolji rezultat.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} poznaje temeljne pojmove; ponavljanjem i povezivanjem sadržaja dodatno će produbiti razumijevanje.{SCORE}"
    ],
    2: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {ostvario|ostvarila} osnovnu razinu usvojenosti gradiva; redovitim ponavljanjem može ostvariti napredak.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} prepoznaje osnovne pojmove; redovitim učenjem i uvježbavanjem zadataka postići će bolji rezultat.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je uspješno {riješio|riješila} dio zadataka; sljedeći je korak utvrđivanje gradiva kroz redovito ponavljanje.{SCORE}"
    ],
    1: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {započeo|započela} usvajati osnovne pojmove; za ostvarivanje ishoda sljedeći je korak redovito učenje i ponavljanje gradiva.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} će uz podršku nastavnika i redovito ponavljanje gradiva imati priliku ostvariti ishode učenja na sljedećoj provjeri.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\nIshode ove provjere {učenik|učenica} će usvojiti kroz redovito ponavljanje gradiva i konzultacije s nastavnikom.{SCORE}"
    ],
    0: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} razumijevanje obrađenog gradiva.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} je aktivno {sudjelovao|sudjelovala} i {pokazao|pokazala} usvojenost sadržaja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} redovito prati gradivo; provjeri je {pristupio|pristupila} savjesno.{SCORE}"
    ]
  },
  usmeno: {
    5: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} sigurno, samostalno i točno odgovara na sva postavljena pitanja.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} izvrsno vlada gradivom te jasno i argumentirano obrazlaže odgovore.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je točno i potpuno {odgovorio|odgovorila} na sva pitanja, povezujući sadržaje s primjerima iz prakse."
    ],
    4: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} točno odgovara na većinu postavljenih pitanja i dobro se snalazi u gradivu.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} dobro vlada gradivom i jasno odgovara; daljnjim radom na detaljima može postići odličan rezultat.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je samostalno {odgovorio|odgovorila} na većinu pitanja, a uz kratak poticaj i na složenija."
    ],
    3: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je točno {odgovorio|odgovorila} na veći dio pitanja; sljedeći je korak potpunije obrazlaganje odgovora.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} poznaje osnovne pojmove; ponavljanjem složenijih sadržaja dodatno će učvrstiti znanje.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} odgovara uz povremeni poticaj nastavnika i pokazuje razumijevanje osnova gradiva."
    ],
    2: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} poznaje osnovne pojmove; redovitim ponavljanjem može ostvariti bolji rezultat.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} uz poticaj nastavnika odgovara na osnovna pitanja; redovitim učenjem učvrstit će znanje.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} osnovnu razinu usvojenosti gradiva; uz redovit rad moguć je napredak."
    ],
    1: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {započeo|započela} usvajati osnovne pojmove; sljedeći je korak redovito ponavljanje temeljnih sadržaja.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} će redovitim učenjem i ponavljanjem gradiva imati priliku ostvariti ishode pri sljedećem odgovaranju.",
      "Usmena provjera znanja – {TOPIC}.\nUz podršku nastavnika i redovito ponavljanje {učenik|učenica} će usvojiti temeljne pojmove ove teme."
    ],
    0: [
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je aktivno {sudjelovao|sudjelovala} u usmenim aktivnostima i {pokazao|pokazala} razumijevanje gradiva.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} dobre komunikacijske vještine i znanje u raspravi.",
      "Usmena provjera znanja – {TOPIC}.\n{Učenik|Učenica} redovito odgovara na pitanja i pokazuje interes za gradivo."
    ]
  },
  lv: {
    5: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je samostalno i precizno {izveo|izvela} vježbu te jasno {komentirao|komentirala} i {obrazložio|obrazložila} rezultate.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je s visokom preciznošću {izveo|izvela} vježbu i {napisao|napisala} potpuno i točno izvješće.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} pokazuje izvrsnu sigurnost u izvođenju vježbe i jasno tumači rezultate."
    ],
    4: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je samostalno {izveo|izvela} vježbu i {napisao|napisala} dobro izvješće.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} pokazuje dobru vještinu rada i sigurno provodi većinu koraka vježbe.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} ispravno provodi zadatke i piše dobro izvješće; preciznijim tumačenjem rezultata može postići odličan rezultat."
    ],
    3: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je uz povremenu pomoć {izveo|izvela} vježbu; sljedeći je korak potpunije izvješće.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} vlada temeljnim postupcima; daljnjim vježbanjem postići će veću samostalnost.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je {savladao|savladala} osnove postupka; ponavljanjem će steći veću sigurnost u radu."
    ],
    2: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je {izveo|izvela} vježbu uz pomoć nastavnika; samostalnim vježbanjem postići će veću sigurnost.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} prati postupak vježbe; ponavljanjem teorijskog dijela lakše će povezati postupak i rezultate.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je {ostvario|ostvarila} osnovnu razinu vještina; uz redovit rad može postići napredak."
    ],
    1: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} se {upoznao|upoznala} s postupkom vježbe; sljedeći je korak njezino ponavljanje uz podršku nastavnika.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} će ponovljenim izvođenjem vježbe uz vođenje nastavnika imati priliku ostvariti ishode.",
      "Laboratorijska vježba – {TOPIC}.\nUz dodatno vježbanje i konzultacije s nastavnikom {učenik|učenica} će usvojiti postupke ove vježbe."
    ],
    0: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je redovito i savjesno {izveo|izvela} vježbu te {predao|predala} uredno izvješće.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} je aktivno {sudjelovao|sudjelovala} u izvođenju vježbe i pokazuje napredak.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} savjesno radi i predaje izvješća na vrijeme."
    ]
  },
  prezentacija: {
    5: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je iznimno jasno i argumentirano {izložio|izložila} temu, pokazujući izvrsno poznavanje gradiva.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je kreativno i precizno {predstavio|predstavila} temu, odlično argumentirajući sve tvrdnje.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} odlično vlada temom, jasno se izražava i uvjerljivo argumentira."
    ],
    4: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je jasno {izložio|izložila} temu i dobro {odgovarao|odgovarala} na pitanja.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} dobro razumijevanje teme i sigurno izlaže sadržaj.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} jasno iznosi ključne informacije; bogatijim sadržajem može postići odličan rezultat."
    ],
    3: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je zadovoljavajuće {izložio|izložila} temu; sljedeći je korak dublja obrada sadržaja.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {obradio|obradila} temeljne aspekte teme; dodatnim primjerima izlaganje će biti uvjerljivije.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {pripremio|pripremila} osnove teme; vježbom izlaganja postići će veću sigurnost."
    ],
    2: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {predstavio|predstavila} osnovne aspekte teme; temeljitijom pripremom može postići bolji rezultat.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} poznaje osnove teme; uz detaljniju pripremu izlaganje će biti potpunije.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {iznio|iznijela} osnovne informacije; pažljivijom pripremom postići će bolji rezultat."
    ],
    1: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {započeo|započela} rad na temi; sljedeći je korak potpunija priprema prezentacije uz podršku nastavnika.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} će doradom prezentacije i ponovnim izlaganjem imati priliku ostvariti ishode.",
      "Prezentacija – {TOPIC}.\nUz konzultacije s nastavnikom {učenik|učenica} će pripremiti potpuniju prezentaciju teme."
    ],
    0: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je aktivno {sudjelovao|sudjelovala} u pripremi i izlaganju, pokazujući trud i inicijativu.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} prezentaciju na vrijeme i {pokazao|pokazala} angažiranost.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} savjesno pristupa zadacima i redovito izvršava obveze."
    ]
  },
  rad: {
    5: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} aktivno sudjeluje, samostalno rješava zadatke s visokom točnošću i pokazuje inicijativu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} iznimnu angažiranost – pažljivo prati nastavu i aktivno pridonosi radu razreda.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je iznimno {angažiran|angažirana} i {inicijativan|inicijativna} te redovito sudjeluje u svim aktivnostima."
    ],
    4: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} redovito sudjeluje u nastavi i uglavnom točno odgovara na pitanja.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} dobru angažiranost i savjesno prati nastavu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} aktivno prati nastavu; još aktivnijim sudjelovanjem može postići odličan rezultat."
    ],
    3: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} sudjeluje u nastavi kada je {pozvan|pozvana}; sljedeći je korak samoinicijativno uključivanje.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} zadovoljavajuću angažiranost; češćim javljanjem dodatno će napredovati.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} se trudi u radu na satu; redovitijim sudjelovanjem postići će bolji rezultat."
    ],
    2: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} uz poticaj nastavnika sudjeluje u radu; aktivnijim uključivanjem može postići bolji uspjeh.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} prati nastavu; sljedeći je korak češće sudjelovanje u aktivnostima.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} se uključuje u rad uz poticaj; samostalnijim sudjelovanjem ostvarit će napredak."
    ],
    1: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} ima priliku aktivnijim uključivanjem u nastavu ostvariti bolji rezultat.",
      "Praćenje rada na satu – {TOPIC}.\nSljedeći je korak redovito sudjelovanje u nastavnim aktivnostima, uz podršku nastavnika.",
      "Praćenje rada na satu – {TOPIC}.\nUz poticaj nastavnika {učenik|učenica} će se postupno aktivnije uključivati u rad na satu."
    ],
    0: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je aktivno {sudjelovao|sudjelovala} i {pokazao|pokazala} pozitivan odnos prema gradivu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je redovito {izvršavao|izvršavala} zadatke na satu i pokazuje napredak.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} savjesno radi i angažirano prati nastavu."
    ]
  },
  domaca: {
    5: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je savjesno i precizno {izvršio|izvršila} zadatak, pokazujući izvrsno razumijevanje gradiva.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} potpuno i točno riješenu domaću zadaću.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito i savjesno izvršava zadaće s visokom razinom točnosti."
    ],
    4: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je uredno i uglavnom točno {riješio|riješila} zadatak.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} dobro riješenu zadaću.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito predaje zadaće; sadržaj je uglavnom točan."
    ],
    3: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} zadatak i {riješio|riješila} veći dio; pažljivijim čitanjem uputa rješenje će biti potpunije.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {izvršio|izvršila} zadatak na zadovoljavajućoj razini; sljedeći je korak potpunije rješenje.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito predaje zadaće; uz više pažnje rješenja će biti potpunija."
    ],
    2: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} zadaću s osnovnim rješenjem; redovitijim radom može postići bolji rezultat.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} predaje zadaće; sljedeći je korak njihovo potpuno rješavanje.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} zadatak; uz više truda rješenje će biti potpunije."
    ],
    1: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} ima priliku naknadno predati domaću zadaću; redovitim izvršavanjem zadaća učvrstit će gradivo.",
      "Domaća zadaća – {TOPIC}.\nSljedeći je korak redovito izvršavanje domaćih zadaća, uz mogućnost konzultacija s nastavnikom.",
      "Domaća zadaća – {TOPIC}.\nRedovitim predavanjem zadaća {učenik|učenica} će utvrditi gradivo i ostvariti bolji rezultat."
    ],
    0: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} je savjesno i redovito {predao|predala} domaće zadaće.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito izvršava zadatke i pokazuje odgovoran pristup učenju.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito i točno izvršava sve zadatke."
    ]
  },
  projekt: {
    5: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {izradio|izradila} iznimno kvalitetan rad s jasnom strukturom, bogatim izvorima i izvrsnom argumentacijom.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} visoku razinu istraživačkih vještina i kreativnosti u pristupu temi.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} izvrsno obrađenu temu s originalnim pristupom i iscrpnom argumentacijom."
    ],
    4: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {izradio|izradila} kvalitetan rad s dobrom strukturom i argumentacijom.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {pokazao|pokazala} dobre istraživačke vještine; rad je dobro argumentiran.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} dobro obrađenu temu; bogatijom argumentacijom može postići odličan rezultat."
    ],
    3: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {izradio|izradila} zadovoljavajući rad s temeljnom obradom teme; sljedeći je korak dublja analiza.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {obradio|obradila} temeljne aspekte teme; dodatnim izvorima rad će biti potpuniji.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} korektan rad; produbljenim pristupom postići će bolji rezultat."
    ],
    2: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {predao|predala} rad s osnovnom obradom teme; pažljivijom pripremom može postići bolji rezultat.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {obradio|obradila} osnovne aspekte teme; uz konzultacije s nastavnikom rad će biti potpuniji.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je {ostvario|ostvarila} osnovne zahtjeve rada; uz više truda može postići bolji rezultat."
    ],
    1: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} ima priliku doraditi i ponovno predati rad uz podršku nastavnika.",
      "Projektni/seminarski rad – {TOPIC}.\nSljedeći je korak izrada rada prema zadanim smjernicama, uz konzultacije s nastavnikom.",
      "Projektni/seminarski rad – {TOPIC}.\nDoradom rada uz vođenje nastavnika {učenik|učenica} će ostvariti ishode ovog zadatka."
    ],
    0: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} je aktivno {radio|radila} na projektu i {pokazao|pokazala} napredak u istraživanju teme.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} redovito izvršava zadatke vezane uz projekt.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} savjesno pristupa projektnom radu i redovito predaje materijale."
    ]
  }
};

/* ------ Oznake i boje ocjena ------ */
var GRADE_LABELS = {
  5: 'Odličan (5)', 4: 'Vrlo dobar (4)', 3: 'Dobar (3)',
  2: 'Dovoljan (2)', 1: 'Nedovoljan (1)', 0: 'Bez ocjene'
};
var GRADE_COLORS = {
  5: '#34C759', 4: '#007AFF', 3: '#5856D6',
  2: '#FF9500', 1: '#FF3B30', 0: '#8E8E93'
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
  byId('resultsSection').style.display = '';
  setTimeout(function() {
    byId('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 80);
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
        '<span class="note-grade-chip" style="background:' + color + '">' + label + '</span>');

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

/* ============================================================
   Cijeli razred – prijava nastavnika i bilješke za sve učenike
   ============================================================ */
var workMode       = 'single';
var razredUcenici  = [];
var razredState    = {};     /* id učenika -> { g: null|0..5, bod: '', ish: [] } */
var currentRazredId = null;
var currentProfile = null;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"']/g, function(c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

byId('workModeControl').addEventListener('click', function(e) {
  var btn = e.target.closest('.seg-btn');
  if (!btn) return;
  var all = byId('workModeControl').querySelectorAll('.seg-btn');
  for (var i = 0; i < all.length; i++) all[i].classList.remove('active');
  btn.classList.add('active');
  setWorkMode(btn.getAttribute('data-value'));
});

function setWorkMode(mode) {
  workMode = mode;
  try { localStorage.setItem('ebilje_mode', mode); } catch (e) {}
  var raz = mode === 'razred';
  byId('singleSection').style.display = raz ? 'none' : '';
  byId('razredSection').style.display = raz ? '' : 'none';
  byId('ishodiSection').style.display = (!raz && kurOn && kurCurrentSiu()) ? '' : 'none';
  byId('scoreGot').style.display = raz ? 'none' : '';
  byId('scoreSep').style.display = raz ? 'none' : '';
  byId('scoreLabel').textContent = raz ? 'Ukupno bodova' : 'Ostvareno / Ukupno';
  byId('resultsSection').style.display = 'none';
  byId('emptyState').style.display = '';
  if (!raz) byId('uceniciBlock').style.display = 'none';
  else if (razredUcenici.length) byId('uceniciBlock').style.display = '';
  if (raz) razredInit();
}

function razredStatus(msg, isError) {
  var el = byId('razredStatus');
  el.textContent = msg || '';
  el.className = 'kur-status' + (isError ? ' error' : '');
}

/* -- Prijava -- */
function razredInit() {
  if (!DB.ready()) {
    byId('loginCard').style.display = 'none';
    byId('razredCard').style.display = '';
    byId('whoAmI').textContent = '';
    byId('logoutBtn').style.display = 'none';
    byId('razredSelect').disabled = true;
    razredStatus('Unos za cijeli razred još nije podešen (config.js).', true);
    return;
  }
  DB.session().then(function(sess) {
    if (!sess) { showLogin(); return; }
    return afterLogin(sess);
  }).catch(function(err) { showLogin(); byId('loginError').textContent = err.message; });
}

function showLogin() {
  byId('loginCard').style.display = '';
  byId('razredCard').style.display = 'none';
  byId('uceniciBlock').style.display = 'none';
  byId('adminLink').style.display = 'none';
}

function afterLogin(sess) {
  byId('loginCard').style.display = 'none';
  byId('razredCard').style.display = '';
  byId('logoutBtn').style.display = '';
  byId('whoAmI').textContent = sess.user.email;
  return DB.myProfile(sess.user.id).then(function(p) {
    currentProfile = p;
    if (p && p.ime) byId('whoAmI').textContent = p.ime;
    byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
    if (p && p.aktivan === false) { razredStatus('Korisnički račun je isključen.', true); return; }
    return loadRazredi();
  });
}

byId('loginBtn').addEventListener('click', function() {
  var email = byId('loginEmail').value.trim();
  var pass  = byId('loginPass').value;
  var err   = byId('loginError');
  err.textContent = '';
  if (!email || !pass) { err.textContent = 'Upiši e-mail i lozinku.'; return; }
  var btn = byId('loginBtn');
  btn.disabled = true; btn.textContent = 'Prijava…';
  authBusy = true;
  DB.signIn(email, pass)
    .then(function(sess) { byId('loginPass').value = ''; return afterLogin(sess); })
    .catch(function(e) { err.textContent = e.message; })
    .then(function() { btn.disabled = false; btn.textContent = 'Prijava'; authBusy = false; });
});
byId('loginPass').addEventListener('keydown', function(e) { if (e.key === 'Enter') byId('loginBtn').click(); });

byId('logoutBtn').addEventListener('click', function() {
  authBusy = true;
  DB.signOut().then(function() {
    authBusy = false;
    currentProfile = null; razredUcenici = []; razredState = {}; currentRazredId = null;
    byId('uceniciList').innerHTML = '';
    showLogin();
  });
});

/* -- Razredi i učenici -- */
function loadRazredi() {
  razredStatus('Učitavanje razreda…');
  return DB.razredi().then(function(rows) {
    var items = rows.map(function(r) {
      return { value: r.id, label: r.naziv + (r.skolska_godina ? ' (' + r.skolska_godina + ')' : '') };
    });
    var last = null;
    try { last = localStorage.getItem('ebilje_razred'); } catch (e) {}
    fillSelect(byId('razredSelect'), items, last);
    if (!rows.length) {
      razredStatus('Nemaš dodijeljen nijedan razred. Javi se administratoru.');
      byId('uceniciBlock').style.display = 'none';
      return;
    }
    razredStatus('');
    return loadUcenici(byId('razredSelect').value);
  }).catch(function(e) { razredStatus(e.message, true); });
}

byId('razredSelect').addEventListener('change', function() { loadUcenici(this.value); });

function stateKey(rid) { return 'ebilje_rs_' + rid; }

function loadUcenici(rid) {
  currentRazredId = rid;
  try { localStorage.setItem('ebilje_razred', rid); } catch (e) {}
  razredStatus('Učitavanje učenika…');
  return DB.ucenici(rid).then(function(rows) {
    razredUcenici = rows;
    razredState = {};
    try { razredState = JSON.parse(localStorage.getItem(stateKey(rid)) || '{}'); } catch (e) {}
    razredStatus('');
    renderUcenici();
  }).catch(function(e) { razredStatus(e.message, true); });
}

function saveRazredState() {
  if (!currentRazredId) return;
  try { localStorage.setItem(stateKey(currentRazredId), JSON.stringify(razredState)); } catch (e) {}
}

function stOf(id) {
  if (!razredState[id]) razredState[id] = { g: null, bod: '', ish: [] };
  return razredState[id];
}

function razredResetIshodi() {
  Object.keys(razredState).forEach(function(k) { razredState[k].ish = []; });
  saveRazredState();
}

function ishodiCount(st) {
  return (st.ish || []).filter(function(x) { return x; }).length;
}

var focusedUcenik = null;

function renderUcenici() {
  var list = byId('uceniciList');
  list.innerHTML = '';
  byId('uceniciBlock').style.display = (razredUcenici.length && workMode === 'razred') ? '' : 'none';
  byId('uceniciCount').textContent = razredUcenici.length ? '(' + razredUcenici.length + ')' : '';
  if (currentRazredId && !razredUcenici.length) razredStatus('U ovom razredu još nema upisanih učenika.');
  var siu = kurOn ? kurCurrentSiu() : null;
  var pisana = selectedType === 'pisana';
  list.classList.toggle('s-bodovima', pisana);
  list.classList.toggle('s-ishodima', !!(siu && siu.ishodi.length));

  var head = document.createElement('div');
  head.className = 'u-grid u-head';
  head.innerHTML = '<span>R. br.</span><span>Učenik</span><span>Ocjena</span>' +
    '<span class="u-bod">Bodovi</span><span class="u-ish">Ishodi</span>';
  list.appendChild(head);

  razredUcenici.forEach(function(u, i) {
    var st = stOf(u.id);
    var row = document.createElement('div');
    row.className = 'ucenik' + ((st.g !== null || ishodiCount(st)) ? ' odabran' : '') +
                    (focusedUcenik === u.id ? ' focus' : '');
    row.setAttribute('data-id', u.id);

    var grades = '';
    [['–', 0], ['1', 1], ['2', 2], ['3', 3], ['4', 4], ['5', 5]].forEach(function(g) {
      var on = st.g === g[1];
      grades += '<button type="button" tabindex="-1" class="g-btn' + (on ? ' active' : '') + '" data-g="' + g[1] + '"' +
        (on ? ' style="background:' + GRADE_COLORS[g[1]] + ';border-color:' + GRADE_COLORS[g[1]] + '"' : '') +
        ' title="' + (g[1] ? 'Ocjena ' + g[1] : 'Bez ocjene') + '">' + g[0] + '</button>';
    });
    var bod = pisana ? '<input type="number" class="bod-input" placeholder="–" min="0" max="999" value="' + esc(st.bod) + '">' : '';
    var ishBtn = '', ishBox = '';
    if (siu && siu.ishodi.length) {
      ishBtn = '<button type="button" tabindex="-1" class="ucenik-ishodi-btn">' + ishodiCount(st) + '/' + siu.ishodi.length + ' ▾</button>';
      ishBox = '<div class="ucenik-ishodi" style="display:none"></div>';
    }
    row.innerHTML =
      '<div class="u-grid">' +
        '<span class="ucenik-rb">' + (u.redni_broj || i + 1) + '.</span>' +
        '<span class="ucenik-ime">' + esc(u.prezime) + ' ' + esc(u.ime) + '</span>' +
        '<span class="ucenik-row">' + grades + '</span>' +
        '<span class="u-bod">' + bod + '</span>' +
        '<span class="u-ish">' + ishBtn + '</span>' +
      '</div>' + ishBox;
    list.appendChild(row);
  });
}

function setFocusUcenik(id, scroll) {
  focusedUcenik = id;
  var rows = byId('uceniciList').querySelectorAll('.ucenik');
  for (var i = 0; i < rows.length; i++) {
    var on = rows[i].getAttribute('data-id') === id;
    rows[i].classList.toggle('focus', on);
    if (on && scroll) rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }
}

function applyGrade(row, val) {
  var st = stOf(row.getAttribute('data-id'));
  st.g = val;
  var all = row.querySelectorAll('.g-btn');
  for (var i = 0; i < all.length; i++) {
    var on = parseInt(all[i].getAttribute('data-g'), 10) === st.g;
    all[i].classList.toggle('active', on);
    all[i].style.background = on ? GRADE_COLORS[st.g] : '';
    all[i].style.borderColor = on ? GRADE_COLORS[st.g] : '';
  }
  row.classList.toggle('odabran', st.g !== null || ishodiCount(st) > 0);
  saveRazredState();
}

/* Tipkovnica: 1–5 ocjena, 0 bez ocjene, Del briše, ↑/↓ pomiče, I otvara ishode */
document.addEventListener('keydown', function(e) {
  if (workMode !== 'razred' || !razredUcenici.length) return;
  var t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  var ids = razredUcenici.map(function(u) { return u.id; });
  var idx = ids.indexOf(focusedUcenik);
  var row = idx >= 0 ? byId('uceniciList').querySelector('.ucenik[data-id="' + focusedUcenik + '"]') : null;
  var k = e.key;
  if (k === 'ArrowDown' || k === 'ArrowUp') {
    e.preventDefault();
    var n = idx < 0 ? 0 : Math.max(0, Math.min(ids.length - 1, idx + (k === 'ArrowDown' ? 1 : -1)));
    setFocusUcenik(ids[n], true);
    return;
  }
  if (!row) return;
  if (/^[0-5]$/.test(k)) {
    e.preventDefault();
    applyGrade(row, parseInt(k, 10));
    if (idx < ids.length - 1) setFocusUcenik(ids[idx + 1], true);
  } else if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault();
    applyGrade(row, null);
  } else if (k === 'i' || k === 'I') {
    var b = row.querySelector('.ucenik-ishodi-btn');
    if (b) { e.preventDefault(); b.click(); }
  }
});

function renderUcenikIshodi(row, u) {
  var siu = kurCurrentSiu();
  var st = stOf(u.id);
  var box = row.querySelector('.ucenik-ishodi');
  box.innerHTML = '';
  siu.ishodi.forEach(function(x, i) {
    var s = st.ish[i] || 0;
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'ishod-item';
    b.setAttribute('data-state', String(s));
    b.setAttribute('data-idx', i);
    b.innerHTML = '<span class="ishod-mark"></span><span class="ishod-text"></span>';
    b.querySelector('.ishod-mark').textContent = ISHOD_LABELS[s];
    b.querySelector('.ishod-text').textContent = x.ishod;
    if (x.dobar) b.title = 'Uz ocjenu 4 ili 5 u bilješku ide razina „dobar”:\n' + x.dobar;
    box.appendChild(b);
  });
  var act = document.createElement('div');
  act.className = 'kur-actions';
  act.innerHTML = '<button type="button" class="type-btn" data-act="all">Sve ostvareno</button>' +
                  '<button type="button" class="type-btn" data-act="clear">Očisti</button>';
  box.appendChild(act);
}

function refreshIshodiBtn(row, st) {
  var siu = kurCurrentSiu();
  var btn = row.querySelector('.ucenik-ishodi-btn');
  var open = row.querySelector('.ucenik-ishodi').style.display !== 'none';
  if (btn && siu) btn.textContent = ishodiCount(st) + '/' + siu.ishodi.length + ' ' + (open ? '▴' : '▾');
  row.classList.toggle('odabran', st.g !== null || ishodiCount(st) > 0);
}

byId('uceniciList').addEventListener('click', function(e) {
  var row = e.target.closest('.ucenik');
  if (!row) return;
  var id = row.getAttribute('data-id');
  var u = razredUcenici.filter(function(x) { return x.id === id; })[0];
  var st = stOf(id);

  if (!e.target.closest('.ucenik-ishodi')) setFocusUcenik(id, false);
  var g = e.target.closest('.g-btn');
  if (g) {
    var val = parseInt(g.getAttribute('data-g'), 10);
    applyGrade(row, st.g === val ? null : val);
    return;
  }

  if (e.target.closest('.ucenik-ishodi-btn')) {
    var box = row.querySelector('.ucenik-ishodi');
    var open = box.style.display === 'none';
    if (open) renderUcenikIshodi(row, u);
    box.style.display = open ? '' : 'none';
    refreshIshodiBtn(row, st);
    return;
  }

  var item = e.target.closest('.ishod-item');
  var act = e.target.closest('[data-act]');
  if (item || act) {
    var n = kurCurrentSiu().ishodi.length;
    while (st.ish.length < n) st.ish.push(0);
    if (item) {
      var k = parseInt(item.getAttribute('data-idx'), 10);
      st.ish[k] = (st.ish[k] + 1) % 4;
      item.setAttribute('data-state', String(st.ish[k]));
      item.querySelector('.ishod-mark').textContent = ISHOD_LABELS[st.ish[k]];
    } else {
      var v = act.getAttribute('data-act') === 'all' ? 1 : 0;
      for (var j = 0; j < n; j++) st.ish[j] = v;
      renderUcenikIshodi(row, u);
    }
    refreshIshodiBtn(row, st);
    saveRazredState();
  }
});

byId('uceniciList').addEventListener('input', function(e) {
  if (!e.target.classList.contains('bod-input')) return;
  var row = e.target.closest('.ucenik');
  stOf(row.getAttribute('data-id')).bod = e.target.value.trim();
  saveRazredState();
});

byId('razredClearBtn').addEventListener('click', function() {
  razredState = {};
  saveRazredState();
  renderUcenici();
});

/* Vrsta vrednovanja mijenja prikaz bodova po učeniku */
byId('typePills').addEventListener('click', function() {
  if (workMode === 'razred') renderUcenici();
});

/* -- Generiranje za razred -- */
function generateRazred(topic) {
  var max = byId('scoreMax').value.trim();
  var items = [];
  razredUcenici.forEach(function(u, idx) {
    var st = stOf(u.id);
    var hasIsh = kurOn && ishodiCount(st) > 0;
    if (st.g === null && !hasIsh) return;
    var g = st.g === null ? 0 : st.g;
    var templates = TEMPLATES[selectedType][g] || TEMPLATES[selectedType][0];
    var tpl = templates[idx % templates.length];          /* susjedni učenici dobivaju različite formulacije */
    var scoreText = '';
    if (selectedType === 'pisana' && st.bod) scoreText = '\nBodovi: ' + st.bod + (max ? '/' + max : '');
    var text = buildNote(tpl, u.spol || 'M', topic, scoreText, selectedPisanaNum) +
               (hasIsh ? ishodiNoteText(st.ish, g) : '');
    items.push({ text: text, grade: g, title: u.prezime + ' ' + u.ime });
  });
  if (!items.length) { showToast('Nijednom učeniku nije odabrana ocjena ni ishod.'); return; }
  renderNotes(items);
  byId('resultsSection').style.display = '';
  setTimeout(function() {
    byId('resultsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, 80);
}

/* -- Promjena prijave u drugoj kartici: osvježi prikaz razreda -- */
var authBusy = false;
DB.onAuthChange(function(uid) {
  if (authBusy) return;
  var cur = currentProfile ? currentProfile.id : null;
  if (uid === cur) return;
  currentProfile = null; razredUcenici = []; razredState = {}; currentRazredId = null;
  byId('uceniciList').innerHTML = '';
  byId('adminLink').style.display = 'none';
  if (workMode === 'razred') razredInit();
  else if (uid) DB.myProfile(uid).then(function(p) {
    currentProfile = p;
    byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
  }).catch(function() {});
});

/* -- Admin poveznica i zadnji način rada -- */
if (DB.ready()) {
  DB.session().then(function(sess) {
    if (!sess) return;
    return DB.myProfile(sess.user.id).then(function(p) {
      currentProfile = p;
      byId('adminLink').style.display = (p && p.is_admin) ? '' : 'none';
    });
  }).catch(function() {});
}
try {
  if (localStorage.getItem('ebilje_mode') === 'razred') {
    var wb = byId('workModeControl').querySelectorAll('.seg-btn');
    for (var wi = 0; wi < wb.length; wi++) wb[wi].classList.toggle('active', wb[wi].getAttribute('data-value') === 'razred');
    setWorkMode('razred');
  }
} catch (e) {}
