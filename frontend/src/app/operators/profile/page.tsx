"use client";
import Link from "next/link";
import {Suspense} from "react";
import {useSearchParams} from "next/navigation";
import {Eyebrow} from "../../../components/Shell";
import {usePublicRegistry} from "../../../lib/publicRegistry";

function ResearchProfile(){
 const slug=useSearchParams().get("slug")||"";
 const {records,source,loading}=usePublicRegistry();
 const op=records.find(o=>o.slug===slug);
 if(!op)return <main><section className="pageHero"><Eyebrow>RESEARCH RECORD</Eyebrow><h1>Platform research.</h1><p>{loading?"Looking up the current registry…":"That platform is not present in the active research preview."}</p></section><section className="contentBlock"><Link href="/operators">← Return to directory</Link></section></main>;
 return <main>
  <div className="breadcrumb"><Link href="/">Home</Link><span>/</span><Link href="/operators">Operators</Link><span>/</span><b>{op.name}</b></div>
  <section className="profileHero"><div className="profileIdentity"><div className="profileLogo">{op.name.slice(0,2).toUpperCase()}</div><div><Eyebrow>OPERATOR RESEARCH / {op.slug.toUpperCase()}</Eyebrow><h1>{op.name}</h1><p>{op.verticals.join(" / ")}</p></div></div>
  <div className="profileNotice"><span className="noticeCircle">!</span><div><strong>Independent verification pending</strong><p>Listing an operator does not imply a licence, suitability or endorsement.</p></div></div></section>
  <section className="profileFacts"><div><span>EDITORIAL SAFETY SCORE</span><b>Not rated</b></div><div><span>REGULATORY STATUS</span><b>Not verified</b></div><div><span>PAYMENT TERMS</span><b>Not verified</b></div><div><span>DATA SOURCE</span><b>{source}</b></div></section>
  <section className="contentBlock">
   <div className="sectionTitle"><span className="sectionNumber">01 / RECORDED IDENTITY</span><div><h2>Preliminary operator record</h2><p>Our directory currently holds identity, domain and categorization records, not a completed casino review or safety recommendation.</p></div></div>
   <div className="sourceFact"><div><span>Recorded website</span>{op.official_url?<a href={op.official_url} rel="noreferrer" target="_blank">{op.official_url} ↗</a>:<b>Not recorded</b>}</div><div><span>Business model(s)</span><b>{op.verticals.join(", ")||"Awaiting classification"}</b></div><div><span>Clarity rating</span><b>Not rated</b></div>{op.provenance&&<><div><span>Research source</span><a href={op.provenance.source_url} rel="noreferrer" target="_blank">{op.provenance.source_name} ↗</a></div><div><span>Source geography</span><b>{op.provenance.jurisdiction}</b></div><div><span>Source reference date</span><b>{op.provenance.reference_date}</b></div></>}</div>
   <div className="sectionTitle" style={{marginTop:65}}><span className="sectionNumber">02 / SOURCE EVIDENCE</span><div><h2>What still needs verification</h2><p>Ownership, licensing, eligible countries, withdrawal policies, complaint history and player protections require corroborated sources and editorial review before we publish them.</p></div></div>
   <div className="emptyInline">No independently verified Clarity safety assessment has been published. A regional directory appearance is not proof of worldwide licensing or availability.</div>
   <p className="researchNote">Use <Link href="/compare" className="textLink">the comparison workspace</Link> to assess research completeness across the directory. A missing rating is not a zero rating or an approval.</p>
  </section>
 </main>;
}
export default function DynamicOperatorProfile(){return <Suspense fallback={<main className="contentBlock">Loading research record…</main>}><ResearchProfile/></Suspense>}
