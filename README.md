# Acer Atlas v10.8.112 — duidelijkere Maple Society-statuslabels

Deze update maakt de Maple Society-nomenatuurcontrole begrijpelijker:
- Nederlandse labels: Geaccepteerde soortnaam, Synoniem, Status onzeker, Verkeerd toegepast, Controle nodig, Niet gevonden en Niet gecontroleerd.
- De afkorting “MS” is uit de badges verwijderd; de bron wordt al duidelijk genoemd in het controlepaneel.
- Bronstatussen in de detailweergave worden vertaald naar de gekozen app-taal.
- “Controle nodig” is een eigen waarschuwing voor meerdere of tegenstrijdige vermeldingen; het is geen officiële Maple Society-status.
- De detailweergave licht toe waarom een onduidelijke match handmatige controle vereist.
- Ondersteuning blijft beschikbaar in Nederlands, Engels, Duits en Frans.

**Belangrijk:** de Maple Society-lijst is een botanische soorten- en synoniemenlijst, geen volledige cultivarlijst. De controle betreft uitsluitend de botanische soortnaam en betekent niet dat The Maple Society de cultivar zelf heeft goedgekeurd of dat de identiteit van een fysieke boom is vastgesteld.

De cultivar-database is niet gewijzigd. Alle bestaande cultivarrecords en foto's blijven ongewijzigd.

## Installatie
Vervang in de GitHub-hoofdmap:
- `index.html`
- `sw.js`
- `ms-nomenclature.js`

Het bestaande bestand `maple-society-acer-nomenclature-2021.json` moet aanwezig blijven. `cultivar-database.json` hoeft niet opnieuw te worden geüpload.
