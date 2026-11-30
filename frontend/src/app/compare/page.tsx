"use client";
import Link from "next/link";
import {useState} from "react";
import {usePublicRegistry,operatorProfileHref,type ResearchOperator} from "../../lib/publicRegistry";
import {Eyebrow,Unknown} from "../../components/Shell";

const unavailable=[
 "Licensing authority","Licence status","Supported jurisdictions",
 "Withdrawal conditions","Complaint findings","Responsible-gambling tools",
 "Independent safety rating","Editorial evidence confidence"
];
function OperatorTitle({operator}:{operator:ResearchOperator}){
 return <><span className="operatorInitial">{operator.name.slice(0,2).toUpperCase()}</span>
 <b>{operator.name}</b><Link href={operatorProfileHref(operator.slug)}>Profile ↗</Link></>;
}
export default function ComparePage(){
 const {records,source,loading}=usePublicRegistry();
 const [first,setFirst]=useState("stake");
 const [second,setSecond]=useState("chumba-casino");
 const left=records.find(o=>o.slug===first)||records[0];
 const right=records.find(o=>o.slug===second)||records.find(o=>o.slug!==left?.slug)||records[0];
 if(!left||!right)return <main><section className="pageHero"><Eyebrow>RESEARCH COMPARISON</Eyebrow><h1>No records yet.</h1></section></main>;
 const options=records.map(o=><option value={o.slug} key={o.slug}>{o.name}</option>);
 const row=(title:string,valueA:string,valueB:string)=><div className="compareLine" key={title}><strong>{title}</strong><div>{valueA||<Unknown/>}</div><div>{valueB||<Unknown/>}</div></div>;
 return <main>
  <section className="pageHero"><Eyebrow>RESEARCH TOOL / 001</Eyebrow>
    <h1>Compare beyond<br/><em>the headline.</em></h1>
    <p>Understand what is recorded, what is missing and why incomplete research cannot establish that one platform is safer than another.</p>
  </section>
  <section className="contentBlock compareBlock">
   <div className="comparisonIntro"><h2>Side-by-side research</h2><p>{loading?"Syncing live registry…":source}. Choose two platforms from the same research database as the directory.</p></div>
   <div className="compareSelectors">
    <div><label htmlFor="select-a">PLATFORM A</label><select id="select-a" value={left.slug} onChange={e=>setFirst(e.target.value)}>{options}</select></div>
    <div className="vs">VS.</div>
    <div><label htmlFor="select-b">PLATFORM B</label><select id="select-b" value={right.slug} onChange={e=>setSecond(e.target.value)}>{options}</select></div>
   </div>
   {left.slug===right.slug&&<p className="inlineWarning">You have selected the same platform in both columns.</p>}
   <div className="compareGridHeader"><div>COMPARISON FACTOR</div><div><OperatorTitle operator={left}/></div><div><OperatorTitle operator={right}/></div></div>
   <div className="compareTable">
    {row("Business models",left.verticals.join(", "),right.verticals.join(", "))}
    {row("Research publication status","Preliminary record","Preliminary record")}
    {row("Independent editorial score","Not rated","Not rated")}
    {unavailable.map(label=>row(label,"Not independently verified","Not independently verified"))}
    <div className="compareLine"><strong>Recorded website</strong>
     {[left,right].map(o=><div key={o.slug}>{o.official_url?<a href={o.official_url} target="_blank" rel="noreferrer" className="sourceUrl">Visit recorded site ↗</a>:<Unknown/>}</div>)}
    </div>
   </div>
   <div className="comparisonDisclosure"><b>Evidence standards</b>
    <p>Clarity does not automatically reuse competitor ratings or presume the legal status of a platform from its classification. Licence records, banking rules, complaints and availability must be assessed in context and attributed to reliable sources.</p>
   </div>
  </section>
 </main>;
}
