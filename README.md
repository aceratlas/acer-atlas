# Acer Atlas v10.8.111 — Maple Society-soortnomenclatuurcontrole

Deze update voegt een zichtbare Maple Society-controle toe aan de encyclopedie:
- Een statuskeurmerk naast de cultivarnaam in de encyclopedie.
- Een toelichting in het cultivarprofiel met de gematchte botanische soortnaam, status, geaccepteerde naam, bronvermeldingen en vergelijkingsdatum.
- Ondersteuning voor Nederlands, Engels, Duits en Frans.
- De controle gebruikt de bestaande referentielijst `maple-society-acer-nomenclature-2021.json` met 2.210 bronvermeldingen.
- De statussen Accepted, Synonym, Unresolved en meerdere/conflicterende vermeldingen worden afzonderlijk getoond.

**Belangrijk:** de Maple Society-lijst is een botanische soorten- en synoniemenlijst, geen volledige cultivarlijst. Het keurmerk controleert daarom uitsluitend de botanische soortnaam en betekent niet dat The Maple Society de cultivar zelf heeft goedgekeurd of dat de identiteit van een fysieke boom is vastgesteld.

De bestaande cultivar-database is niet aangepast. Alle 1.102 cultivarrecords en bestaande foto's blijven ongewijzigd.

## Installatie
Vervang in de GitHub-hoofdmap:
- `index.html`
- `sw.js`
- `ms-nomenclature.js`

Het bestaande bestand `maple-society-acer-nomenclature-2021.json` moet aanwezig blijven. `cultivar-database.json` hoeft niet opnieuw te worden geüpload.
