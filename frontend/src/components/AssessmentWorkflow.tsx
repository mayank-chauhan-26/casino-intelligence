"use client";
import {useEffect,useMemo,useState} from "react";

const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
const KEY=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
type Method={id:string;version:string;status:string;config:{vertical?:string}};
type Casino={id:string;slug:string;name:string};
type Factor={methodology_id:string;factor_key:string;factor_label:string;weight:number};
type EvidenceFact={id:string;casino_id:string;criterion:string;value:Record<string,unknown>;observed_at:string};
type Assessment={id:string;casino_id:string;methodology_id:string;jurisdiction:string;status:string;analyst_id:string|null;proposed_score:number|null;evidence_confidence:number|null;created_at:string;reviewer_rationale:string|null};
type Input={assessment_id:string;factor_key:string;factor_score:number;supporting_fact_id:string;rationale:string};
type Conflict={id:string;casino_id:string;status:string;field_key:string;jurisdiction:string;description:string;raised_by:string|null;fact_a_id:string|null;fact_b_id:string|null};
type EvidenceLink={evidence_id:string;entity_id:string;entity_type:string};
type Source={id:string;url:string;kind:string;captured_at:string};
type Event={id:number;assessment_id:string|null;conflict_id:string|null;event_type:string;rationale:string;created_at:string};
const factMap:Record<string,string[]>={
 regulatory_assurance:["licensing_authority","licence_number","licence_status","registered_jurisdiction"],
 ownership_transparency:["operating_company","ownership"],
 withdrawal_fairness:["withdrawal_processing"],
 player_protection:["responsible_gambling_tools"],
 jurisdiction_clarity:["supported_countries"],
 complaint_handling:["complaint_status"]
};
function headers(token:string){return {apikey:KEY,Authorization:"Bearer "+token,"Content-Type":"application/json"}}
async function requireOk(r:Response){
 const data=await r.json().catch(()=>({}));
 if(!r.ok)throw Error(typeof data?.message==="string"?data.message:typeof data?.details==="string"?data.details:"Request failed ("+r.status+")");
 return data;
}
export default function AssessmentWorkflow({token,role}:{token:string;role:string}){
 const [methods,setMethods]=useState<Method[]>([]);
 const [casinos,setCasinos]=useState<Casino[]>([]);
 const [factors,setFactors]=useState<Factor[]>([]);
 const [facts,setFacts]=useState<EvidenceFact[]>([]);
 const [assessments,setAssessments]=useState<Assessment[]>([]);
 const [inputs,setInputs]=useState<Input[]>([]);
 const [conflicts,setConflicts]=useState<Conflict[]>([]);
 const [sources,setSources]=useState<Source[]>([]);
 const [links,setLinks]=useState<EvidenceLink[]>([]);
 const [events,setEvents]=useState<Event[]>([]);
 const [myId,setMyId]=useState("");
 const [casinoId,setCasinoId]=useState("");
 const [methodId,setMethodId]=useState("");
 const [jurisdiction,setJurisdiction]=useState("Ontario, Canada");
 const [selectedId,setSelectedId]=useState("");
 const [factorKey,setFactorKey]=useState("regulatory_assurance");
 const [factId,setFactId]=useState("");
 const [factorScore,setFactorScore]=useState("50");
 const [factorReason,setFactorReason]=useState("");
 const [decisionReason,setDecisionReason]=useState("");
 const [confidence,setConfidence]=useState("0.80");
 const [draftReason,setDraftReason]=useState("");
 const [conflictReasons,setConflictReasons]=useState<Record<string,string>>({});
 const [conflictSources,setConflictSources]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const isEditor=role==="admin"||role==="editor";
 const isApprover=role==="admin"||role==="approver";
 const chosen=assessments.find(x=>x.id===selectedId);
 const myDrafts=assessments.filter(x=>x.status==="draft"&&x.analyst_id===myId);
 const pending=assessments.filter(x=>x.status==="under_review");
 const currentFactors=factors.filter(x=>x.methodology_id===chosen?.methodology_id).sort((a,b)=>b.weight-a.weight);
 const candidateFacts=facts.filter(x=>x.casino_id===chosen?.casino_id&&(factMap[factorKey]||[]).includes(x.criterion));
 const factorInputs=inputs.filter(x=>x.assessment_id===chosen?.id);
 const names=useMemo(()=>new Map(casinos.map(x=>[x.id,x.name])),[casinos]);
 const readyReview=Boolean(chosen&&chosen.status==="draft"&&chosen.analyst_id===myId);
 async function load(){
  if(!token||!KEY)return;
  setBusy(true);
  try{
   const endpoints=[
    "scoring_methodologies?select=id,version,status,config&order=created_at.desc",
    "casinos?select=id,slug,name&order=name.asc&limit=250",
    "rating_methodology_factors?select=methodology_id,factor_key,factor_label,weight",
    "casino_facts?select=id,casino_id,criterion,value,observed_at&verification_status=eq.verified&superseded_at=is.null&limit=250",
    "rating_assessments?select=id,casino_id,methodology_id,jurisdiction,status,analyst_id,proposed_score,evidence_confidence,created_at,reviewer_rationale&order=created_at.desc&limit=150",
    "rating_assessment_factors?select=assessment_id,factor_key,factor_score,supporting_fact_id,rationale&limit=400",
    "rating_evidence_conflicts?select=id,casino_id,status,field_key,jurisdiction,description,raised_by,fact_a_id,fact_b_id&status=eq.unresolved&limit=100",
    "evidence?select=id,url,kind,captured_at&is_demo=eq.false&order=captured_at.desc&limit=100",
    "rating_workflow_events?select=id,assessment_id,conflict_id,event_type,rationale,created_at&order=created_at.desc&limit=40",
    "evidence_links?select=evidence_id,entity_id,entity_type&entity_type=eq.casino_facts&limit=400"
   ];
   const options={headers:headers(token),cache:"no-store" as const};
   const [who,...responses]=await Promise.all([
    fetch(ROOT+"/auth/v1/user",options),...endpoints.map(x=>fetch(ROOT+"/rest/v1/"+x,options))
   ]);
   const person=await requireOk(who);
   const data=await Promise.all(responses.map(requireOk));
   setMyId(person.id||"");setMethods(data[0]);setCasinos(data[1]);setFactors(data[2]);
   setFacts(data[3]);setAssessments(data[4]);setInputs(data[5]);setConflicts(data[6]);setSources(data[7]);setEvents(data[8]);setLinks(data[9]);
   setCasinoId(v=>data[1].some((x:Casino)=>x.id===v)?v:data[1][0]?.id||"");
   setMethodId(v=>data[0].some((x:Method)=>x.id===v)?v:data[0][0]?.id||"");
   setSelectedId(v=>data[4].some((x:Assessment)=>x.id===v)?v:data[4][0]?.id||"");
   setMessage("");
  }catch(e){setMessage("Assessment workspace: "+String(e))}
  finally{setBusy(false)}
 }
 useEffect(()=>{load()},[token]);
 async function act(action:string,more:Record<string,unknown>){
  if(!token)return;
  setBusy(true);setMessage("");
  try{
   const result=await requireOk(await fetch(ROOT+"/rest/v1/rpc/rating_workflow",{
    method:"POST",headers:headers(token),
    body:JSON.stringify({p_action:action,...more})
   }));
   await load();
   if(action==="create"&&typeof result==="string")setSelectedId(result);
   setMessage(action==="submit"?"Submitted for independent assessment review. No public rating was created.":
      action==="approve"?"Internal assessment approved, with no automatic public publication.":
      action==="reject"?"Assessment rejected and decision recorded.":
      "The action was saved in the private assessment audit trail.");
  }catch(e){setMessage("Action blocked: "+String(e))}
  finally{setBusy(false)}
 }
 return <section className="assessmentWorkflow">
  <div className="researchTasksHeader"><div><span className="sectionNumber">12 / MANUAL RATING ASSESSMENTS</span>
   <h3>Editorial assessment workflow</h3>
   <p>Record a proposed assessment, cite independently verified facts for each factor, then request a separate reviewer decision. No public ratings are created here.</p>
  </div><button type="button" onClick={load} disabled={busy}>{busy?"Loading…":"Refresh workflow ↻"}</button></div>
  {message&&<p className="staffMessage" role="status">{message}</p>}
  <div className="assessmentTotals"><div><strong>{myDrafts.length}</strong><span>My draft assessments</span></div>
    <div><strong>{pending.length}</strong><span>Pending independent review</span></div>
    <div><strong>{conflicts.length}</strong><span>Source conflicts to resolve</span></div></div>
  {isEditor&&<div className="assessmentNew">
   <h4>Create an internal draft</h4><p>This step records intent only. It does not calculate a score or establish that an operator is safe.</p>
   <div className="assessmentFields"><label>OPERATOR<select value={casinoId} onChange={e=>setCasinoId(e.target.value)}>{casinos.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
   <label>METHOD VERSION<select value={methodId} onChange={e=>setMethodId(e.target.value)}>{methods.map(m=><option key={m.id} value={m.id}>{m.version} ({m.status})</option>)}</select></label>
   <label>JURISDICTION<input value={jurisdiction} onChange={e=>setJurisdiction(e.target.value)} maxLength={120}/></label></div>
   <label className="assessmentReason">ANALYST RATIONALE<textarea minLength={25} maxLength={2000} value={draftReason} onChange={e=>setDraftReason(e.target.value)} placeholder="Explain the assessment scope, intended market and data gaps"/></label>
   <button disabled={busy||!casinoId||!methodId||draftReason.trim().length<25}
     onClick={()=>act("create",{p_casino_id:casinoId,p_methodology_id:methodId,p_jurisdiction:jurisdiction,p_reason:draftReason})}>Create private draft ↗</button>
  </div>}
  <div className="assessmentMain">
   <div><h4>Assessment records</h4>
    <label className="assessmentSelect">SELECT RECORD<select value={selectedId} onChange={e=>{setSelectedId(e.target.value);setFactId("");setFactorReason("");}}>
      {assessments.map(a=><option key={a.id} value={a.id}>{names.get(a.casino_id)||"Operator"} · {a.jurisdiction} · {a.status}</option>)}</select></label>
    {chosen?<><div className="assessmentDetails"><b>{names.get(chosen.casino_id)||"Operator"} · {chosen.jurisdiction}</b>
     <small>{chosen.status.replaceAll("_"," ")} · {new Date(chosen.created_at).toLocaleDateString()}</small><p>Internal proposed score: {chosen.proposed_score??"Not calculated"} · evidence confidence: {chosen.evidence_confidence??"Not assessed"}</p>
     </div>
     <div className="assessmentFactorProgress">{currentFactors.map(f=>{
       const saved=factorInputs.find(x=>x.factor_key===f.factor_key);
       return <div key={f.factor_key}><span>{f.factor_label} ({f.weight}%)</span><b>{saved?saved.factor_score+"/100 · Evidence recorded":"Verified input missing"}</b></div>;
     })}</div>
     {readyReview&&<div className="assessmentFactorForm"><h4>Add a verified factor</h4>
       <label>FACTOR<select value={factorKey} onChange={e=>{setFactorKey(e.target.value);setFactId("")}}>{currentFactors.map(f=><option key={f.factor_key} value={f.factor_key}>{f.factor_label}</option>)}</select></label>
       <label>VERIFIED SOURCE FACT<select value={factId} onChange={e=>setFactId(e.target.value)}><option value="">Select source-backed fact</option>
        {candidateFacts.map(f=><option key={f.id} value={f.id}>{f.criterion}: {String(f.value?.claim||"Source record").slice(0,110)}</option>)}</select></label>
       <label>EDITORIAL FACTOR SCORE (0–100)<input type="number" min="0" max="100" step=".01" value={factorScore} onChange={e=>setFactorScore(e.target.value)}/></label>
       <label>REASONING<textarea minLength={25} maxLength={2000} value={factorReason} onChange={e=>setFactorReason(e.target.value)} placeholder="Explain how this specific verified source supports the proposed factor value."/></label>
       <button disabled={busy||!factId||factorReason.trim().length<25}
        onClick={()=>act("factor",{p_assessment_id:chosen.id,p_factor_key:factorKey,p_factor_score:Number(factorScore),p_fact_id:factId,p_reason:factorReason})}>Save evidence-backed factor ↗</button>
       {!candidateFacts.length&&<p>There are no eligible verified facts for this factor. Research cannot be bypassed to enter a score.</p>}
     </div>}
    </>:<p className="staffFootnote">No assessments have been created. You can create a private draft without inventing findings.</p>}
   </div>
   <aside><h4>Review and publication controls</h4>
    {chosen?.status==="draft"&&chosen.analyst_id===myId&&<div className="assessmentDecision">
      <p>The methodology must be active, six factors independently verified and conflicts resolved before submission is allowed.</p>
      <label>PROPOSED EVIDENCE CONFIDENCE (0.80–1.00)<input type="number" min=".8" max="1" step=".01" value={confidence} onChange={e=>setConfidence(e.target.value)}/></label>
      <label>SUBMISSION RATIONALE<textarea value={decisionReason} onChange={e=>setDecisionReason(e.target.value)} minLength={25} maxLength={2000}/></label>
      <button disabled={busy||decisionReason.trim().length<25}
       onClick={()=>act("submit",{p_assessment_id:chosen.id,p_confidence:Number(confidence),p_reason:decisionReason})}>Submit for independent review ↗</button>
    </div>}
    {chosen?.status==="under_review"&&isApprover&&<div className="assessmentDecision">
     <p>{chosen.analyst_id===myId?"You authored this assessment; a different reviewer must decide.":"Review the cited factors and original sources before deciding."}</p>
     <label>REVIEW RATIONALE<textarea value={decisionReason} onChange={e=>setDecisionReason(e.target.value)} minLength={25} maxLength={2000}/></label>
     <div className="assessmentActionPair"><button disabled={busy||chosen.analyst_id===myId||decisionReason.trim().length<25}
      onClick={()=>act("approve",{p_assessment_id:chosen.id,p_reason:decisionReason})}>Approve internally</button>
      <button disabled={busy||chosen.analyst_id===myId||decisionReason.trim().length<25}
      onClick={()=>act("reject",{p_assessment_id:chosen.id,p_reason:decisionReason})}>Reject</button></div>
    </div>}
    <div className="assessmentRules"><b>Hard blocks enforced in Supabase</b><p>Missing evidence · draft methodology · incomplete factors · mismatched jurisdiction · unreviewed conflict · self-approval. An approved internal assessment still cannot automatically publish a player-facing rating.</p></div>
   </aside>
  </div>
  <div className="assessmentConflictDesk"><h4>Independent conflict resolution</h4>
    <p>A current independently recorded source is required. The original conflict and its decision remain in the audit trail.</p>
    {conflicts.map(c=><article key={c.id}>
      <b>{names.get(c.casino_id)||"Operator"} · {c.field_key} · {c.jurisdiction}</b><p>{c.description}</p>
      {isApprover&&<><label>SUPPORTING EVIDENCE<select value={conflictSources[c.id]||""} onChange={e=>setConflictSources(v=>({...v,[c.id]:e.target.value}))}>
         <option value="">Select source</option>{sources.filter(source=>links.some(link=>link.evidence_id===source.id&&(link.entity_id===c.fact_a_id||link.entity_id===c.fact_b_id))).map(s=><option key={s.id} value={s.id}>{s.kind} · {s.url.slice(0,85)}</option>)}
      </select></label>
      <label>RESOLUTION RATIONALE<textarea minLength={25} value={conflictReasons[c.id]||""} onChange={e=>setConflictReasons(v=>({...v,[c.id]:e.target.value}))}/></label>
      <p className="staffFootnote">Only sources linked to a disputed fact are eligible. A new independent source must first be documented and linked to the relevant fact.</p>
      <div className="assessmentActionPair"><button disabled={busy||!conflictSources[c.id]||(conflictReasons[c.id]||"").trim().length<25}
       onClick={()=>act("reconcile_conflict",{p_conflict_id:c.id,p_evidence_id:conflictSources[c.id],p_reason:conflictReasons[c.id]})}>Resolve with evidence</button>
       <button disabled={busy||!conflictSources[c.id]||(conflictReasons[c.id]||"").trim().length<25}
       onClick={()=>act("dismiss_conflict",{p_conflict_id:c.id,p_evidence_id:conflictSources[c.id],p_reason:conflictReasons[c.id]})}>Dismiss with rationale</button></div></>}
     </article>)}
    {!conflicts.length&&<div className="emptyInline">No conflicts are currently recorded. This is not proof that operator information has been independently verified.</div>}
  </div>
  <div className="assessmentHistory"><h4>Recent workflow audit events</h4>
    {events.map(e=><div key={e.id}><b>{e.event_type.replaceAll("_"," ")}</b><small>{new Date(e.created_at).toLocaleString()}</small><p>{e.rationale}</p></div>)}
    {!events.length&&<p>No assessment decisions or factor edits have been recorded.</p>}
  </div>
 </section>;
}
