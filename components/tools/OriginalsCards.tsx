import Link from "next/link";
import {ORIGINALS_TOOLS,type OriginalsTool} from "@/lib/tools/originals/catalog";
import {originalsCopy} from "@/lib/tools/originals/copy";
import styles from "./Originals.module.css";

const icons:Record<OriginalsTool,number>={fusion:0,"time-machine":1,archaeology:2,inspector:3,"universal-fit":4};
export function OriginalsIcon({tool}:{tool:OriginalsTool}){
  return <span className={styles.icon} data-icon={icons[tool]} data-tone={ORIGINALS_TOOLS[tool].color} aria-hidden="true"/>;
}
export default function OriginalsCards({lang="zh",tools=Object.keys(ORIGINALS_TOOLS) as OriginalsTool[]}:{lang?:string;tools?:readonly OriginalsTool[]}){
  return <section className={styles.directory} id="lingxifield-originals" aria-labelledby="originals-title">
    <h2 id="originals-title" tabIndex={-1}>{lang==="zh"?"灵犀场原创 · LINGXIFIELD ORIGINALS":originalsCopy(lang,"灵犀场原创")}</h2>
    <div className={styles.cards}>
      {tools.map(tool=>{
        const entry=ORIGINALS_TOOLS[tool];
        return <Link key={tool} href={"/tools/originals/"+tool+(lang==="zh"?"":"?lang="+lang)} className={styles.card}>
          <OriginalsIcon tool={tool}/>
          <div><strong>{originalsCopy(lang,entry.zh)}</strong><p>{originalsCopy(lang,entry.lead)}</p></div>
          <span className={styles.arrow} aria-hidden="true">→</span>
        </Link>;
      })}
    </div>
  </section>;
}
