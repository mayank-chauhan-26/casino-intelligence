"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {Eyebrow} from "../../components/Shell";

type Metrics = {
  checked_at:string;
  tracked_platforms:number;
  draft_platforms:number;
  missing_primary_domains:number;
  missing_categories:number;
  missing_benchmarks:number;
  awaiting_editorial_review:number;
  unverified_facts:number;
  stale_source_evidence:number;
};
type Monitoring={registered_sources:number;recent_attempts:number;successful_fetches:number;restricted_or_review_required:number;unverified_change_flags:number;latest_attempt_at:string|null;scope:string};
type Summary = {count:number;source:string;status:string;quality:Metrics|null;monitoring?:Monitoring|null};
const ENDPOINT="https://dvffqttaulvnitdqmvml.supabase.co/functions/v1/clarity-preview-registry";

export default function ResearchIntegrity(){
  const [summary,setSummary]=useState<Summary|null>(null);
  const [error,setError]=useState("");
  const [refreshing,setRefreshing]=useState(false);
  async function refresh(){
    const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||"";
    if(!key){setError("Research feed is not configured in this deployment.");return}
    setRefreshing(true);
    try {
      const response=await fetch(ENDPOINT,{
        headers:{apikey:key,Authorization:"Bearer "+key},
        cache:"no-store"
      });
      if(!response.ok)throw new Error("Research feed is unavailable ("+response.status+").");
      const result=await response.json();
      if(!result||result.source!=="supabase")throw new Error("Unexpected research feed.");
      setSummary(result);
      setError("");
    }catch(e){setError(String(e))}
    finally{setRefreshing(false)}
  }
  useEffect(()=>{refresh()},[]);
  const m=summary?.quality;
  const checks=[
    {label:"Platforms missing a recorded primary domain",value:m?.missing_primary_domains},
    {label:"Platforms missing classification",value:m?.missing_categories},
    {label:"Missing mandatory benchmark sources",value:m?.missing_benchmarks},
    {label:"Editorial evidence awaiting review",value:m?.awaiting_editorial_review},
    {label:"Unverified structured facts",value:m?.unverified_facts},
    {label:"Source evidence older than 30 days",value:m?.stale_source_evidence},
  ];
  return <main>
    <section className="pageHero">
      <Eyebrow>RESEARCH TRANSPARENCY / DATABASE AUDIT</Eyebrow>
      <h1>Evidence needs<br/><em>maintenance.</em></h1>
      <p>A public snapshot of our research database's completeness, updated from a private scheduled integrity check. No casino safety scores are inferred from these figures.</p>
    </section>
    <section className="contentBlock integrity">
      <div className="integrityTitle">
        <div><span className="sectionNumber">01 / DATABASE HEALTH</span><h2>Research integrity monitor</h2><p>Data checks are scheduled daily at 03:15 UTC. Each audit captures the state of the database, not a fresh crawl of casino websites.</p></div>
        <button type="button" onClick={refresh} disabled={refreshing}>{refreshing?"Checking…":"Refresh report ↻"}</button>
      </div>
      {error&&<p className="integrityError" role="alert">{error}</p>}
      {m?<><div className="integritySummary">
        <div><span>PLATFORMS TRACKED</span><strong>{m.tracked_platforms}</strong><small>Research records, not recommendations</small></div>
        <div><span>DRAFT / UNVERIFIED</span><strong>{m.draft_platforms}</strong><small>Not yet editorially published</small></div>
        <div><span>DATA SOURCE STATUS</span><strong>{m.missing_benchmarks===0?"5 / 5":"Review"}</strong><small>Mandatory benchmark source entries</small></div>
        <div><span>LATEST CHECK</span><strong className="integrityTime">{new Date(m.checked_at).toLocaleDateString(undefined,{year:"numeric",month:"short",day:"numeric"})}</strong><small>{new Date(m.checked_at).toLocaleTimeString()} local</small></div>
      </div>
      <div className="integrityGrid">
        <div><span className="sectionNumber">02 / COVERAGE CHECKS</span><h3>Recorded issues</h3><p>Zero means the database currently contains no records matching that specific issue. It does not mean we have independently verified those records.</p>
          <div className="integrityChecks">{checks.map(x=><div key={x.label}><span>{x.label}</span><b>{x.value??"—"}</b></div>)}</div>
        </div>
        <aside><span className="sectionNumber">03 / WHAT THIS DOES NOT VERIFY</span><h3>Data present ≠ data proven.</h3><p>This automated audit cannot independently confirm operator licensing, company ownership, withdrawal reliability, regulatory restrictions or complaint allegations.</p><p>Those claims require source-backed research, editorial review and, for legal status, official regulator records.</p><Link href="/research">Read our methodology ↗</Link></aside>
      </div></>:<div className="emptyDirectory">{refreshing?"Loading the latest database snapshot…":"No verified health snapshot is available from Supabase yet. The existing operator directory remains accessible."}</div>}
      <section className="monitoringPublic">
        <span className="sectionNumber">04 / DURABLE SOURCE MONITORING</span>
        <h2>Observed website access, not safety ratings</h2>
        <p>Supabase now stores Radar jobs and source-access outcomes. Successful fetches can establish a text baseline; any detected difference remains unverified until independent review.</p>
        {summary?.monitoring?<><div className="monitoringPublicStats">
          <div><span>MONITORED SOURCES</span><strong>{summary.monitoring.registered_sources}</strong></div>
          <div><span>RECENT ACCESS ATTEMPTS</span><strong>{summary.monitoring.recent_attempts}</strong></div>
          <div><span>SUCCESSFUL FETCHES</span><strong>{summary.monitoring.successful_fetches}</strong></div>
          <div><span>ACCESS OR ROBOTS RESTRICTIONS</span><strong>{summary.monitoring.restricted_or_review_required}</strong></div>
          <div><span>UNVERIFIED CHANGES</span><strong>{summary.monitoring.unverified_change_flags}</strong></div>
        </div><small>{summary.monitoring.scope}. Latest observation: {summary.monitoring.latest_attempt_at?new Date(summary.monitoring.latest_attempt_at).toLocaleString():"None yet"}.</small></>:<p className="emptyInline">The source-monitoring summary is currently unavailable. No status is inferred.</p>}
      </section>
      <div className="integrityFooter"><span>CLARITY INTELLIGENCE / PUBLIC RESEARCH PREVIEW</span><Link href="/operators">Explore operator records ↗</Link></div>
    </section>
  </main>
}
