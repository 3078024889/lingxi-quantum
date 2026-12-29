import Link from 'next/link';
import {getSiaiCatalog} from '@/app/siai/catalog-data';
import {DirectoryFrame, directoryPath, profileValue, SourceFact} from './DirectoryReference';
import {ProductMark} from './ProductMark';
import {RankingNavigation} from './RankingNavigation';
import {SIAI_WINDOWS, publishedMetric, siaiInterest, type InterestWindow} from '@/lib/siai/interest';
import {directorySectionNames, numericPlans, priceLabel, rankingSections} from '@/lib/siai/directory-v3';
import {TASK_FACETS, taskMatches, type TaskFacet} from '@/lib/siai-home-facets';
import {SIAI_FACET_WORDS} from '@/lib/siai-home-facet-labels';
import type {SiaiHomeRow} from '@/components/SiaiRankingHome';
import type {SeoLocale} from '@/lib/seo/global-seo';
import {DemandForm} from './DemandForm';
import {DemandResponseForm} from './DemandResponseForm';
import {getPublicDemands} from '@/lib/siai/demand';
import {SubscribeTools} from './SubscribeTools';
import {PlanEstimate} from './PlanEstimate';

export type Section = keyof typeof directorySectionNames;
export type SectionParams = Record<string,string|string[]|undefined>;
const one = (value: SectionParams[string]) => typeof value === 'string' ? value : '';
const compact = (s: string) => s.normalize('NFKC').toLowerCase().trim();
const taskWords = SIAI_FACET_WORDS;
const clockLabels = {24:'24H',168:'7D',720:'30D'};
const tableHeaders = (names: string[]) => <thead><tr>{names.map(name=><th key={name} scope="col">{name}</th>)}</tr></thead>;
const scope = (value: number|null) => value === null ? '—' : value.toLocaleString();

function Identity({row, locale}:{row:SiaiHomeRow; locale:SeoLocale}) {
 return <div className="siai-v3-identity"><ProductMark id={row.id}/><div>
  <strong><Link href={directoryPath(row.id,locale)}>{row.name}</Link></strong>
  <p className="siai-v3-muted">{row.company}</p>
 </div></div>;
}

function links(row: SiaiHomeRow, locale: SeoLocale) {
 return <div className="flex flex-wrap gap-2">
   <Link className="siai-v3-button" href={directoryPath(row.id,locale)}>{locale==='zh'?'详情':'Details'}</Link>
   <Link className="siai-v3-button" href={(locale==='zh'?'':'/en')+'/siai/compare?compare='+encodeURIComponent(row.id)}>{locale==='zh'?'加入对比':'Compare'}</Link>
 </div>;
}

function WindowSelect({hours, path, section}:{hours: InterestWindow;path:string;section:SectionParams}) {
 return <div className="flex flex-wrap gap-2">{SIAI_WINDOWS.map(h=>{
  const params = new URLSearchParams({hours:String(h)});
  if (one(section.lang)==='en') params.set('lang','en');
  return <Link key={h} href={path+'?'+params} className="siai-v3-button" aria-current={h===hours?'page':undefined}>{clockLabels[h]}</Link>;
 })}</div>;
}

async function Activity({section, params, locale, rows}:{section:'rising'|'choices';params:SectionParams;locale:SeoLocale;rows:SiaiHomeRow[]}) {
 const hours = SIAI_WINDOWS.find(value=>String(value)===one(params.hours)) ?? 24;
 const snapshot = await siaiInterest(hours);
 const zh = locale==='zh';
 const rising = rows.map(row=>{
  const current = publishedMetric(snapshot,'search',row.id,'current');
  const previous = publishedMetric(snapshot,'search',row.id,'previous');
  return {row,current,previous,delta: current===null||previous===null ? null : current-previous};
 }).filter(value=>value.current!==null)
   .sort((a,b)=>(b.delta??-Infinity)-(a.delta??-Infinity)||(b.current??0)-(a.current??0)||a.row.id.localeCompare(b.row.id));
 const choices = rows.map(row=>({row, official:publishedMetric(snapshot,'official',row.id,'current'),
  before:publishedMetric(snapshot,'official',row.id,'previous'),detail:publishedMetric(snapshot,'detail',row.id,'current'),
  compare:publishedMetric(snapshot,'compare',row.id,'current')}))
  .filter(row=>row.official!==null||row.detail!==null||row.compare!==null)
  .sort((a,b)=>(b.official??-1)-(a.official??-1)||a.row.id.localeCompare(b.row.id));
 const confirmed=rising.filter(row=>row.delta!==null);
 const emerging=rising.filter(row=>row.previous===null);
 const data=section==='rising'?rising:choices;
 return <>
  <WindowSelect hours={hours} path={'/siai/'+section} section={params}/>
  <p className="siai-v3-note">{zh?'本站范围':'Site scope'} · {snapshot.site} · UTC · {snapshot.asOf?<time dateTime={snapshot.asOf}>{snapshot.asOf.slice(0,16).replace('T',' ')}</time>:zh?'待采集':'Collection pending'}</p>
  {section==='rising'?<>
   <h2 className="text-xl font-bold">{zh?'搜索增长':'Search growth'}</h2>
   {confirmed.length>0?<div className="siai-v3-table-wrap"><table className="siai-v3-table">
    {tableHeaders(zh?['产品','本期','上期','增长量','增长率']:['Product','Current','Previous','Change','Growth'])}
    <tbody>{confirmed.slice(0,100).map(({row,current,previous,delta})=><tr key={row.id}><td><Identity row={row} locale={locale}/></td>
     <td>{scope(current)}</td><td>{scope(previous)}</td><td>{scope(delta)}</td><td>{delta!==null&&previous?new Intl.NumberFormat(locale,{style:'percent',maximumFractionDigits:1}).format(delta/previous):'—'}</td></tr>)}</tbody>
   </table></div>:<p className="siai-v3-panel">{zh?'可比较的两期样本尚未达到发布门槛。':'Both periods need enough data before a growth rate can be published.'}</p>}
   <h2 className="text-xl font-bold">{zh?'本期达标、基期待确认':'Current interest, baseline pending'}</h2>
   <div className="grid gap-3 md:grid-cols-3">{emerging.slice(0,24).map(({row,current})=><article className="siai-v3-panel" key={row.id}><Identity row={row} locale={locale}/><p>{scope(current)} · {zh?'有效搜索会话':'search sessions'}</p></article>)}</div>
   {!emerging.length&&<p className="siai-v3-muted">{zh?'当前暂无可发布的新增热点。':'No emerging interests meet the publication threshold.'}</p>}
  </>:<>
   <p>{zh?'官网跳转反映选择意向。详情与加入对比分别计量。':'Official visits indicate interest. Detail views and comparison adds are counted separately.'}</p>
   <div className="siai-v3-table-wrap"><table className="siai-v3-table">
    {tableHeaders(zh?['产品','官网选择','较上期','详情查看','加入对比','官网']:['Product','Official visits','Change','Detail views','Compare adds','Website'])}
    <tbody>{choices.slice(0,100).map(({row,official,before,detail,compare})=><tr key={row.id}><td><Identity row={row} locale={locale}/></td>
     <td>{scope(official)}</td><td>{scope(official===null||before===null?null:official-before)}</td><td>{scope(detail)}</td><td>{scope(compare)}</td>
     <td><a href={row.website} rel="noreferrer" target="_blank">{zh?'访问官网':'Official site'} ↗</a></td></tr>)}
     {!choices.length&&<tr><td colSpan={6}>{zh?'达到各自样本门槛后，这里才会显示官网、详情和对比会话。':'Each measure appears after its own minimum sample threshold.'}</td></tr>}
    </tbody>
   </table></div>
  </>}
  {!data.length&&<Link className="siai-v3-button" href="/siai">{zh?'浏览已有产品资料':'Browse the directory'}</Link>}
 </>;
}

function TaskFit({rows,params,locale}:{rows:SiaiHomeRow[];params:SectionParams;locale:SeoLocale}) {
 const zh=locale==='zh', q=one(params.q).trim().slice(0,96);
 const task=TASK_FACETS.find(value=>value===one(params.task))??'code';
 const pageRaw=Number(one(params.page));
 const base='/siai/tasks';
 const state=new URLSearchParams({task,...(q?{q}:{}),...(!zh?{lang:'en'}:{})});
 const terms=compact(q).split(/[\s,，]+/u).filter(Boolean);
 const shortlist=rows.filter(row=>!terms.length||terms.every(term=>compact([row.name,row.company,row.category,row.strength,...row.features,...(row.searchTerms??[])].join(' ')).includes(term)));
 const matched=shortlist.filter(row=>taskMatches(row,task));
 const related=shortlist.filter(row=>!taskMatches(row,task));
 const perPage=8, pages=Math.max(1,Math.ceil(matched.length/perPage));
 const page=Number.isSafeInteger(pageRaw)?Math.min(pages,Math.max(1,pageRaw)):1;
 const shown=matched.slice((page-1)*perPage,page*perPage);
 return <>
  <form action={base} className="siai-v3-panel flex flex-wrap items-end gap-3">
   {!zh&&<input type="hidden" name="lang" value="en"/>}<input type="hidden" name="task" value={task}/>
   <label className="siai-v3-field flex-1">{zh?'正在解决什么任务？':'What are you trying to do?'}<input name="q" defaultValue={q} maxLength={96} placeholder={zh?'例如：代码审查':'For example, code review'}/></label>
   <button className="siai-v3-button siai-v3-primary">{zh?'匹配任务':'Find matches'}</button>
  </form>
  <div className="grid items-start gap-4 md:grid-cols-[230px_minmax(0,1fr)]">
   <aside className="siai-v3-panel grid gap-2">
    <h2 className="text-lg font-bold">{zh?'任务分类':'Tasks'}</h2>
    {TASK_FACETS.map(value=><Link className={'siai-v3-button justify-start '+(task===value?'siai-v3-primary':'')} key={value}
      aria-current={task===value?'page':undefined} href={base+'?'+new URLSearchParams({task:value,...(!zh?{lang:'en'}:{})})}>
     {taskWords[locale].taskLabels[value]} →</Link>)}
   </aside>
   <section className="space-y-3">
    <h2 className="text-2xl font-bold">{taskWords[locale].taskLabels[task]}</h2>
    {task==='code'&&<nav className="flex flex-wrap gap-2" aria-label={zh?'编程子任务':'Coding subtasks'}>
     {(zh?['代码补全','代码审查','网站开发','调试','自动化']:['Code completion','Code review','Website','Debugging','Automation']).map(term=><Link key={term} className="siai-v3-button"
      href={base+'?'+new URLSearchParams({task,q:term,...(!zh?{lang:'en'}:{})})} aria-current={q===term?'page':undefined}>{term}</Link>)}
    </nav>}
    <p className="siai-v3-note">{zh?'依据目录中的任务标签和官方资料匹配。套餐、地区与模型限制请在使用前核对。':'Matches use catalog task tags and official references. Check plan, region and model limits before using a product.'}</p>
    {shown.map(row=><article className="siai-v3-panel grid gap-3 md:grid-cols-[minmax(160px,1fr)_minmax(0,2fr)_auto]" key={row.id}>
     <Identity row={row} locale={locale}/>
     <div className="space-y-1"><h3 className="font-semibold">{zh?'匹配依据':'Match evidence'}</h3><p>{profileValue(row,locale,'strength')}</p>
      <p className="siai-v3-muted">{zh?'使用限制':'Usage limits'} · {profileValue(row,locale,'region')}</p>
      <a href={row.modelsSource||row.website} target="_blank" rel="noreferrer">{zh?'官方资料':'Official evidence'} ↗</a></div>
     {links(row,locale)}
    </article>)}
    {!shown.length&&<p className="siai-v3-panel">{zh?'没有找到符合当前任务和关键词的资料。':'No catalog entry matches this task and keyword combination.'}</p>}
    {pages>1&&<nav className="flex flex-wrap gap-2" aria-label={zh?'分页':'Pagination'}>
     {Array.from({length:pages},(_,i)=><Link key={i} className={'siai-v3-button '+(page===i+1?'siai-v3-primary':'')} aria-current={page===i+1?'page':undefined}
      href={base+'?'+new URLSearchParams({...Object.fromEntries(state),page:String(i+1)})}>{i+1}</Link>)}
    </nav>}
    {shown.length>0&&<div className="siai-v3-table-wrap"><table className="siai-v3-table">{tableHeaders(zh?['产品','能力标签','证据来源']:['Product','Task tag','Evidence'])}
     <tbody>{shown.map(row=><tr key={row.id}><td>{row.name}</td><td>{taskWords[locale].taskLabels[task]}</td><td><a href={row.modelsSource||row.website} target="_blank" rel="noreferrer">{zh?'官方资料':'Official documentation'} ↗</a></td></tr>)}</tbody>
    </table></div>}
    {q&&related.length>0&&<div className="siai-v3-panel"><h3>{zh?'相关候选 · 任务能力待核实':'Related candidates · task fit unverified'}</h3><div className="flex flex-wrap gap-3">{related.slice(0,5).map(row=><Link key={row.id} href={directoryPath(row.id,locale)}>{row.name}</Link>)}</div></div>}
   </section>
  </div>
  <Link className="siai-v3-button siai-v3-primary" href={'/siai/demand'+(!zh?'?lang=en':'')}>{zh?'提交尚未解决的需求':'Submit an unmet need'}</Link>
 </>;
}

function Value({rows,params,locale}:{rows:SiaiHomeRow[];params:SectionParams;locale:SeoLocale}) {
 const zh=locale==='zh', raw=one(params.billing);
 const billing = (['monthly','annual','free','trial','usage'] as const).find(v=>v===raw) ?? 'monthly';
 const task=TASK_FACETS.find(value=>value===one(params.task))??'all';
 const rawBudget=one(params.budget), budget=rawBudget&&/^\d+(\.\d{1,2})?$/.test(rawBudget)?Math.min(100000,Number(rawBudget)):null;
 const cycleText={monthly:zh?'月付':'Monthly',annual:zh?'年付':'Annual',free:zh?'持续免费':'Ongoing free',trial:zh?'一次性试用':'One-time trial',usage:zh?'按量计费':'Usage-based'};
 const matched=rows.filter(row=>taskMatches(row,task));
 const available=matched.flatMap(row=>numericPlans(row).filter(plan=>plan[1]===billing)
   .filter(plan=>budget===null||plan[3]<=Math.round(budget*100)*(billing==='annual'?12:1))
   .map(plan=>({row,plan})));
 const ordered=task==='all'?available:available.sort((a,b)=>a.plan[3]-b.plan[3]);
 const reference=matched.filter(row=>billing==='free'?Boolean(row.freeSource)&&/有免费方案|网页有免费|Claude Free|基础版免费|每月提供|持续免费/u.test(row.free):
    billing==='trial'?Boolean(row.freeSource)&&/一次性|限期试用|trial credits/i.test(row.free):
    billing==='usage'?Boolean(row.priceSource)&&/按量|按 Token|按.*用量/i.test(row.price):Boolean(row.priceSource))
   .filter(row=>!available.some(item=>item.row.id===row.id)).slice(0,20);
 const subscriptions=billing==='monthly'||billing==='annual';
 const separate=subscriptions&&(budget!==null||reference.length>0);
 return <>
  <form action="/siai/value" className="siai-v3-panel grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
   {!zh&&<input type="hidden" name="lang" value="en"/>}
   <label className="siai-v3-field">{zh?'任务类型':'Task'}<select name="task" defaultValue={task}>{TASK_FACETS.map(value=><option key={value} value={value}>{taskWords[locale].taskLabels[value]}</option>)}</select></label>
   <label className="siai-v3-field">{zh?'每月预算 · USD':'Monthly budget · USD'}<input name="budget" type="number" min="0" max="100000" step=".01" defaultValue={budget??''}/></label>
   <label className="siai-v3-field">{zh?'计费类型':'Billing type'}<select name="billing" defaultValue={billing}>{Object.entries(cycleText).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
   <button className="siai-v3-button siai-v3-primary">{zh?'筛选价格':'Filter plans'}</button>
  </form>
  <p className="siai-v3-note">{zh?'预算结果按已核验的 USD 订阅标价计算。区域、税费、折扣与完整权益见详情。':'Budget matches use documented USD subscription prices. See details for region, tax, discounts and plan limits.'}</p>
  <h2 className="text-xl font-bold">{cycleText[billing]}</h2>
  <div className="siai-v3-table-wrap"><table className="siai-v3-table">
   {tableHeaders(zh?['产品 / 计划','方案标价','免费额度或限制','地区与证据','操作']:['Product / plan','Price','Free quota or limits','Region and evidence','Actions'])}
   <tbody>
   {ordered.map(({row,plan})=><tr key={row.id+plan[1]}><td><Identity row={row} locale={locale}/><p>{plan[0]}</p></td>
    <td className="siai-v3-price whitespace-nowrap">{priceLabel(plan[2],plan[3],locale)}{billing==='annual'?(zh?'/年':'/yr'):(zh?'/月':'/mo')}</td><td>{profileValue(row,locale,'free')}</td>
    <td><SourceFact locale={locale} value={zh?'官方报价记录':'Documented list price'} source={row.priceSource}/><p className="siai-v3-muted">{row.checkedAt}</p></td><td>{links(row,locale)}</td></tr>)}
   {!separate&&reference.map(row=><tr key={row.id}><td><Identity row={row} locale={locale}/></td>
    <td><SourceFact locale={locale} value={profileValue(row,locale,'price')} source={row.priceSource}/></td><td>{profileValue(row,locale,'free')}</td>
    <td className="siai-v3-muted">{row.checkedAt??'—'}<br/>{zh?'资料参考':'Source reference'}</td><td>{links(row,locale)}</td></tr>)}
   {!ordered.length&&(separate||!reference.length)&&<tr><td colSpan={5}>{zh?'当前条件下没有可确认的方案。':'No documented plans match these filters.'}</td></tr>}
   </tbody>
  </table></div>
  {separate&&reference.length>0&&<details className="siai-v3-panel"><summary>{zh?'其他官方价格资料 · 单独核对周期、币种和预算':'Other pricing references · check cycle, currency and budget'}</summary>
   <ul className="mt-3 grid gap-3 md:grid-cols-2">{reference.map(row=><li key={row.id}><strong><Link href={directoryPath(row.id,locale)}>{row.name}</Link></strong><div><SourceFact locale={locale} value={profileValue(row,locale,'price')} source={row.priceSource}/></div></li>)}</ul>
  </details>}
  <PlanEstimate key={task} locale={locale} plans={matched.flatMap(row=>numericPlans(row).filter(plan=>plan[1]==='monthly').map(plan=>({id:row.id,name:plan[0],cents:plan[3]})))}/>
  <Link className="siai-v3-button" href={'/siai/cost-calculator'+(!zh?'?lang=en':'')}>{zh?'计算人数、周期与单次成本':'Calculate seat, term and usage costs'}</Link>
 </>;
}

function Discover({rows,locale}:{rows:SiaiHomeRow[];locale:SeoLocale}) {
 const zh=locale==='zh';
 const reviewed=rows.filter(row=>row.checkedAt&&row.recordStatus!=='source_preview').sort((a,b)=>(b.checkedAt??'').localeCompare(a.checkedAt??'')||a.id.localeCompare(b.id)).slice(0,12);
 return <>
  <p className="siai-v3-note">{zh?'正式发行和首次收录日期尚无已核验记录。下方按资料复核日期展示已有产品。':'Launch and first listing dates are pending verification. Products below are shown by documented review date.'}</p>
  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviewed.map(row=><article className="siai-v3-panel space-y-3" key={row.id}>
   <Identity row={row} locale={locale}/><p>{profileValue(row,locale,'strength')}</p>
   <SourceFact value={profileValue(row,locale,'price')} source={row.priceSource} locale={locale}/>
   <p className="siai-v3-muted">{zh?'资料已复核':'Source reviewed'} · <time dateTime={row.checkedAt!}>{row.checkedAt}</time></p>
   {links(row,locale)}
  </article>)}</div>
  <Link className="siai-v3-button" href="/siai/claim">{zh?'厂商认领或提交资料':'Submit or claim a product'}</Link>
 </>;
}

export async function RankingSection({section, params}: {section:Section; params:SectionParams}) {
 const locale=one(params.lang)==='en'?'en':'zh', zh=locale==='zh';
 const {rows,curated}=getSiaiCatalog();
 const label=directorySectionNames[section][zh?0:1];
 const tabs=['rising','tasks','value','choices','discover'].includes(section);
 const demands=section==='demand'?await getPublicDemands():[];
 return <DirectoryFrame locale={locale} title={label}>
  {tabs&&<RankingNavigation locale={locale} active={section}/>}
  {section==='rising'||section==='choices'?<Activity section={section} params={params} locale={locale} rows={rows}/>:
   section==='tasks'?<TaskFit rows={rows} params={params} locale={locale}/>:
   section==='value'?<Value rows={rows} params={params} locale={locale}/>:
   section==='discover'?<Discover rows={curated} locale={locale}/>:
   section==='demand'?<>
    <p className="siai-v3-note">{zh?'请描述任务、预算和地区。审核通过的需求才会公开。':'Describe your task, budget and region. Only reviewed requests are made public.'}</p>
    <DemandForm locale={locale}/>
    <h2 className="text-xl font-bold">{zh?'已审核需求与解决方案':'Reviewed needs and solutions'}</h2>
    {!demands.length&&<p className="siai-v3-panel">{zh?'暂无已公开的需求。提交后可在「我的提交」查看进度。':'No reviewed requests yet. You can follow your submissions under My requests.'}</p>}
    {demands.map(demand=><article className="siai-v3-panel space-y-2" key={demand.id}>
     <h3 className="font-bold">{demand.summary}</h3><p>{taskWords[locale].taskLabels[demand.task]} · {demand.region} · {demand.budget||'—'}</p>
     <p>{demand.response||(zh?'等待回应':'Awaiting a response')}</p>{demand.source&&<a target="_blank" rel="noreferrer" href={demand.source}>{zh?'方案来源':'Solution source'} ↗</a>}
     {demand.state==='resolved'&&<p className="siai-v3-note">{zh?'已标记解决':'Marked resolved'}</p>}
     {demand.state==='published'&&<DemandResponseForm id={demand.id} locale={locale}
      products={curated.filter(row=>row.kind==='company').map(({id,name})=>({id,name}))}/>}
    </article>)}
    <Link className="siai-v3-button" href="/siai/claim">{zh?'厂商提交资料':'Vendor submissions'}</Link>
   </>:section==='subscribe'?<SubscribeTools locale={locale}/>:<>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{rankingSections.map(([key,name,en,desc])=>
     <article className="siai-v3-panel" key={name}><h2 className="font-bold"><Link href={key?'/siai/'+key:'/siai'}>{zh?name:en}</Link></h2>{zh&&<p>{desc}</p>}</article>)}</div>
    <div className="siai-v3-panel space-y-3">
     <h2 className="text-xl font-bold">{zh?'统计口径与发布门槛':'Windows and publication thresholds'}</h2>
     <p>{zh?'两个站点分别统计。按 UTC 查看滚动 24 小时、7 天和 30 天。每类行为各自按匿名会话去重。搜索仅计明确选中的产品。相同数量并列，最多发布 100 项。':'Sites are measured separately. Rolling 24-hour, seven-day and 30-day windows use UTC. Each activity is deduplicated by anonymous session. Searches count explicit product selections. Ties share a rank, with at most 100 listed products.'}</p>
     <p>{zh?'每类行为每窗口至少 30 个会话，单产品至少 5 个会话才披露。人气增量比较等长前期，基期不足时留空。机器人、预取、重复事件与限频拒绝的行为不入榜。':'Each metric requires 30 sessions per window and five per product. Growth uses an equally long prior window. Low baselines, prefetch requests, bots, duplicate events and rate-limited actions are excluded from publication.'}</p>
     <p>{zh?'付费合作、公司估值和广告独立于自然排序。方案及能力按官方来源核验。完整资料可继续浏览。':'Commercial partnerships, funding and advertising are separate from natural rankings. Plan and capability records cite publisher sources. The catalog remains browsable.'}</p>
     <Link className="siai-v3-button" href="/siai">{zh?'回榜单并分享筛选条件':'Return to rankings and share filters'}</Link>
    </div>
   </>}
 </DirectoryFrame>;
}
