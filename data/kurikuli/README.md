# Baza strukovnih kurikula – Tehnička škola Slavonski Brod

Moduli, skupovi ishoda učenja (SIU) i ishodi učenja za zanimanja škole, izvučeni iz strukovnih kurikula objavljenih u Narodnim novinama (2025.).

## Datoteke

- `index.json` – popis zanimanja (id, naziv, šifra kvalifikacije, sektor, izvor NN, putanja do datoteke, broj modula/SIU/ishoda)
- `<id>.json` – jedno zanimanje s cijelom strukturom

| Zanimanje | Izvor |
|---|---|
| Arhitektonski tehničar | NN 26/2025 |
| Tehničar prometne logistike | NN 23/2025 |
| Tehničar u strojarstvu | NN 57/2025 |
| Tehničar za 3D tehnologije | NN 55/2025 |
| Tehničar za električne strojeve i elektroenergetiku | NN 54/2025 |
| Tehničar za mehatroniku | NN 54/2025 |
| Tehničar za računarstvo | NN 55/2025 |

## Struktura

```
zanimanje
└── moduli[]            id, naziv, razred (1–4, null za izborne bez razreda), status (obvezni/izborni),
    │                   grupa (usmjerenje ili izborni blok, npr. "Računarstvo u oblaku"), csvet
    └── siu[]           id, naziv, csvet, teme[] (nastavne cjeline/teme)
        └── ishodi[]    ishod  – ishod učenja
                        dobar  – ishod na razini usvojenosti »dobar«
```

Primjer učitavanja u aplikaciji:

```js
const idx = await fetch('data/kurikuli/index.json').then(r => r.json());
const k = await fetch(idx.kurikuli[0].datoteka).then(r => r.json());
const modul = k.moduli.find(m => m.razred === 2);
```

## Napomena o točnosti

Tablice u NN PDF-ovima nemaju tekstni sloj pa su podaci dobiveni OCR-om i automatski provjereni prema rječniku. Moguće su pojedinačne tipfeler pogreške; ispravke se rade izravno u JSON datoteci. Modul „Pročišćavanje otpadnih voda” (Tehničar u strojarstvu) u samom kurikulu nema razrađenu tablicu ishoda.
