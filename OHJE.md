# Salkkuseuranta – asennusohje

Sovellus on verkkosovellus, jonka asennat puhelimen Chromesta aloitusnäytölle. Kurssit tulevat Yahoo Financesta Cloudflare Workerin (välityspalvelun) kautta.

## Tiedostot

| Tiedosto | Mihin |
|---|---|
| `index.html` | Itse sovellus (GitHub Pages) |
| `manifest.webmanifest` | Asennustiedot (GitHub Pages) |
| `sw.js` | Toimii ilman verkkoa (GitHub Pages) |
| `icon.svg` | Sovelluksen kuvake (GitHub Pages) |
| `worker.js` | Välityspalvelu (Cloudflare) |

## A. Cloudflare Worker

Jos Worker on jo tehty ja `…/summary?s=SAMPO.HE` toimii, voit silti päivittää sen tähän versioon, koska siinä on myös osakehaku:

1. Kirjaudu osoitteessa dash.cloudflare.com ja avaa **Workers & Pages** → oma Workerisi → **Edit code**.
2. Poista vanha koodi, liitä tilalle `worker.js`:n sisältö ja paina **Deploy**.
3. Kokeile selaimessa: `https://<workerisi-osoite>/chart?s=SAMPO.HE` ja `https://<workerisi-osoite>/search?q=sampo`.

## A2. Osakelistan synkronointi (PC ja puhelin)

Jotta yhdellä laitteella tehdyt muutokset osakelistaan näkyvät muillakin, Worker tallentaa listan Cloudflaren KV-tilaan.

1. Päivitä Workerin koodi uusimpaan `worker.js`:ään (kohta A).
2. Cloudflaressa **Storage & Databases → KV → Create** (tai **Create namespace**), nimeksi esim. `salkku`.
3. Avaa oma Workerisi → **Settings → Bindings → Add → KV namespace**. Variable name `SALKKU` (isoilla kirjaimilla), namespace edellä luotu `salkku`. Tallenna / **Deploy**.
4. Tarkista: `https://<workerisi-osoite>/` näyttää `"sync":true`.
5. Sovelluksessa ⚙ → **Synkronointiavain**: keksi vähintään 8 merkin salasanamainen teksti ja kirjoita **sama** avain jokaiseen laitteeseen. Paina **Tallenna**.
   - Tee tämä ensin laitteella, jossa on ajantasainen osakelista. Sen lista tallentuu Workeriin.
   - Kun avain lisätään toiselle laitteelle, se hakee listan Workerista ja korvaa omansa.

Tämän jälkeen muutokset siirtyvät automaattisesti: sovellus hakee listan avautuessaan ja minuutin välein. Jos kaksi laitetta muuttaa listaa samaan aikaan, viimeisin tallennus jää voimaan. Avain toimii salasanana: kuka tahansa avaimen ja Workerin osoitteen tietävä näkee listan, joten älä käytä liian helppoa avainta.

## B. GitHub Pages

1. Avaa repository github.com/vmoviitanen-gif/Salkku.
2. **Settings → Pages**: Source **Deploy from a branch**, Branch `main` ja kansio `/ (root)`, paina **Save**.
3. Noin minuutin päästä sovellus on osoitteessa `https://vmoviitanen-gif.github.io/Salkku/`.

## C. Asennus puhelimeen

1. Avaa yllä oleva osoite Android-puhelimen Chromessa.
2. Valitse ⋮ → **Asenna sovellus** (tai **Lisää aloitusnäytölle**).
3. Avaa sovellus ja paina ⚙:
   - **Cloudflare Workerin osoite**, esim. `https://salkku.nimesi.workers.dev`
   - **Omat osakkeet**: hae nimellä (esim. "Sampo") tai kirjoita tunnus (`SAMPO.HE`), sitten kappalemäärä ja hankintahinta.
4. Paina **Tallenna**.

Ennen kuin Workerin osoite on lisätty, sovellus näyttää keksittyä esimerkkisalkkua.

## D. Inderes-suositukset

1. claude.ai → Asetukset → Yhteydet → **Lisää oma yhteys**: nimi `Inderes`, osoite `https://mcp.inderes.com`.
2. Kirjaudu Inderes Premium -tunnuksillasi.
3. Avaa Inderes-näkymä salkkusovelluksen etusivun painikkeesta.

## Mitä sovellus näyttää

- **Etusivu:** salkun arvo euroina (USA-osakkeet päivän EUR/USD-kurssilla), päivän muutos, kokonaistuotto, osuudet ja jokaisen osakkeen kurssi, päivän muutos, tuotto ja suunta. Päivittyy 20 sekunnin välein.
- **Osakkeen tiedot:** 12 kk kurssikuvaaja ja 50 päivän keskiarvo, 52 viikon vaihteluväli, P/E, osinkotuotto, beta ja markkina-arvo.
- **Suunta:** −100…+100, laskettu osinkokorjatusta kurssihistoriasta (viikko, kuukausi, 3, 6 ja 12 kk sekä 50 ja 200 päivän keskiarvot). Ei ennuste eikä sijoitusneuvontaa.
- **Toimialavertailu:** enintään viisi saman toimialan yhtiötä (Helsingin osakkeille Helsingin yhtiöt) päivän, 3 kk:n ja 12 kk:n tuotoilla.
- **Analyytikot:** Yahoon konsensus, keskimääräinen tavoitehinta ja suositusten jakauma kuukausittain.
