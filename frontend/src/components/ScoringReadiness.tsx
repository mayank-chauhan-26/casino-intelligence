"use client";
import {useEffect,useState} from "react";

const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
type Row={
 casino_id:string;slug:string;name:string;
 regulatory_check_confirmed:boolean;ownership_verified:boolean;withdrawals_verified:boolean;
 player_protection_verified:boolean;jurisdictions_verified:boolean;complaints_reviewed:boolean;
 satisfied_checks:number;required_checks:number;readiness_status:string
};
const factors=[
 ["regulatory_check_confirmed","Regulator review"],
 ["ownership_verified","Ownership"],
 ["withdrawals_verified","Withdrawal policies"],
 ["player_protection_verified","Player protection"],
 ["jurisdictions_verified","Territorial eligibility"],
 ["complaints_reviewed","Complaint evidence"]
] as const;
export default function ScoringReadiness({accessToken}:{accessToken:string}){
 const [items,setItems]=useState<Row[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 async function refresh(){
  if(!accessToken)return;
  setLoading(true);
  try{
   const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
   if(!key)throw Error("Staff database key not configured");
   const r=await fetch(ROOT+"/rest/v1/casino_rating_readiness?select=*&order=name.asc&limit=200",{
    headers:{apikey:key,Authorization:"Bearer "+accessToken},cache:"no-store"
   });
   if(!r.ok)throw Error("Unable to load staff-only evidence readiness records");
   const data=await r.json();
   if(!Array.isArray(data))throw Error("Unexpected database response");
   setItems(data);setError("");
  }catch(e){setError(String(e))}
  finally{setLoading(false)}
 }
 useEffect(()=>{refresh()},[accessToken]);
 return <section className="readinessDesk">
  <div className="researchTasksHeader"><div>
   <span className="sectionNumber">09 / EDITORIAL SCORING GATE</span>
   <h3>Is there enough evidence to assess?</h3>
   <p>Six documentation checks must be supported before an operator can enter manual scoring review. This is a readiness checklist, not a rating or algorithmic score.</p>
  </div><button type="button" onClick={refresh} disabled={loading}>{loading?"Loading…":"Refresh readiness ↻"}</button></div>
  <div className="readinessStats">
   <div><strong>{items.length}</strong><span>Tracked platform records</span></div>
   <div><strong>{items.filter(x=>x.readiness_status==="ready_for_manual_scoring_review").length}</strong><span>Eligible for a human scoring review</span></div>
   <div><strong>{items.length?items.filter(x=>x.satisfied_checks===0).length:"—"}</strong><span>Without sourced verification coverage</span></div>
  </div>
  {error&&<p role="alert" className="staffMessage">{error}</p>}
  <div className="readinessGrid">{items.map(item=><article key={item.casino_id}>
   <div className="readinessItemHead"><b>{item.name}</b><span>{item.satisfied_checks}/{item.required_checks} documented checks</span></div>
   <div className="readinessChecklist">{factors.map(([key,label])=><div key={key}><span>{label}</span><strong className={item[key]?"readyYes":"readyMissing"}>{item[key]?"Documented":"Not verified"}</strong></div>)}</div>
   <p>{item.readiness_status==="ready_for_manual_scoring_review"?"Evidence checklist passed. Human scoring and methodology approval still required.":"Not eligible for a safety rating yet. No score has been inferred."}</p>
  </article>)}</div>
  {!items.length&&<div className="emptyInline">No eligible staff-visible readiness records.</div>}
  <p className="staffFootnote">Completeness is a precondition, not proof of safety. Contradictions, source quality, unresolved complaints and jurisdictional relevance still require editorial judgement.</p>
 </section>;
}
