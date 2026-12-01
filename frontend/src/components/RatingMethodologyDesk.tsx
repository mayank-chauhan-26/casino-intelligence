"use client";
import {useEffect,useState} from "react";

const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
type Methodology={
  id:string;version:string;status:string;weights:Record<string,number>;
  config:{description?:string;vertical?:string;required_confidence?:number;public_use_allowed?:boolean};
  created_at:string
};
type Factor={methodology_id:string;factor_key:string;factor_label:string;weight:number;research_standard:string};
type Conflict={id:string;casino_id:string;field_key:string;jurisdiction:string;status:string;description:string;created_at:string};
type Assessment={id:string;casino_id:string;status:string;proposed_score:number|null;evidence_confidence:number|null;created_at:string};
type Casino={id:string;name:string};
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
export default function RatingMethodologyDesk({accessToken}:{accessToken:string}){
 const [methods,setMethods]=useState<Methodology[]>([]);
 const [factors,setFactors]=useState<Factor[]>([]);
 const [conflicts,setConflicts]=useState<Conflict[]>([]);
 const [assessments,setAssessments]=useState<Assessment[]>([]);
 const [casinos,setCasinos]=useState<Casino[]>([]);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 async function refresh(){
  if(!key||!accessToken){setError("Authenticated staff database access is required.");return}
  setBusy(true);
  try{
   const headers={apikey:key,Authorization:"Bearer "+accessToken};
   const paths=[
    "scoring_methodologies?select=id,version,status,weights,config,created_at&order=created_at.desc&limit=20",
    "rating_methodology_factors?select=methodology_id,factor_key,factor_label,weight,research_standard",
    "rating_evidence_conflicts?select=id,casino_id,field_key,jurisdiction,status,description,created_at&order=created_at.desc&limit=100",
    "rating_assessments?select=id,casino_id,status,proposed_score,evidence_confidence,created_at&order=created_at.desc&limit=100",
    "casinos?select=id,name&limit=250"
   ];
   const responses=await Promise.all(paths.map(p=>fetch(ROOT+"/rest/v1/"+p,{headers,cache:"no-store"})));
   if(responses.some(r=>!r.ok))throw Error("The staff-only methodology tables could not be loaded.");
   const data=await Promise.all(responses.map(r=>r.json()));
   setMethods(data[0]);setFactors(data[1]);setConflicts(data[2]);setAssessments(data[3]);setCasinos(data[4]);setError("");
  }catch(e){setError(String(e))}
  finally{setBusy(false)}
 }
 useEffect(()=>{refresh()},[accessToken]);
 const latest=methods[0];
 const currentFactors=factors.filter(f=>f.methodology_id===latest?.id).sort((a,b)=>b.weight-a.weight);
 const names=new Map(casinos.map(c=>[c.id,c.name]));
 const pending=conflicts.filter(c=>c.status==="unresolved");
 return <section className="ratingMethodDesk">
  <div className="researchTasksHeader"><div>
   <span className="sectionNumber">11 / VERSIONED RATING METHOD</span>
   <h3>Make the reasoning visible.</h3>
   <p>A proposed framework for future editorial testing, not a published safety index. Weighting is provisional until calibrated on verified cases.</p>
  </div><button type="button" onClick={refresh} disabled={busy}>{busy?"Refreshing…":"Refresh methodology ↻"}</button></div>
  {error&&<p className="staffMessage" role="alert">{error}</p>}
  {latest?<><div className="ratingMethodBanner">
    <div><span>CURRENT METHODOLOGY VERSION</span><strong>{latest.version}</strong></div>
    <div><span>STATUS</span><strong>{latest.status.toUpperCase()}</strong></div>
    <div><span>INDEPENDENT ASSESSMENTS</span><strong>{assessments.length}</strong></div>
    <div><span>UNRESOLVED SOURCE CONFLICTS</span><strong>{pending.length}</strong></div>
   </div>
   <div className="ratingMethodColumns">
    <div><h4>Proposed factor weights</h4>
      <div className="ratingFactors">{currentFactors.map(f=><article key={f.factor_key}>
       <div className="ratingFactorHead"><b>{f.factor_label}</b><strong>{f.weight}%</strong></div>
       <div className="ratingFactorTrack"><span style={{width:f.weight+"%"}}/></div>
       <p>{f.research_standard}</p>
      </article>)}</div>
      <p className="staffFootnote">These weights total {currentFactors.reduce((n,f)=>n+Number(f.weight),0)}%. Confidence is a separate evidence-quality control, never a bonus added to the score.</p>
    </div>
    <aside><h4>Publication safety checks</h4>
     <div className="ratingGateList">
      <div><b>Methodology approval</b><span>Currently draft; cannot publish</span></div>
      <div><b>Source requirements</b><span>Six verified, cited assessment factors</span></div>
      <div><b>Jurisdiction</b><span>Regional research must be applicable</span></div>
      <div><b>Independent approval</b><span>Analyst and approver must differ</span></div>
      <div><b>Evidence confidence</b><span>At least {Math.round((latest.config?.required_confidence||.8)*100)}% before human approval</span></div>
      <div><b>Contradictions</b><span>No unresolved source conflicts</span></div>
      <div><b>Public score</b><span>Blocked until every gate passes</span></div>
     </div>
     <p>We do not transfer Casino Guru Safety Index values, AskGamblers CasinoRank, player reviews, or external accreditation scores into Clarity’s internal rating.</p>
    </aside>
   </div>
   <div className="ratingConflictPanel"><h4>Evidence conflict review</h4>
    <p>When two current, verified, cited facts disagree in the same operator and jurisdiction, the database records a potential contradiction for human review. Different source wording alone is not proof of wrongdoing.</p>
    {pending.map(c=><div className="ratingConflict" key={c.id}>
     <strong>{names.get(c.casino_id)||"Platform"} · {c.field_key.replaceAll("_"," ")}</strong>
     <small>{c.jurisdiction} · {new Date(c.created_at).toLocaleString()}</small>
     <span>{c.description}</span>
    </div>)}
    {!pending.length&&<div className="emptyInline">No unresolved conflicts are currently recorded. This does not prove all source records agree; the verified-evidence database is still incomplete.</div>}
   </div>
  </>:<div className="emptyInline">No methodology version is available to this account.</div>}
 </section>;
}
