"use client";
import Link from "next/link";
import {Suspense,useMemo,useState} from "react";
import {useSearchParams} from "next/navigation";
import {categories} from "../../lib/operators";
import {usePublicRegistry,operatorProfileHref} from "../../lib/publicRegistry";
import {Eyebrow,Unknown} from "../../components/Shell";

function DirectoryBody(){
 const params=useSearchParams();
 const {records,source,loading,lastChecked}=usePublicRegistry();
 const [query,setQuery]=useState("");
 const [category,setCategory]=useState(params.get("category")||"All platforms");
 const [sort,setSort]=useState("az");
 const filtered=useMemo(()=>records.filter(o=>
    (category==="All platforms"||o.verticals.includes(category)) &&
    (o.name+" "+o.verticals.join(" ")).toLowerCase().includes(query.trim().toLowerCase())
  ).sort((a,b)=>sort==="za"?b.name.localeCompare(a.name):a.name.localeCompare(b.name)),
 [records,category,query,sort]);
 return <main>
  <section className="pageHero"><Eyebrow>THE PLATFORM DIRECTORY</Eyebrow>
   <h1>Discover with <em>context.</em></h1>
   <p>Research records organized by business model. A listing is not an endorsement, completed casino review or independent safety assessment.</p>
   <div className="directoryMeta"><span>{records.length} RESEARCH RECORDS · {loading?"SYNCING":source.toUpperCase()}</span><span>INDEPENDENT RATINGS NOT YET AVAILABLE</span></div>
  </section>
  <section className="contentBlock directoryLayout">
   <aside className="directorySidebar"><div className="sidebarTitle">FILTER BY VERTICAL</div>
    <div className="sideFilters">{categories.map(c=><button className={category===c?"active":""} onClick={()=>setCategory(c)} key={c}><span>{c}</span><span>{c==="All platforms"?records.length:records.filter(o=>o.verticals.includes(c)).length}</span></button>)}</div>
    <div className="sidebarHelp"><strong>Know your category.</strong><p>Sweepstakes, social casinos, sportsbooks and prediction markets are not interchangeable with licensed real-money casinos.</p><Link href="/safety">Read the category guide ↗</Link></div>
   </aside>
   <div className="directoryMain">
    <div className="directoryControls"><div><h2>Operator index</h2><p>{filtered.length} matching records {lastChecked?"· refreshed "+new Date(lastChecked).toLocaleTimeString():""}</p></div>
     <div className="searchGroup"><label className="searchBox"><span>⌕</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search platforms..." aria-label="Search platform names and categories"/></label><select aria-label="Sort platforms" value={sort} onChange={e=>setSort(e.target.value)}><option value="az">Name: A to Z</option><option value="za">Name: Z to A</option></select></div>
    </div>
    <div className="directoryRows">{filtered.map(o=><article className="directoryRow" key={o.slug}>
      <div className="rowLogo">{o.name.slice(0,2).toUpperCase()}</div><div className="rowBody">
       <div className="rowHeading"><Link href={operatorProfileHref(o.slug)}>{o.name}</Link><span className="statusPill">Research pending</span></div>
       <p>{o.verticals.join(" · ")||"Classification pending"}</p>
       <small>No independently verified licence, payment or safety conclusions published</small>
      </div><div className="rowScore"><span>INDEPENDENT SCORE</span><Unknown text="Not rated"/></div><Link className="rowLink" href={operatorProfileHref(o.slug)}>Research profile ↗</Link>
     </article>)}{!filtered.length&&<div className="emptyDirectory">No matching records. Try a different category or search term.</div>}</div>
    <p className="underRows">Information can vary by country. These records are preliminary and must not be treated as rankings or legal guidance.</p>
   </div>
  </section>
 </main>;
}
export default function OperatorsPage(){return <Suspense fallback={<main className="contentBlock">Loading platform directory…</main>}><DirectoryBody/></Suspense>}
