/*
Acer Atlas · Worker patch v1.0.0 · productfoto's ophalen vanaf bronpagina
Bestand bedoeld voor de Worker achter:
https://pi.aceratlas-maple-6e9.workers.dev

Plaats de helper-functie boven "export default".
Plaats de route direct na: const url = new URL(request.url);
en vóór de bestaande /upload- en /photo-routes.

Beveiliging:
- alleen GET en https
- alleen publieke webhosts; geen IP-adressen, localhost of interne domeinen
- Authorization Bearer vereist
- redirects worden niet gevolgd
- beperkt HTML-antwoord tot 3 MB
*/
function atlasPhotoSourceSafeUrl(value) {
  const u = new URL(value);
  const host = u.hostname.toLowerCase();
  if (u.protocol !== "https:" || u.username || u.password ||
      host === "localhost" || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".localhost") ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(":")) {
    throw new Error("Alleen openbare https-productpagina's zijn toegestaan.");
  }
  return u;
}
function atlasPhotoDecodeEntities(s) {
  return s.replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
    .replace(/&#39;|&apos;/gi,"'").replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
    .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
}
function atlasPhotoAbsolute(src, base) {
  try {
    const u = new URL(atlasPhotoDecodeEntities(src.trim()), base);
    if (u.protocol !== "https:") return null;
    u.hash = "";
    return u.href;
  } catch { return null; }
}
async function atlasPhotoDiscoverImages(pageUrl) {
  const page = atlasPhotoSourceSafeUrl(pageUrl);
  const res = await fetch(page.href, {
    method: "GET", redirect: "manual",
    headers: { "User-Agent": "AcerAtlasPhotoFetcher/1.0", "Accept": "text/html,application/xhtml+xml" },
    signal: AbortSignal.timeout(15000)
  });
  if (res.status >= 300 && res.status < 400) throw new Error("De bronpagina verwijst door; gebruik de uiteindelijke productpagina-URL.");
  if (!res.ok) throw new Error("Bronpagina niet bereikbaar (HTTP " + res.status + ").");
  const type = (res.headers.get("content-type") || "").toLowerCase();
  if (!type.includes("text/html") && !type.includes("xhtml")) throw new Error("De opgegeven URL is geen HTML-productpagina.");
  const html = await res.text();
  if (html.length > 3 * 1024 * 1024) throw new Error("De productpagina is groter dan 3 MB.");
  const candidates = [];
  const add = (value) => {
    const u = atlasPhotoAbsolute(value, page.href);
    if (u && /\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(u) || (u && /cdn\/shop\/files\//i.test(u))) candidates.push(u);
  };
  // Shopify product JSON-LD and image metadata.
  for (const m of html.matchAll(/<meta\b[^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["'][^>]*>/gi)) add(m[1]);
  for (const m of html.matchAll(/<meta\b[^>]*content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*>/gi)) add(m[1]);
  for (const m of html.matchAll(/"(?:image|images)"\s*:\s*(\[[^\]]*\]|"(?:\\.|[^"\\])*")/gi)) {
    const raw = m[1];
    for (const q of raw.matchAll(/"(https?:\\?\/\\?\/[^" ]+|[^"]+\.(?:jpe?g|png|webp|avif)(?:\?[^"]*)?)"/gi)) add(q[1].replace(/\\\//g,"/"));
  }
  // Shopify gallery image links and src/srcset attributes.
  for (const m of html.matchAll(/(?:src|data-src|href)=["']([^"']+)["']/gi)) {
    const v = atlasPhotoDecodeEntities(m[1]);
    if (/cdn\/shop\/files\//i.test(v) || /\.(?:jpe?g|png|webp|avif)(?:\?|$)/i.test(v)) add(v);
  }
  for (const m of html.matchAll(/srcset=["']([^"']+)["']/gi)) {
    for (const item of m[1].split(",")) add(item.trim().split(/\s+/)[0]);
  }
  const images = [...new Set(candidates)].slice(0, 40);
  if (!images.length) throw new Error("Geen productfoto's gevonden in de HTML van deze pagina.");
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "").replace(/<[^>]+>/g," ").trim();
  const vendor = (html.match(/"vendor"\s*:\s*"([^"]+)"/i)?.[1] || "").trim();
  return { success: true, title: atlasPhotoDecodeEntities(title), vendor: atlasPhotoDecodeEntities(vendor), page_url: page.href, images };
}

/* ROUTE: inside async fetch(request, env), after URL parsing */
if (url.pathname === "/source-images") {
  if (request.method !== "GET") return response({ success:false, error:"Alleen GET is toegestaan." },405);
  const auth = request.headers.get("Authorization") || "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!env.ATLAS_WORKER_KEY || key !== env.ATLAS_WORKER_KEY) {
    return response({ success:false, error:"Ongeldige toegangscode." },401);
  }
  try {
    const source = url.searchParams.get("url") || "";
    if (!source || source.length > 2048) return response({success:false,error:"Productpagina-URL ontbreekt of is te lang."},400);
    return response(await atlasPhotoDiscoverImages(source));
  } catch (error) {
    return response({success:false,error:error.message || "Productfoto's ophalen mislukt."},400);
  }
}
