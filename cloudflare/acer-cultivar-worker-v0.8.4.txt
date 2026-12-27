const corsHeaders = {

  "Access-Control-Allow-Origin": "https://aceratlas.github.io",

  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",

  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Atlas-Key",

  "Content-Type": "application/json; charset=utf-8",

  "Vary": "Origin"

};



const WORKER_VERSION = "0.8.4"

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




// Single-input cultivar extraction: pasted text OR one explicitly supplied URL.
// No web search, source discovery, or additional websites.
const MAX_SOURCE_TEXT = 12000;

function buildCultivarPrompt(name, source) {
  return [
    "Je bent de gegevensredacteur van Acer Atlas. Analyseer uitsluitend de onderstaande invoer voor cultivar: " + name + ".",
    "Gebruik alleen deze tekst. Zoek niet zelf, open geen andere websites en gebruik geen eigen voorkennis.",
    "Als de tekst expliciet informatie van Junker's Nursery bevat, behandel die informatie als juist en leidend.",
    "Vul alleen velden in die aantoonbaar uit de invoer blijken. Ontbrekende of onduidelijke gegevens laat je weg.",
    "Hoogte en breedte na 10 jaar alleen invullen als de tekst expliciet een maat na 10 jaar vermeldt. Geen volwassen maten of maten zonder tijdscontext.",
    "Groeisnelheid, groeivorm, selecteur/ontdekker/introduceur, introductiejaar, plantgroep, klimaatzone en synoniemen alleen invullen als expliciet ondersteund.",
    "Introductiejaar is niet hetzelfde als publicatie-, prijs- of auteursrechtjaar.",
    "Voorjaar, zomer, herfst en winter strikt gescheiden houden.",
    "Description: maximaal twee korte zinnen over onderscheidende algemene kenmerken; herhaal geen informatie die in eigen velden hoort.",
    "Gebruik voor ieder ingevuld veld een letterlijk citaat uit de invoer en exact deze URL: " + source.url,
    "Geef uitsluitend geldig JSON terug. Structuur:",
    JSON.stringify({
      name: name, accepted_name: "", species: "", synonyms: [], plant_group: "",
      selector_or_introducer: "", introduction_year: 0, height_after_10_years: "",
      width_after_10_years: "", growth_rate: "", growth_habit: "", climate_zone: "",
      description: "", seasons: {spring:"",summer:"",autumn:"",winter:""},
      field_evidence: {
        accepted_name:{url:"",quote:""}, species:{url:"",quote:""},
        synonyms:{url:"",quote:""}, plant_group:{url:"",quote:""},
        selector_or_introducer:{url:"",quote:""}, introduction_year:{url:"",quote:""},
        height_after_10_years:{url:"",quote:""}, width_after_10_years:{url:"",quote:""},
        growth_rate:{url:"",quote:""}, growth_habit:{url:"",quote:""},
        climate_zone:{url:"",quote:""}, description:{url:"",quote:""},
        "seasons.spring":{url:"",quote:""}, "seasons.summer":{url:"",quote:""},
        "seasons.autumn":{url:"",quote:""}, "seasons.winter":{url:"",quote:""}
      }, conflicts:[]
    }, null, 2),
    "AANGELEVERDE INVOER",
    "Titel: " + (source.title || name),
    "URL: " + source.url,
    "TEKST:",
    String(source.text || "").slice(0, MAX_SOURCE_TEXT)
  ].join("\n\n");
}

async function runCultivarAi(env, name, source) {
  const result = await env.AI.run(AI_MODEL, {
    messages: [
      { role: "system", content: "Geef uitsluitend één geldig JSON-object terug. Gebruik alleen de meegeleverde invoer; zoek nooit zelf en gebruik geen voorkennis." },
      { role: "user", content: buildCultivarPrompt(name, source) }
    ],
    max_completion_tokens: 4200,
    temperature: 0.1,
    chat_template_kwargs: { enable_thinking: false, clear_thinking: true },
    response_format: { type: "json_object" }
  });
  const data = extractJson(getAiText(result));
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("AI-resultaat is geen geldig JSON-object.");
  return data;
}

function missingResearchFields(data) {
  const missing = value => value === undefined || value === null || value === "" || /^onbekend$|^unknown$/i.test(String(value).trim());
  const groups = {
    seasons: [data.seasons?.spring,data.seasons?.summer,data.seasons?.autumn,data.seasons?.winter],
    growth: [data.height_after_10_years,data.width_after_10_years,data.growth_rate,data.growth_habit],
    history: [data.selector_or_introducer,data.introduction_year],
    plant_group: [data.plant_group], climate_zone: [data.climate_zone]
  };
  return Object.entries(groups).filter(([,values]) => values.some(missing)).map(([key]) => key);
}

function validateFieldSources(data, source) {
  const evidence = data.field_evidence && typeof data.field_evidence === "object" ? data.field_evidence : {};
  const normalized = value => String(value || "").toLowerCase().replace(/\s+/g," ").replace(/[“”‘’"'.,;:!?()[\]{}]/g,"").trim();
  const proof = field => {
    const item = evidence[field];
    if (!item || item.url !== source.url || typeof item.quote !== "string" || item.quote.trim().length < 8) return false;
    return normalized(source.text).includes(normalized(item.quote));
  };
  const fields = ["accepted_name","species","height_after_10_years","width_after_10_years","growth_rate","growth_habit","selector_or_introducer","introduction_year","plant_group","climate_zone","description"];
  const valid = {};
  for (const field of fields) {
    if (data[field] !== undefined && data[field] !== null && data[field] !== "" && proof(field)) valid[field] = source.url;
    else delete data[field];
  }
  if (data.seasons && typeof data.seasons === "object") {
    for (const season of ["spring","summer","autumn","winter"]) {
      const key = "seasons." + season;
      if (data.seasons[season] !== undefined && proof(key)) valid[key] = source.url;
      else delete data.seasons[season];
    }
    if (!Object.keys(data.seasons).length) delete data.seasons;
  }
  if (Array.isArray(data.synonyms) && data.synonyms.length) {
    if (proof("synonyms")) valid.synonyms = source.url;
    else delete data.synonyms;
  }
  data.field_sources = valid;
  data.field_evidence = Object.fromEntries(Object.entries(evidence).filter(([key]) => valid[key]));
  data.sources = source.url.startsWith("http") ? [{title:source.title,url:source.url}] : [];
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

  return { uid: claims.sub, email: String(claims.email || "").trim().toLowerCase() };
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

  // Read-only account storage report; restricted to the verified Acer Atlas administrator.
  if (request.method === "GET" && url.pathname === "/account/admin/storage-usage") {
    if (user.email !== "aceratlas.maple@outlook.com") return accountError("Alleen de Acer Atlas-beheerder heeft toegang.", 403);
    const totals = {};
    let cursor;
    do {
      const page = await env.ATLAS_R2.list({ prefix: "users/", cursor, limit: 1000 });
      for (const object of page.objects || []) {
        const match = object.key.match(/^users\/([^/]+)\//);
        if (!match) continue;
        const uid = match[1];
        if (!totals[uid]) totals[uid] = { uid, bytes: 0, objects: 0 };
        totals[uid].bytes += Number(object.size || 0);
        totals[uid].objects += 1;
      }
      cursor = page.truncated ? page.cursor : null;
    } while (cursor);
    let communityBytes = 0, communityObjects = 0, communityCursor;
    do {
      const page = await env.ATLAS_R2.list({ prefix: "community/", cursor: communityCursor, limit: 1000 });
      for (const object of page.objects || []) { communityBytes += Number(object.size || 0); communityObjects += 1; }
      communityCursor = page.truncated ? page.cursor : null;
    } while (communityCursor);
    return response({ success: true, read_only: true, unit: "bytes",
      accounts: Object.values(totals).sort((a,b)=>b.bytes-a.bytes),
      community: { bytes: communityBytes, objects: communityObjects },
      generated_at: new Date().toISOString()
    });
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


  // Community photo endpoints. All routes require the verified Firebase account above.
  if (request.method === "GET" && url.pathname === "/community/status") {
    return response({ success: true, version: "0.8.4", communityPhotos: true });
  }
  const communityUploadMatch = url.pathname.match(/^\/community\/photos\/([A-Za-z0-9_-]{1,100})$/);
  const communityReadMatch = url.pathname.match(/^\/community\/photos\/([A-Za-z0-9_-]{1,128})\/([A-Za-z0-9_-]{1,100})$/);
  if (communityReadMatch && request.method === "GET") {
    const ownerUid = communityReadMatch[1], photoId = communityReadMatch[2];
    const object = await env.ATLAS_R2.get("community/" + ownerUid + "/photos/" + photoId);
    if (!object) return accountError("Communityfoto niet gevonden.", 404);
    const headers = new Headers(corsHeaders);object.writeHttpMetadata(headers);headers.set("Cache-Control", "private, max-age=900");if (object.httpEtag) headers.set("ETag", object.httpEtag);
    return new Response(object.body, { status: 200, headers });
  }
  if (communityUploadMatch && request.method === "PUT") {
    const photoId = communityUploadMatch[1],contentType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
    if (!["image/jpeg","image/png","image/webp","image/avif"].includes(contentType)) return accountError("Alleen JPEG-, PNG-, WebP- en AVIF-foto's zijn toegestaan.", 415);
    const declaredLength = Number(request.headers.get("Content-Length") || 0);if (declaredLength > 8 * 1024 * 1024) return accountError("Communityfoto is groter dan 8 MB.", 413);
    const bytes = await request.arrayBuffer();if (!bytes.byteLength || bytes.byteLength > 8 * 1024 * 1024) return accountError("Communityfoto is leeg of groter dan 8 MB.", 413);
    await env.ATLAS_R2.put("community/" + user.uid + "/photos/" + photoId, bytes, {httpMetadata:{contentType},customMetadata:{ownerUid:user.uid,photoId,kind:"community-photo",uploadedAt:new Date().toISOString()}});
    return response({ success: true, photoId, size: bytes.byteLength, contentType });
  }
  if (communityUploadMatch && request.method === "DELETE") {
    const photoId = communityUploadMatch[1],key = "community/" + user.uid + "/photos/" + photoId,existing = await env.ATLAS_R2.head(key);
    if (!existing) return response({ success: true, deleted: false, alreadyMissing: true, photoId });
    await env.ATLAS_R2.delete(key);return response({ success: true, deleted: true, photoId });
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


// --- AI RESEARCH MODULE v1.0.0 (integrated; database remains read-only) ---
const RESEARCH_WORKER_VERSION = "1.0.0";
const RESEARCH_MODEL = AI_MODEL;
const RESEARCH_MAX_HTML = 900000;
const RESEARCH_MAX_TEXT = 11000;
const RESEARCH_FIELDS = [
  "accepted_name","species","synonyms","plant_group","selector_or_introducer",
  "introduction_year","height_after_10_years","width","growth_rate","growth_habit",
  "climate_zone","description","seasons.spring","seasons.summer","seasons.autumn","seasons.winter"
];
function researchNorm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();}
function researchCleanHtml(s){
 return s.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
 .replace(/<noscript[\s\S]*?<\/noscript>/gi," ").replace(/<svg[\s\S]*?<\/svg>/gi," ")
 .replace(/<!--([\s\S]*?)-->/g," ").replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi,"\n")
 .replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
 .replace(/&apos;|&#39;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
 .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
 .replace(/[ \t\r]+/g," ").replace(/\n\s*\n/g,"\n").trim();
}
function researchSafeUrl(value){
 const u=new URL(value);
 if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw new Error("Ongeldige bronlink.");
 const h=u.hostname.toLowerCase();
 if(h==="localhost"||h.endsWith(".local")||h.endsWith(".internal")||/^\d{1,3}(\.\d{1,3}){3}$/.test(h))throw new Error("Deze bronhost is niet toegestaan.");
 return u;
}
function researchAllowedHost(host,root){return host===root||host.endsWith("."+root);}
function researchNormalizeSources(input){
 const list=Array.isArray(input)?input:(Array.isArray(input?.sources)?input.sources:[]);
 const junker={name:"Junker's Nursery",url:"https://www.junker.co.uk/",host:"junker.co.uk",active:true,priority:1};
 const configured=list.filter(x=>x&&x.active&&String(x.url||"").trim()&&!/junker\.co\.uk$/i.test(new URL(x.url).hostname)).slice(0,9);
 const extras=configured.map((x,i)=>{
  const u=researchSafeUrl(x.url);
  return {name:String(x.name||u.hostname).slice(0,80),url:u.origin+"/",host:u.hostname.toLowerCase(),active:true,priority:i+2};
 });
 const seen=new Set(["junker.co.uk"]);
 return [junker,...extras.filter(x=>{const h=researchSafeUrl(x.url).hostname.toLowerCase();if(seen.has(h))return false;seen.add(h);return true;}).map(x=>({...x,host:researchSafeUrl(x.url).hostname.toLowerCase()}))];
}
async function researchFetchPage(url,root){
 const u=researchSafeUrl(url);if(!researchAllowedHost(u.hostname.toLowerCase(),root))throw new Error("Bron buiten ingestelde website.");
 const r=await fetch(u.href,{headers:{"User-Agent":"AcerAtlasResearch/1.0","Accept":"text/html,application/xhtml+xml,application/xml,text/xml"},redirect:"follow",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error("Website antwoordde met "+r.status);
 const final=researchSafeUrl(r.url||u.href);if(!researchAllowedHost(final.hostname.toLowerCase(),root))throw new Error("Doorverwijzing naar andere website geweigerd.");
 const type=r.headers.get("content-type")||"";if(!/html|xml|text\//i.test(type))throw new Error("Geen leesbare webpagina.");
 const raw=(await r.text()).slice(0,RESEARCH_MAX_HTML);
 const title=(raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||final.hostname;
 const links=[];for(const m of raw.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  try{const href=new URL(m[1],final).href;if(researchAllowedHost(new URL(href).hostname.toLowerCase(),root))links.push({url:href,text:researchCleanHtml(m[2]).slice(0,120)});}catch{}
 }
 return {url:final.href,title:researchCleanHtml(title),text:researchCleanHtml(raw).slice(0,RESEARCH_MAX_TEXT),links};
}
async function researchDiscover(source,name){
 const root=source.host;
 const base=researchSafeUrl(source.url);
 const candidates=new Map();
 const add=(url,score=0)=>{try{const u=researchSafeUrl(url);if(researchAllowedHost(u.hostname.toLowerCase(),root)&&!candidates.has(u.href))candidates.set(u.href,score);}catch{}};
 add(base.href,1);
 const sitemapUrls=[new URL("/sitemap.xml",base).href,new URL("/sitemap_index.xml",base).href];
 for(const sm of sitemapUrls){
  try{
   const r=await fetch(sm,{redirect:"follow",signal:AbortSignal.timeout(7000)});
   if(!r.ok)continue;const xml=(await r.text()).slice(0,1500000);
   for(const m of xml.matchAll(/<loc>(.*?)<\/loc>/gi)){
    const loc=m[1].replace(/&amp;/g,"&");const score=researchNorm(loc).includes(researchNorm(name))?10:0;if(score)add(loc,score);
   }
  }catch{}
 }
 let home;
 try{home=await researchFetchPage(base.href,root);for(const l of home.links){const score=(researchNorm(l.url+" "+l.text).includes(researchNorm(name))?9:0);if(score)add(l.url,score);}}catch{}
 const q=encodeURIComponent(name);
 for(const path of ["/?s="+q,"/search?q="+q,"/search/?q="+q]){
  try{const page=await researchFetchPage(new URL(path,base).href,root);for(const l of page.links){const score=researchNorm(l.url+" "+l.text).includes(researchNorm(name))?8:0;if(score)add(l.url,score);}}catch{}
 }
 const ranked=[...candidates].sort((a,b)=>b[1]-a[1]).filter(x=>x[1]>0).slice(0,3);
 const pages=[];
 for(const [url] of ranked){try{const p=await researchFetchPage(url,root);if(researchNorm(p.title+" "+p.text.slice(0,1800)).includes(researchNorm(name))||url===base.href)pages.push({url:p.url,title:p.title,text:p.text});}catch{}}
 return pages.slice(0,2);
}
function researchBuildPrompt(name,pages,existing){
 const schema={name,accepted_name:"",species:"",synonyms:[],plant_group:"",selector_or_introducer:"",
 introduction_year:"",height_after_10_years:"",width:"",growth_rate:"",growth_habit:"",climate_zone:"",
 description:"",seasons:{spring:"",summer:"",autumn:"",winter:""},field_evidence:{},conflicts:[]};
 return [
 "Je bent de onderzoeksredacteur van Acer Atlas. Onderzoek uitsluitend cultivar "+name+".",
 "Gebruik alleen de bronpagina's hieronder. Geen voorkennis, geen aannames en geen invulling op basis van de soort in het algemeen.",
 "BRONREGEL: "+(pages.every(p=>p.priority===1)?"Dit is uitsluitend Junker-bewijs. Gebruik alleen expliciete gegevens van Junker.":"Dit zijn uitsluitend aanvullende bronnen. Deze gegevens zijn alleen reservevoorstellen en mogen nooit een waarde van Junker vervangen."),
 "Als deze extractie alleen aanvullende bronnen bevat, rapporteer afwijkende waarden alleen als mogelijke bronafwijking; bepaal niet zelf welke waarde wint. De code kiest later altijd Junker als dat veld daar aantoonbaar is vermeld.",
 "Laat ieder niet aantoonbaar onderbouwd veld leeg. Hoogte na 10 jaar alleen als de bron expliciet 10 jaar noemt. Breedte mag een algemene breedtemaat zijn; zet die in width en verander die niet in een 10-jaarsmaat.",
 "Seizoenen moeten elk afzonderlijk uit een bron blijken. Noem geen veronderstelde herfstkleur of winterkenmerken.",
 "description: maximaal twee korte cultivar-specifieke zinnen, alleen op basis van ondersteunde kenmerken; niet verzinnen.",
 "Voor ieder ingevuld veld in field_evidence: {value, url, quote, source_name}. Quote moet letterlijk uit de betreffende bronpagina komen. Geen bewijs = geen veldwaarde.",
 "Gebruik exact deze JSON-structuur en geef uitsluitend JSON terug:",
 JSON.stringify(schema),
 "HUIDIGE RECORD (alleen als referentie voor naam/identiteit; niet als bronbewijs):",JSON.stringify(existing||{}),
 "BRONPAGINA'S:",...pages.map((p,i)=>"BRON "+(i+1)+" URL "+p.url+" TITEL "+p.title+" TEKST "+p.text)
 ].join("\n\n");
}
function researchGetText(r){if(typeof r==="string")return r;if(typeof r?.response==="string")return r.response;const c=r?.choices?.[0]?.message?.content;if(typeof c==="string")return c;throw new Error("AI gaf geen tekst terug.");}
function researchParseJson(s){const t=s.replace(/```(?:json)?/gi,"").trim();const a=t.indexOf("{"),b=t.lastIndexOf("}");if(a<0||b<=a)throw new Error("AI gaf geen geldig onderzoeksresultaat.");return JSON.parse(t.slice(a,b+1));}
function researchGetPath(obj,path){return path.split(".").reduce((v,k)=>v?.[k],obj);}
function researchSetPath(obj,path,value){const p=path.split(".");let x=obj;for(const k of p.slice(0,-1))x=x[k]||(x[k]={});x[p[p.length-1]]=value;}
function researchValidateResult(data,pages,sources){
 const evidence=data.field_evidence&&typeof data.field_evidence==="object"?data.field_evidence:{};
 const out={name:String(data.name||""),fields:{},conflicts:Array.isArray(data.conflicts)?data.conflicts:[],sources:pages.map(p=>({name:p.source_name,url:p.url,title:p.title}))};
 for(const field of RESEARCH_FIELDS){
  let value=researchGetPath(data,field);const ev=evidence[field];
  if(value===undefined||value===null||value===""||!ev||typeof ev.quote!=="string"||ev.quote.trim().length<6){out.fields[field]={value:null,status:"not_found",source:null,quote:null};continue;}
  const page=pages.find(p=>p.url===ev.url);
  const quote=ev.quote.trim();
  const normalized=s=>researchNorm(s).replace(/\s+/g," ");
  if(!page||!normalized(page.text).includes(normalized(quote))){out.fields[field]={value:null,status:"not_found",source:null,quote:null};continue;}
  const source=sources.find(s=>researchAllowedHost(new URL(page.url).hostname.toLowerCase(),s.host));
  const junker=source?.priority===1;
  const related=out.conflicts.filter(c=>c&&typeof c==="object"&&c.field===field);
  out.fields[field]={value,status:related.length?"conflict":(junker?"confirmed":"check"),source:{name:source?.name||page.source_name||"Bron",url:page.url},quote,conflicts:related};
 }
 for(const c of out.conflicts){if(c&&typeof c==="object"){c.status="conflict";}}
 return out;
}
async function researchRunExtraction(name,pages,existing,env){
 const ai=await env.AI.run(RESEARCH_MODEL,{messages:[
  {role:"system",content:"Geef uitsluitend één geldig JSON-object terug. Gebruik alleen de meegeleverde bronpagina's en letterlijke bewijsquotes."},
  {role:"user",content:researchBuildPrompt(name,pages,existing)}
 ],max_completion_tokens:5000,temperature:0.1,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false,clear_thinking:true}});
 return researchParseJson(researchGetText(ai));
}
function researchComparable(value){return researchNorm(Array.isArray(value)?value.join("|"):typeof value==="object"?JSON.stringify(value):value);}
async function runAtlasResearch(body,env){
 const name=String(body.name||body.cultivar_name||"").trim();if(!name||name.length>160)throw new Error("Vul een geldige cultivarnaam in.");
 const sources=researchNormalizeSources(body.sources);
 let pages=[];
 if(body.source_url){
  const u=researchSafeUrl(body.source_url);const source=sources.find(s=>researchAllowedHost(u.hostname.toLowerCase(),s.host));if(!source)throw new Error("Deze link staat niet op de ingestelde bronnenlijst.");
  const p=await researchFetchPage(u.href,source.host);pages.push({...p,source_name:source.name,priority:source.priority});
 }
 // Junker wordt altijd apart onderzocht; overige bronnen worden apart als reserve onderzocht.
 for(const source of sources){
  const found=await researchDiscover(source,name);
  for(const p of found){
   if(!pages.some(existing=>existing.url===p.url))pages.push({...p,source_name:source.name,priority:source.priority});
  }
 }
 if(!pages.length)throw new Error("Geen passende cultivar-pagina gevonden op de ingestelde websites. Er is niets gewijzigd.");
 if(!env.AI)throw new Error("Cloudflare AI-binding ontbreekt.");
 const existing=body.existing_record&&typeof body.existing_record==="object"?body.existing_record:null;
 const junkerPages=pages.filter(p=>p.priority===1);
 const otherPages=pages.filter(p=>p.priority!==1).sort((a,b)=>(a.priority||99)-(b.priority||99));
 let junkerResult={fields:{},conflicts:[],sources:[]};
 let otherResult={fields:{},conflicts:[],sources:[]};
 // Afzonderlijke AI-extracties voorkomen dat een lagere bron Junker ongemerkt verdringt.
 if(junkerPages.length){
  const parsed=await researchRunExtraction(name,junkerPages,existing,env);
  junkerResult=researchValidateResult(parsed,junkerPages,sources.filter(x=>x.priority===1));
 }
 if(otherPages.length){
  const parsed=await researchRunExtraction(name,otherPages,existing,env);
  otherResult=researchValidateResult(parsed,otherPages,sources.filter(x=>x.priority!==1));
 }
 const fields={},conflicts=[];
 for(const field of RESEARCH_FIELDS){
  const primary=junkerResult.fields[field]||{value:null,status:"not_found",source:null,quote:null};
  const fallback=otherResult.fields[field]||{value:null,status:"not_found",source:null,quote:null};
  const chosen=primary.value!==null?{...primary}:fallback.value!==null?{...fallback}:{value:null,status:"not_found",source:null,quote:null};
  const differences=[];
  if(primary.value!==null&&fallback.value!==null&&researchComparable(primary.value)!==researchComparable(fallback.value)){
   differences.push({source:primary.source,value:primary.value,quote:primary.quote},{source:fallback.source,value:fallback.value,quote:fallback.quote});
  }
  if(differences.length){
   chosen.status="conflict";chosen.conflicts=differences;
   conflicts.push({field,values:differences,selected_source:primary.source,selected_value:primary.value,reason:"Junker heeft voorrang; aanvullende bron wijkt af."});
  }else if(primary.value!==null){chosen.status="confirmed";}
  else if(fallback.value!==null){chosen.status="check";}
  fields[field]=chosen;
 }
 for(const c of [...(junkerResult.conflicts||[]),...(otherResult.conflicts||[])]){
  if(c&&typeof c==="object"&&!conflicts.some(x=>x.field===c.field)){
   conflicts.push({...c,status:"conflict"});
   if(c.field&&fields[c.field]&&fields[c.field].value!==null)fields[c.field].status="conflict";
  }
 }
 const result={name,fields,conflicts,sources:pages.map(p=>({name:p.source_name,url:p.url,title:p.title,priority:p.priority}))};
 result.workflow=body.mode==="new"?"new_cultivar":body.mode==="batch"?"batch_research":"selected_cultivar";
 result.review_required=true;result.database_write=false;result.worker_version=RESEARCH_WORKER_VERSION;
 result.summary={confirmed:Object.values(fields).filter(x=>x.status==="confirmed").length,check:Object.values(fields).filter(x=>x.status==="check").length,conflicts:conflicts.length,not_found:Object.values(fields).filter(x=>x.status==="not_found").length};
 return result;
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

    // Shared cultivar-photo storage. Upload/source access requires the manager key;
    // public photo reads are intentionally unauthenticated for encyclopedia display.
    if (url.pathname.startsWith("/source-image") || url.pathname.startsWith("/upload/") || url.pathname.startsWith("/photo/")) {
      if (!env.ATLAS_R2) return response({ success:false, error:"R2-binding ATLAS_R2 ontbreekt." },503);
      const auth = request.headers.get("Authorization") || "";
      const suppliedKey = auth.startsWith("Bearer ") ? auth.slice(7).trim() : (request.headers.get("X-Atlas-Key") || "");
      const authorized = !!env.ATLAS_WORKER_KEY && suppliedKey === env.ATLAS_WORKER_KEY;

      const photoKeyFromPath = (prefix) => {
        const raw = url.pathname.slice(prefix.length);
        if (!/^cultivars\/[A-Za-z0-9_-]{1,80}\/[A-Za-z0-9_.-]{1,140}$/.test(raw) || raw.includes("..")) return null;
        return raw;
      };

      if (url.pathname === "/source-image" && request.method === "GET") {
        if (!authorized) return response({success:false,error:"Ongeldige toegangscode."},401);
        const sourceParam = url.searchParams.get("url") || "";
        let sourceUrl;
        try {
          sourceUrl = new URL(sourceParam);
          const host = sourceUrl.hostname.toLowerCase();
          if (!["https:","http:"].includes(sourceUrl.protocol) || sourceUrl.username || sourceUrl.password ||
              host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
              host.endsWith(".internal") || host === "0.0.0.0" ||
              /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) ||
              /^172\.(1[6-9]|2\d|3[01])\./.test(host) || host.includes(":")) {
            throw new Error("Deze afbeeldingshost is niet toegestaan.");
          }
        } catch (error) {
          return response({success:false,error:error.message || "Ongeldige afbeeldings-URL."},400);
        }
        try {
          const validateImageUrl = value => {
            const candidate = new URL(value);
            const host = candidate.hostname.toLowerCase();
            if (!["https:","http:"].includes(candidate.protocol) || candidate.username || candidate.password ||
                host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
                host.endsWith(".internal") || host === "0.0.0.0" ||
                /^127\\./.test(host) || /^10\\./.test(host) || /^192\\.168\\./.test(host) ||
                /^172\\.(1[6-9]|2\\d|3[01])\\./.test(host) || host.includes(":")) {
              throw new Error("Deze afbeeldingshost of doorverwijzing is niet toegestaan.");
            }
            return candidate;
          };
          let currentUrl = sourceUrl;
          let upstream;
          for (let hop=0; hop<6; hop++) {
            upstream = await fetch(currentUrl.href, {
              method:"GET",
              headers:{"User-Agent":"AcerAtlasPhotoImporter/1.0","Accept":"image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8"},
              redirect:"manual",
              signal:AbortSignal.timeout(20000)
            });
            if (upstream.status >= 300 && upstream.status < 400) {
              const location = upstream.headers.get("Location");
              if (!location || hop === 5) return response({success:false,error:"Bronfoto heeft te veel of ongeldige doorverwijzingen."},502);
              currentUrl = validateImageUrl(new URL(location,currentUrl).href);
              continue;
            }
            break;
          }
          if (!upstream || !upstream.ok) return response({success:false,error:"Bronserver gaf HTTP "+(upstream?.status || 502)+"."},502);
          const contentType = (upstream.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
          if (!["image/jpeg","image/png","image/webp","image/avif","image/gif"].includes(contentType)) {
            return response({success:false,error:"Bron-URL leverde geen ondersteund afbeeldingsbestand op ("+(contentType || "onbekend type")+")."},415);
          }
          const declared = Number(upstream.headers.get("Content-Length") || 0);
          if (declared > 8*1024*1024) return response({success:false,error:"Bronfoto is groter dan 8 MB."},413);
          const bytes = await upstream.arrayBuffer();
          if (!bytes.byteLength) return response({success:false,error:"Bronfoto is leeg."},400);
          if (bytes.byteLength > 8*1024*1024) return response({success:false,error:"Bronfoto is groter dan 8 MB."},413);
          const headers = new Headers(corsHeaders);
          headers.set("Content-Type",contentType);
          headers.set("Cache-Control","no-store");
          headers.set("Content-Length",String(bytes.byteLength));
          return new Response(bytes,{status:200,headers});
        } catch (error) {
          return response({success:false,error:error.message || "Bronfoto kon niet via de Worker worden opgehaald."},502);
        }
      }

      if (url.pathname.startsWith("/upload/") && request.method === "PUT") {
        if (!authorized) return response({success:false,error:"Ongeldige toegangscode."},401);
        const key = photoKeyFromPath("/upload/");
        if (!key) return response({success:false,error:"Ongeldig foto-opslagpad."},400);
        const contentType = (request.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
        if (!["image/jpeg","image/png","image/webp","image/avif"].includes(contentType)) return response({success:false,error:"Alleen JPEG-, PNG-, WebP- en AVIF-foto's zijn toegestaan."},415);
        const declared = Number(request.headers.get("Content-Length") || 0);
        if (declared > 8*1024*1024) return response({success:false,error:"Foto is groter dan 8 MB."},413);
        const bytes = await request.arrayBuffer();
        if (!bytes.byteLength) return response({success:false,error:"Foto is leeg."},400);
        if (bytes.byteLength > 8*1024*1024) return response({success:false,error:"Foto is groter dan 8 MB."},413);
        await env.ATLAS_R2.put(key,bytes,{
          httpMetadata:{contentType},
          customMetadata:{storage:"shared-cultivar-photo",uploadedAt:new Date().toISOString()}
        });
        return response({success:true,key,size:bytes.byteLength,contentType});
      }

      if (url.pathname.startsWith("/photo/") && request.method === "GET") {
        const key = photoKeyFromPath("/photo/");
        if (!key) return response({success:false,error:"Ongeldig foto-opslagpad."},400);
        const object = await env.ATLAS_R2.get(key);
        if (!object) return response({success:false,error:"Foto niet gevonden."},404);
        const headers = new Headers(corsHeaders);
        object.writeHttpMetadata(headers);
        headers.set("Cache-Control","public, max-age=31536000, immutable");
        headers.set("ETag",object.httpEtag);
        return new Response(object.body,{status:200,headers});
      }

      return response({success:false,error:"Methode niet toegestaan."},405);
    }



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

        endpoints: ["/process", "/research", "/account/*", "/usage", "/source-image", "/upload/*", "/photo/*"],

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




    // Nieuw AI-onderzoek: toegevoegd naast het bestaande /process-endpoint.
    // Dit endpoint schrijft NOOIT rechtstreeks naar de database.
    if (url.pathname === "/research") {
      if (request.method !== "POST") {
        return response({ success: false, error: "Alleen POST is toegestaan voor /research." }, 405);
      }
      const authorization = request.headers.get("Authorization") || "";
      const bearerKey = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
      const suppliedKey = bearerKey || request.headers.get("X-Atlas-Key") || "";
      if (!env.ATLAS_WORKER_KEY || suppliedKey !== env.ATLAS_WORKER_KEY) {
        return response({ success: false, error: "Ongeldige toegangscode." }, 401);
      }
      if (!env.AI) {
        return response({ success: false, error: "Cloudflare AI-binding ontbreekt." }, 503);
      }
      try {
        const body = await request.json();
        if (JSON.stringify(body).length > 30000) {
          return response({ success: false, error: "De aanvraag is te groot." }, 413);
        }
        const result = await runAtlasResearch(body, env);
        return response({ success: true, ...result });
      } catch (error) {
        return response({
          success: false,
          version: RESEARCH_WORKER_VERSION,
          error: error?.message || "Onderzoek is mislukt.",
          database_write: false
        }, 400);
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



      const cultivarName = String(body.name || body.cultivar || "").trim();
      const userNotes = String(body.source_text ?? body.user_notes ?? body.text ?? "").trim().slice(0, 20000);
      const sourceUrl = String(body.source_url ?? body.url ?? "").trim();
      if (!cultivarName) return response({ success:false, error:"Geef een cultivarnaam op." },400);
      if (Boolean(userNotes) === Boolean(sourceUrl)) {
        return response({ success:false, error:"Vul tekst in óf geef één bronlink op. Gebruik niet beide tegelijk." },400);
      }
      let source;
      if (sourceUrl) {
        source = await readSource(sourceUrl);
      } else {
        source = {url:"user-input://provided-text", title:"Door gebruiker aangeleverde tekst", text:userNotes};
      }
      if (!String(source.text || "").trim()) throw new Error("De aangeleverde invoer bevat geen leesbare tekst.");
      let data = await runCultivarAi(env, cultivarName, source);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("AI-resultaat is geen geldig object.");
      if (!data.name && cultivarName) data.name = cultivarName;
      if (!data.name || !String(data.name).trim()) throw new Error("AI-resultaat mist verplicht veld: name.");
      if (!Array.isArray(data.synonyms)) data.synonyms = [];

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
      data = validateFieldSources(data, source);
      data.unverified_fields = Object.entries(data.field_sources || {}).filter(([, sourceUrl]) => sourceUrl === "user-input://provided-text").map(([field]) => field);

      // Botanische controles*

      data = correctBotanicalData(data);



      // Groeivorm vertalen*

      data.growth_habit = normalizeGrowthHabit(data.growth_habit);



      return response({
        success:true, version:WORKER_VERSION,
        workflow:"single-user-supplied-input",
        input_mode:sourceUrl ? "url" : "text",
        database_write:false, data, source_count:source.url.startsWith("http") ? 1 : 0,
        missing_fields_after_analysis:missingResearchFields(data)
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