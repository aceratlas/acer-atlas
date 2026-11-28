const corsHeaders = {

  "Access-Control-Allow-Origin": "https://aceratlas.github.io",

  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",

  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Atlas-Key",

  "Content-Type": "application/json; charset=utf-8",

  "Vary": "Origin"

};



const WORKER_VERSION = "0.7.2";

const AI_MODEL = "@cf/zai-org/glm-4.7-flash";



function response(data, status = 200) {

  return new Response(JSON.stringify(data), {

    status,

    headers: corsHeaders

  });

}



function cleanHtml(html) {

  return html

    .replace(/<script[\s\S]*?<\/script>/gi, " ")

    .replace(/<style[\s\S]*?<\/style>/gi, " ")

    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")

    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")

    .replace(/<!--[\s\S]*?-->/g, " ")

    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi, "\n")

    .replace(/<[^>]+>/g, " ")

    .replace(/&nbsp;/gi, " ")

    .replace(/&amp;/gi, "&")

    .replace(/&quot;/gi, '"')

    .replace(/&apos;|&#39;/gi, "'")

    .replace(/&lt;/gi, "<")

    .replace(/&gt;/gi, ">")

    .replace(/&#(\d+);/g, (_, n) =>

      String.fromCodePoint(Number(n))

    )

    .replace(/&#x([0-9a-f]+);/gi, (_, n) =>

      String.fromCodePoint(parseInt(n, 16))

    )

    .replace(/\s+/g, " ")

    .trim();

}



function safeUrl(value) {

  const url = new URL(value);



  if (!["http:", "https:"].includes(url.protocol)) {

    throw new Error("Alleen http- en https-links zijn toegestaan.");

  }



  const host = url.hostname.toLowerCase();



  if (

    url.username ||

    url.password ||

    host === "localhost" ||

    host.endsWith(".local") ||

    host.endsWith(".internal") ||

    host.endsWith(".localhost") ||

    /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||

    host.includes(":") ||

    host === "0.0.0.0"

  ) {

    throw new Error("Deze host is niet toegestaan.");

  }



  return url;

}



async function readSource(value) {

  const url = safeUrl(value);



  const res = await fetch(url.href, {

    headers: {

      "User-Agent": "AcerAtlasResearchBot/1.0",

      "Accept": "text/html,application/xhtml+xml"

    },

    // Alleen de opgegeven URL ophalen. Geen automatische redirect-ketens volgen.
    redirect: "manual",

    signal: AbortSignal.timeout(12000)

  });



  if (res.status >= 300 && res.status < 400) {
    throw new Error("Bron verwijst door; gebruik de uiteindelijke URL rechtstreeks: " + url.hostname);
  }

  if (!res.ok) {
    throw new Error("Bron niet bereikbaar (" + res.status + "): " + url.hostname);
  }



  const finalUrl = safeUrl(res.url || url.href);

  const type = res.headers.get("content-type") || "";



  if (

    !type.includes("text/html") &&

    !type.includes("application/xhtml+xml")

  ) {

    throw new Error("Geen HTML-pagina: " + finalUrl.hostname);

  }



  const html = (await res.text()).slice(0, 1000000);



  const title = html.match(

    /<title[^>]*>([\s\S]*?)<\/title>/i

  );



  const text = cleanHtml(html).slice(0, 12000);



  return {

    url: finalUrl.href,

    title: title ? cleanHtml(title[1]) : finalUrl.hostname,

    text

  };

}



function getAiText(result) {

  if (typeof result === "string") {

    return result;

  }



  if (typeof result?.response === "string") {

    return result.response;

  }



  const content = result?.choices?.[0]?.message?.content;



  if (typeof content === "string" && content.trim()) {

    return content;

  }



  if (Array.isArray(content)) {

    const text = content

      .filter(item => item.type === "text")

      .map(item => item.text)

      .join("\n");



    if (text.trim()) {

      return text;

    }

  }



  throw new Error(

    "Cloudflare AI heeft geen tekstinhoud teruggegeven."

  );

}



function extractJson(value) {

  const cleaned = value

    .replace(/\`\`\`(?:json)?/gi, "")

    .trim();



  const start = cleaned.indexOf("{");

  const end = cleaned.lastIndexOf("}");



  if (start < 0 || end <= start) {

    throw new Error("AI gaf geen geldig JSON-voorstel terug.");

  }



  return JSON.parse(cleaned.slice(start, end + 1));

}



// Correctie van botanische tegenstrijdigheden*

function correctBotanicalData(data) {

  const species = String(data.species || "").toLowerCase();



  if (species === "acer palmatum") {

    if (typeof data.foliage === "string") {

      data.foliage = data.foliage

        .replace(/\bwintergroen\b/gi, "")

        .replace(/\s*,\s*,/g, ",")

        .replace(/^\s*,|,\s*$/g, "")

        .replace(/\s+/g, " ")

        .trim();



      if (!data.foliage) {

        data.foliage = "Bladverliezend";

      }

    }



    if (typeof data.traits?.nl === "string") {

      data.traits.nl = data.traits.nl.replace(

        /\bwintergroen\b/gi,

        "bladverliezend"

      );

    }



    if (typeof data.traits?.en === "string") {

      data.traits.en = data.traits.en.replace(

        /\bevergreen\b/gi,

        "deciduous"

      );

    }

  }



  return data;

}



// Vertaling van bekende groeivormen*

function normalizeGrowthHabit(value) {

  if (typeof value !== "string") return value;



  const key = value

    .toLowerCase()

    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "")

    .trim();



  const translations = {

    "erige": "Opgaand",

    "upright": "Opgaand",

    "erect": "Opgaand",

    "etale": "Spreidend",

    "spreading": "Spreidend",

    "retombant": "Hangend",

    "weeping": "Treurend",

    "pleureur": "Treurend",

    "pendulous": "Hangend",

    "arrondi": "Rond",

    "rounded": "Rond",

    "buissonnant": "Bossig",

    "bushy": "Bossig",

    "compact": "Compact",

    "en boule": "Bolvormig",

    "mounding": "Koepelvormig",

    "columnar": "Zuilvormig"

  };



  return translations[key] || value;

}




// Multi-source cultivar research helpers (v0.5.1).
const SOURCE_CACHE_TTL = 86400;
const MAX_SOURCE_COUNT = 12;
const MAX_SOURCE_TEXT = 6500;

async function readSourceCached(value) {
  const url = safeUrl(value);
  const cache = caches.default;
  const cacheKey = new Request(url.href, { method: "GET" });
  try {
    const cached = await cache.match(cacheKey);
    if (cached) return await cached.json();
  } catch { /* cache is an optimization; source retrieval must still work */ }

  const source = await readSource(url.href);
  try {
    await cache.put(cacheKey, new Response(JSON.stringify(source), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "public, max-age=" + SOURCE_CACHE_TTL
      }
    }));
  } catch { /* cache may be unavailable for a particular URL */ }
  return source;
}

function sourcePriority(source) {
  const host = (() => {
    try { return new URL(source.url).hostname.toLowerCase().replace(/^www\./, ""); }
    catch { return ""; }
  })();
  const label = String(source.title || "").toLowerCase();

  // Vaste Acer Atlas-bronvolgorde: Esveld > MrMaple > Maple Nursery Belgium > Baumschule Nielsen > overige bronnen.
  if (host === "esveld.nl" || host.endsWith(".esveld.nl") || label.includes("esveld")) return 1;
  if (host === "mrmaple.com" || host.endsWith(".mrmaple.com") || label.includes("mrmaple")) return 2;
  if (host.includes("maple-nursery") || host.includes("maplenursery") || label.includes("maple nursery belgium")) return 3;
  if (host.includes("nielsen") || label.includes("baumschule nielsen")) return 4;
  return 5;
}

function orderSourcesByPriority(sources) {
  return [...sources].sort((a, b) =>
    sourcePriority(a) - sourcePriority(b) ||
    String(a.url).localeCompare(String(b.url))
  );
}

// Brave Search discovery using the existing Cloudflare secret BRAVE_SEARCH_API_KEY.
const BRAVE_SEARCH_ENDPOINT = 'https://api.search.brave.com/res/v1/web/search';
async function braveSearch(query, apiKey) {
  const url = new URL(BRAVE_SEARCH_ENDPOINT); url.searchParams.set('q', query); url.searchParams.set('count', '10'); url.searchParams.set('safesearch', 'moderate');
  const res = await fetch(url.href, { headers: { Accept: 'application/json', 'X-Subscription-Token': apiKey }, signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('Brave Search HTTP ' + res.status + ': ' + query);
  const payload = await res.json();
  return (payload.web?.results || []).map(x => ({ title: String(x.title || '').slice(0,240), url: String(x.url || ''), description: String(x.description || '').slice(0,600) })).filter(x => x.url);
}
function cultivarSearchQueries(name) {
  const subject = '"' + name.replace(/"/g, '') + '"';
  return [
    'site:esveld.nl ' + subject + ' Acer cultivar',
    'site:esveld.nl ' + subject + ' hoogte breedte groei',
    'site:esveld.nl ' + subject + ' blad voorjaar zomer herfst winter',
    subject + ' Acer cultivar height width 10 years',
    subject + ' Acer cultivar growth rate growth habit shape',
    subject + ' Acer cultivar selector introducer discovered introduced year origin',
    subject + ' Acer cultivar spring summer foliage leaf characteristics',
    subject + ' Acer cultivar autumn colour fall color winter',
    subject + ' Acer cultivar plant group synonyms hardiness'
  ];
}
async function discoverCultivarSources(name, apiKey) {
  if (!apiKey) throw new Error('Cloudflare-secret BRAVE_SEARCH_API_KEY ontbreekt in deze Worker-deployment.');
  const queries = cultivarSearchQueries(name), hits = [], searchErrors = [];
  for (const query of queries) { try { for (const hit of await braveSearch(query, apiKey)) hits.push({ ...hit, query }); } catch (e) { searchErrors.push({ query, error: e.message }); } }
  if (!hits.length) throw new Error('Brave Search leverde geen resultaten op. ' + searchErrors.map(x => x.error).join('; '));
  const unique = new Map();
  for (const hit of hits) { try { const u = safeUrl(hit.url); const key = u.origin + u.pathname.replace(/\/$/, ''); if (!unique.has(key)) unique.set(key, hit); } catch {} }
  const ranked = [...unique.values()].sort((a,b) => sourcePriority({url:a.url,title:a.title}) - sourcePriority({url:b.url,title:b.title}));
  const errors = [];
  // Reject search hits that do not identify the exact cultivar. This prevents generic Acer pages
  // from occupying the limited source slots or being treated as cultivar evidence.
  const needle = name.toLocaleLowerCase().replace(/[’‘]/g, "'").trim();
  const relevant = ranked.filter(hit => {
    const haystack = (String(hit.title || '') + ' ' + String(hit.url || '') + ' ' + String(hit.description || '')).toLocaleLowerCase().replace(/[’‘]/g, "'");
    return haystack.includes(needle);
  });
  const selected = relevant.slice(0, MAX_SOURCE_COUNT);
  const fetched = await Promise.all(selected.map(async hit => {
    try { const source = await readSource(hit.url); source.title = source.title || hit.title; source.search_snippet = hit.description; source.search_query = hit.query; return source; }
    catch (e) { errors.push({ url: hit.url, error: e.message }); return null; }
  }));
  const sources = fetched.filter(Boolean).filter(source => {
    const text = (String(source.title || '') + ' ' + String(source.text || '')).toLocaleLowerCase().replace(/[’‘]/g, "'");
    return text.includes(needle);
  });
  if (!sources.length) throw new Error('Er zijn zoekresultaten gevonden, maar geen opgehaalde pagina noemt de exacte cultivarnaam. Er wordt geen generieke Acer-pagina als bewijs gebruikt. ' + errors.slice(0,3).map(x => x.error).join('; '));
  const ordered = orderSourcesByPriority(sources);
  const esveldSources = ordered.filter(source => sourcePriority(source) === 1);
  return { sources: ordered, esveld_found: esveldSources.length > 0, esveld_source_count: esveldSources.length, query_count: queries.length, result_count: hits.length, relevant_result_count: relevant.length, errors, search_errors: searchErrors };
}

function buildCultivarPrompt(name, sources, userNotes = "") {
  const sourceText = sources.map((source, index) =>
    "BRON " + (index + 1) +
    "\nURL: " + source.url +
    "\nPAGINATITEL: " + source.title +
    "\nINHOUD:\n" + String(source.text || "").slice(0, MAX_SOURCE_TEXT)
  ).join("\n\n");

  return `Je bent de bronkritische gegevensredacteur van Acer Atlas.
Onderzoek uitsluitend de cultivar: ${name}.

VERPLICHTE ONDERZOEKSVOLGORDE:
1. Zoek Esveld altijd eerst en gericht op de exacte cultivarnaam. Esveld is de primaire en leidende bron voor Acer Atlas.
2. Lees de gevonden Esveld-pagina volledig binnen de opgehaalde paginatekst en beoordeel elk databaseveld afzonderlijk.
3. Neem alle expliciet vermelde Esveld-informatie over in het bijbehorende veld. Behandel die informatie als correct en leidend; andere bronnen mogen een Esveld-waarde nooit vervangen of overschrijven.
4. Zoek daarna pas bij MrMaple, Maple Nursery Belgium, Baumschule Nielsen en overige betrouwbare bronnen. Gebruik deze uitsluitend om velden aan te vullen die Esveld niet behandelt.
5. Als een andere bron een veld tegenspreekt dat Esveld wél behandelt, behoud de Esveld-waarde en registreer de afwijking in conflicts met beide bronnen. Als Esveld dat veld niet behandelt, mag de best onderbouwde aanvullende bron worden gebruikt.
6. Gebruik per ingevuld veld een letterlijk citaat uit de bijbehorende opgehaalde bron en de exacte URL. Ontbreekt bewijs, laat het veld leeg. Gebruik geen eigen voorkennis.

BRONPRIORITEIT: Esveld is een harde veldspecifieke voorrang, geen algemene sorteervoorkeur. Esveld wint altijd voor een kenmerk dat op de Esveld-pagina staat. Andere bronnen vullen uitsluitend ontbrekende kenmerken aan.

Beoordeel elk kenmerk afzonderlijk:
- Hoogte en breedte: vul uitsluitend hoogte na 10 jaar en breedte na 10 jaar in. Gebruik alleen een bron die expliciet een maat na 10 jaar vermeldt. Een volwassen eindmaat, maximale maat of maat zonder tijdscontext mag NOOIT in deze velden terechtkomen. Leid geen 10-jaarsmaat af en reken geen andere maat om. Als de bron alleen een volwassen of contextloze maat geeft, laat het 10-jaarsveld leeg.
- Groeisnelheid en groeivorm: alleen invullen als de bron dit expliciet ondersteunt. Leid 'compact' niet af tot 'bolvormig' of 'langzaam'.
- Selecteur, ontdekker en introduceur: gebruik de juiste rol. Noem Dick van der Maat niet automatisch voor iedere cultivar die op zijn website staat.
- Introductiejaar: publicatie-, prijs- of auteursrechtjaar is geen introductiejaar.
- Algemene kenmerken (traits.nl): schrijf maximaal TWEE korte zinnen. Beschrijf uitsluitend wat deze cultivar als geheel onderscheidt, bijvoorbeeld een bijzondere algemene eigenschap of opvallend karakter dat niet al in een eigen veld thuishoort. Herhaal NOOIT bladkenmerken, bladkleuren per seizoen, herfstkleur, hoogte, breedte, groeisnelheid, groeivorm, bloei, vruchten, bast, standplaats, bodem, waterbehoefte of winterhardheid; die horen uitsluitend in hun eigen velden. Geen opsommingen, geen puntkomma-ketens, geen kwekerijreclame, geen vergelijkingen met andere cultivars tenzij die vergelijking essentieel en expliciet onderbouwd is. Als er geen onderscheidend algemeen kenmerk met bronbewijs is, laat traits.nl leeg/weg. Maximaal twee zinnen, samen bij voorkeur 20–40 woorden. Koppel iedere feitelijke bewering aan field_evidence.description met exacte URL en letterlijk citaat.
- Seizoenskenmerken: voorjaar, zomer, herfst en winter strikt gescheiden; geen ontbrekende seizoenen aanvullen.
- Plantgroep en klimaatzone: alleen invullen bij expliciete cultivarvermelding.
- Synoniemen: alleen opnemen als de bron een synoniem expliciet noemt.

BRONPRIORITEIT bij hetzelfde kenmerk en dezelfde cultivar: 1 Esveld, 2 MrMaple, 3 Maple Nursery Belgium, 4 Baumschule Nielsen, 5 overige betrouwbare bronnen. Deze volgorde is alleen een tie-breaker wanneer beide bronnen aantoonbaar hetzelfde kenmerk behandelen. Verberg afwijkende waarden niet: zet beide waarden met hun bron in conflicts.

BEWIJSPLICHT:
- Voor ieder ingevuld kenmerk geef je field_evidence met de exacte URL en een letterlijk citaat uit de inhoud van die bron.
- Het citaat moet het ingevulde gegeven daadwerkelijk ondersteunen; parafraseer het citaat niet.
- Gebruik uitsluitend URL's die hieronder staan.
- Als een citaat niet beschikbaar is, laat het kenmerk weg.
- Neem geen bron op als bewijs voor een kenmerk dat er niet in staat.
- Geen "Onbekend", "Unknown", lege strings of null gebruiken.
- Gebruik Nederlands voor groeisnelheid en groeivorm. Behoud maten en eenheden zoals de bron ze geeft.

Geef uitsluitend geldig JSON terug met deze structuur (laat onbewezen velden weg):
{
  "name": "${name}",
  "accepted_name": "",
  "species": "",
  "synonyms": [],
  "plant_group": "",
  "selector_or_introducer": "",
  "introduction_year": 0,
  "height_after_10_years": "",
  "width_after_10_years": "",
  "growth_rate": "",
  "growth_habit": "",
  "climate_zone": "",
  "description": "",
  "seasons": {"spring": "", "summer": "", "autumn": "", "winter": ""},
  "field_evidence": {
    "height_after_10_years": {"url": "", "quote": ""},
    "width_after_10_years": {"url": "", "quote": ""},
    "growth_rate": {"url": "", "quote": ""},
    "growth_habit": {"url": "", "quote": ""},
    "selector_or_introducer": {"url": "", "quote": ""},
    "introduction_year": {"url": "", "quote": ""},
    "plant_group": {"url": "", "quote": ""},
    "climate_zone": {"url": "", "quote": ""},
    "description": {"url": "", "quote": ""},
    "seasons.spring": {"url": "", "quote": ""},
    "seasons.summer": {"url": "", "quote": ""},
    "seasons.autumn": {"url": "", "quote": ""},
    "seasons.winter": {"url": "", "quote": ""}
  },
  "conflicts": [],
  "sources": []
}

GEPLAKTE BRONTEKST (gebruik deze samen met de bronpagina’s; alleen tekst die niet in de bronpagina’s terugkomt krijgt in de uitvoer het label Niet geverifieerd):
${userNotes || "Geen geplakte brontekst."}

BRONMATERIAAL:
${sourceText}`;
}

async function runCultivarAi(env, name, sources, userNotes = "") {
  const prompt = buildCultivarPrompt(name, sources, userNotes);
  const result = await env.AI.run(AI_MODEL, {
    messages: [
      {
        role: "system",
        content: "Je bent de gegevensredacteur van Acer Atlas. Geef uitsluitend één geldig JSON-object terug. Geen Markdown, geen toelichting en geen denkuitvoer. Gebruik uitsluitend de via Brave Search gevonden en daadwerkelijk opgehaalde bronpagina’s. Geen eigen voorkennis."
      },
      { role: "user", content: prompt }
    ],
    max_completion_tokens: 4200,
    temperature: 0.1,
    chat_template_kwargs: { enable_thinking: false, clear_thinking: true },
    response_format: { type: "json_object" }
  });
  const data = extractJson(getAiText(result));
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("AI-resultaat is geen geldig JSON-object.");
  }
  return data;
}

function missingResearchFields(data) {
  const isMissing = value => value === undefined || value === null || value === "" || /^onbekend$|^unknown$/i.test(String(value).trim());
  const fields = [];
  const checks = {
    seasons: [data.seasons?.spring, data.seasons?.summer, data.seasons?.autumn, data.seasons?.winter],
    growth: [data.height_after_10_years, data.width_after_10_years, data.growth_rate, data.growth_habit],
    history: [data.selector_or_introducer, data.introduction_year],
    plant_group: [data.plant_group],
    climate_zone: [data.climate_zone]
  };
  for (const [group, values] of Object.entries(checks)) {
    if (values.some(isMissing)) fields.push(group);
  }
  return fields;
}

function validateFieldSources(data, sources, userNotes = "") {
  const byUrl = new Map(sources.map(source => [source.url, source]));
  const evidence = data.field_evidence && typeof data.field_evidence === "object" ? data.field_evidence : {};
  const validated = {};
  const normalize = value => String(value || "").toLowerCase().replace(/\s+/g, " ").replace(/[“”‘’"'.,;:!?()[\]{}]/g, "").trim();
  const hasProof = field => {
    const item = evidence[field];
    if (!item || typeof item !== "object" || typeof item.url !== "string" || typeof item.quote !== "string") return false;
    if (item.quote.trim().length < 12) return false;
    if (item.url === "user-input://provided-notes") return Boolean(userNotes.trim()) && normalize(userNotes).includes(normalize(item.quote));
    const source = byUrl.get(item.url);
    if (!source) return false;
    const pageText = normalize(source.text);
    const quote = normalize(item.quote);
    return quote.length >= 12 && pageText.includes(quote);
  };
  const simpleFields = ["height_after_10_years","width_after_10_years","growth_rate","growth_habit","selector_or_introducer","introduction_year","plant_group","climate_zone","description"];
  for (const field of simpleFields) {
    if (data[field] !== undefined && data[field] !== null && data[field] !== "" && hasProof(field)) {
      validated[field] = evidence[field].url;
    } else {
      delete data[field];
    }
  }
  if (data.seasons && typeof data.seasons === "object") {
    for (const season of ["spring","summer","autumn","winter"]) {
      const key = "seasons." + season;
      if (data.seasons[season] !== undefined && hasProof(key)) validated[key] = evidence[key].url;
      else delete data.seasons[season];
    }
    if (!Object.keys(data.seasons).length) delete data.seasons;
  }
  // Synonyms are only retained when each synonym has a verifiable field citation.
  if (Array.isArray(data.synonyms) && data.synonyms.length) {
    if (hasProof("synonyms")) validated.synonyms = evidence.synonyms.url;
    else delete data.synonyms;
  }
  data.field_sources = validated;
  data.field_evidence = Object.fromEntries(Object.entries(evidence).filter(([key]) => validated[key] || (key === "synonyms" && validated.synonyms)));
  data.sources = sources.map(source => ({ title: source.title, url: source.url }));
  return data;
}

// Firebase Authentication: verify ID tokens before accessing personal R2 objects.
const FIREBASE_PROJECT_ID = "acer-atlas";
const FIREBASE_ISSUER = "https://securetoken.google.com/acer-atlas";
const FIREBASE_JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let firebaseJwksCache = null;
let firebaseJwksExpiresAt = 0;

function decodeBase64UrlJson(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - normalized.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}

async function getFirebaseJwks() {
  if (firebaseJwksCache && Date.now() < firebaseJwksExpiresAt) {
    return firebaseJwksCache;
  }

  const jwksResponse = await fetch(FIREBASE_JWKS_URL, {
    signal: AbortSignal.timeout(10000)
  });
  if (!jwksResponse.ok) {
    throw new Error("Firebase-verificatiesleutels konden niet worden opgehaald.");
  }

  const jwks = await jwksResponse.json();
  const cacheControl = jwksResponse.headers.get("Cache-Control") || "";
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  firebaseJwksCache = jwks;
  firebaseJwksExpiresAt = Date.now() + Math.min(Math.max(maxAge, 60), 86400) * 1000;
  return jwks;
}

async function verifyFirebaseUser(request) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) {
    throw new Error("Je moet ingelogd zijn met een geverifieerd Acer Atlas-account.");
  }

  const token = authorization.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Ongeldig Firebase-inlogtoken.");

  const header = decodeBase64UrlJson(parts[0]);
  const claims = decodeBase64UrlJson(parts[1]);

  if (header.alg !== "RS256" || !header.kid) {
    throw new Error("Onjuist type Firebase-inlogtoken.");
  }

  const now = Math.floor(Date.now() / 1000);
  if (
    claims.aud !== FIREBASE_PROJECT_ID ||
    claims.iss !== FIREBASE_ISSUER ||
    typeof claims.sub !== "string" ||
    !claims.sub ||
    claims.sub.length > 128 ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now ||
    !Number.isFinite(claims.iat) ||
    claims.iat > now + 60 ||
    claims.email_verified !== true
  ) {
    throw new Error("Firebase-token is verlopen of het e-mailadres is niet geverifieerd.");
  }

  const jwks = await getFirebaseJwks();
  const jwk = (jwks.keys || []).find(key => key.kid === header.kid && key.kty === "RSA");
  if (!jwk) {
    firebaseJwksExpiresAt = 0;
    throw new Error("Firebase-token sleutel niet gevonden. Log opnieuw in en probeer het nogmaals.");
  }

  const publicKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signatureText = parts[2].replace(/-/g, "+").replace(/_/g, "/");
  const signaturePadded = signatureText + "=".repeat((4 - signatureText.length % 4) % 4);
  const signatureBinary = atob(signaturePadded);
  const signature = Uint8Array.from(signatureBinary, char => char.charCodeAt(0));
  const signedData = new TextEncoder().encode(parts[0] + "." + parts[1]);

  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    publicKey,
    signature,
    signedData
  );
  if (!valid) throw new Error("Firebase-token handtekening is ongeldig.");

  return { uid: claims.sub };
}

function accountError(message, status = 401) {
  return response({ success: false, error: message }, status);
}


// Account datasets retained from Worker 0.4.3.
const ATLAS_DATASETS = new Set(["collection", "wishlist", "seedlings"]);
const ATLAS_DATA_MAX_BYTES = 20 * 1024 * 1024;

function atlasDataKey(uid, dataset) {
  return "users/" + uid + "/data/" + dataset + ".json";
}

async function handleAtlasAccountDataRequest(request, env, url, user) {
  const match = url.pathname.match(/^\/account\/data\/(collection|wishlist|seedlings)$/);
  if (!match || !ATLAS_DATASETS.has(match[1])) {
    return accountError("Onbekende dataset.", 404);
  }

  const dataset = match[1];
  const objectKey = atlasDataKey(user.uid, dataset);

  if (request.method === "GET") {
    const object = await env.ATLAS_R2.get(objectKey);
    if (!object) {
      return response({ success: true, exists: false, dataset, revision: 0, data: null });
    }
    let stored;
    try {
      stored = await object.json();
    } catch {
      return accountError("De opgeslagen accountgegevens zijn ongeldig.", 500);
    }
    return response({
      success: true,
      exists: true,
      dataset,
      revision: Number(object.customMetadata?.revision || stored.revision || 1),
      updatedAt: stored.savedAt || object.customMetadata?.savedAt || null,
      data: stored.data
    });
  }

  if (request.method !== "PUT") {
    return accountError("Methode niet toegestaan.", 405);
  }

  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > ATLAS_DATA_MAX_BYTES) {
    return accountError("De dataset is groter dan 20 MB.", 413);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return accountError("Ongeldige JSON-inhoud.", 400);
  }

  if (!body || !Number.isInteger(body.baseRevision) || body.baseRevision < 0 || !Array.isArray(body.data)) {
    return accountError("Dataset of basisversie ontbreekt of is ongeldig.", 400);
  }

  const serialized = JSON.stringify({
    revision: body.baseRevision + 1,
    savedAt: new Date().toISOString(),
    data: body.data
  });
  const bytes = new TextEncoder().encode(serialized);
  if (bytes.byteLength > ATLAS_DATA_MAX_BYTES) {
    return accountError("De dataset is groter dan 20 MB.", 413);
  }

  const existing = await env.ATLAS_R2.head(objectKey);
  const currentRevision = existing ? Number(existing.customMetadata?.revision || 1) : 0;
  if (currentRevision !== body.baseRevision) {
    return response({
      success: false,
      conflict: true,
      dataset,
      revision: currentRevision,
      error: "De dataset is ondertussen op een ander apparaat gewijzigd."
    }, 409);
  }

  const putOptions = {
    httpMetadata: { contentType: "application/json; charset=utf-8" },
    customMetadata: {
      ownerUid: user.uid,
      dataset,
      revision: String(body.baseRevision + 1),
      savedAt: new Date().toISOString()
    },
    onlyIf: existing
      ? { etagMatches: existing.httpEtag.replace(/^"|"$/g, "") }
      : { etagDoesNotMatch: "*" }
  };

  const storedObject = await env.ATLAS_R2.put(objectKey, bytes, putOptions);
  if (!storedObject) {
    const latest = await env.ATLAS_R2.head(objectKey);
    return response({
      success: false,
      conflict: true,
      dataset,
      revision: Number(latest?.customMetadata?.revision || 1),
      error: "De dataset is gelijktijdig gewijzigd. Haal de nieuwste versie op."
    }, 409);
  }

  return response({ success: true, dataset, revision: body.baseRevision + 1, size: bytes.byteLength });
}

async function handleAccountRequest(request, env, url) {
  if (!env.ATLAS_R2) {
    return accountError("De R2-binding ATLAS_R2 ontbreekt in Cloudflare.", 503);
  }

  let user;
  try {
    user = await verifyFirebaseUser(request);
  } catch (error) {
    return accountError(error.message || "Firebase-authenticatie mislukt.", 401);
  }

  // The app calls this endpoint before uploading a photo.
  if (request.method === "GET" && url.pathname === "/account/usage") {
    return response({
      success: true,
      authenticated: true,
      storage: "R2",
      user_id: user.uid
    });
  }

  // Account datasets (collection, wishlist and seedlings) are UID-scoped in R2.
  if (url.pathname.startsWith("/account/data/")) {
    return handleAtlasAccountDataRequest(request, env, url, user);
  }

  const photoMatch = url.pathname.match(/^\/account\/photos\/([A-Za-z0-9_-]{1,100})$/);

  // Retrieve a photo belonging to the authenticated user.
  if (request.method === "GET" && photoMatch) {
    const photoId = photoMatch[1];
    const objectKey = "users/" + user.uid + "/photos/" + photoId;
    const object = await env.ATLAS_R2.get(objectKey);
    if (!object) return accountError("Foto niet gevonden.", 404);
    const headers = new Headers(corsHeaders);
    object.writeHttpMetadata(headers);
    headers.set("Cache-Control", "private, max-age=3600");
    if (object.httpEtag) headers.set("ETag", object.httpEtag);
    return new Response(object.body, { status: 200, headers });
  }

  // Delete only the authenticated user's own photo.
  if (request.method === "DELETE" && photoMatch) {
    const photoId = photoMatch[1];
    const objectKey = "users/" + user.uid + "/photos/" + photoId;
    const existingObject = await env.ATLAS_R2.head(objectKey);
    if (!existingObject) {
      return response({ success: true, deleted: false, alreadyMissing: true, photoId });
    }
    await env.ATLAS_R2.delete(objectKey);
    return response({ success: true, deleted: true, photoId });
  }

  // Store each photo under the authenticated user's own folder.
  if (request.method === "PUT" && photoMatch) {
    const photoId = photoMatch[1];
    const contentType = (request.headers.get("Content-Type") || "")
      .split(";")[0]
      .trim()
      .toLowerCase();

    const allowedTypes = new Set([
      "image/jpeg",
      "image/png",
      "image/webp",
      "image/avif"
    ]);

    if (!allowedTypes.has(contentType)) {
      return accountError("Alleen JPEG-, PNG-, WebP- en AVIF-foto's zijn toegestaan.", 415);
    }

    const declaredLength = Number(request.headers.get("Content-Length") || 0);
    if (declaredLength > 8 * 1024 * 1024) {
      return accountError("De foto is groter dan 8 MB.", 413);
    }

    const photoBytes = await request.arrayBuffer();
    if (!photoBytes.byteLength) return accountError("De ontvangen foto is leeg.", 400);
    if (photoBytes.byteLength > 8 * 1024 * 1024) {
      return accountError("De foto is groter dan 8 MB.", 413);
    }

    const objectKey = "users/" + user.uid + "/photos/" + photoId;
    await env.ATLAS_R2.put(objectKey, photoBytes, {
      httpMetadata: { contentType },
      customMetadata: {
        ownerUid: user.uid,
        photoId,
        uploadedAt: new Date().toISOString()
      }
    });

    return response({
      success: true,
      photoId,
      size: photoBytes.byteLength,
      contentType
    });
  }

  return accountError("Onbekend accountverzoek.", 404);
}

export default {

  async fetch(request, env) {

    if (request.method === "OPTIONS") {

      return new Response(null, {

        status: 204,

        headers: corsHeaders

      });

    }



    const url = new URL(request.url);

    // Personal account endpoints (Firebase-authenticated, stored in R2).
    if (url.pathname.startsWith("/account/")) {
      return handleAccountRequest(request, env, url);
    }



    // Worker status controleren*

    if (request.method === "GET" && url.pathname === "/") {

      return response({

        success: true,

        service: "Acer Atlas Cultivar Worker",

        status: "online",

        version: WORKER_VERSION,

        endpoint: "/process",

        ai_model: AI_MODEL,

        ai_binding: !!env.AI,

        key_configured: !!env.ATLAS_WORKER_KEY

      });

    }



    // Dagelijks Workers AI-neuronverbruik ophalen (UTC-dag)*

    if (request.method === "GET" && url.pathname === "/usage") {

      const authorization = request.headers.get("Authorization") || "";

      const bearerKey = authorization.startsWith("Bearer ")

        ? authorization.slice(7).trim()

        : "";

      const suppliedKey =

        bearerKey ||

        request.headers.get("X-Atlas-Key") ||

        "";



      if (

        !env.ATLAS_WORKER_KEY ||

        suppliedKey !== env.ATLAS_WORKER_KEY

      ) {

        return response({

          success: false,

          error: "Ongeldige toegangscode."

        }, 401);

      }



      if (!env.CF_ACCOUNT_ID || !env.CF_ANALYTICS_TOKEN) {

        return response({

          success: false,

          error: "Cloudflare Analytics-instellingen ontbreken."

        }, 503);

      }



      try {

        const utcDate = new Date().toISOString().slice(0, 10);

        const query = `

          query AcerAtlasAiUsage($accountTag: string!, $usageDate: Date!) {

            viewer {

              accounts(filter: { accountTag: $accountTag }) {

                aiInferenceAdaptiveGroups(

                  limit: 10000

                  filter: { date: $usageDate }

                ) {

                  sum {

                    totalNeurons

                  }

                  confidence(level: 0.95) {

                    sum {

                      totalNeurons {

                        estimate

                        lower

                        upper

                        sampleSize

                      }

                    }

                  }

                }

              }

            }

          }

        `;



        const analyticsResponse = await fetch(

          "https://api.cloudflare.com/client/v4/graphql",

          {

            method: "POST",

            headers: {

              "Authorization": "Bearer " + env.CF_ANALYTICS_TOKEN,

              "Content-Type": "application/json"

            },

            body: JSON.stringify({

              query,

              variables: {

                accountTag: env.CF_ACCOUNT_ID,

                usageDate: utcDate

              }

            }),

            signal: AbortSignal.timeout(15000)

          }

        );



        const analyticsResult = await analyticsResponse.json();



        if (!analyticsResponse.ok || analyticsResult.errors?.length) {

          const detail = analyticsResult.errors?.[0]?.message ||

            "Cloudflare Analytics kon niet worden uitgelezen.";

          throw new Error(detail);

        }



        const groups =

          analyticsResult.data?.viewer?.accounts?.[0]

            ?.aiInferenceAdaptiveGroups || [];



        const neurons = groups.reduce(

          (total, group) => total + Number(group.sum?.totalNeurons || 0),

          0

        );



        const confidence = groups.reduce((result, group) => {

          const interval = group.confidence?.sum?.totalNeurons;

          if (!interval) return result;

          result.lower += Number(interval.lower || 0);

          result.upper += Number(interval.upper || 0);

          result.estimate += Number(interval.estimate || 0);

          result.available = true;

          return result;

        }, { lower: 0, upper: 0, estimate: 0, available: false });



        const dailyLimit = 10000;

        const used = Math.max(0, Math.round(neurons));

        const percentage = Math.round((used / dailyLimit) * 1000) / 10;



        return response({

          success: true,

          version: WORKER_VERSION,

          date_utc: utcDate,

          reset: "00:00 UTC",

          used_neurons: used,

          daily_limit: dailyLimit,

          remaining_neurons: Math.max(0, dailyLimit - used),

          percentage,

          confidence_95: confidence.available ? {

            lower: Math.round(confidence.lower),

            upper: Math.round(confidence.upper)

          } : null,

          source: "Cloudflare Analytics adaptive sampling",

          estimated: true,

          note: "Analytics kan door adaptieve steekproeven afwijken van de officiële facturatiegegevens."

        });

      } catch (error) {

        return response({

          success: false,

          version: WORKER_VERSION,

          error: error.message || "Verbruik kon niet worden opgehaald."

        }, 502);

      }

    }



    // Alleen POST naar /process toestaan*

    if (

      request.method !== "POST" ||

      url.pathname !== "/process"

    ) {

      return response({

        success: false,

        error: "Onbekend verzoek."

      }, 404);

    }



    // Toegang controleren: Bearer of X-Atlas-Key*

    const authorization = request.headers.get("Authorization") || "";



    const bearerKey = authorization.startsWith("Bearer ")

      ? authorization.slice(7).trim()

      : "";



    const suppliedKey =

      bearerKey ||

      request.headers.get("X-Atlas-Key") ||

      "";



    if (

      !env.ATLAS_WORKER_KEY ||

      suppliedKey !== env.ATLAS_WORKER_KEY

    ) {

      return response({

        success: false,

        error: "Ongeldige toegangscode."

      }, 401);

    }



    if (!env.AI) {

      return response({

        success: false,

        error: "Cloudflare AI-binding ontbreekt."

      }, 503);

    }



    try {

      const body = await request.json();



      const cultivarName = String(body.name || body.cultivar || '').trim();
      const userNotes = String(body.source_text ?? body.user_notes ?? '').trim().slice(0, 20000);
      if (!cultivarName) return response({ success: false, error: 'Geef een cultivarnaam op.' }, 400);
      const discovered = await discoverCultivarSources(cultivarName, env.BRAVE_SEARCH_API_KEY);
      const allSources = discovered.sources;
      let data = await runCultivarAi(env, cultivarName, allSources, userNotes);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("AI-resultaat is geen geldig object.");
      if (!data.name && cultivarName) data.name = cultivarName;
      if (!data.name || !String(data.name).trim()) throw new Error("AI-resultaat mist verplicht veld: name.");
      if (!Array.isArray(data.synonyms)) data.synonyms = [];

      const followUpSearches = discovered.query_count;

      if (!data || typeof data !== "object" || Array.isArray(data)) {
        throw new Error("AI-resultaat is geen geldig object.");
      }

      // Alleen velden afdwingen die ook daadwerkelijk in het huidige AI-uitvoerschema staan.
      // traits en history zijn legacy-velden en maken geen deel uit van dit schema.
      if (!data.name && cultivarName) data.name = cultivarName;
      const requiredFields = ["name"];
      for (const field of requiredFields) {
        if (!(field in data) || data[field] === null || String(data[field]).trim() === "") {
          throw new Error("AI-resultaat mist verplicht veld: " + field);
        }
      }
      if (!("accepted_name" in data)) data.accepted_name = "";
      // Synoniemen zijn optioneel: een cultivar kan geen bekende synoniemen hebben.
      if (!Array.isArray(data.synonyms)) data.synonyms = [];

      // Verwijder ontbrekende waarden volledig; nooit "Onbekend", lege tekst of null opslaan.
      const cleanValue = value => {
        if (value === undefined || value === null) return undefined;
        if (typeof value === "string") {
          const trimmed = value.trim();
          return !trimmed || /^(onbekend|unknown|n\/a|-)$/i.test(trimmed) ? undefined : trimmed;
        }
        if (Array.isArray(value)) return value.map(cleanValue).filter(item => item !== undefined);
        if (typeof value === "object") {
          const cleaned = {};
          for (const [key, item] of Object.entries(value)) {
            const next = cleanValue(item);
            if (next !== undefined) cleaned[key] = next;
          }
          return Object.keys(cleaned).length ? cleaned : undefined;
        }
        return value;
      };
      for (const field of ["name", "accepted_name", "species", "synonyms", "plant_group", "selector_or_introducer", "introduction_year", "height_after_10_years", "width_after_10_years", "growth_rate", "growth_habit", "climate_zone", "seasons", "field_sources", "field_evidence", "description", "conflicts"]) {
        const value = cleanValue(data[field]);
        if (value === undefined) delete data[field];
        else data[field] = value;
      }
      // Oude velden uit het vorige schema worden niet meer teruggegeven.
      for (const field of ["position", "soil", "hardiness", "origin", "foliage", "autumn_colour", "growthData", "siteData"]) delete data[field];
      data = validateFieldSources(data, allSources, userNotes);
      data.unverified_fields = Object.entries(data.field_sources || {}).filter(([, sourceUrl]) => sourceUrl === "user-input://provided-notes").map(([field]) => field);

      // Botanische controles*

      data = correctBotanicalData(data);



      // Groeivorm vertalen*

      data.growth_habit = normalizeGrowthHabit(data.growth_habit);



      // Bronvermeldingen zijn gevalideerd tegen de daadwerkelijk opgehaalde pagina's.
      return response({
        success: true,
        version: WORKER_VERSION,
        workflow: "field-by-field-source-verified-proposal",
        database_write: false,
        data,
        source_count: allSources.length,
        supplied_source_count: 0,
        discovered_source_count: allSources.length,
        search_queries: discovered.query_count,
        search_results: discovered.result_count,
        relevant_search_results: discovered.relevant_result_count,
        esveld_found: discovered.esveld_found,
        esveld_source_count: discovered.esveld_source_count,
        search_errors: discovered.search_errors,
        source_errors: discovered.errors,
        missing_fields_after_research: missingResearchFields(data),
        follow_up_searches: followUpSearches,
        errors: [...(discovered.search_errors || []), ...(discovered.errors || [])]
      });



    } catch (error) {

      return response({

        success: false,

        version: WORKER_VERSION,

        error: error.message || "Onbekende fout."

      }, 500);

    }

  }

};