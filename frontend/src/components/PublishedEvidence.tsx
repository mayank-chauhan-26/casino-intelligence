"use client";
import {useEffect,useState} from "react";
const API=(process.env.NEXT_PUBLIC_RADAR_API_URL||"").replace(/\/$/,"");
type Claim={field_key:string;claim:string;source_url:string;source_kind:string;captured_at:string;reviewed_at:string|null};
export default function PublishedEvidence({slug}:{slug:string}){
const [claims,setClaims]=useState<Claim[]>([]);const [ready,setReady]=useState(false);
useEffect(()=>{if(!API)return;fetch(API+"/api/operators/"+encodeURIComponent(slug)).then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>setClaims(data.approved_evidence||[])).catch(()=>{}).finally(()=>setReady(true))},[slug]);
return <section className="profileSection"><span className="indexLabel">05 / EDITORIAL EVIDENCE LEDGER</span><h2>Source-backed research entries</h2><p>Only entries explicitly approved for publication appear below. Approval is not an independent safety certification, and claims may be geographically limited or outdated.</p>{claims.length?claims.map((e,i)=><div className="publishedClaim" key={i}><span>{e.field_key.replaceAll("_"," ")}</span><p>{e.claim}</p><a href={e.source_url} target="_blank" rel="noreferrer">Review cited source ↗</a><small>Source: {e.source_kind.replaceAll("_"," ")} · {e.reviewed_at?new Date(e.reviewed_at).toLocaleDateString():"Date not available"}</small></div>):<div className="emptyInline">{ready?"No editorially approved source evidence has been published for this operator.":"Checking current evidence records..."}</div>}</section>
}
