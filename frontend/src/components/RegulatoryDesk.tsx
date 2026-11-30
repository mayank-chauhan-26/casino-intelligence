"use client";
import {useEffect,useState} from "react";

const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
type Regulator={id:string;authority_name:string;jurisdiction:string;official_url:string;search_instructions:string};
type Check={id:string;casino_id:string;register_id:string;check_type:string;status:string;limitation_note:string;checked_at:string|null};
type Hint={id:string;casino_id:string;field_key:string;matched_indicator:string;context_excerpt:string;created_at:string};
type Casino={id:string;name:string;slug:string};
function headers(jwt:string){
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
 return {apikey:key,Authorization:"Bearer "+jwt};
}
export default function RegulatoryDesk({accessToken}:{accessToken:string}){
 const [regulators,setRegulators]=useState<Regulator[]>([]);
 const [checks,setChecks]=useState<Check[]>([]);
 const [hints,setHints]=useState<Hint[]>([]);
 const [casinos,setCasinos]=useState<Casino[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 async function refresh(){
  if(!accessToken)return;
  setBusy(true);
  try{
   const base=ROOT+"/rest/v1/";
   const options={headers:headers(accessToken),cache:"no-store" as const};
   const paths=[
    "regulatory_registers?select=id,authority_name,jurisdiction,official_url,search_instructions&order=authority_name.asc",
    "regulatory_verification_checks?select=id,casino_id,register_id,check_type,status,limitation_note,checked_at&order=updated_at.desc&limit=100",
    "radar_extraction_hints?select=id,casino_id,field_key,matched_indicator,context_excerpt,created_at&order=created_at.desc&limit=40",
    "casinos?select=id,name,slug&order=name.asc&limit=300"
   ];
   const r=await Promise.all(paths.map(x=>fetch(base+x,options)));
   if(r.some(x=>!x.ok))throw Error("Role-restricted research data could not be loaded");
   const data=await Promise.all(r.map(x=>x.json()));
   setRegulators(data[0]);setChecks(data[1]);setHints(data[2]);setCasinos(data[3]);setError("");
  }catch(e){setError(String(e))}finally{setBusy(false)}
 }
 useEffect(()=>{refresh()},[accessToken]);
 const byCasino=new Map(casinos.map(c=>[c.id,c]));
 const byRegulator=new Map(regulators.map(c=>[c.id,c]));
 return <section className="regulatoryDesk">
  <div className="researchTasksHeader">
   <div><span className="sectionNumber">08 / REGULATORY RESEARCH</span>
    <h3>Licence and evidence desk</h3>
    <p>Official registers and jurisdiction-specific verification tasks. No automated licence confirmation or operator endorsement.</p></div>
   <button onClick={refresh} type="button" disabled={busy}>{busy?"Loading…":"Refresh checks ↻"}</button>
  </div>
  <div className="regStats">
   <div><strong>{regulators.length}</strong><span>official registers recorded</span></div>
   <div><strong>{checks.length}</strong><span>jurisdiction-specific checks</span></div>
   <div><strong>{checks.filter(x=>x.status==="confirmed").length}</strong><span>confirmed with reviewer evidence</span></div>
   <div><strong>{hints.length}</strong><span>recent extraction hints (unverified)</span></div>
  </div>
  {error&&<p role="alert" className="staffMessage">{error}</p>}
  <div className="regulatoryDeskGrid">
   <div><h4>Regulatory verification queue</h4>
    {checks.map(check=>{
     const reg=byRegulator.get(check.register_id);
     return <article key={check.id} className="regRecord">
      <div><b>{byCasino.get(check.casino_id)?.name||"Platform"}</b>
      <small>{reg?.jurisdiction||"Jurisdiction"} · {check.check_type.replaceAll("_"," ")}</small></div>
      <div><span className="regReviewStatus">{check.status.replaceAll("_"," ")}</span><small>{check.limitation_note}</small>
       {reg&&<a href={reg.official_url} target="_blank" rel="noreferrer">Open official register ↗</a>}
      </div>
     </article>
    })}
    {!checks.length&&<p className="staffFootnote">No regulator verification checks have been assigned yet.</p>}
   </div>
   <div><h4>Official verification sources</h4>
    {regulators.map(reg=><div key={reg.id} className="regSource">
      <b>{reg.authority_name}</b><small>{reg.jurisdiction}</small>
      <p>{reg.search_instructions}</p><a target="_blank" rel="noreferrer" href={reg.official_url}>Visit regulator ↗</a>
    </div>)}
   </div>
  </div>
  <div className="regHints"><h4>Automated extraction hints</h4>
   <p>Keyword matches from successfully fetched operator pages are prompts for research, not proof of a licence, withdrawal policy or player protection.</p>
   {hints.map(h=><div className="regHintRow" key={h.id}>
     <b>{byCasino.get(h.casino_id)?.name||"Platform"} · {h.field_key.replaceAll("_"," ")}</b>
     <small>{h.matched_indicator} · {new Date(h.created_at).toLocaleString()}</small>
     <p>{h.context_excerpt}</p>
   </div>)}
   {!hints.length&&<div className="emptyInline">No source text has yet produced a reviewable extraction hint. Restricted or unavailable sources do not generate inferred facts.</div>}
  </div>
 </section>;
}
