"use client";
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
type Review={id:string;status:string;submitted_at:string};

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
      const [qualityResult,reviewResult]=await Promise.all([
        fetch(URL+"/rest/v1/research_quality_snapshots?select=id,captured_at,total_platforms,draft_platforms,missing_primary_domains,unclassified_platforms,missing_primary_benchmarks,pending_editorial_reviews,unverified_facts,stale_evidence_30d&order=captured_at.desc&limit=8",{headers:authHeaders(access),cache:"no-store"}),
        fetch(URL+"/rest/v1/platform_editorial_reviews?select=id,status,submitted_at&order=submitted_at.desc&limit=30",{headers:authHeaders(access),cache:"no-store"})
      ]);
      setQuality(await jsonOrThrow(qualityResult));
      setReviews(await jsonOrThrow(reviewResult));
    }catch(error){setMessage("Private data request failed: "+String(error))}
    finally{setBusy(false)}
  }
  useEffect(()=>{if(token&&staffRole)refresh(token)},[token,staffRole]);
  async function logout(){
    if(token)await fetch(URL+"/auth/v1/logout",{method:"POST",headers:authHeaders(token)}).catch(()=>{});
    setToken("");setStaffRole("");setUserEmail("");setEmail("");setPassword("");setQuality([]);setReviews([]);
    setMessage("Signed out. Session credentials have been cleared from this page.");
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
          <p className="staffFootnote">Review and approval actions are withheld until the authorized workflow is migrated from the shared-key preview.</p>
        </div></div>
      </div>}
      <div className="staffBottom"><Link href="/integrity">Public research-integrity report ↗</Link><Link href="/admin">Legacy Radar preview ↗</Link></div>
    </section>
  </main>
}
