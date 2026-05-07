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
      showToast('Licenca aktivirana ✓');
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

  /* ---------- PISANA PROVJERA ---------- */
  pisana: {
    5: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je ostvario|je ostvarila} izvrsne rezultate, točno i potpuno odgovarajući na sva pitanja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} izvrsno razumijevanje gradiva uz potpune i točne odgovore.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je s lakoćom riješio|je s lakoćom riješila} sve zadatke, pokazujući izvrsno vladanje gradivom.{SCORE}"
    ],
    4: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je ostvario|je ostvarila} dobre rezultate uz manje propuste na pojedinim zadacima.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je točno odgovorio|je točno odgovorila} na većinu pitanja uz manje nesigurnosti.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} dobro razumijevanje gradiva uz poneke manje pogreške.{SCORE}"
    ],
    3: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je usvojio|je usvojila} osnovno gradivo; za napredak je potrebno ponavljanje složenijih sadržaja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je odgovorio|je odgovorila} na osnovna pitanja; na složenijim zadacima bila je potrebna veća preciznost.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} vlada temeljnim pojmovima; preporučuje se ponavljanje radi boljeg razumijevanja.{SCORE}"
    ],
    2: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je ostvario|je ostvarila} minimalnu razinu usvojenosti gradiva. Uz dodatni trud i ponavljanje moguć je napredak.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} vlada osnovnim pojmovima, no za bolji rezultat potrebno je više rada i redovitog ponavljanja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je odgovorio|je odgovorila} na dio zadataka; preporučuje se redovitije učenje i utvrđivanje gradiva.{SCORE}"
    ],
    1: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} nije {ostvario|ostvarila} minimalnu razinu usvojenosti gradiva. Potreban je intenzivniji rad i redovitije učenje.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} ne vlada dostatnim znanjem. Preporučuje se konzultacija s nastavnikom i redovitije ponavljanje gradiva.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\nRezultati upućuju na neostvarenost temeljnih ishoda učenja. Neophodna su pojačana ponavljanja gradiva.{SCORE}"
    ],
    0: [
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} razumijevanje obrađenog gradiva.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} {je aktivno sudjelovao|je aktivno sudjelovala} i {je pokazao|je pokazala} usvojenost sadržaja.{SCORE}",
      "{NUM} pisana provjera znanja – {TOPIC}.\n{Učenik|Učenica} redovito prati gradivo i {je izvršio|je izvršila} provjeru savjesno.{SCORE}"
    ]
  },

  /* ---------- USMENO ODGOVARANJE ---------- */
  usmeno: {
    5: [
      "Usmena provjera znanja.\n{TOPIC} - {Učenik|Učenica} sigurno, samostalno i točno odgovara na sva postavljena pitanja."
    ],
    4: [
      "Usmena provjera znanja.\n{TOPIC} - {Učenik|Učenica}, uz manju nesigurnost, točno odgovara na većinu postavljenih pitanja."
    ],
    3: [
      "Usmena provjera znanja.\n{TOPIC} - {Učenik|Učenica} {je djelomično točno odgovorio|je djelomično točno odgovorila} na veći dio postavljenih pitanja."
    ],
    2: [
      "Usmena provjera znanja.\n{TOPIC} - {Učenik|Učenica} vlada osnovnim pojmovima. Za bolju ocjenu, potrebno je više rada."
    ],
    1: [
      "Usmena provjera znanja.\n{Učenik|Učenica} ne pokazuje razumijevanje osnovnih pojmova te nije u mogućnosti točno odgovoriti na većinu postavljenih pitanja ni uz pomoć. Potrebno je značajno više rada i ponavljanja temeljnih sadržaja."
    ],
    0: [
      "Usmena provjera znanja.\n{TOPIC}: {Učenik|Učenica} {je aktivno sudjelovao|je aktivno sudjelovala} u usmenim aktivnostima i {je pokazao|je pokazala} razumijevanje gradiva.",
      "Usmena provjera znanja.\n{TOPIC}: {Učenik|Učenica} {je pokazao|je pokazala} dobre komunikacijske vještine i znanje u diskusiji.",
      "Usmena provjera znanja.\n{TOPIC} – praćenje: {Učenik|Učenica} redovito odgovara na pitanja i pokazuje interes za gradivo."
    ]
  },

  /* ---------- LABORATORIJSKA VJEŽBA ---------- */
  lv: {
    5: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je samostalno i precizno izveo|je samostalno i precizno izvela} vježbu te {je jasno komentirao|je jasno komentirala} i {je obrazložio|je obrazložila} rezultate.",
      "LV – {TOPIC}.\n{Učenik|Učenica} {je s visokom preciznošću izveo|je s visokom preciznošću izvela} vježbu i {je napisao|je napisala} potpuno i točno izvješće.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} pokazuje izvrsnu kompetentnost u izvođenju vježbe i jasnom tumačenju rezultata."
    ],
    4: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je samostalno izveo|je samostalno izvela} vježbu uz manje poteškoće i {je napisao|je napisala} dobro izvješće.",
      "LV – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} dobru vještinu rada uz manje nesigurnosti u pojedinim koracima.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} uglavnom ispravno provodi zadatke; izvješće je dobro, s manjim propustima."
    ],
    3: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je uz povremenu pomoć izveo|je uz povremenu pomoć izvela} vježbu i {je napisao|je napisala} djelomično potpuno izvješće.",
      "LV – {TOPIC}.\n{Učenik|Učenica} vlada temeljnim postupcima, no za potpunu samostalnost potrebno je više vježbe.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je savladao|je savladala} osnove postupka; preporučuje se ponavljanje radi veće sigurnosti."
    ],
    2: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je izveo|je izvela} vježbu uz stalnu pomoć nastavnika. Potrebno je više samostalnog vježbanja.",
      "LV – {TOPIC}.\n{Učenik|Učenica} teže prati postupak; preporučuje se ponavljanje teorijskog dijela gradiva.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je ostvario|je ostvarila} minimalnu razinu vještina; uz redovit rad može postići napredak."
    ],
    1: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} nije {ostvario|ostvarila} minimalnu razinu praktičnih vještina ni uz stalnu pomoć nastavnika.",
      "LV – {TOPIC}.\n{Učenik|Učenica} ne vlada postupcima laboratorijske vježbe. Neophodna je konzultacija s nastavnikom.",
      "Laboratorijska vježba – {TOPIC}.\nRezultati upućuju na nedovoljnu razinu praktičnih vještina. Potrebno je intenzivnije vježbanje."
    ],
    0: [
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} {je redovito i savjesno izveo|je redovito i savjesno izvela} vježbu te {je predao|je predala} uredno izvješće.",
      "LV – {TOPIC}.\n{Učenik|Učenica} {je aktivno sudjelovao|je aktivno sudjelovala} u izvođenju vježbe i pokazuje napredak.",
      "Laboratorijska vježba – {TOPIC}.\n{Učenik|Učenica} savjesno radi i predaje izvješća na vrijeme."
    ]
  },

  /* ---------- PREZENTACIJA ---------- */
  prezentacija: {
    5: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je iznimno jasno i argumentirano izložio|je iznimno jasno i argumentirano izložila} temu, pokazujući izvrsno poznavanje gradiva.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je kreativno i precizno predstavio|je kreativno i precizno predstavila} temu, odlično argumentirajući sve tvrdnje.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} odlično vlada gradivom, jasno se izražava i uvjerljivo argumentira."
    ],
    4: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je jasno izložio|je jasno izložila} temu uz manje poteškoće u argumentaciji.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} dobro razumijevanje teme s manjim propustima u izlaganju.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} jasno iznosi ključne informacije; za odličan rezultat preporučuje se bogatiji sadržaj."
    ],
    3: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je izložio|je izložila} temu zadovoljavajuće, s prostorom za poboljšanje u dubini sadržaja.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je obradio|je obradila} temeljne aspekte teme, no izlaganje je površno.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je pripremio|je pripremila} osnove teme; preporučuju se bogatiji sadržaj i sigurnije izlaganje."
    ],
    2: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je obradio|je obradila} samo najosnovnije aspekte teme. Preporučuje se pažljivija priprema.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} minimalno poznavanje teme. Uz temeljitiju pripremu može postići bolji rezultat.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je iznio|je iznijela} osnovne informacije; uz pažljiviju pripremu može postići bolji rezultat."
    ],
    1: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} nije dovoljno {pripremio|pripremila} prezentaciju i ne vlada gradivom teme.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} nije {ostvario|ostvarila} minimalne ishode učenja. Neophodna je ozbiljnija priprema.",
      "Prezentacija – {TOPIC}.\nPrezentacija ne zadovoljava minimalne zahtjeve. Preporučuje se konzultacija s nastavnikom."
    ],
    0: [
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je aktivno sudjelovao|je aktivno sudjelovala} u pripremi i izlaganju, pokazujući trud i inicijativu.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} prezentaciju na vrijeme i {je pokazao|je pokazala} angažiranost.",
      "Prezentacija – {TOPIC}.\n{Učenik|Učenica} savjesno pristupa zadacima i redovito izvršava obaveze."
    ]
  },

  /* ---------- RAD NA SATU ---------- */
  rad: {
    5: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} aktivno sudjeluje, samostalno rješava zadatke s visokom točnošću i pokazuje inicijativu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} iznimnu angažiranost – pažljivo prati nastavu i aktivno pridonosi radu razreda.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} je iznimno {angažiran|angažirana} i {inicijativan|inicijativna} te redovito sudjeluje u svim aktivnostima."
    ],
    4: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} redovito sudjeluje u nastavi i uglavnom točno odgovara na pitanja.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} dobru angažiranost, s povremenim trenucima manje fokusiranosti.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} aktivno prati nastavu; uz veći trud može postići odličan rezultat."
    ],
    3: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} sudjeluje kada je {pozvan|pozvana}, ponekad s nepotpunim odgovorima.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} zadovoljavajuću angažiranost, ali treba biti {aktivniji|aktivnija} na nastavi.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} se trudi, no angažiranost je promjenjiva; preporučuje se redovitije sudjelovanje."
    ],
    2: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} rijetko sudjeluje i odgovara samo uz poticanje nastavnika. Uz veći trud može postići bolji uspjeh.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} minimalnu angažiranost. Preporučuje se aktivnija uključenost.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} prati nastavu, ali rijetko sudjeluje; za napredak je potrebna aktivnija uključenost."
    ],
    1: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} ne sudjeluje aktivno na nastavi. Neophodan je razgovor o pristupu učenju.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} ne pokazuje dostatnu angažiranost; neophodno je poboljšati pristup nastavnom procesu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} ne sudjeluje u nastavnim aktivnostima. Preporučuje se razgovor s razrednikom/razrednicom."
    ],
    0: [
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je aktivno sudjelovao|je aktivno sudjelovala} i {je pokazao|je pokazala} pozitivan odnos prema gradivu.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} {je redovito izvršavao|je redovito izvršavala} zadatke na satu i pokazuje napredak.",
      "Praćenje rada na satu – {TOPIC}.\n{Učenik|Učenica} savjesno radi i angažirano prati nastavu."
    ]
  },

  /* ---------- DOMAĆA ZADAĆA ---------- */
  domaca: {
    5: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je savjesno i precizno izvršio|je savjesno i precizno izvršila} zadatak, pokazujući izvrsno razumijevanje gradiva.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} potpuno i točno riješenu domaću zadaću.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito i savjesno izvršava zadaće s visokom razinom točnosti."
    ],
    4: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je uredno i uglavnom točno riješio|je uredno i uglavnom točno riješila} zadatak.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} dobro riješenu zadaću s manjim propustima.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito predaje zadaće; sadržaj je uglavnom točan."
    ],
    3: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} zadatak, ali rješenje je djelomično; preporučuje se pažljivije čitanje uputa.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je izvršio|je izvršila} zadatak na zadovoljavajućoj razini uz prostor za poboljšanje.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} predaje zadaće, ali uz nepotpuna rješenja; uz više truda može postići bolji rezultat."
    ],
    2: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} zadaću s minimalnim rješenjem. Uz redovitiji rad može postići bolji rezultat.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} povremeno predaje zadaće, ali ne uvijek u potpunosti riješene.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} zadatak, ali rješenje ne zadovoljava; preporučuje se više truda."
    ],
    1: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} nije {predao|predala} domaću zadaću. Preporučuje se redovitije izvršavanje obaveza.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} ne predaje domaće zadaće; preporučuje se konzultacija s nastavnikom.",
      "Domaća zadaća – {TOPIC}.\nZadatak nije predan. Neophodno je poboljšati redovitost izvršavanja obaveza."
    ],
    0: [
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} {je savjesno i redovito predao|je savjesno i redovito predala} domaće zadaće.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito izvršava zadatke i pokazuje odgovoran pristup učenju.",
      "Domaća zadaća – {TOPIC}.\n{Učenik|Učenica} redovito i točno izvršava sve zadatke."
    ]
  },

  /* ---------- PROJEKT / SEMINAR ---------- */
  projekt: {
    5: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je izradio|je izradila} iznimno kvalitetan rad s jasnom strukturom, bogatim izvorima i izvrsnom argumentacijom.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} visoku razinu istraživačkih vještina i kreativnosti u pristupu temi.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} izvrsno obrađenu temu s originalnim pristupom i iscrpnom argumentacijom."
    ],
    4: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je izradio|je izradila} kvalitetan rad s dobrom strukturom i uglavnom potpunom argumentacijom.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je pokazao|je pokazala} dobre istraživačke vještine; rad je dobro argumentiran uz manje propuste.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} dobro obrađenu temu; preporučuje se bogatija argumentacija."
    ],
    3: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je izradio|je izradila} zadovoljavajući rad s temeljnom obradom teme.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je obradio|je obradila} temeljne aspekte teme; rad je korektan, ali površan.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} rad koji zadovoljava minimalne zahtjeve; preporučuje se produbljeniji pristup."
    ],
    2: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je predao|je predala} minimalan rad. Uz pažljiviju pripremu može postići bolji rezultat.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je obradio|je obradila} samo najosnovnije aspekte teme. Preporučuje se konzultacija s nastavnikom.",
      "Projektni/seminarski rad – {TOPIC}.\nRad zadovoljava minimalne zahtjeve; uz više truda {Učenik|Učenica} može postići bolji rezultat."
    ],
    1: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} nije {predao|predala} rad ili isti ne zadovoljava minimalne zahtjeve.",
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} nije {ostvario|ostvarila} minimalne ishode učenja. Neophodna je konzultacija s nastavnikom.",
      "Projektni/seminarski rad – {TOPIC}.\nRad nije predan ili ne zadovoljava zahtjeve. Potrebno je intenzivnije angažiranje."
    ],
    0: [
      "Projektni/seminarski rad – {TOPIC}.\n{Učenik|Učenica} {je aktivno radio|je aktivno radila} na projektu i {je pokazao|je pokazala} napredak u istraživanju teme.",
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

  if (!topic) {
    errEl.style.display = 'block';
    byId('topic').focus();
    return;
  }
  errEl.style.display = 'none';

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
  for (var i = 0; i < templates.length; i++) {
    var note = buildNote(templates[i], selectedGender, topic, scoreText, selectedPisanaNum);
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
  var color = GRADE_COLORS[selectedGrade];
  var label = GRADE_LABELS[selectedGrade];

  for (var i = 0; i < notes.length; i++) {
    (function(text, idx) {
      var card = document.createElement('div');
      card.className = 'note-card';

      var hdr = document.createElement('div');
      hdr.className = 'note-header';
      hdr.innerHTML =
        '<span class="note-badge">Prijedlog ' + (idx + 1) + '</span>' +
        '<span class="note-grade-chip" style="background:' + color + '">' + label + '</span>';

      var body = document.createElement('div');
      body.className = 'note-text';
      body.textContent = text;          /* čuva \n kao whitespace:pre-line */

      var footer = document.createElement('div');
      footer.className = 'note-footer';

      var copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'btn-copy';
      copyBtn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
        '<rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/>' +
        '<path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" stroke-width="2"/>' +
        '</svg> Kopiraj';

      copyBtn.addEventListener('click', function() { doCopy(text, copyBtn); });

      footer.appendChild(copyBtn);
      card.appendChild(hdr);
      card.appendChild(body);
      card.appendChild(footer);
      container.appendChild(card);
    })(notes[i], i);
  }
}

/* ============================================================
   Kopiranje u clipboard
   ============================================================ */
function doCopy(text, btn) {
  function onOk() {
    btn.classList.add('copied');
    btn.innerHTML =
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
      '<polyline points="20 6 9 17 4 12" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>' +
      '</svg> Kopirano!';
    showToast('Kopirano u clipboard!');
    setTimeout(function() {
      btn.classList.remove('copied');
      btn.innerHTML =
        '<svg width="14" height="14" viewBox="0 0 24 24" fill="none">' +
        '<rect x="9" y="9" width="13" height="13" rx="2" stroke="currentColor" stroke-width="2"/>' +
        '<path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" stroke="currentColor" stroke-width="2"/>' +
        '</svg> Kopiraj';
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
