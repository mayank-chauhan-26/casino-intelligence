"use client";
import Link from "next/link";
import {usePublicRegistry} from "../lib/publicRegistry";
export default function PublishedEvidence({slug}:{slug:string}){
 const {records,source,loading}=usePublicRegistry();
 const op=records.find(r=>r.slug===slug);
 return <section className="profileSection">
  <span className="indexLabel">05 / PUBLISHED EVIDENCE STATUS</span>
  <h2>Verified findings & cited sources</h2>
  <p>We do not publish claims from the temporary crawler database as independent findings. This page uses the same research registry as the directory and comparison workspace.</p>
  <div className="emptyInline">
   {loading?"Checking current research status…":
    op?"No independently verified operator-specific licensing, payment, complaint, or player-safety assessment has been published in this preview.":
    "The live research feed has not supplied a current record for this platform."}
  </div>
  <div className="sourceFact">
   <div><span>Research feed</span><b>{source}</b></div>
   <div><span>Current Clarity safety rating</span><b>Not rated</b></div>
   <div><span>Verification process</span><Link href="/research">Read the methodology ↗</Link></div>
  </div>
 </section>;
}
