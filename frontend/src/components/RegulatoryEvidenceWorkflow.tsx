"use client";
import {useEffect,useMemo,useState} from "react";

const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
const KEY=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
type Check={id:string;casino_id:string;register_id:string;status:string;check_type:string};
type Regulator={id:string;authority_name:string;jurisdiction:string;official_url:string};
type Casino={id:string;name:string;slug:string};
type Evidence={url:string;excerpt:string;captured_at:string};
type Submission={
  id:string;check_id:string;submitted_by:string;status:string;proposed_outcome:string;
  proposed_registration_number:string|null;proposed_legal_entity:string|null;proposed_domain:string|null;
  source_observed_at:string;rationale:string;submitted_at:string;review_rationale:string|null;
  evidence:Evidence|null;
};
type Decision={id:number;submission_id:string;decision:string;rationale:string;decided_at:string};
function headers(token:string){return {apikey:KEY,Authorization:"Bearer "+token,"Content-Type":"application/json"};}
async function checked(response:Response){
 const data=await response.json().catch(()=>({}));
 if(!response.ok)throw Error(typeof data?.message==="string"?data.message:typeof data?.hint==="string"?data.hint:typeof data?.details==="string"?data.details:"Request rejected ("+response.status+")");
 return data;
}
export default function RegulatoryEvidenceWorkflow({accessToken,role}:{accessToken:string;role:string}){
 const [checks,setChecks]=useState<Check[]>([]);
 const [regulators,setRegulators]=useState<Regulator[]>([]);
 const [casinos,setCasinos]=useState<Casino[]>([]);
 const [submissions,setSubmissions]=useState<Submission[]>([]);
 const [decisions,setDecisions]=useState<Decision[]>([]);
 const [checkId,setCheckId]=useState("");
 const [outcome,setOutcome]=useState("inconclusive");
 const [sourceUrl,setSourceUrl]=useState("");
 const [excerpt,setExcerpt]=useState("");
 const [observedAt,setObservedAt]=useState("");
 const [registration,setRegistration]=useState("");
 const [entityName,setEntityName]=useState("");
 const [domain,setDomain]=useState("");
 const [rationale,setRationale]=useState("");
 const [reviewReasons,setReviewReasons]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const editor=["admin","editor"].includes(role);
 const approver=["admin","approver"].includes(role);
 const byCheck=useMemo(()=>new Map(checks.map(c=>[c.id,c])),[checks]);
 const byCasino=useMemo(()=>new Map(casinos.map(c=>[c.id,c])),[casinos]);
 const byRegulator=useMemo(()=>new Map(regulators.map(r=>[r.id,r])),[regulators]);
 const activeCase=byCheck.get(checkId);
 const activeRegulator=activeCase?byRegulator.get(activeCase.register_id):undefined;
 const available=checks.filter(c=>c.status!=="confirmed"&&!submissions.some(s=>s.check_id===c.id&&s.status==="pending"));
 const pending=submissions.filter(s=>s.status==="pending");
 async function load(){
  if(!accessToken||!KEY)return;
  setBusy(true);
  try{
   const options={headers:headers(accessToken),cache:"no-store" as const};
   const paths=[
    "regulatory_verification_checks?select=id,casino_id,register_id,status,check_type&order=updated_at.desc&limit=200",
    "regulatory_registers?select=id,authority_name,jurisdiction,official_url&order=authority_name.asc",
    "casinos?select=id,name,slug&order=name.asc&limit=250",
    "regulatory_evidence_submissions?select=id,check_id,submitted_by,status,proposed_outcome,proposed_registration_number,proposed_legal_entity,proposed_domain,source_observed_at,rationale,submitted_at,review_rationale,evidence(url,excerpt,captured_at)&order=submitted_at.desc&limit=100",
    "regulatory_review_decisions?select=id,submission_id,decision,rationale,decided_at&order=decided_at.desc&limit=30"
   ];
   const replies=await Promise.all(paths.map(path=>fetch(ROOT+"/rest/v1/"+path,options)));
   const all=await Promise.all(replies.map(checked));
   setChecks(all[0]);setRegulators(all[1]);setCasinos(all[2]);setSubmissions(all[3]);setDecisions(all[4]);
   const openChecks=(all[0] as Check[]).filter(c=>c.status!=="confirmed"&&!(all[3] as Submission[]).some(s=>s.check_id===c.id&&s.status==="pending"));
   setCheckId(old=>openChecks.some(c=>c.id===old)?old:(openChecks[0]?.id||""));
   setMessage("");
  }catch(e){setMessage("Loading regulatory workflow: "+String(e))}
  finally{setBusy(false)}
 }
 useEffect(()=>{load()},[accessToken]);
 async function submit(event:React.FormEvent){
  event.preventDefault();
  if(!editor||!accessToken)return;
  setBusy(true);setMessage("");
  try{
   await checked(await fetch(ROOT+"/rest/v1/rpc/submit_regulatory_evidence",{
    method:"POST",headers:headers(accessToken),
    body:JSON.stringify({
     p_check_id:checkId,p_outcome:outcome,p_source_url:sourceUrl.trim(),p_excerpt:excerpt.trim(),
     p_observed_at:new Date(observedAt).toISOString(),
     p_registration_number:registration.trim(),p_legal_entity:entityName.trim(),
     p_domain:domain.trim(),p_rationale:rationale.trim()
    })
   }));
   setSourceUrl("");setExcerpt("");setRegistration("");setEntityName("");setDomain("");setRationale("");setObservedAt("");
   await load();
   setMessage("Regulatory source evidence submitted for independent review. It has not been confirmed or published.");
  }catch(e){setMessage("Submission not accepted: "+String(e))}
  finally{setBusy(false)}
 }
 async function decide(id:string,decision:"approved"|"rejected"){
  if(!approver||!accessToken)return;
  const reason=reviewReasons[id]?.trim()||"";
  if(reason.length<15){setMessage("A review decision requires at least 15 characters of reasoning.");return}
  setBusy(true);setMessage("");
  try{
   await checked(await fetch(ROOT+"/rest/v1/rpc/decide_regulatory_evidence",{
    method:"POST",headers:headers(accessToken),
    body:JSON.stringify({p_submission_id:id,p_decision:decision,p_reason:reason})
   }));
   setReviewReasons(previous=>({...previous,[id]:""}));
   await load();
   setMessage(decision==="approved"?
    "Evidence decision approved and recorded. This is jurisdiction-specific, not a global safety endorsement.":
    "Submission rejected. The case remains unconfirmed and the decision was recorded.");
  }catch(e){setMessage("Decision rejected: "+String(e))}
  finally{setBusy(false)}
 }
 return <section className="regWorkflow">
  <div className="researchTasksHeader"><div><span className="sectionNumber">10 / INDEPENDENT REGULATORY APPROVAL</span>
   <h3>Submit. Examine. Decide.</h3>
   <p>Separate author and reviewer roles, original regulator links, immutable submissions and permanent decision records.</p></div>
   <button type="button" disabled={busy} onClick={load}>{busy?"Refreshing…":"Refresh workflow ↻"}</button>
  </div>
  {message&&<p className="staffMessage" role="status">{message}</p>}
  <div className="regWorkflowSummary">
   <div><b>{pending.length}</b><span>Awaiting second-person review</span></div>
   <div><b>{decisions.filter(x=>x.decision==="approved").length}</b><span>Approved decisions in recent history</span></div>
   <div><b>{decisions.filter(x=>x.decision==="rejected").length}</b><span>Rejected decisions in recent history</span></div>
  </div>
  <div className="regWorkflowColumns">
   {editor&&<form className="regWorkflowForm" onSubmit={submit}>
    <h4>01 · Submit documented research</h4>
    <p>Select an existing jurisdiction-specific case. Your proposal will not change its verification status until a different reviewer approves.</p>
    <label>REGULATORY CASE<select value={checkId} onChange={e=>setCheckId(e.target.value)} required>
      {available.map(c=><option value={c.id} key={c.id}>{byCasino.get(c.casino_id)?.name||"Platform"} · {byRegulator.get(c.register_id)?.jurisdiction||"Jurisdiction"}</option>)}
    </select></label>
    <p className="regWorkflowOfficial">{activeRegulator?"Official source: "+activeRegulator.authority_name:"Select a case to see the official source."}
      {activeRegulator&&<> · <a href={activeRegulator.official_url} target="_blank" rel="noreferrer">Open register ↗</a></>}</p>
    <label>PROPOSED RESULT<select value={outcome} onChange={e=>setOutcome(e.target.value)}><option value="inconclusive">Inconclusive</option><option value="not_found">Not found in checked register</option><option value="confirmed">Confirmed matching entry</option></select></label>
    <label>OFFICIAL REGULATOR EVIDENCE URL<input type="url" required maxLength={2048} placeholder="https://official-regulator-domain/..." value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)}/></label>
    <label>WHEN YOU CHECKED THE SOURCE<input type="datetime-local" required value={observedAt} onChange={e=>setObservedAt(e.target.value)}/></label>
    <label>REGULATOR EVIDENCE EXCERPT<textarea required minLength={30} maxLength={1800} value={excerpt} onChange={e=>setExcerpt(e.target.value)} placeholder="Document what the official register actually displays, including jurisdiction and relevant limitations."/></label>
    {outcome==="confirmed"&&<>
     <label>REGISTRATION NUMBER<input required minLength={3} maxLength={120} value={registration} onChange={e=>setRegistration(e.target.value)}/></label>
     <label>MATCHED LICENSED LEGAL ENTITY<input required minLength={3} maxLength={300} value={entityName} onChange={e=>setEntityName(e.target.value)}/></label>
     <label>MATCHED SITE DOMAIN<input required minLength={4} maxLength={253} value={domain} onChange={e=>setDomain(e.target.value)} placeholder="example.com"/></label>
    </>}
    <label>RESEARCH RATIONALE AND LIMITATIONS<textarea required minLength={25} maxLength={2500} value={rationale} onChange={e=>setRationale(e.target.value)} placeholder="Explain the register match, legal entity, site domain, checked region and uncertainties."/></label>
    <button type="submit" disabled={busy||!available.some(c=>c.id===checkId)||!observedAt}>Submit for independent review ↗</button>
    {!available.length&&<small>No unconfirmed cases are currently available for submission.</small>}
   </form>}
   <div className="regWorkflowReview">
    <h4>02 · Independent review queue</h4>
    <p>Review the original source and proposed result. An author cannot approve their own submission, including when they also have an administrator role.</p>
    {pending.map(s=>{
     const check=byCheck.get(s.check_id);
     const reg=check?byRegulator.get(check.register_id):undefined;
     return <article className="regSubmissionCard" key={s.id}>
      <strong>{check?byCasino.get(check.casino_id)?.name:"Platform"} · {reg?.jurisdiction||"Jurisdiction"}</strong>
      <small>Proposed: {s.proposed_outcome.replaceAll("_"," ")} · {new Date(s.submitted_at).toLocaleString()}</small>
      {s.proposed_registration_number&&<small>Registration: {s.proposed_registration_number} · {s.proposed_legal_entity} · {s.proposed_domain}</small>}
      <p>{s.rationale}</p>
      <blockquote>{s.evidence?.excerpt||"Evidence excerpt unavailable"}</blockquote>
      {s.evidence?.url&&<a href={s.evidence.url} target="_blank" rel="noreferrer">Examine official evidence ↗</a>}
      {approver&&<div className="regWorkflowDecision">
       <textarea value={reviewReasons[s.id]||""} maxLength={1500} minLength={15} onChange={e=>setReviewReasons(x=>({...x,[s.id]:e.target.value}))} placeholder="Reviewer findings, cross-checks and decision reasoning (15+ characters)" aria-label="Independent review rationale"/>
       <div><button type="button" disabled={busy} onClick={()=>decide(s.id,"approved")}>Approve with evidence</button>
        <button type="button" disabled={busy} onClick={()=>decide(s.id,"rejected")}>Reject submission</button></div>
      </div>}
     </article>
    })}
    {!pending.length&&<div className="emptyInline">No regulatory proposals are currently awaiting independent review.</div>}
   </div>
  </div>
  <div className="regWorkflowHistory"><h4>03 · Permanent decision log</h4>
   {decisions.map(d=><div key={d.id}><b>{d.decision}</b><span>{new Date(d.decided_at).toLocaleString()}</span><p>{d.rationale}</p></div>)}
   {!decisions.length&&<p>No regulatory decisions have been recorded yet.</p>}
  </div>
 </section>;
}
