# Acer Atlas v10.8.114 — Maple Society-controle herzien

Deze update maakt de Maple Society-verificatie compacter en verplaatst de uitgebreide nomenclatuurinformatie naar een uitklapbaar paneel op de cultivar-detailpagina.

- De badge in de encyclopedie is compact: **MS** bij een geaccepteerde botanische soortnaam, zonder vinkje.
- De uitgebreide broninformatie staat in een flyout onder de botanische naam; deze opent pas wanneer de gebruiker erop tikt.
- De controle geeft voorrang aan een exacte vermelding met status **Accepted**.
- Vermeldingen met dezelfde spelling maar een andere auteur (homoniemen) worden niet langer als tegenstrijdigheid voor de cultivar behandeld.
- Alleen wanneer er geen eenduidige geaccepteerde vermelding is en de resterende brongegevens echt conflicteren, verschijnt **Bronafwijking**.
- Cultivars zonder bruikbare match krijgen geen storende badge in de kaarten; de toelichting blijft in het flyout beschikbaar op de detailpagina.
- Ondersteuning blijft beschikbaar in Nederlands, Engels, Duits en Frans.

De controle is uitsluitend gericht op de botanische soortnaam. De Maple Society-lijst is geen volledige cultivarlijst en keurt geen cultivarbenamingen of individuele bomen goed.

**Database:** ongewijzigd. De cultivarrecords, namen, synoniemen, botanische classificaties en foto's zijn niet aangepast.

## Installatie
Vervang in de GitHub-hoofdmap:
- `index.html`
- `sw.js`
- `ms-nomenclature.js`

Het bestaande bestand `maple-society-acer-nomenclature-2021.json` blijft ongewijzigd. `cultivar-database.json` hoeft niet opnieuw te worden gepubliceerd.
