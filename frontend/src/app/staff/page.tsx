"use client";
import ResearchWorklist from "../../components/ResearchWorklist";
import DurableRadar from "../../components/DurableRadar";
import RegulatoryDesk from "../../components/RegulatoryDesk";
import ScoringReadiness from "../../components/ScoringReadiness";
import RatingMethodologyDesk from "../../components/RatingMethodologyDesk";
import AssessmentWorkflow from "../../components/AssessmentWorkflow";
import RegulatoryEvidenceWorkflow from "../../components/RegulatoryEvidenceWorkflow";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Eyebrow} from "../../components/Shell";

const URL="https://dvffqttaulvnitdqmvml.supabase.co";
const API_KEY=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
const ACCEPTED_ROLES=new Set(["admin","editor","approver"]);

type AuthResult={access_token?:string;refresh_token?:string;expires_in?:number;user?:{id:string;email?:string};error?:string;error_description?:string;msg?:string};
type StaffRole={role:string};
type Quality={
  id:number;captured_at:string;total_platforms:number;draft_platforms:number;
  missing_primary_domains:number;unclassified_platforms:number;missing_primary_benchmarks:number;
  pending_editorial_reviews:number;unverified_facts:number;stale_evidence_30d:number;
};
type Review={id:string;status:string;submitted_at:string;casino_facts?:{criterion:string;value:{claim?:string};casinos?:{name:string}};evidence?:{url:string;kind:string}};
type Platform={slug:string;name:string};
const FIELD_KEYS=["operating_company","parent_company","licensing_authority","licence_number","licence_status","registered_jurisdiction","restricted_countries","supported_countries","payment_methods","minimum_withdrawal","withdrawal_processing","kyc_requirements","responsible_gambling_tools","support_channels","ownership","launch_year","official_domain","bonus_terms","complaint_status","regulatory_warning","other"];
const SOURCE_TYPES=["official_operator","regulator","benchmark","industry_publication","other"];

function authHeaders(accessToken:string){
  return {"apikey":API_KEY,"Authorization":"Bearer "+accessToken,"Accept":"application/json"};
}
async function jsonOrThrow(response:Response){
  const data=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(typeof data?.msg==="string"?data.msg:typeof data?.error_description==="string"?data.error_description:typeof data?.message==="string"?data.message:"Request failed ("+response.status+")");
  return data;
}
export default function StaffPortal(){
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [token,setToken]=useState("");
  const [staffRole,setStaffRole]=useState("");
  const [userEmail,setUserEmail]=useState("");
  const [quality,setQuality]=useState<Quality[]>([]);
  const [reviews,setReviews]=useState<Review[]>([]);
  const [platforms,setPlatforms]=useState<Platform[]>([]);
  const [operatorSlug,setOperatorSlug]=useState("stake");
  const [fieldKey,setFieldKey]=useState("licensing_authority");
  const [claim,setClaim]=useState("");
  const [sourceUrl,setSourceUrl]=useState("");
  const [sourceKind,setSourceKind]=useState("regulator");
  const [notes,setNotes]=useState("");
  const [decisionReason,setDecisionReason]=useState("");
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);

  // Deliberately no persistent access or refresh token storage.
  // Reloading the page requires authenticating again.
  async function login(event:React.FormEvent){
    event.preventDefault();
    if(!API_KEY){setMessage("Public Supabase configuration is missing.");return}
    setBusy(true);
    setMessage("");
    try{
      const result:AuthResult=await jsonOrThrow(await fetch(URL+"/auth/v1/token?grant_type=password",{
        method:"POST",headers:{"apikey":API_KEY,"Content-Type":"application/json"},
        body:JSON.stringify({email:email.trim(),password})
      }));
      setPassword("");
      const access=result.access_token;
      if(!access)throw Error("No access token returned.");
      // Never trust role claims from browser form fields or user_metadata.
      // Resolve the identity via Supabase Auth, then fetch RLS-scoped roles.
      const person=await jsonOrThrow(await fetch(URL+"/auth/v1/user",{headers:authHeaders(access),cache:"no-store"}));
      if(!person.id)throw Error("Unable to validate the authenticated identity.");
      const rows:StaffRole[]=await jsonOrThrow(await fetch(
        URL+"/rest/v1/user_roles?select=role&user_id=eq."+encodeURIComponent(person.id),
        {headers:authHeaders(access),cache:"no-store"}
      ));
      const matched=rows.find(row=>ACCEPTED_ROLES.has(row.role));
      if(!matched){
        await fetch(URL+"/auth/v1/logout",{method:"POST",headers:authHeaders(access)}).catch(()=>{});
        setToken("");
        setStaffRole("");
        setMessage("Your account is authenticated, but no authorized Clarity Intelligence staff role is assigned. Contact the project owner.");
        return;
      }
      setToken(access);setStaffRole(matched.role);setUserEmail(person.email||email);
      setMessage("Signed in with "+matched.role+" access. Private records are still protected by Supabase row-level security.");
    }catch(error){setToken("");setStaffRole("");setMessage(String(error))}
    finally{setBusy(false);setPassword("")}
  }
  async function refresh(access=token){
    if(!access)return;
    setBusy(true);setMessage("");
    try{
      const [qualityResult,reviewResult,platformResult]=await Promise.all([
        fetch(URL+"/rest/v1/research_quality_snapshots?select=id,captured_at,total_platforms,draft_platforms,missing_primary_domains,unclassified_platforms,missing_primary_benchmarks,pending_editorial_reviews,unverified_facts,stale_evidence_30d&order=captured_at.desc&limit=8",{headers:authHeaders(access),cache:"no-store"}),
        fetch(URL+"/rest/v1/platform_editorial_reviews?select=id,status,submitted_at,casino_facts(criterion,value,casinos(name)),evidence(url,kind)&order=submitted_at.desc&limit=30",{headers:authHeaders(access),cache:"no-store"}),
        fetch(URL+"/rest/v1/casinos?select=slug,name&order=name.asc&limit=250",{headers:authHeaders(access),cache:"no-store"})
      ]);
      setQuality(await jsonOrThrow(qualityResult));
      setReviews(await jsonOrThrow(reviewResult));setPlatforms(await jsonOrThrow(platformResult));
    }catch(error){setMessage("Private data request failed: "+String(error))}
    finally{setBusy(false)}
  }
  useEffect(()=>{if(token&&staffRole)refresh(token)},[token,staffRole]);
  async function logout(){
    if(token)await fetch(URL+"/auth/v1/logout",{method:"POST",headers:authHeaders(token)}).catch(()=>{});
    setToken("");setStaffRole("");setUserEmail("");setEmail("");setPassword("");setQuality([]);setReviews([]);setPlatforms([]);
    setMessage("Signed out. Session credentials have been cleared from this page.");
  }
  async function submitResearch(event:React.FormEvent){
    event.preventDefault();
    if(!token||!["admin","editor"].includes(staffRole)){setMessage("Editorial role required.");return}
    setBusy(true);setMessage("");
    try{
      await jsonOrThrow(await fetch(URL+"/rest/v1/rpc/submit_research_evidence",{
        method:"POST",headers:{...authHeaders(token),"Content-Type":"application/json"},
        body:JSON.stringify({p_casino_slug:operatorSlug,p_field:fieldKey,p_claim:claim,p_source_url:sourceUrl,p_source_kind:sourceKind,p_notes:notes})
      }));
      setMessage("Evidence submitted as pending. It cannot be published as a verified fact without independent review.");
      setClaim("");setSourceUrl("");setNotes("");await refresh(token);
    }catch(e){setMessage("Submission failed: "+String(e))}
    finally{setBusy(false)}
  }
  async function decide(reviewId:string,decision:"approved"|"rejected"){
    if(!token||!["admin","approver"].includes(staffRole)){setMessage("Approver role required.");return}
    if(decisionReason.trim().length<8){setMessage("Enter a review rationale with at least eight characters.");return}
    setBusy(true);setMessage("");
    try{
      await jsonOrThrow(await fetch(URL+"/rest/v1/rpc/decide_research_evidence",{
        method:"POST",headers:{...authHeaders(token),"Content-Type":"application/json"},
        body:JSON.stringify({p_review_id:reviewId,p_decision:decision,p_reason:decisionReason})
      }));
      setDecisionReason("");setMessage("Decision recorded. Editorial approval does not establish independent regulatory verification.");
      await refresh(token);
    }catch(e){setMessage("Decision failed: "+String(e))}
    finally{setBusy(false)}
  }
  const latest=quality[0];
  return <main>
    <section className="pageHero"><Eyebrow>CLARITY INTELLIGENCE / STAFF ACCESS</Eyebrow><h1>Research with<br/><em>accountability.</em></h1><p>Authenticated editorial workspace. Access requires a confirmed Supabase Auth account and a separately assigned staff role.</p></section>
    <section className="contentBlock staffPage">
      {!token?<div className="staffLayout"><div className="staffIntro">
        <span className="sectionNumber">01 / SECURITY STANDARD</span>
        <h2>Authorized researchers only.</h2>
        <p>Clarity Intelligence does not automatically create staff accounts or assign privileges. Your identity is verified by Supabase Auth. Access to private records also depends on the database's role-based security policies.</p>
        <div className="staffRule"><b>Authentication</b><span>Account email and password</span></div>
        <div className="staffRule"><b>Authorization</b><span>Admin, editor or approver role in the database</span></div>
        <div className="staffRule"><b>Session</b><span>Memory-only; sign in again after reloading</span></div>
        <p className="staffFootnote">This portal is read-only until role assignment and the permanent backend migration are completed. The legacy Radar controls remain separate during the transition.</p>
      </div>
      <form className="staffForm" onSubmit={login}><span className="sectionNumber">02 / SIGN IN</span><h2>Staff login</h2>
        <label htmlFor="staff-email">EMAIL ADDRESS</label>
        <input id="staff-email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Authorized account email"/>
        <label htmlFor="staff-password">PASSWORD</label>
        <input id="staff-password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Account password"/>
        <button type="submit" disabled={busy}>{busy?"Checking access…":"Sign in securely ↗"}</button>
        <small>There is no public account creation or automatic administrator approval.</small>
        {message&&<p className="staffMessage" role="status">{message}</p>}
      </form></div>:<div className="staffConsole"><div className="staffConsoleHead"><div><span className="sectionNumber">AUTHENTICATED STAFF / {staffRole.toUpperCase()}</span><h2>Research operations</h2><p>Signed in as {userEmail}. Your database permissions are enforced by row-level security.</p></div><div className="staffConsoleActions"><button disabled={busy} onClick={()=>refresh()}>Refresh data ↻</button><button onClick={logout}>Sign out</button></div></div>
        {message&&<p className="staffMessage" role="status">{message}</p>}
        <div className="staffMetrics"><div><span>TRACKED PLATFORMS</span><strong>{latest?.total_platforms??"—"}</strong></div><div><span>DRAFT RECORDS</span><strong>{latest?.draft_platforms??"—"}</strong></div><div><span>PENDING EVIDENCE REVIEWS</span><strong>{latest?.pending_editorial_reviews??"—"}</strong></div><div><span>MISSING CLASSIFICATIONS</span><strong>{latest?.unclassified_platforms??"—"}</strong></div></div>
        <div className="staffPanels"><div><h3>Recent integrity audits</h3>{quality.length?quality.map(q=><div className="staffDataRow" key={q.id}><b>{new Date(q.captured_at).toLocaleString()}</b><span>{q.total_platforms} records · {q.unverified_facts} unverified facts · {q.missing_primary_domains} missing domains</span></div>):<p>No audit history returned for this role.</p>}</div>
        <div><h3>Editorial review queue</h3>{reviews.length?reviews.map(review=><div className="staffDataRow" key={review.id}><b>{review.status}</b><span>{new Date(review.submitted_at).toLocaleString()}</span></div>):<p>No review records available.</p>}
          <p className="staffFootnote">Editorial outcomes never turn unverified information into a verified safety finding automatically.</p>
        </div></div>
        <ResearchWorklist accessToken={token} role={staffRole}/>
        <DurableRadar accessToken={token}/>
        <RegulatoryDesk accessToken={token}/>
        <RegulatoryEvidenceWorkflow accessToken={token} role={staffRole}/>
        <ScoringReadiness accessToken={token}/>
        <RatingMethodologyDesk accessToken={token}/>
        <AssessmentWorkflow token={token} role={staffRole}/>
        <div className="staffWorkflow">
          {["admin","editor"].includes(staffRole)&&<form className="staffEvidenceForm" onSubmit={submitResearch}>
            <span className="sectionNumber">04 / EVIDENCE COLLECTION</span><h3>Submit source-backed research</h3>
            <p>A submitted claim remains unverified. Every record keeps its source and enters the editorial queue.</p>
            <label>PLATFORM<select value={operatorSlug} onChange={e=>setOperatorSlug(e.target.value)}>{platforms.map(x=><option key={x.slug} value={x.slug}>{x.name}</option>)}</select></label>
            <label>FACT CATEGORY<select value={fieldKey} onChange={e=>setFieldKey(e.target.value)}>{FIELD_KEYS.map(x=><option key={x} value={x}>{x.replaceAll("_"," ")}</option>)}</select></label>
            <label>RESEARCH CLAIM<textarea value={claim} onChange={e=>setClaim(e.target.value)} minLength={3} maxLength={3000} required placeholder="Precisely describe the claim. Attribute it to the cited source."/></label>
            <label>HTTPS SOURCE URL<input type="url" value={sourceUrl} onChange={e=>setSourceUrl(e.target.value)} required placeholder="https://regulator-or-official-source.example/..."/></label>
            <label>SOURCE TYPE<select value={sourceKind} onChange={e=>setSourceKind(e.target.value)}>{SOURCE_TYPES.map(x=><option key={x} value={x}>{x.replaceAll("_"," ")}</option>)}</select></label>
            <label>ANALYST NOTES<textarea maxLength={1500} value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Date checked, geography, contradictions or qualifications"/></label>
            <button type="submit" disabled={busy||!claim.trim()||!platforms.length}>Submit pending evidence ↗</button>
          </form>}
          {["admin","approver"].includes(staffRole)&&<section className="staffDecisionPanel">
            <span className="sectionNumber">05 / INDEPENDENT REVIEW</span><h3>Editorial decisions</h3><p>Authors cannot approve their own work. Review the original source before making a decision.</p>
            <label>REVIEW RATIONALE<input value={decisionReason} minLength={8} maxLength={1000} onChange={e=>setDecisionReason(e.target.value)} placeholder="Required evidence-based explanation (8+ characters)"/></label>
            {reviews.filter(x=>x.status==="pending").length?reviews.filter(x=>x.status==="pending").map(x=><div className="staffDecisionRow" key={x.id}>
              <div className="staffReviewDetail"><b>{x.casino_facts?.casinos?.name||"Research review"}</b><small>{x.casino_facts?.criterion?.replaceAll("_"," ")||"Source evidence"} · {new Date(x.submitted_at).toLocaleString()}</small><p>{x.casino_facts?.value?.claim||"Review original evidence in the source record."}</p>{x.evidence?.url&&<a href={x.evidence.url} target="_blank" rel="noreferrer">Open original source ↗</a>}</div>
              <div><button disabled={busy} onClick={()=>decide(x.id,"approved")}>Approve</button><button disabled={busy} onClick={()=>decide(x.id,"rejected")}>Reject</button></div>
            </div>):<p>No pending items. You can submit research from an authorized editor account.</p>}
            <small className="staffFootnote">Review identifiers are shown without public claims. The database enforces the author/approver separation.</small>
          </section>}
        </div>
      </div>}
      <div className="staffBottom"><Link href="/integrity">Public research-integrity report ↗</Link><Link href="/admin">Legacy Radar preview ↗</Link></div>
    </section>
  </main>
}
