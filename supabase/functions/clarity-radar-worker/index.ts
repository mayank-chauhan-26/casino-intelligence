import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "";
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const WORKER_AGENT = "ClarityIntelRadar/1.0 (+editorial research monitoring; obeys robots.txt)";
const ALLOWLIST = new Set([
 "stake.com","www.chumbacasino.com","www.betmgm.com","www.bet365.com","polymarket.com",
 "888casino.ca","betway.ca","www.leovegas.com","casino.draftkings.com","casino.fanduel.ca",
 "casino.guru","www.askgamblers.com","www.casino.org","www.casinomeister.com","www.gambling.com"
]);
const MAX_BYTES = 512_000;
const MAX_TEXT = 20_000;
type Row = Record<string,unknown>;
class CrawlResult extends Error {
  outcome:string;httpStatus:number|null;
  constructor(outcome:string,detail:string,httpStatus:number|null=null){super(detail);this.outcome=outcome;this.httpStatus=httpStatus;}
}
const serviceHeaders=()=>({
 "apikey":SERVICE_KEY,
 "Authorization":"Bearer "+SERVICE_KEY,
 "Content-Type":"application/json"
});
async function dbRequest(path:string,options:RequestInit={}):Promise<any>{
 const result=await fetch(SUPABASE_URL+"/rest/v1/"+path,{
  ...options,
  headers:{...serviceHeaders(),...(options.headers||{})},
  signal:AbortSignal.timeout(10_000)
 });
 if(!result.ok){const body=await result.text().catch(()=>"");throw Error("DATABASE_REQUEST_"+result.status+" "+body.slice(0,160));}
 if(result.status===204)return null;
 const txt=await result.text();return txt?JSON.parse(txt):null;
}
async function callRpc(name:string,payload:Row){
 return dbRequest("rpc/"+name,{method:"POST",body:JSON.stringify(payload)});
}
async function getRows(path:string):Promise<Row[]>{
 const r=await dbRequest(path);return Array.isArray(r)?r:[];
}
async function insertRow(table:string,fields:Row):Promise<Row>{
 const r=await dbRequest(table,{method:"POST",headers:{"Prefer":"return=representation"},body:JSON.stringify(fields)});
 if(!Array.isArray(r)||!r[0])throw Error("INSERT_RETURN_FAILED");
 return r[0];
}
function allowedUrl(raw:string){
 let parsed:URL;
 try{parsed=new URL(raw)}catch{throw new CrawlResult("other_error","Malformed monitoring target");}
 if(parsed.protocol!=="https:"||!ALLOWLIST.has(parsed.hostname.toLowerCase())||parsed.username||parsed.password||(parsed.port&&parsed.port!=="443"))
   throw new CrawlResult("other_error","Target outside approved HTTPS host allowlist");
 return parsed;
}
async function fetchLimited(url:string,maxBytes=MAX_BYTES){
 const res=await fetch(url,{redirect:"manual",headers:{"User-Agent":WORKER_AGENT,"Accept":"text/html, text/plain;q=0.8,*/*;q=0.2"},signal:AbortSignal.timeout(8_000)});
 if(res.status>=300&&res.status<400)throw new CrawlResult("redirect_review","Redirect requires independent allowlist/robots review",res.status);
 if((Number(res.headers.get("content-length"))||0)>maxBytes)throw new CrawlResult("too_large","Response exceeds configured limit",res.status);
 const reader=res.body?.getReader();
 if(!reader)throw new CrawlResult("network_error","Response has no readable body",res.status);
 const chunks:Uint8Array[]=[];let count=0;
 try{
  while(true){const {value,done}=await reader.read();if(done)break;if(value){count+=value.byteLength;if(count>maxBytes)throw new CrawlResult("too_large","Stream exceeded limit",res.status);chunks.push(value);}}
 }finally{try{await reader.cancel()}catch{}}
 const merged=new Uint8Array(count);let at=0;for(const chunk of chunks){merged.set(chunk,at);at+=chunk.length;}
 return {status:res.status,contentType:res.headers.get("content-type")||"",text:new TextDecoder().decode(merged),byteCount:count};
}
function robotsPermission(robots:string,page:URL):{permit:boolean;reason:string}{
 const lines=robots.replace(/#.*$/gm,"").split(/\r?\n/);
 // A deliberately conservative parser: complex wildcard rules and multiple
 // user-agent groups are sent for manual review rather than guessed.
 const groups:{agents:string[];rules:{type:string;value:string}[]}[]=[];
 let current:{agents:string[];rules:{type:string;value:string}[]}|null=null;
 for(const raw of lines){
  const line=raw.trim();if(!line)continue;
  const i=line.indexOf(":");if(i===-1)continue;
  const field=line.slice(0,i).trim().toLowerCase();
  const value=line.slice(i+1).trim();
  if(field==="user-agent"){
   if(!current||current.rules.length){current={agents:[],rules:[]};groups.push(current);}
   current.agents.push(value.toLowerCase());
  }else if(current&&["disallow","allow","crawl-delay"].includes(field)){
   current.rules.push({type:field,value});
  }
 }
 const selected=groups.filter(x=>x.agents.includes("clarityintelradar"));
 const active=selected.length?selected:groups.filter(x=>x.agents.includes("*"));
 const path=page.pathname+(page.search||"");
 for(const group of active){
  for(const rule of group.rules){
   if(rule.type==="crawl-delay"&&Number(rule.value)>0)
    return {permit:false,reason:"robots.txt crawl-delay needs an explicit scheduling review"};
   if(rule.type==="disallow"&&rule.value){
    if(rule.value.includes("*")||rule.value.includes("$"))
      return {permit:false,reason:"Complex robots.txt disallow rule needs manual review"};
    if(path.startsWith(rule.value))
      return {permit:false,reason:"robots.txt disallows this path"};
   }
  }
 }
 return {permit:true,reason:"Robots path permitted by conservative rule check"};
}
function extractText(html:string){
 const title=(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||"").replace(/\s+/g," ").trim().slice(0,180);
 const stripped=html.replace(/<script\b[\s\S]*?<\/script>/gi," ")
 .replace(/<style\b[\s\S]*?<\/style>/gi," ")
 .replace(/<noscript\b[\s\S]*?<\/noscript>/gi," ")
 .replace(/<!--[\s\S]*?-->/g," ").replace(/<[^>]+>/g," ")
 .replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&lt;/g,"<")
 .replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'")
 .replace(/\s+/g," ").trim().slice(0,MAX_TEXT);
 return {title,text:stripped};
}
async function digestText(value:string){
 const bytes=new TextEncoder().encode(value);
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest)).map(n=>n.toString(16).padStart(2,"0")).join("");
}
async function inspectSite(raw:string){
 const page=allowedUrl(raw);
 let robots;
 try{robots=await fetchLimited(page.origin+"/robots.txt",128_000)}
 catch(e){
  if(e instanceof CrawlResult)throw new CrawlResult("robots_review_required","robots.txt could not be safely evaluated");
  throw new CrawlResult("network_error","Unable to retrieve robots.txt");
 }
 if(robots.status!==200&&robots.status!==404)
  throw new CrawlResult("robots_review_required","robots.txt returned status "+robots.status,robots.status);
 if(robots.status===200){
  if(robots.contentType.toLowerCase().includes("html"))
    throw new CrawlResult("robots_review_required","robots.txt returned HTML",robots.status);
  const p=robotsPermission(robots.text,page);
  if(!p.permit)throw new CrawlResult(p.reason.includes("disallows")?"robots_blocked":"robots_review_required",p.reason);
 }
 let result;
 try{result=await fetchLimited(page.href)}
 catch(e){if(e instanceof CrawlResult)throw e;throw new CrawlResult("network_error","Page request failed");}
 if([401,403,429].includes(result.status))throw new CrawlResult("access_denied","Page access denied or rate limited",result.status);
 if(result.status!==200)throw new CrawlResult("http_error","Page returned HTTP "+result.status,result.status);
 if(!result.contentType.toLowerCase().includes("text/html"))throw new CrawlResult("non_html","Non-HTML page",result.status);
 const {title,text}=extractText(result.text);
 if(text.length<100)throw new CrawlResult("insufficient_content","Extracted text too short",result.status);
 return {outcome:"success",http_status:result.status,page_title:title,
         text_excerpt:text.slice(0,3500),content_bytes:result.byteCount,content_hash:await digestText(text)};
}
async function processOne(){
 const worker="clarity-radar-edge-"+crypto.randomUUID();
 const claims=await callRpc("claim_job",{p_worker_id:worker,p_lease_seconds:120,p_kinds:["clarity_radar_page"]});
 if(!Array.isArray(claims)||!claims.length)return {status:"no_pending_jobs"};
 const job=claims[0] as Row;
 const jobId=String(job.id);
 try{
  const targetId=String((job.payload as Row)?.target_id||"");
  if(!/^[0-9a-f-]{36}$/i.test(targetId))throw Error("Invalid queued target reference");
  const targets=await getRows("radar_monitored_targets?select=id,label,url,enabled&id=eq."+encodeURIComponent(targetId)+"&limit=1");
  const target=targets[0];
  if(!target||target.enabled!==true)throw Error("Monitoring target missing or disabled");
  const prev=await getRows("radar_observations?select=id,content_hash&target_id=eq."+targetId+"&outcome=eq.success&order=captured_at.desc&limit=1");
  let outcome:Row;
  try{outcome=await inspectSite(String(target.url))}
  catch(e){
   if(e instanceof CrawlResult)outcome={outcome:e.outcome,http_status:e.httpStatus,reason:e.message.slice(0,300)};
   else outcome={outcome:"network_error",reason:"Unexpected source access error"};
  }
  const observation=await insertRow("radar_observations",{target_id:targetId,job_id:jobId,...outcome});
  const changed=outcome.outcome==="success"&&prev.length>0&&
    prev[0].content_hash!==outcome.content_hash;
  if(changed){
   await insertRow("radar_change_flags",{
     target_id:targetId,from_observation:prev[0].id,to_observation:observation.id,
     prior_hash:prev[0].content_hash,new_hash:outcome.content_hash,status:"unverified"
   });
  }
  const complete=await callRpc("complete_job",{p_job_id:jobId,p_worker_id:worker,
    p_result:{target_id:targetId,outcome:outcome.outcome,change_flagged:changed}});
  if(!complete)throw Error("Job completion lease not accepted");
  return {status:"processed",outcome:outcome.outcome,change_flagged:changed};
 }catch(_e){
  await callRpc("fail_job",{p_job_id:jobId,p_worker_id:worker,p_error:"Radar worker processing exception",p_retryable:true})
    .catch(()=>{});
  return {status:"job_failed_retry_queued"};
 }
}
Deno.serve(async(request)=>{
 if(request.method!=="POST")return new Response("Method not allowed",{status:405});
 if(!SUPABASE_URL||!SERVICE_KEY)return new Response("Worker environment unavailable",{status:503});
 const token=request.headers.get("X-Radar-Dispatch")||"";
 if(!/^[a-f0-9]{64}$/.test(token))return new Response("Unauthorized",{status:401});
 try{
  const authorized=await callRpc("verify_radar_dispatch_token",{p_token:token});
  if(authorized!==true)return new Response("Unauthorized",{status:401});
  const result=await processOne();
  return new Response(JSON.stringify(result),{status:200,headers:{"Content-Type":"application/json","Cache-Control":"no-store"}});
 }catch(_e){
  return new Response(JSON.stringify({status:"worker_error"}),{status:503,headers:{"Content-Type":"application/json"}});
 }
});