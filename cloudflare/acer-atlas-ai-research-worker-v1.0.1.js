/**
 * Acer Atlas AI Research Worker v1.0.1
 * Research-only: no database writes, no publishing.
 * Esveld is always source #1 and has field-level priority.
 */
const VERSION = "1.0.1";
const MODEL = "@cf/zai-org/glm-4.7-flash";
const ORIGIN = "https://aceratlas.github.io";
const MAX_HTML = 900000;
const MAX_TEXT = 11000;
const FIELDS = [
  "accepted_name","species","synonyms","plant_group","selector_or_introducer",
  "introduction_year","height_after_10_years","width","growth_rate","growth_habit",
  "climate_zone","description","seasons.spring","seasons.summer","seasons.autumn","seasons.winter"
];
const headers = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Content-Type": "application/json; charset=utf-8",
  "Vary": "Origin"
};
function reply(data,status=200){return new Response(JSON.stringify(data),{status,headers});}
function norm(s){return String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();}
function cleanHtml(s){
 return s.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ")
 .replace(/<noscript[\s\S]*?<\/noscript>/gi," ").replace(/<svg[\s\S]*?<\/svg>/gi," ")
 .replace(/<!--([\s\S]*?)-->/g," ").replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/tr)[^>]*>/gi,"\n")
 .replace(/<[^>]+>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"')
 .replace(/&apos;|&#39;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">")
 .replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)))
 .replace(/[ \t\r]+/g," ").replace(/\n\s*\n/g,"\n").trim();
}
function safeUrl(value){
 const u=new URL(value);
 if(!["https:","http:"].includes(u.protocol)||u.username||u.password)throw new Error("Ongeldige bronlink.");
 const h=u.hostname.toLowerCase();
 if(h==="localhost"||h.endsWith(".local")||h.endsWith(".internal")||/^\d{1,3}(\.\d{1,3}){3}$/.test(h))throw new Error("Deze bronhost is niet toegestaan.");
 return u;
}
function allowedHost(host,root){return host===root||host.endsWith("."+root);}
function normalizeSources(input){
 const list=Array.isArray(input)?input:(Array.isArray(input?.sources)?input.sources:[]);
 const esveld={name:"Plantentuin Esveld",url:"https://www.esveld.nl/",host:"esveld.nl",active:true,priority:1};
 const configured=list.filter(x=>x&&x.active&&String(x.url||"").trim()&&!/esveld\.nl$/i.test(new URL(x.url).hostname)).slice(0,9);
 const extras=configured.map((x,i)=>{
  const u=safeUrl(x.url);
  return {name:String(x.name||u.hostname).slice(0,80),url:u.origin+"/",host:u.hostname.toLowerCase(),active:true,priority:i+2};
 });
 const seen=new Set(["esveld.nl"]);
 return [esveld,...extras.filter(x=>{const h=safeUrl(x.url).hostname.toLowerCase();if(seen.has(h))return false;seen.add(h);return true;}).map(x=>({...x,host:safeUrl(x.url).hostname.toLowerCase()}))];
}
async function fetchPage(url,root){
 const u=safeUrl(url);if(!allowedHost(u.hostname.toLowerCase(),root))throw new Error("Bron buiten ingestelde website.");
 const r=await fetch(u.href,{headers:{"User-Agent":"AcerAtlasResearch/1.0","Accept":"text/html,application/xhtml+xml,application/xml,text/xml"},redirect:"follow",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw new Error("Website antwoordde met "+r.status);
 const final=safeUrl(r.url||u.href);if(!allowedHost(final.hostname.toLowerCase(),root))throw new Error("Doorverwijzing naar andere website geweigerd.");
 const type=r.headers.get("content-type")||"";if(!/html|xml|text\//i.test(type))throw new Error("Geen leesbare webpagina.");
 const raw=(await r.text()).slice(0,MAX_HTML);
 const title=(raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i)||[])[1]||final.hostname;
 const links=[];for(const m of raw.matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  try{const href=new URL(m[1],final).href;if(allowedHost(new URL(href).hostname.toLowerCase(),root))links.push({url:href,text:cleanHtml(m[2]).slice(0,120)});}catch{}
 }
 return {url:final.href,title:cleanHtml(title),text:cleanHtml(raw).slice(0,MAX_TEXT),links};
}
async function braveSearch(source,query,env){
 if(!env.BRAVE_SEARCH_API_KEY)throw new Error("Brave Search is niet gekoppeld aan deze Worker: secret BRAVE_SEARCH_API_KEY ontbreekt.");
 const endpoint=new URL("https://api.search.brave.com/res/v1/web/search");
 endpoint.searchParams.set("q",query+" site:"+source.host);
 endpoint.searchParams.set("count","10");
 endpoint.searchParams.set("country","nl");
 endpoint.searchParams.set("search_lang","nl");
 const response=await fetch(endpoint.href,{headers:{"Accept":"application/json","X-Subscription-Token":env.BRAVE_SEARCH_API_KEY},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error("Brave Search gaf HTTP "+response.status+" voor "+source.name+".");
 const data=await response.json();
 return Array.isArray(data?.web?.results)?data.web.results:[];
}
async function discover(source,name,env,manualUrl){
 const queries=[ '"'+name+'"', name+' cultivar', 'Acer '+name+' kenmerken hoogte breedte' ];
 const found=new Map();
 let searchErrors=[];
 for(const q of queries){
  try{
   const results=await braveSearch(source,q,env);
   for(const item of results){
    try{
     const u=safeUrl(item.url);
     if(!allowedHost(u.hostname.toLowerCase(),source.host))continue;
     const key=u.href.split("#")[0];
     const score=(norm((item.title||"")+" "+(item.description||"")+" "+key).includes(norm(name))?10:0);
     if(!found.has(key)||found.get(key).score<score)found.set(key,{url:key,score,title:item.title||"",description:item.description||""});
    }catch{}
   }
  }catch(e){searchErrors.push(e.message);}
 }
 if(manualUrl){
  const u=safeUrl(manualUrl);
  if(allowedHost(u.hostname.toLowerCase(),source.host))found.set(u.href,{url:u.href,score:100,title:"Handmatig opgegeven URL",description:""});
 }
 const ranked=[...found.values()].sort((a,b)=>b.score-a.score).slice(0,6);
 const pages=[];
 const failures=[];
 for(const item of ranked){
  try{
   const p=await fetchPage(item.url,source.host);
   const pageMatch=norm(p.title+" "+p.text.slice(0,5000)).includes(norm(name));
   if(pageMatch||item.score>=100){
    pages.push({...p,source_name:source.name,priority:source.priority,search_title:item.title,search_description:item.description});
   }
  }catch(e){failures.push(e.message);}
  if(pages.length>=4)break;
 }
 return {pages,diagnostics:{results:found.size,opened:pages.length,searchErrors,failures}};
}
function buildPrompt(name,pages,existing){
 const schema={name,accepted_name:"",species:"",synonyms:[],plant_group:"",selector_or_introducer:"",
 introduction_year:"",height_after_10_years:"",width:"",growth_rate:"",growth_habit:"",climate_zone:"",
 description:"",seasons:{spring:"",summer:"",autumn:"",winter:""},field_evidence:{},conflicts:[]};
 return [
 "Je bent de onderzoeksredacteur van Acer Atlas. Onderzoek uitsluitend cultivar "+name+".",
 "Gebruik alleen de bronpagina's hieronder. Geen voorkennis, geen aannames en geen invulling op basis van de soort in het algemeen.",
 "BRONPRIORITEIT: Plantentuin Esveld is altijd leidend. Een andere bron mag alleen een veld invullen als Esveld dat veld niet vermeldt. Een andere bron mag nooit een Esveld-waarde vervangen.",
 "Als Esveld en een andere bron elkaar tegenspreken, behoud de Esveld-waarde als voorstel en vermeld de afwijking in conflicts met beide bronverwijzingen en citaten.",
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
function getText(r){if(typeof r==="string")return r;if(typeof r?.response==="string")return r.response;const c=r?.choices?.[0]?.message?.content;if(typeof c==="string")return c;throw new Error("AI gaf geen tekst terug.");}
function parseJson(s){const t=s.replace(/```(?:json)?/gi,"").trim();const a=t.indexOf("{"),b=t.lastIndexOf("}");if(a<0||b<=a)throw new Error("AI gaf geen geldig onderzoeksresultaat.");return JSON.parse(t.slice(a,b+1));}
function getPath(obj,path){return path.split(".").reduce((v,k)=>v?.[k],obj);}
function setPath(obj,path,value){const p=path.split(".");let x=obj;for(const k of p.slice(0,-1))x=x[k]||(x[k]={});x[p[p.length-1]]=value;}
function validateResult(data,pages,sources){
 const evidence=data.field_evidence&&typeof data.field_evidence==="object"?data.field_evidence:{};
 const out={name:String(data.name||""),fields:{},conflicts:Array.isArray(data.conflicts)?data.conflicts:[],sources:pages.map(p=>({name:p.source_name,url:p.url,title:p.title}))};
 for(const field of FIELDS){
  let value=getPath(data,field);const ev=evidence[field];
  if(value===undefined||value===null||value===""||!ev||typeof ev.quote!=="string"||ev.quote.trim().length<6){out.fields[field]={value:null,status:"not_found",source:null,quote:null};continue;}
  const page=pages.find(p=>p.url===ev.url);
  const quote=ev.quote.trim();
  const normalized=s=>norm(s).replace(/\s+/g," ");
  if(!page||!normalized(page.text).includes(normalized(quote))){out.fields[field]={value:null,status:"not_found",source:null,quote:null};continue;}
  const source=sources.find(s=>allowedHost(new URL(page.url).hostname.toLowerCase(),s.host));
  const esveld=source?.priority===1;
  const related=out.conflicts.filter(c=>c&&typeof c==="object"&&c.field===field);
  out.fields[field]={value,status:related.length?"conflict":(esveld?"confirmed":"check"),source:{name:source?.name||page.source_name||"Bron",url:page.url},quote,conflicts:related};
 }
 for(const c of out.conflicts){if(c&&typeof c==="object"){c.status="conflict";}}
 return out;
}
async function research(body,env){
 const name=String(body.name||body.cultivar_name||"").trim();if(!name||name.length>160)throw new Error("Vul een geldige cultivarnaam in.");
 if(!env.BRAVE_SEARCH_API_KEY)throw new Error("Brave Search is niet gekoppeld aan deze Worker: secret BRAVE_SEARCH_API_KEY ontbreekt.");
 const sources=normalizeSources(body.sources);
 const allPages=[];const diagnostics=[];
 const manual=body.source_url? safeUrl(body.source_url):null;
 if(manual&&!sources.some(s=>allowedHost(manual.hostname.toLowerCase(),s.host)))throw new Error("Deze URL staat niet op de ingestelde bronnenlijst.");
 // Strict source order: Esveld first, then configured websites in their saved order.
 for(const source of sources){
  const manualForSource=manual&&allowedHost(manual.hostname.toLowerCase(),source.host)?manual.href:null;
  const found=await discover(source,name,env,manualForSource);
  diagnostics.push({source:source.name,...found.diagnostics});
  for(const p of found.pages)if(!allPages.some(x=>x.url===p.url))allPages.push(p);
 }
 if(!allPages.length){
  return {name,not_found:true,message:"Cultivar niet gevonden op de ingestelde websites. Controleer de naam of plak hieronder de rechtstreekse productpagina-URL van een ingestelde bron.",fields:{},sources:diagnostics,review_required:false,database_write:false,worker_version:VERSION,summary:{pages_found:0}};
 }
 if(!env.AI)throw new Error("Cloudflare AI-binding ontbreekt.");
 const existing=body.existing_record&&typeof body.existing_record==="object"?body.existing_record:null;
 const ai=await env.AI.run(MODEL,{messages:[{role:"system",content:"Geef uitsluitend één geldig JSON-object terug. Volg de bronprioriteit en bewijsregels exact."},{role:"user",content:buildPrompt(name,allPages,existing)}],max_completion_tokens:5000,temperature:0.1,response_format:{type:"json_object"},chat_template_kwargs:{enable_thinking:false,clear_thinking:true}});
 const parsed=parseJson(getText(ai));
 const result=validateResult(parsed,allPages,sources);
 result.workflow=body.mode==="new"?"new_cultivar":body.mode==="batch"?"batch_research":"selected_cultivar";
 result.review_required=true;result.database_write=false;result.worker_version=VERSION;
 result.search_diagnostics=diagnostics;
 result.summary={confirmed:Object.values(result.fields).filter(x=>x.status==="confirmed").length,check:Object.values(result.fields).filter(x=>x.status==="check").length,conflicts:result.conflicts.length,not_found:Object.values(result.fields).filter(x=>x.status==="not_found").length,pages_found:allPages.length};
 return result;
}
export default {
 async fetch(request,env){
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers});
  const url=new URL(request.url);
  if(request.method==="GET"&&url.pathname==="/")return reply({success:true,service:"Acer Atlas AI Research Worker",version:VERSION,status:"online",database_write:false,ai_binding:!!env.AI,brave_search_binding:!!env.BRAVE_SEARCH_API_KEY});
  if(request.method!=="POST"||url.pathname!=="/research")return reply({success:false,error:"Onbekend verzoek."},404);
  const auth=request.headers.get("Authorization")||"";
  const key=auth.startsWith("Bearer ")?auth.slice(7).trim():"";
  if(!env.ATLAS_WORKER_KEY||key!==env.ATLAS_WORKER_KEY)return reply({success:false,error:"Ongeldige toegangscode."},401);
  try{
   const body=await request.json();
   if(JSON.stringify(body).length>30000)return reply({success:false,error:"De aanvraag is te groot."},413);
   const result=await research(body,env);
   return reply({success:true,...result});
  }catch(e){return reply({success:false,version:VERSION,error:e?.message||"Onderzoek is mislukt.",database_write:false},400);}
 }
};
