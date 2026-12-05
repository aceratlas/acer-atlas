# Acer Atlas — fotowatermerk The Maple Nursery

Deze werkwijze is bedoeld voor foto's waarvan de geregistreerde auteur exact **The Maple Nursery** is.

## Belangrijke uitgangspunten

- Gebruik uitsluitend het oorspronkelijke logo-bestand dat de gebruiker aanlevert.
- Gebruik nooit het nagebouwde SVG-logo of een foto waarop het logo al is ingebakken als bronlogo.
- Bewaar de originele foto ongewijzigd.
- Maak altijd een aparte watermerkkopie.
- Registreer auteur en bron op fotoniveau.
- Andere auteurs krijgen geen The Maple Nursery-watermerk.
- Voer geen bulkverwerking uit voordat de proefafbeelding is goedgekeurd.

## Vastgelegde proefinstellingen

| Instelling | Waarde |
| --- | --- |
| Logobreedte | 25% van fotobreedte |
| Positie | Rechtsonder |
| Randmarge | 2% |
| Witte achtergrond achter logo | 50% dekking |
| Logo | Originele kleuren; niet opnieuw tekenen |
| Uitvoer | WebP-kopie |
| Origineel | Ongewijzigd bewaren |

De witte achtergrond van het logo wordt transparant gemaakt; daarachter komt een witte plaat met 50% dekking. De gekleurde logo-onderdelen blijven zo volledig herkenbaar.

## Eenmalige voorbereiding

Plaats het originele, door de gebruiker aangeleverde logo als:

`assets/the-maple-nursery-original-logo.png`

Dit bestand moet het losse logo op witte achtergrond zijn, niet een reeds bewatermerkte foto. Het bestaande SVG-bestand is uitdrukkelijk geen vervanging.

## Eén foto verwerken

Installeer Sharp (de GitHub Actions-fotoworkflow gebruikt deze dependency al):

```bash
npm install --no-save sharp
```

Voer daarna één foto uit:

```bash
node scripts/watermark-maple-photo.js \
  /pad/naar/first-ghost-origineel.jpg \
  assets/the-maple-nursery-original-logo.png \
  /pad/naar/first-ghost-watermerk.webp \
  "The Maple Nursery"
```

Het script weigert:
- een andere auteur;
- ontbrekende bestanden;
- het overschrijven van de originele foto;
- het overschrijven van een bestaande uitvoer.

## Controle en opschaling

1. Controleer dat de foto daadwerkelijk First Ghost toont.
2. Vergelijk origineel en watermerkkopie op kleur, scherpte en uitsnede.
3. Beoordeel logoformaat, positie en leesbaarheid op een telefoon.
4. Controleer de auteursvermelding en bron-URL in de database.
5. Vraag akkoord op de proefafbeelding.
6. Pas daarna dezelfde routine in gecontroleerde batches toe.
7. Sla per foto zowel de originele bron als de bewerkte kopie en metadata op.

## Database-metadata per foto

Aanbevolen velden:

- `author`: `The Maple Nursery`
- `page_url`: oorspronkelijke productpagina
- `original_url` of beveiligde verwijzing naar het origineel
- `watermarked_url` of verwijzing naar de afgeleide WebP
- `watermark_status`: `applied`
- `watermark_profile`: `maple-nursery-v1`

Gebruik de watermerkkopie voor de galerijweergave; behoud het origineel voor herstel en toekomstige herverwerking.

**Status:** de verwerkingsroutine is voorbereid. De eerste echte proef kan pas worden gegenereerd zodra het losse originele logo-bestand beschikbaar is. Er wordt niet teruggevallen op het nagebouwde SVG-logo.
