# Training O7

Een webapp voor de trainer van één O7-voetbalteam: een training van 60 minuten voorstellen uit KNVB-oefenvormen, aanpassen, en op het veld uitvoeren met timer en spiekbrief. Statische site op GitHub Pages; alles wat de trainer instelt, blijft in `localStorage` op de telefoon. Er gaat niets naar een server.

## Lokaal draaien en testen

Benodigd: Node 22 of nieuwer (getest met Node 24).

| Commando | Wat |
|---|---|
| `npm ci` | Afhankelijkheden installeren |
| `npm run dev` | App lokaal, zonder CSP. Catalogus via `CATALOG=<pad>` (standaard `catalog/`), bijv. `CATALOG=tests/fixtures/catalog.json npm run dev` |
| `npm test` | Unit-tests (Vitest): kern, opslaglaag, validatiescript |
| `npm run test:coverage` | Idem, met dekking |
| `npm run check:catalog -- [pad] [--count=reviewed\|approved\|none] [--mode=production]` | Catalogusvalidatie. Standaard `catalog/` en telling op `approved`. Op een fixture (`tests/fixtures/`) wordt de telling overgeslagen |
| `npm run build` | Productiebuild van `catalog/` met CSP-`<meta>`, plus controle van de bundelgrootte (waarschuwing) |
| `npm run build:fixture -- tests/fixtures/<naam>.json` | Productiebuild op een fixture-catalogus, in `dist-fixture/<naam>/`. Nooit als productieversie publiceren |
| `npm run test:e2e` | Playwright, Chromium 360 x 780, tegen `vite preview` van de fixture-builds (met CSP). Faalt bij een CSP-schending of een consolefout |
| `npm run lint` / `npm run typecheck` | ESLint (ook de zuiverheid van `src/core`) en `vue-tsc` |

Eerste keer Playwright: `npx playwright install chromium`.

## Opbouw

- `src/core/`: pure TypeScript (model, controle, voorsteller, timer). Geen Vue, geen browser-API's, geen klok of toeval; die worden meegegeven.
- `src/store/`, `src/device/`, `src/ui/`: opslag, apparaat-API's en schermen. Alle tekst staat in `src/ui/texts.nl.ts`.
- `src/config.ts`: waarden die uit een besluit volgen (basispad, sleutelvoorvoegsel, themabereik).
- `catalog/`: de gecontroleerde catalogus (`exercises.json`, `sketches/`). Een oefenvorm komt hier pas na de controle op overgenomen KNVB-inhoud.
- `tests/fixtures/`: verzonnen testcatalogi (`node tests/fixtures/make-fixtures.mjs` maakt ze opnieuw).
- `spike/`: losse testpagina uit bouwstap 0, gepubliceerd als `/training/spike/`; geen onderdeel van de app.

## Publiceren

Elke push naar `main` test en publiceert via `.github/workflows/pages.yml`. Tot de echte catalogus er is, staat alleen de spikepagina op Pages (`/training/spike/`); de app wordt getest op fixture-builds maar niet gepubliceerd. Er wordt alleen gepusht na akkoord van de eigenaar van het account, per keer, en niet op een trainingsdag.
