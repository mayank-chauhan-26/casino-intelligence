"use client";
import {useEffect,useState} from "react";
const ROOT="https://dvffqttaulvnitdqmvml.supabase.co";
const fields:Record<string,string>={
 licensing_authority:"Regulatory licence",operating_company:"Operator ownership",
 withdrawal_processing:"Withdrawal process",complaint_status:"Complaint history",
 responsible_gambling_tools:"Player protection",supported_countries:"Country eligibility"
};
type Task={id:string;field_key:string;status:string;priority:number;due_at:string;casinos?:{name:string;slug:string}|null};
export default function ResearchWorklist({accessToken,role}:{accessToken:string;role:string}){
 const [tasks,setTasks]=useState<Task[]>([]);
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState(false);
 const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
 async function refresh(){
  if(!accessToken||!key)return;
  setBusy(true);
  try{
   const q=ROOT+"/rest/v1/research_worklist?select=id,field_key,status,priority,due_at,casinos(name,slug)&status=in.(open,in_progress,deferred)&order=priority.asc,due_at.asc&limit=100";
   const r=await fetch(q,{headers:{apikey:key,Authorization:"Bearer "+accessToken},cache:"no-store"});
   if(!r.ok)throw new Error("Unable to read the staff research queue ("+r.status+")");
   setTasks(await r.json());
   setMessage("");
  }catch(e){setMessage(String(e))}
  finally{setBusy(false)}
 }
 useEffect(()=>{refresh()},[accessToken]);
 async function update(id:string,status:"in_progress"|"deferred"|"open"){
  if(!["admin","editor"].includes(role))return;
  setBusy(true);
  try{
   const r=await fetch(ROOT+"/rest/v1/research_worklist?id=eq."+encodeURIComponent(id),{
    method:"PATCH",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json","Prefer":"return=minimal"},
    body:JSON.stringify({status})
   });
   if(!r.ok)throw new Error("Change was not authorized ("+r.status+")");
   await refresh();
   setMessage("Research task updated. Tasks cannot be closed without verified supporting evidence.");
  }catch(e){setMessage(String(e))}
  finally{setBusy(false)}
 }
 const edit=["admin","editor"].includes(role);
 return <section className="researchTasks">
  <div className="researchTasksHeader"><div><span className="sectionNumber">06 / RESEARCH OPERATIONS</span><h3>Verification worklist</h3><p>Automatically created, persistent research tasks. These are checks to perform, not completed assessments.</p></div><button type="button" disabled={busy} onClick={refresh}>{busy?"Loading…":"Refresh tasks ↻"}</button></div>
  <div className="researchTasksCounters"><strong>{tasks.length}</strong><span>open, in-progress or deferred tasks currently shown</span></div>
  {message&&<p className="staffMessage" role="status">{message}</p>}
  <div className="taskTable">
   {tasks.map(t=><article key={t.id} className="researchTask">
    <div><b>{t.casinos?.name||"Research platform"}</b><small>{fields[t.field_key]||t.field_key}</small></div>
    <div className="taskState"><span>{t.priority===1?"HIGH PRIORITY":"STANDARD"}</span><small>{t.status.replaceAll("_"," ")}</small></div>
    <div className="taskActions">{edit?<>
       {t.status!=="in_progress"&&<button disabled={busy} onClick={()=>update(t.id,"in_progress")}>Start</button>}
       {t.status!=="deferred"&&<button disabled={busy} onClick={()=>update(t.id,"deferred")}>Defer</button>}
       {t.status!=="open"&&<button disabled={busy} onClick={()=>update(t.id,"open")}>Reopen</button>}
     </>:<span>Read-only</span>}</div>
   </article>)}
   {!tasks.length&&<div className="emptyInline">No pending research tasks were returned for this account.</div>}
  </div>
  <p className="staffFootnote">The platform prevents tasks being marked resolved unless a current verified fact exists. Editorial approval alone does not satisfy that requirement.</p>
 </section>;
}
