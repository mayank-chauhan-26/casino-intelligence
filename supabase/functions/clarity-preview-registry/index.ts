import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsOrigin = "https://casino-intelligence-preview.onrender.com";
const requestedSlugs = ["stake","chumba-casino","betmgm","bet365","polymarket","888-casino","betway","leovegas","draftkings","fanduel"];
const commonHeaders = {
  "Access-Control-Allow-Origin": corsOrigin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Vary": "Origin",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=60"
};
function response(body:unknown,status=200){
  return new Response(JSON.stringify(body),{status,headers:commonHeaders});
}
async function lookup(table:string,filter:string){
  const base=Deno.env.get("SUPABASE_URL");
  const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!base||!secret) throw new Error("Function environment incomplete");
  const request=new URL(base+"/rest/v1/"+table+"?"+filter);
  const result=await fetch(request.toString(),{
    headers:{"apikey":secret,"Authorization":"Bearer "+secret,"Accept":"application/json"},
    signal:AbortSignal.timeout(9000)
  });
  if(!result.ok)throw new Error("Research registry unavailable");
  return await result.json();
}
Deno.serve(async(req)=>{
  const origin=req.headers.get("origin");
  if(origin&&origin!==corsOrigin)return response({error:"Origin not allowed"},403);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:commonHeaders});
  if(req.method!=="GET")return response({error:"Method not allowed"},405);
  try{
    const slugs=requestedSlugs.join(",");
    const casinos=await lookup("casinos","select=id,slug,name,summary,publication_status&slug=in.("+slugs+")");
    const ids=casinos.map((x:{id:string})=>x.id).join(",");
    if(!ids)return response({operators:[],count:0,source:"supabase",status:"research_preview",quality:null});
    const [verticals,domains,provenance]=await Promise.all([
      lookup("platform_verticals","select=casino_id,vertical&casino_id=in.("+ids+")"),
      lookup("casino_domains","select=casino_id,domain,is_primary&casino_id=in.("+ids+")"),
      lookup("registry_provenance","select=casino_id,source_url,source_name,jurisdiction,reference_date&casino_id=in.("+ids+")")
    ]);
    const operators=casinos.map((x:{id:string;slug:string;name:string;publication_status:string})=>({
      slug:x.slug,name:x.name,
      verticals:verticals.filter((v:{casino_id:string})=>v.casino_id===x.id).map((v:{vertical:string})=>v.vertical),
      official_url:(()=>{const d=domains.find((v:{casino_id:string;is_primary:boolean})=>v.casino_id===x.id&&v.is_primary);return d?"https://"+d.domain+"/":"";})(),
      status:x.publication_status,
      provenance:(()=>{const p=provenance.find((v:{casino_id:string})=>v.casino_id===x.id);return p?{source_name:p.source_name,jurisdiction:p.jurisdiction,reference_date:p.reference_date,source_url:p.source_url}:null;})(),
      rating:null,
      approved_evidence_count:0
    }));
    // Only aggregated, non-sensitive integrity figures are made public.
    // This does not expose private reviews, allegations or analyst identity.
    let quality=null;
    try{
      const rows=await lookup("research_quality_snapshots",
        "select=captured_at,total_platforms,draft_platforms,missing_primary_domains,unclassified_platforms,missing_primary_benchmarks,pending_editorial_reviews,unverified_facts,stale_evidence_30d&order=captured_at.desc&limit=1");
      if(rows.length){
        const q=rows[0];
        quality={
          checked_at:q.captured_at,
          tracked_platforms:q.total_platforms,
          draft_platforms:q.draft_platforms,
          missing_primary_domains:q.missing_primary_domains,
          missing_categories:q.unclassified_platforms,
          missing_benchmarks:q.missing_primary_benchmarks,
          awaiting_editorial_review:q.pending_editorial_reviews,
          unverified_facts:q.unverified_facts,
          stale_source_evidence:q.stale_evidence_30d
        };
      }
    }catch(_ignored){ /* Registry remains available if health metrics fail. */ }
    let monitoring=null;
    try{
      const [targets,attempts,flags]=await Promise.all([
        lookup("radar_monitored_targets","select=id&enabled=eq.true&limit=50"),
        lookup("radar_observations","select=outcome,captured_at&order=captured_at.desc&limit=100"),
        lookup("radar_change_flags","select=status&order=detected_at.desc&limit=100")
      ]);
      monitoring={
        registered_sources:targets.length,
        recent_attempts:attempts.length,
        successful_fetches:attempts.filter((x:{outcome:string})=>x.outcome==="success").length,
        restricted_or_review_required:attempts.filter((x:{outcome:string})=>["robots_blocked","robots_review_required","access_denied"].includes(x.outcome)).length,
        unverified_change_flags:flags.filter((x:{status:string})=>x.status==="unverified").length,
        latest_attempt_at:attempts[0]?.captured_at||null,
        scope:"Last 100 attempts and flags; not lifetime counts"
      };
    }catch(_ignored){ /* Database integrity stays visible if monitoring service is unavailable. */ }
    return response({operators,count:operators.length,source:"supabase",status:"preliminary_unverified",quality,monitoring});
  }catch(_error){
    return response({error:"Research registry temporarily unavailable"},503);
  }
});