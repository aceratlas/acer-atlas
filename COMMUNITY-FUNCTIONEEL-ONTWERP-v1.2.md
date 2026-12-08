# Acer Atlas Community — functioneel ontwerp v1.2

**Status:** ontwerp vastgesteld; nog niet geïmplementeerd in de app  
**Doel:** een besloten community voor liefhebbers en verzamelaars van Japanse esdoorns.

## 1. Doel en uitgangspunten

De community is een sociaal onderdeel van Acer Atlas, geen openbaar forum. Leden presenteren hun favoriete cultivars, hun verzameling en eigen foto's. De bestaande encyclopedie en persoonlijke collectie blijven zelfstandig functioneren.

Uitgangspunten:
- Community-inhoud is alleen zichtbaar voor ingelogde leden.
- Alleen geregistreerde leden kunnen bijdragen plaatsen.
- De persoonlijke collectie is standaard privé.
- Communitygegevens en communityfoto's staan los van de officiële encyclopediedatabase en encyclopediefoto's.
- De community werkt online-first; rechten worden server-side gecontroleerd.

## 2. Navigatie

De community bevat vijf hoofdonderdelen:
1. **Ontdek** — recente foto's, populaire foto's en nieuwe leden.
2. **Deel je top 5** — vijf favoriete cultivars, door het lid gerangschikt.
3. **Verzamelingen** — gedeelde ledenverzamelingen.
4. **Fotogalerij** — communityfoto's, doorzoekbaar en filterbaar.
5. **Leden** — ledenoverzicht en zoeken op gebruikersnaam.

## 3. Toegang en ledenprofielen

- Alle communityroutes, profielen, foto's en gedeelde verzamelingen vereisen een geldige ingelogde sessie.
- Niet-ingelogde bezoekers krijgen geen communitygegevens terug.
- Elk lid heeft een profiel met gebruikersnaam, optionele profielfoto en optionele korte beschrijving.
- Zoeken gebeurt op gebruikersnaam.
- E-mailadres, echte naam, account-ID en andere privégegevens zijn nooit openbaar.
- Een lid kan de eigen profielgegevens beheren en het delen van bijdragen uitschakelen.

## 4. Top 5

- Een lid kiest maximaal vijf cultivars uit de Acer Atlas-encyclopedie.
- De volgorde is instelbaar (1 t/m 5).
- Per cultivar kan een korte motivatie worden toegevoegd.
- De top 5 is alleen zichtbaar voor ingelogde communityleden.
- Aanpassen of verwijderen kan op ieder moment.
- Een cultivarverwijzing gebruikt het stabiele encyclopedie-ID; cultivarrecords worden niet gedupliceerd.

## 5. Verzameling delen

In de persoonlijke collectie komt één hoofdschakelaar **Deel mijn verzameling**.

Gedrag:
- Standaard staat delen uit.
- Na inschakelen wordt de bestaande persoonlijke collectie als gedeelde communityweergave gepubliceerd; er is geen dubbele invoer.
- Standaard worden de cultivars uit de collectie gedeeld.
- Per cultivar kan het lid delen uitschakelen.
- Toevoegen, wijzigen of verwijderen in de persoonlijke collectie wordt automatisch doorgevoerd in de gedeelde weergave.
- Een uitgesloten cultivar blijft privé.
- Bij uitschakelen van de hoofdschakelaar wordt de volledige gedeelde verzameling onzichtbaar voor andere leden; de persoonlijke collectie blijft intact.
- Alleen expliciet goedgekeurde velden worden gedeeld. Nooit e-mailadressen, interne account-ID's, aankoopbedragen, privénotities of andere niet-goedgekeurde gegevens.

Weergaven:
- **Lijst:** cultivarnaam en alleen de aanvullende velden die het lid bewust openbaar maakt.
- **Foto's:** visuele tegels op basis van foto's die het lid bewust deelt.
- Bezoekers kunnen wisselen tussen lijst- en fotoweergave.

## 6. Communityfoto's

Leden kunnen één of meerdere eigen foto's uploaden of foto's uit hun persoonlijke collectie selecteren.

Metadata per foto:
- Foto (verplicht).
- Cultivar (koppeling verplicht; als de cultivar niet bekend is, expliciete status **Nog niet gekoppeld**).
- Seizoen: voorjaar, zomer, herfst, winter of onbekend.
- Fot jaar (optioneel).
- Toelichting (optioneel).
- Fotograaf/maker (standaard de uploader, aanpasbaar wanneer de uploader aantoonbaar namens de maker uploadt).

Beheer door de eigenaar:
- Eigen foto's bekijken, toevoegen, metadata aanpassen en verwijderen.
- Verwijderen vraagt om bevestiging.
- De eigenaar kan een foto niet van een ander lid wijzigen of verwijderen.

Fotogalerij:
- Filter op cultivar, seizoen, jaar en gebruikersnaam.
- Sorteren op nieuwste en meeste likes.
- Elke foto toont maker, cultivar, seizoen/jaar en likes.
- Per cultivar is een aparte communityfotoweergave beschikbaar.
- Likes: maximaal één actieve like per gebruiker per foto; opnieuw klikken verwijdert de like. Eigen foto's kunnen niet worden geliket.

## 7. Nomineren voor de encyclopedie

Een lid kan een **eigen communityfoto** nomineren voor opname in de officiële Acer Atlas-encyclopedie.

### 7.1 Nominatie indienen
- Alleen de eigenaar/uploader van de communityfoto kan deze nomineren.
- De foto moet aan een cultivar gekoppeld zijn. Bij status **Nog niet gekoppeld** moet eerst een cultivar worden geselecteerd.
- De uploader bevestigt dat de foto zelf is gemaakt of dat expliciete toestemming bestaat om deze voor de encyclopedie te gebruiken.
- De uploader geeft toestemming voor publicatie in de encyclopedie met naamsvermelding.
- De nominatie bevat foto-ID, cultivar-ID, maker/credit, toelichting en indien bekend seizoen en fot jaar.
- De foto blijft tijdens beoordeling gewoon in de community staan.
- Een foto kan niet meerdere keren tegelijk als open nominatie worden ingediend.

### 7.2 Statussen
Elke nominatie heeft één van deze statussen:
- **Ingediend** — wacht op beoordeling.
- **In beoordeling** — moderator heeft de nominatie opgepakt.
- **Goedgekeurd** — geschikt voor de encyclopedie.
- **Afgewezen** — niet opgenomen; reden wordt aan de inzender getoond.
- **Ingetrokken** — inzender trekt de nominatie terug voordat deze is afgerond.

De inzender ziet de status en eventuele toelichting in **Mijn nominaties**.

### 7.3 Beoordeling door moderator/beheerder
Een afgeschermde beheerpagina toont openstaande nominaties met:
- Foto in voldoende resolutie.
- Cultivar en encyclopediegegevens.
- Gebruikersnaam en fotocredit.
- Seizoen, jaar en toelichting.
- Verklaring over auteursrecht/toestemming.
- Eventuele bestaande encyclopediefoto's ter vergelijking.

De moderator kan:
- Goedkeuren.
- Afwijzen met een reden.
- Terugsturen voor aanvullende informatie.

Alle beslissingen worden gelogd met moderator, tijdstip, status en toelichting. Alleen bevoegde beheerders/moderators mogen beslissen.

### 7.4 Na goedkeuring
- De goedgekeurde foto wordt als afzonderlijk officieel encyclopedie-item gepubliceerd of als nieuwe foto aan de juiste cultivar toegevoegd.
- De communityfoto blijft behouden op de oorspronkelijke communitypost.
- De encyclopedieversie krijgt een eigen officiële opslagreferentie; zij mag niet afhankelijk zijn van de communityfoto-URL.
- De fotograaf wordt zichtbaar vermeld bij de encyclopediefoto.
- De goedkeuring wijzigt geen andere cultivarvelden en overschrijft of verwijdert nooit bestaande foto's.
- De publicatie wordt gelogd zodat terug te vinden is welke communitynominatie de encyclopediefoto heeft opgeleverd.

### 7.5 Intrekken van toestemming en verwijdering
- De maker kan een nominatie intrekken zolang deze nog niet is goedgekeurd.
- Na publicatie kan de maker een verzoek indienen om de encyclopediefoto te verwijderen wegens ingetrokken toestemming of een rechtenkwestie.
- Een beheerder beoordeelt dat verzoek; verwijdering wordt gelogd.
- Het verwijderen van een communitypost mag een reeds goedgekeurde encyclopediefoto niet onbedoeld kapotmaken. De officiële kopie en rechtenregistratie worden afzonderlijk beheerd.

## 8. Moderatie en meldingen

- Leden kunnen een foto of profiel melden.
- Meldingen bevatten item-ID, melder, categorie, toelichting en tijdstip.
- Moderators krijgen een afgeschermde wachtrij.
- Mogelijke acties: melding sluiten, inhoud verbergen tijdens onderzoek, inhoud verwijderen of account tijdelijk beperken.
- Moderatieacties worden gelogd.
- Een melding is geen automatische verwijdering.
- De community heeft in de eerste versie geen reacties, privéberichten of volgfunctie.

## 9. Gegevensopslag en beveiliging

Voorgestelde scheiding:
- **Firebase Authentication:** identiteit en ingelogde sessie.
- **Firestore:** communityprofielen, gedeelde collectie-indexen, top 5, fotometadata, likes, nominaties en moderatielog.
- **Cloudflare R2:** communityfoto's en afzonderlijke goedgekeurde officiële fotokopieën.
- **Cloudflare Worker:** geautoriseerde upload-, lees-, wijzigings-, nominatie- en publicatiehandelingen.

Beveiliging:
- Iedere mutatie controleert server-side de Firebase ID-token en eigenaarschap/rol.
- Alleen ingelogde leden kunnen communitydata lezen.
- Alleen de eigenaar kan eigen profiel, collectiepublicatie en communityfoto's wijzigen.
- Alleen moderators/beheerders kunnen nominaties beoordelen of moderatie uitvoeren.
- Een client mag nooit zelf een nominatie op **Goedgekeurd** zetten of rechtstreeks de officiële encyclopediedatabase wijzigen.
- Bestandsvalidatie, limieten, veilige bestandsnamen en uploadcontrole zijn verplicht.
- De community-API mag geen geheime Worker-sleutels aan de browser blootstellen.

## 10. Eerste ontwikkelversie en fasering

**Fase 1 — toegang en profielen**
- Community alleen voor ingelogde leden.
- Profielen en zoeken op gebruikersnaam.

**Fase 2 — verzameling en top 5**
- Eénknopsdeling van persoonlijke collectie.
- Privacy per cultivar en automatisch bijwerken.
- Lijst- en fotoweergave.
- Top 5 beheren en publiceren.

**Fase 3 — fotogalerij**
- Uploaden, metadata, beheer, filters en likes.
- Communityfoto's gescheiden van encyclopediefoto's.

**Fase 4 — nominatie en moderatie**
- Nominatie indienen en volgen.
- Moderatiewachtrij, goedkeuren/afwijzen en auditlog.
- Veilige kopie/publicatie naar encyclopedie met fotocredit.

**Fase 5 — ontdekpagina**
- Recente en populaire bijdragen en nieuwe leden.

## 11. Acceptatiecriteria voor de nominatiefunctie

De functie is pas gereed wanneer:
1. Een ingelogd lid uitsluitend een eigen foto kan nomineren.
2. Een niet-ingelogde bezoeker geen nominaties of communityfoto's kan bekijken.
3. De nominatie de correcte cultivar-ID en maker-credit bevat.
4. Een gewone gebruiker de status of goedkeuring niet kan vervalsen.
5. Een moderator een nominatie kan goedkeuren, afwijzen of terugsturen.
6. Een goedgekeurde foto als afzonderlijke officiële kopie wordt opgeslagen.
7. Bestaande encyclopediefoto's onaangetast blijven.
8. De maker bij de encyclopediefoto wordt vermeld.
9. De inzender de status en afwijsreden kan terugzien.
10. Alle moderatie- en publicatiehandelingen controleerbaar worden gelogd.

---

**Implementatiegrens:** dit bestand legt de gewenste werking vast. Het aanpassen van de app, Firestore-regels, Worker-endpoints, R2-opslag en live publicatie is een afzonderlijke ontwikkelstap. Er wordt door deze specificatie geen bestaande gebruikersdata of encyclopedie-inhoud gewijzigd.
