"""Automatski testovi za e-bilješke (Playwright + lažni Supabase).
Pokretanje:  python -m http.server 8765 &  i zatim  python tests/test_app.py
"""
import asyncio, os, sys, tempfile
from playwright.async_api import async_playwright

BASE = os.environ.get("BASE_URL", "http://localhost:8765")
HERE = os.path.dirname(os.path.abspath(__file__))
MOCK = open(os.path.join(HERE, "mock-supabase.js"), encoding="utf-8").read()
CONF = "var SUPABASE_URL='x'; var SUPABASE_ANON_KEY='test';"
greske = []


def provjeri(uvjet, opis):
    print(("OK   " if uvjet else "GREŠKA ") + opis)
    if not uvjet:
        greske.append(opis)


def napravi_xlsx():
    from openpyxl import Workbook
    wb = Workbook(); ws = wb.active; ws.title = "1.B"
    ws.append(["1.B - 2026./2027."]); ws.append([])
    ws.append(["R.br.", "Prezime", "Ime"])
    for i, (p, ime) in enumerate([("Horvat", "Luka"), ("Kovač", "Ana"), ("Novak Babić", "Ivan"), ("Ispis", "Marko (ispisan)")], 1):
        ws.append([i, p, ime])
    f = os.path.join(tempfile.gettempdir(), "popis-test.xlsx"); wb.save(f); return f


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1440, "height": 900})
        await ctx.route("**/supabase-js@2*", lambda r: r.fulfill(body=MOCK, content_type="application/javascript"))
        await ctx.route("**/config.js*", lambda r: r.fulfill(body=CONF, content_type="application/javascript"))
        if os.environ.get("XLSX_LOCAL"):   # bez interneta: lokalna kopija SheetJS
            xl = open(os.environ["XLSX_LOCAL"], encoding="utf-8").read()
            await ctx.route("https://cdn.sheetjs.com/**", lambda r: r.fulfill(body=xl, content_type="application/javascript"))
        await ctx.grant_permissions(["clipboard-read", "clipboard-write"])
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: greske.append("JS: " + str(e)))
        pg.on("dialog", lambda d: asyncio.ensure_future(d.accept()))

        # --- Prijava je obvezna
        await pg.goto(BASE + "/index.html")
        await pg.wait_for_selector("#authGate", state="visible")
        provjeri(True, "bez prijave prikazuje se zaslon za prijavu")
        await pg.click("#gateEmail"); await pg.fill("#gateEmail", "admin@x"); await pg.click("#gatePass"); await pg.fill("#gatePass", "krivo"); await pg.click("#gateBtn")
        await pg.wait_for_timeout(300)
        provjeri("Pogrešan" in await pg.inner_text("#gateError"), "kriva lozinka javlja grešku")

        # --- Admin: razred, uvoz Excela, dodjela
        await pg.goto(BASE + "/admin.html")
        await pg.fill("#admEmail", "admin@x"); await pg.fill("#admPass", "a"); await pg.click("#admLoginBtn")
        await pg.wait_for_selector("#admMain", state="visible")
        await pg.fill("#rNaziv", "1.B"); await pg.select_option("#rZanimanje", "tehnicar-za-racunarstvo")
        await pg.click("#rDodaj"); await pg.wait_for_timeout(300)
        await pg.click("#admTabs [data-tab=ucenici]")
        await pg.set_input_files("#xFile", napravi_xlsx())
        await pg.wait_for_selector("#xPreview .x-group", timeout=20000)
        provjeri("novih 3" in (await pg.inner_text("#xPreview .x-group")).lower(), "uvoz Excela: 3 nova učenika, ispisani preskočen")
        await pg.click("#xSpremi"); await pg.wait_for_timeout(500)
        provjeri("(3)" in await pg.inner_text("#uCount"), "učenici spremljeni u razred")
        await pg.click("#admTabs [data-tab=nastavnici]")
        await pg.locator("#nList .card", has_text="admin@x").locator("[data-act=raz]").first.click()
        await pg.wait_for_timeout(300)

        # --- Aplikacija (admin je već prijavljen)
        await pg.goto(BASE + "/index.html"); await pg.wait_for_timeout(600)
        provjeri(not await pg.is_visible("#authGate"), "prijavljeni korisnik vidi aplikaciju")
        await pg.fill("#topic", "Ohmov zakon")
        await pg.fill("#scoreGot", "16"); await pg.fill("#scoreMax", "20")
        akt = await pg.get_attribute(".grade-btn.active", "data-value")
        provjeri(akt == "4", "jedan učenik: 16/20 bodova predlaže ocjenu 4")
        await pg.click("#generateBtn"); await pg.wait_for_timeout(300)
        t = await pg.inner_text("#noteCards")
        provjeri("Bodovi: 16/20" in t and "pisana provjera" in t, "generira bilješku s bodovima")
        tekstovi = " ".join(await pg.eval_on_selector_all(".note-text", "e=>e.map(x=>x.innerText)")).lower()
        provjeri(not any(r in tekstovi for r in [" nije ", " ne ", "vrlo dobar", "odličan", "nedovoljan"]),
                 "bilješke su afirmativne i bez ocjene u tekstu")
        provjeri(await pg.is_visible("#resultsSection"), "bilješke se otvaraju u ploči s desne strane")
        await pg.keyboard.press("Escape"); await pg.wait_for_timeout(200)
        provjeri(not await pg.is_visible("#resultsSection") and await pg.is_visible("#showNotesBtn"),
                 "Esc zatvara ploču, a gumb „Prikaži bilješke” je vraća")

        # --- Cijeli razred
        await pg.click("#workModeControl [data-value=razred]")
        await pg.wait_for_selector("#uceniciList .ucenik")
        await pg.click("#kurModeControl [data-value=on]")
        await pg.wait_for_function("document.querySelector('#kurSiu').options.length>0")
        provjeri(await pg.input_value("#kurZanimanje") == "tehnicar-za-racunarstvo" and await pg.input_value("#kurRazred") == "1",
                 "kurikul se sam postavlja prema razredu 1.B (računarstvo, 1. razred)")
        bod = pg.locator("#uceniciList .ucenik .bod-input")
        await bod.nth(0).fill("19"); await bod.nth(1).fill("11")
        ocj = await pg.eval_on_selector_all("#uceniciList .ucenik", "rs=>rs.map(r=>{const a=r.querySelector('.g-btn.active');return a?a.textContent:'.'}).join('')")
        provjeri(ocj.startswith("52"), "razred: 19/20 → 5, 11/20 → 2 (" + ocj + ")")
        await pg.click("#uceniciList .ucenik >> nth=2 >> .ucenik-ime"); await pg.keyboard.press("3")
        ocj = await pg.eval_on_selector_all("#uceniciList .ucenik", "rs=>rs.map(r=>{const a=r.querySelector('.g-btn.active');return a?a.textContent:'.'}).join('')")
        provjeri(ocj == "523", "tipkovnica: tipka 3 upisuje ocjenu")
        await pg.click("#generateBtn"); await pg.wait_for_timeout(400)
        provjeri(await pg.locator(".note-card").count() == 3, "bilješka za svakog od 3 učenika")
        await pg.locator(".note-card .btn-copy").first.click(); await pg.wait_for_timeout(400)
        provjeri("1 / 3" in await pg.inner_text("#copyProgress"), "kopiraj i dalje broji kopirane")

        # --- Odabiri istječu nakon 8 sati
        await pg.evaluate("""() => { for (const k of Object.keys(localStorage)) if (k.startsWith('ebilje_rs_')) {
            const z = JSON.parse(localStorage.getItem(k)); z.t -= 9*3600*1000; localStorage.setItem(k, JSON.stringify(z)); } }""")
        await pg.reload(); await pg.wait_for_selector("#uceniciList .ucenik")
        provjeri(await pg.locator(".g-btn.active").count() == 0, "odabiri stariji od 8 sati su obrisani")

        # --- Odjava
        await pg.click("#navLogout"); await pg.wait_for_timeout(3000)
        provjeri(await pg.is_visible("#authGate"), "nakon odjave ponovno je potrebna prijava")
        provjeri(await pg.input_value("#gateEmail") == "" and await pg.get_attribute("#gateEmail", "readonly") is not None,
                 "polja za prijavu su prazna i preglednik ih ne popunjava sam")
        await b.close()

    print("\n" + ("SVI TESTOVI PROŠLI" if not greske else "NEUSPJELO: %d" % len(greske)))
    for g in greske:
        print(" -", g)
    sys.exit(1 if greske else 0)

asyncio.run(main())
