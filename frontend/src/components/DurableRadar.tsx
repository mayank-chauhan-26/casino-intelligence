"use client";
import {useEffect,useState} from "react";

const URL="https://dvffqttaulvnitdqmvml.supabase.co";
type Target={id:string;label:string;category:string;url:string;enabled:boolean};
type Observation={id:string;target_id:string;captured_at:string;outcome:string;reason:string|null;http_status:number|null;page_title:string|null};
type Flag={id:string;target_id:string;detected_at:string;status:string};
function makeHeaders(token:string){
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
 return {apikey:key,Authorization:"Bearer "+token};
}
export default function DurableRadar({accessToken}:{accessToken:string}){
 const [targets,setTargets]=useState<Target[]>([]);
 const [observations,setObservations]=useState<Observation[]>([]);
 const [flags,setFlags]=useState<Flag[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 async function refresh(){
  if(!accessToken)return;setLoading(true);
  try{
   const options={headers:makeHeaders(accessToken),cache:"no-store" as const};
   const paths=[
    "radar_monitored_targets?select=id,label,category,url,enabled&order=label.asc&limit=100",
    "radar_observations?select=id,target_id,captured_at,outcome,reason,http_status,page_title&order=captured_at.desc&limit=100",
    "radar_change_flags?select=id,target_id,detected_at,status&order=detected_at.desc&limit=100"
   ];
   const responses=await Promise.all(paths.map(p=>fetch(URL+"/rest/v1/"+p,options)));
   if(responses.some(x=>!x.ok))throw Error("Supabase denied a staff-only Radar request. Check your assigned role.");
   const results=await Promise.all(responses.map(r=>r.json()));
   setTargets(results[0]);setObservations(results[1]);setFlags(results[2]);setError("");
  }catch(e){setError(String(e))}finally{setLoading(false)}
 }
 useEffect(()=>{refresh()},[accessToken]);
 const byId=new Map(targets.map(x=>[x.id,x]));
 const latest=new Map<string,Observation>();
 for(const item of observations)if(!latest.has(item.target_id))latest.set(item.target_id,item);
 const blocked=observations.filter(o=>["robots_blocked","robots_review_required","access_denied"].includes(o.outcome)).length;
 const ok=observations.filter(o=>o.outcome==="success").length;
 return <section className="durableRadar">
  <div className="researchTasksHeader"><div><span className="sectionNumber">07 / PERSISTENT SOURCE MONITORING</span>
   <h3>Supabase Radar history</h3>
   <p>Scheduled source-access checks. These are technical crawl outcomes, not licence, safety or complaint verification.</p></div>
   <button type="button" disabled={loading} onClick={refresh}>{loading?"Loading…":"Refresh history ↻"}</button></div>
  <div className="durableMetrics">
   <div><span>REGISTERED TARGETS</span><b>{targets.length||"—"}</b></div>
   <div><span>SUCCESSFUL OBSERVATIONS</span><b>{ok}</b></div>
   <div><span>ACCESS / ROBOTS RESTRICTIONS</span><b>{blocked}</b></div>
   <div><span>UNVERIFIED CHANGE FLAGS</span><b>{flags.filter(x=>x.status==="unverified").length}</b></div>
  </div>
  <p className="staffFootnote">Observation figures cover up to 100 recent records, not lifetime totals. A blocked or unsuccessful request never means an operator is unsafe.</p>
  {error&&<p role="alert" className="staffMessage">{error}</p>}
  <div className="radarHistoryTable">
   {targets.map(t=>{
    const item=latest.get(t.id);
    return <div className="radarHistoryRow" key={t.id}>
     <div><b>{t.label}</b><small>{t.category.replaceAll("_"," ")} · <a href={t.url} target="_blank" rel="noreferrer">Source ↗</a></small></div>
     <div><span className="radarOutcome">{item?item.outcome.replaceAll("_"," "):"Awaiting first check"}</span><small>{item?new Date(item.captured_at).toLocaleString():"No observation"}</small></div>
     <div><small>{item?.reason||item?.page_title||"No source findings reported"}</small></div>
    </div>
   })}
  </div>
  {flags.length>0&&<div className="radarFlagList"><h4>Detected differences — not verified</h4>
   {flags.map(f=><p key={f.id}>{byId.get(f.target_id)?.label||"Source"} · {new Date(f.detected_at).toLocaleString()} · {f.status}</p>)}
  </div>}
 </section>;
}
