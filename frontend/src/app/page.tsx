"use client";
import {useEffect,useState} from "react";
const BASE = (process.env.NEXT_PUBLIC_RADAR_API_URL || "").replace(/\/$/,"");
type Site={id:number,name:string,category:string,url:string};
type Item={website:string,url:string,status:string,error:string|null};
type Scan={job_id:number,status:string,total_sites:number,completed_sites:number,items:Item[]};
type Change={id:number,website:string,category:string,page_url:string,before_text:string,after_text:string,detected_at:string,verification_status:string};
const done=new Set(["completed","completed_with_errors","failed"]);
const labels:Record<string,string>={crypto:"Crypto",sweepstakes:"Sweepstakes",real_money:"Real money",sportsbook:"Sportsbook",prediction_market:"Prediction market",benchmark:"Benchmark"};
const categories=["All","Crypto","Sweepstakes","Real money","Sportsbook","Prediction market","Benchmark"];
export default function Home(){
  const [sites,setSites]=useState<Site[]>([]);
  const [changes,setChanges]=useState<Change[]>([]);
  const [scan,setScan]=useState<Scan|null>(null);
  const [filter,setFilter]=useState("All");
  const [busy,setBusy]=useState(false);
  const [key,setKey]=useState("");
  const [error,setError]=useState("");
  const [updated,setUpdated]=useState("");
  async function refresh(){
    if(!BASE) return setError("API address not configured.");
    try{
      const [a,b,c]=await Promise.all([fetch(BASE+"/api/websites",{cache:"no-store"}),fetch(BASE+"/api/changes",{cache:"no-store"}),fetch(BASE+"/api/scans/latest",{cache:"no-store"})]);
      if(!a.ok||!b.ok||!c.ok) throw new Error("API returned an error.");
      setSites(await a.json());setChanges(await b.json());const last=await c.json();
      setScan(last);setBusy(Boolean(last&&!done.has(last.status)));
      setUpdated(new Date().toLocaleTimeString());setError("");
    }catch(e){setError("Could not reach the monitoring API. "+String(e));}
  }
  useEffect(()=>{refresh();const interval=setInterval(refresh,6000);return()=>clearInterval(interval)},[]);
  async function run(){
    if(!key){setError("Enter your admin key to start a live scan.");return}
    setBusy(true);setError("");
    try{
      const res=await fetch(BASE+"/api/scans",{method:"POST",headers:{"X-Admin-Key":key}});
      if(!res.ok){const e=await res.json();throw new Error(e.detail || "Request rejected");}
      setScan(await res.json());
    }catch(e){setError(String(e));setBusy(false);}
  }
  const view=sites.filter(x=>filter==="All"||labels[x.category]===filter);
  const processed=scan?.completed_sites||0;
  const scans=scan?.items||[];
  const successes=scans.filter(x=>x.status==="completed").length;
  const failures=scans.filter(x=>x.status==="failed").length;
  return <main className="site">
    <header className="nav">
      <a className="brand" href="/"><span className="brandmark">CI<span>.</span></span><span>CASINO<span className="brandlight">INTEL</span></span></a>
      <nav className="navlinks"><a href="#sources">Intelligence</a><a href="#changes">Change log</a><a href="#method">Methodology</a></nav>
      <span className="navstatus"><span className="dot"/> Research preview</span>
    </header>
    <section className="hero">
      <div className="eyebrow"><span className="smallline"/> INDEPENDENT CASINO INTELLIGENCE <span className="eyebrowcode">/ RADAR 0.2</span></div>
      <h1>Know what changed.<br/><em>Know what matters.</em></h1>
      <p className="intro">An evidence-first monitoring workspace for tracking changes across online casino platforms, sportsbooks, prediction markets and trusted review sources.</p>
      <div className="heroactions"><a href="#sources" className="primary">Explore monitored sources <span>↗</span></a><a href="#changes" className="secondary">View change log <span>↗</span></a></div>
      <div className="heronote"><span className="pulse"/> LIVE CONNECTED API <span className="sep">/</span> INITIAL TESTING ENVIRONMENT</div>
    </section>
    <section className="stats" aria-label="Platform overview">
      <div><strong>{sites.length||"—"}</strong><span>MONITORED SOURCES</span></div>
      <div><strong>{sites.filter(s=>s.category==="benchmark").length||"—"}</strong><span>RESEARCH BENCHMARKS</span></div>
      <div><strong>{changes.length}</strong><span>DETECTED CHANGES</span></div>
      <div><strong>{scan?processed+" / "+scan.total_sites:"—"}</strong><span>LATEST SCAN PROGRESS</span></div>
    </section>
    <section className="workspace" id="sources">
      <div className="sectionhead"><div><span className="index">01 / INTELLIGENCE</span><h2>Source monitor</h2><p>Live status for each monitored source. A successful first scan creates a baseline, not a change alert.</p></div><div className="updated">LAST REFRESHED <b>{updated||"—"}</b></div></div>
      <div className="toolbar"><div className="filters">{categories.map(c=><button key={c} className={filter===c?"selected":""} onClick={()=>setFilter(c)}>{c}</button>)}</div></div>
      <div className="sourcegrid">{view.map(s=>{const x=scans.find(i=>i.website===s.name);return <article className="source" key={s.id}><div className="srcrow"><span className="srcicon">{s.name.slice(0,2).toUpperCase()}</span><span className={"srcstatus "+(x?.status||"")}>{x?.status||"NOT SCANNED"}</span></div><h3>{s.name}</h3><p>{labels[s.category]}</p><div className="srcfoot"><a href={s.url} target="_blank" rel="noreferrer">Source website ↗</a><span className="srcerror" title={x?.error||""}>{x?.error||"—"}</span></div></article>})}</div>
    </section>
    <section className="control"><div className="controlleft"><span className="index">02 / CONTROL CENTER</span><h2>Run a live scan</h2><p>Check registered websites against robots.txt, save content snapshots and flag differences as unverified. Some sites may prohibit access or block automated requests.</p></div><div className="controlright"><label htmlFor="admin-key">ADMIN ACCESS KEY</label><input id="admin-key" type="password" autoComplete="off" placeholder="Enter key to enable crawler" value={key} onChange={e=>setKey(e.target.value)}/><button onClick={run} disabled={busy} className="run">{busy?"Scan in progress…":"Run Crawler ↗"}</button><small>{scan?"SCAN #"+scan.job_id+" · "+scan.status.replaceAll("_"," ")+" · "+processed+"/"+scan.total_sites+" processed":"No scans recorded in this deployment"}</small>{error&&<p className="error" role="alert">{error}</p>}</div></section>
    <section className="changelog" id="changes"><div className="sectionhead"><div><span className="index">03 / CHANGE LOG</span><h2>Detected changes</h2><p>Historical content comparisons. Changes are unverified until independently checked.</p></div><span className="number">{changes.length} EVENTS</span></div>
    {changes.length===0?<div className="empty"><span>◎</span><h3>No changes recorded yet</h3><p>Run an initial scan to create baselines, then repeat it later to identify differences. Failed scans do not create snapshots.</p></div>:<div className="events">{changes.map(c=><article className="event" key={c.id}><div><span className="warn">UNVERIFIED</span><b>{c.website}</b><p>{new Date(c.detected_at).toLocaleString()} · {labels[c.category]||c.category}</p></div><details><summary>Inspect text comparison ↗</summary><div className="diff"><pre>{c.before_text}</pre><pre>{c.after_text}</pre></div></details></article>)}</div>}</section>
    <section className="method" id="method"><span className="index">04 / APPROACH</span><h2>Trust requires evidence.</h2><div className="methodgrid"><div><span>01</span><h3>Traceable sources</h3><p>Each monitored platform links to the underlying website. Third-party reviews are not independently verified facts.</p></div><div><span>02</span><h3>No invented ratings</h3><p>This preview does not invent safety scores, licensing claims, payment details, or player complaints.</p></div><div><span>03</span><h3>Responsible automation</h3><p>Automated requests respect robots.txt and do not bypass anti-bot challenges. Failed requests remain visible.</p></div></div></section>
    <footer><div className="brand"><span className="brandmark">CI<span>.</span></span><span>CASINO<span className="brandlight">INTEL</span></span></div><p>Research prototype · Not gambling advice · 18+ · Player protection first</p><p>Preview storage is temporary on free hosting. Scan history can reset on restart.</p></footer>
  </main>;
}
