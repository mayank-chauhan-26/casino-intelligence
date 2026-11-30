"use client";
import Link from "next/link";
import {usePublicRegistry,operatorProfileHref} from "../lib/publicRegistry";

export default function RegistryOverview(){
 const {records,source,loading}=usePublicRegistry();
 return <><div className="registrySource"><span>{loading?"SYNCING RESEARCH RECORDS":source.toUpperCase()}</span><span>{records.length} preliminary records · No published independent scores</span></div>
 <div className="tableScroll"><table className="operatorTable"><thead><tr><th>Operator</th><th>Business models</th><th>Independent rating</th><th>Review status</th><th></th></tr></thead><tbody>
 {records.map((op,i)=><tr key={op.slug}><td><Link href={operatorProfileHref(op.slug)} className="tableName"><span className="tableIndex">{String(i+1).padStart(2,"0")}</span><span className="operatorInitial">{op.name.slice(0,2).toUpperCase()}</span><b>{op.name}</b></Link></td>
 <td>{op.verticals.join(" · ")||"Not classified"}</td><td>Not rated</td><td><span className="statusPill">Research pending</span></td>
 <td><Link href={operatorProfileHref(op.slug)} className="tableAction">Research profile ↗</Link></td></tr>)}
 </tbody></table></div>
 <div className="sectionFooter"><p>Source listings are not endorsements. Research details may be jurisdiction-specific, incomplete or subject to change.</p><Link href="/operators">Explore the full directory <span>↗</span></Link></div></>;
}
