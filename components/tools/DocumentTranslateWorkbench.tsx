"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import {DOCUMENT_TRANSLATION_PRIVACY} from '@/lib/tools/product-copy';
import FileDropzone from './FileDropzone';
import ResultPanel from './ResultPanel';
import {prepareTranslationDocument,type TranslationDocument} from '@/lib/tools/shared/document-translation';
import {TRANSLATION_LANGUAGES} from '@/lib/tools/document-translation-contract';
import type {ToolResultFile} from '@/lib/tools/types';
import {createLocalTranslator,translateDocumentSegmentsLocal,detectTranslationSource,checkSegmentTranslation,type SegmentReport} from '@/lib/tools/autonomous/translation-local';
import {buildEditableDocx} from '@/lib/tools/shared/docx-builder';
const names={zh:'中文',en:'English',ja:'日本語',ko:'한국어',fr:'Français',de:'Deutsch',es:'Español',pt:'Português',ar:'العربية'};
const limitsCopy={zh:'PDF 试用上限 200 页。超长文档请先按章节拆分；旧版 DOC / PPT / XLS 自动提取文字翻译，导出译文文档。',en:'PDF preview limit: 200 pages. Split longer documents by chapter. Legacy DOC / PPT / XLS text is extracted and translated automatically.',ja:'PDF試用は200ページまで。長い文書は章ごとに分割してください。旧形式DOC・PPT・XLSは未対応です。',ko:'PDF 시험은 최대 200페이지입니다. 긴 문서는 장별로 나누세요. 구형 DOC / PPT / XLS는 지원하지 않습니다.',fr:'Limite PDF : 200 pages. Divisez les longs documents par chapitre. DOC / PPT / XLS anciens non pris en charge.',de:'PDF-Testlimit: 200 Seiten. Längere Dokumente kapitelweise teilen. Alte DOC- / PPT- / XLS-Formate werden nicht unterstützt.',es:'Límite PDF: 200 páginas. Divide documentos largos por capítulos. No admite DOC / PPT / XLS antiguos.',pt:'Limite PDF: 200 páginas. Divida documentos longos por capítulo. DOC / PPT / XLS antigos não são aceitos.',ar:'حد PDF التجريبي 200 صفحة. قسّم المستندات الطويلة حسب الفصول. صيغ DOC وPPT وXLS القديمة غير مدعومة.'};
const loginCopy={zh:['请先登录账户，再回到本页重试。文件仍保留在当前页面。','登录账户'],en:['Sign in, then retry here. Your file remains on this page.','Sign in'],ja:['ログインしてからこのページで再試行してください。ファイルはこのページに保持されます。','ログイン'],ko:['로그인 후 이 페이지에서 다시 시도하세요. 파일은 이 페이지에 유지됩니다.','로그인'],fr:['Connectez-vous puis réessayez ici. Votre fichier reste sur cette page.','Se connecter'],de:['Anmelden und hier erneut versuchen. Die Datei bleibt auf dieser Seite.','Anmelden'],es:['Inicia sesión y reintenta aquí. El archivo permanece en esta página.','Iniciar sesión'],pt:['Entre e tente novamente aqui. O arquivo permanece nesta página.','Entrar'],ar:['سجّل الدخول ثم أعد المحاولة هنا. يبقى الملف في هذه الصفحة.','تسجيل الدخول']};
const glossaryLabel={zh:'术语表（每行：原词 = 译词，最多 30 条）',en:'Glossary (source = target per line, up to 30)',ja:'用語集（原語 = 訳語、1行1組、最大30）',ko:'용어집 (원문 = 번역, 한 줄에 하나, 최대 30개)',fr:'Glossaire (source = cible par ligne, 30 maximum)',de:'Glossar (Quelle = Ziel pro Zeile, maximal 30)',es:'Glosario (origen = destino por línea, máximo 30)',pt:'Glossário (origem = destino por linha, até 30)',ar:'المصطلحات (المصدر = الترجمة في كل سطر، حتى 30)'};
const C={
 zh:['源语言','自动检测','目标语言','原版式译文 PDF（免费预览）','原文＋译文对照 PDF','开始翻译','停止','已完成','已停止。未完成的文件不会作为成功结果导出。','处理未完成。请检查文件或稍后重试；不会自动扣费。','正在读取文档…','正在生成译文…','扫描件请先做 OCR；旋转文字或译文无法放入原区域时会停止，避免静默截断。'],
 en:['Source','Detect automatically','Target','Translated PDF layout (free preview)','Original + translation PDF','Translate','Stop','Complete','Stopped. Incomplete files are never exported as successful results.','Processing incomplete. Check the file or try later. No automatic paid retries.','Reading document…','Building and checking file…','Scans need OCR first. Rotated text or translations that do not fit stop processing rather than silently clipping.'],
 ja:['原文の言語','自動検出','翻訳先','元のレイアウトの翻訳PDF（無料プレビュー）','原文＋訳文PDF','翻訳開始','停止','完了','停止しました。未完了のファイルは出力しません。','処理未完了。ファイルを確認するか再試行してください。有料の自動再試行はありません。','文書を読込中…','ファイルを生成・検証中…','スキャンは先にOCRが必要です。回転文字や領域に収まらない訳文では停止します。'],
 ko:['원문 언어','자동 감지','대상 언어','원본 배치 번역 PDF (무료 미리보기)','원문 + 번역 PDF','번역 시작','중지','완료','중지했습니다. 미완성 파일은 내보내지 않습니다.','완료하지 못했습니다. 파일을 확인하거나 나중에 다시 시도하세요. 자동 유료 재시도는 없습니다.','문서 읽는 중…','파일 생성 및 검증 중…','스캔은 먼저 OCR이 필요합니다. 회전된 텍스트나 영역에 맞지 않는 번역은 중지됩니다.'],
 fr:['Langue source','Détection automatique','Langue cible','PDF traduit avec mise en page (aperçu gratuit)','PDF original + traduction','Traduire','Arrêter','Terminé','Arrêté. Les fichiers incomplets ne sont pas exportés.','Traitement incomplet. Vérifiez le fichier ou réessayez. Aucune relance payante automatique.','Lecture du document…','Création et vérification…','Les scans nécessitent un OCR. Le texte tourné ou trop long arrête le traitement.'],
 de:['Ausgangssprache','Automatisch erkennen','Zielsprache','PDF mit übersetztem Layout (kostenlose Vorschau)','Original + Übersetzung als PDF','Übersetzen','Stoppen','Fertig','Gestoppt. Unvollständige Dateien werden nicht exportiert.','Nicht abgeschlossen. Datei prüfen oder später versuchen. Keine automatischen kostenpflichtigen Wiederholungen.','Dokument wird gelesen…','Datei wird erstellt und geprüft…','Scans erfordern OCR. Gedrehter oder nicht passender Text stoppt die Verarbeitung.'],
 es:['Idioma original','Detectar automáticamente','Idioma destino','PDF traducido con formato (vista previa gratis)','PDF original + traducción','Traducir','Detener','Completado','Detenido. No se exportan archivos incompletos.','Proceso incompleto. Revise el archivo o reintente. Sin reintentos de pago automáticos.','Leyendo documento…','Creando y verificando…','Los escaneos necesitan OCR. El texto girado o que no cabe detiene el proceso.'],
 pt:['Idioma de origem','Detectar automaticamente','Idioma de destino','PDF traduzido com layout (prévia grátis)','PDF original + tradução','Traduzir','Parar','Concluído','Interrompido. Arquivos incompletos não são exportados.','Processo incompleto. Verifique o arquivo ou tente depois. Sem novas tentativas pagas automáticas.','Lendo documento…','Criando e verificando…','Digitalizações precisam de OCR. Texto girado ou que não cabe interrompe o processo.'],
 ar:['لغة المصدر','اكتشاف تلقائي','اللغة الهدف','PDF مترجم مع التخطيط (معاينة مجانية)','PDF الأصل والترجمة','ترجمة','إيقاف','اكتمل','تم الإيقاف. لا يتم تصدير الملفات غير المكتملة.','لم تكتمل المعالجة. تحقق من الملف أو أعد المحاولة لاحقًا. لا توجد إعادة محاولة مدفوعة تلقائية.','جارٍ قراءة المستند…','جارٍ إنشاء الملف والتحقق…','تحتاج النسخ الممسوحة إلى OCR أولًا. تتوقف المعالجة عند وجود نص مدوّر أو ترجمة لا تتسع.'],
};

const quotaCopy={zh:'免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具 10 次；超出后开通工具包更划算（7 天 ¥29 / 30 天 ¥99，全场工具通用）。语言包首次下载后缓存在本机，下次直接使用。',en:'Free quota: 1 free use per tool per account/IP; admins get 10/day per tool. Beyond that a ToolPass is better value. Language packs are cached on this device after first download.',ja:'無料枠：各ツール1回まで（管理者は1日10回）。言語パックは初回ダウンロード後にキャッシュされます。',ko:'무료 할당량: 도구당 1회(관리자 하루 10회). 언어 팩은 처음 다운로드 후 캐시됩니다.',fr:'Quota gratuit : 1 utilisation par outil (admin : 10/jour). Les packs de langue sont mis en cache.',de:'Kostenlos: 1 Nutzung pro Tool (Admin: 10/Tag). Sprachpakete werden zwischengespeichert.',es:'Cuota gratuita: 1 uso por herramienta (admin: 10/día). Los paquetes de idioma se guardan en caché.',pt:'Cota gratuita: 1 uso por ferramenta (admin: 10/dia). Pacotes de idioma ficam em cache.',ar:'الحصة المجانية: استخدام واحد لكل أداة (المسؤول: 10 يوميًا). تُحفظ حزم اللغة مؤقتًا.'};
const uiCopy={zh:{preview:'译文预览（逐段对照，可修改后导出）',copy:'复制全部译文',copied:'已复制',txt:'导出译文 TXT',docx:'导出译文 Word',bilingual:'导出对照 TXT',original:'导出原格式译文',complete:'完整性校验通过',failed:'以下段落未通过校验，未导出原文冒充译文',retry:'仅重试失败段落',detected:'检测到原文语言',switched:'与目标语言相同，已自动切换目标语言',same:'原文与目标语言相同，请更换目标语言',pack:'语言包下载中',eta:'预计剩余'},en:{preview:'Translation preview (side by side, editable)',copy:'Copy translation',copied:'Copied',txt:'Export TXT',docx:'Export Word',bilingual:'Export bilingual TXT',original:'Export original format',complete:'Completeness check passed',failed:'These sections failed checks; source text is never exported as translation',retry:'Retry failed sections',detected:'Detected source language',switched:'same as target, target switched automatically',same:'Source and target are the same language',pack:'Downloading language pack',eta:'ETA'},ja:{preview:'訳文プレビュー',copy:'訳文をコピー',copied:'コピー済み',txt:'TXT出力',docx:'Word出力',bilingual:'対照TXT',original:'元形式で出力',complete:'完全性チェック合格',failed:'未合格の段落',retry:'失敗段落を再試行',detected:'検出言語',switched:'翻訳先を自動切替',same:'同一言語です',pack:'言語パック取得中',eta:'残り'},ko:{preview:'번역 미리보기',copy:'번역 복사',copied:'복사됨',txt:'TXT 내보내기',docx:'Word 내보내기',bilingual:'대조 TXT',original:'원본 형식',complete:'완전성 검사 통과',failed:'검사 실패 구간',retry:'실패 구간 재시도',detected:'감지된 언어',switched:'대상 언어 자동 전환',same:'같은 언어입니다',pack:'언어 팩 다운로드',eta:'예상'},fr:{preview:'Aperçu',copy:'Copier',copied:'Copié',txt:'Exporter TXT',docx:'Exporter Word',bilingual:'TXT bilingue',original:'Format original',complete:'Contrôle OK',failed:'Sections en échec',retry:'Réessayer',detected:'Langue détectée',switched:'cible ajustée',same:'Même langue',pack:'Téléchargement',eta:'restant'},de:{preview:'Vorschau',copy:'Kopieren',copied:'Kopiert',txt:'TXT exportieren',docx:'Word exportieren',bilingual:'Zweisprachig TXT',original:'Originalformat',complete:'Prüfung bestanden',failed:'Fehlgeschlagene Abschnitte',retry:'Erneut versuchen',detected:'Erkannte Sprache',switched:'Ziel angepasst',same:'Gleiche Sprache',pack:'Sprachpaket lädt',eta:'ETA'},es:{preview:'Vista previa',copy:'Copiar',copied:'Copiado',txt:'Exportar TXT',docx:'Exportar Word',bilingual:'TXT bilingüe',original:'Formato original',complete:'Verificación OK',failed:'Secciones fallidas',retry:'Reintentar',detected:'Idioma detectado',switched:'destino ajustado',same:'Mismo idioma',pack:'Descargando paquete',eta:'restante'},pt:{preview:'Pré-visualização',copy:'Copiar',copied:'Copiado',txt:'Exportar TXT',docx:'Exportar Word',bilingual:'TXT bilíngue',original:'Formato original',complete:'Verificação OK',failed:'Seções com falha',retry:'Tentar de novo',detected:'Idioma detectado',switched:'destino ajustado',same:'Mesmo idioma',pack:'Baixando pacote',eta:'restante'},ar:{preview:'معاينة الترجمة',copy:'نسخ الترجمة',copied:'تم النسخ',txt:'تصدير TXT',docx:'تصدير Word',bilingual:'TXT ثنائي',original:'الصيغة الأصلية',complete:'اكتمل التحقق',failed:'أقسام فاشلة',retry:'إعادة المحاولة',detected:'اللغة المكتشفة',switched:'تم تبديل الهدف',same:'نفس اللغة',pack:'تنزيل الحزمة',eta:'المتبقي'}};

export default function DocumentTranslateWorkbench(){
 const {lang}=useLingxiLang(),t=C[lang],u=uiCopy[lang];
 const [files,setFiles]=useState<File[]>([]),[source,setSource]=useState('auto'),[target,setTarget]=useState<string>(lang),[layout,setLayout]=useState<'layout'|'bilingual'>('bilingual');
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[results,setResults]=useState<ToolResultFile[]>([]);
 const [glossaryText,setGlossaryText]=useState(''),[needsLogin,setNeedsLogin]=useState(false);
 const [segments,setSegments]=useState<Array<{id:string;text:string}>>([]);
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const [reports,setReports]=useState<Record<string,SegmentReport>>({});
 const [progress,setProgress]=useState(0),[copied,setCopied]=useState(false);
 const docRef=useRef<TranslationDocument|undefined>(undefined);
 const active=useRef<AbortController|null>(null);
 const startedAt=useRef(0);
 useEffect(()=>()=>{active.current?.abort();docRef.current?.dispose()},[]);
 function clearOutput(){setResults([]);setStatus('');setError('');setNeedsLogin(false);setSegments([]);setDrafts({});setReports({});setProgress(0)}
 const failedIds=segments.filter(seg=>reports[seg.id]?.status==='failed').map(seg=>seg.id);
 const allDone=segments.length>0&&segments.every(seg=>drafts[seg.id]?.trim()&&!checkSegmentTranslation(seg.text,drafts[seg.id],target).length);
 function parseGlossary(){
  const glossary=glossaryText.split(/\r?\n/).filter(line=>line.trim()).map(line=>{const i=line.indexOf('=');if(i<1)throw Error('GLOSSARY_INVALID');return {source:line.slice(0,i).trim(),target:line.slice(i+1).trim()}});
  if(glossary.length>30||glossary.some(row=>!row.source||!row.target||row.source.length>120||row.target.length>120))throw Error('GLOSSARY_INVALID');
  return glossary;
 }
 async function run(onlyIds?:string[]){
  if(active.current||!files[0])return;const controller=new AbortController();active.current=controller;setBusy(true);setError('');setNeedsLogin(false);startedAt.current=Date.now();
  let translator:Awaited<ReturnType<typeof createLocalTranslator>>|undefined;
  try{
   const glossary=parseGlossary();
   let document=docRef.current;
   if(!document||!onlyIds){document?.dispose();setStatus(t[10]);document=await prepareTranslationDocument(files[0],controller.signal);docRef.current=document;setSegments(document.segments);setDrafts({});setReports({})}
   if(!document.segments.length)throw Error('NO_TEXT');
   const sample=document.segments.slice(0,12).map(x=>x.text).join(' ');
   let effectiveTarget=target;
   if(source==='auto'){
    const detected=await detectTranslationSource(sample,controller.signal).catch(()=>null);
    if(detected){
     setStatus(`${u.detected}: ${names[detected as keyof typeof names]||detected}`);
     if(detected===effectiveTarget){effectiveTarget=detected==='zh'?'en':'zh';setTarget(effectiveTarget);setStatus(`${u.detected}: ${names[detected as keyof typeof names]||detected}，${u.switched} → ${names[effectiveTarget as keyof typeof names]}`)}
    }
   }else if(source===effectiveTarget)throw Error('LOCAL_SAME_LANGUAGE:'+source);
   const todo=onlyIds?document.segments.filter(seg=>onlyIds.includes(seg.id)):document.segments;
   setStatus(lang==='zh'?`已读取 ${document.segments.length} 段文字，正在准备翻译…`:`Read ${document.segments.length} sections. Preparing…`);
   translator=await createLocalTranslator(source,effectiveTarget,sample,{signal:controller.signal,onProgress:message=>{
     const match=message.match(/(\d+)%/);if(match){const pct=Number(match[1]);setProgress(pct);const elapsed=(Date.now()-startedAt.current)/1000;const eta=pct>2?Math.round(elapsed*(100-pct)/pct):0;setStatus(`${u.pack} ${pct}%${eta?` · ${u.eta} ${eta}s`:''}`)}
     else setStatus(message);
   }});
   const translated=await translateDocumentSegmentsLocal(translator,todo,glossary,{signal:controller.signal,target:effectiveTarget,
    onProgress:(done,total)=>{setProgress(Math.round(done/total*100));setStatus(`${done} / ${total}`)},
    onSegment:report=>setReports(prev=>({...prev,[report.id]:report}))});
   setDrafts(prev=>{const next={...prev};translated.forEach((value,id)=>{next[id]=value});return next});
   setStatus(`${t[7]} · ${u.complete} ${document.segments.length}/${document.segments.length}`);setProgress(100);
  }catch(cause){
   const partial=(cause as any)?.partial as Map<string,string>|undefined;
   if(partial)setDrafts(prev=>{const next={...prev};partial.forEach((value,id)=>{next[id]=value});return next});
   setStatus('');
   const message=cause instanceof Error?cause.message:'';
   const auth=message==='AUTH_REQUIRED';setNeedsLogin(auth);
   setError(auth?loginCopy[lang][0]
    :message.startsWith('TRANSLATION_SEGMENTS_FAILED')?`${u.failed}: ${message.split(':')[1]}`
    :message.startsWith('LOCAL_SAME_LANGUAGE')?u.same
    :message==='LOCAL_SOURCE_LANGUAGE_REQUIRED'?(lang==='zh'?'无法自动检测原文语言，请手动选择源语言后重试。':'Could not detect the source language. Choose it manually and retry.')
    :controller.signal.aborted?t[8]
    :message==='LOCAL_TRANSLATION_TIMEOUT'?(lang==='zh'?'等待过久已停止，请重试；语言包下载后会缓存。':'Timed out. Retry; the language pack is cached after download.')
    :message.startsWith('LOCAL_')?(lang==='zh'?'本设备尚不能完成所选语言的本地翻译，原文件未修改，也不会转用收费服务。':'This device cannot complete the selected local language. Your original is unchanged.')
    :/^PDF_(LAYOUT|ROTATED|SCAN)/.test(message)?t[12]:t[9]);
  }finally{translator?.destroy?.();active.current=null;setBusy(false)}
 }
 async function exportOriginal(){
  const document=docRef.current;if(!document||!allDone)return;
  setBusy(true);setError('');
  try{
   const values=new Map(Object.entries(drafts));
   const blob=await document.finish(values,layout,new AbortController().signal);
   const ext=files[0].name.split('.').pop()?.toLowerCase();
   const name=['doc','ppt','xls'].includes(ext||'')?`${target}-${files[0].name.replace(/\.[^.]+$/,'')}.txt`:`${target}-${files[0].name}`;
   setResults([{name,blob,mime:blob.type,size:blob.size}]);setStatus(t[7]);
  }catch{setError(t[9])}finally{setBusy(false)}
 }
 function exportText(bilingual:boolean){
  const body=segments.map(seg=>bilingual?`${seg.text}\n${drafts[seg.id]||''}`:drafts[seg.id]||'').join('\n\n');
  const blob=new Blob([body],{type:'text/plain;charset=utf-8'});
  setResults([{name:`${target}-${files[0].name.replace(/\.[^.]+$/,'')}${bilingual?'-bilingual':''}.txt`,blob,mime:blob.type,size:blob.size}]);
 }
 async function exportDocx(){
  const file=await buildEditableDocx([segments.map(seg=>drafts[seg.id]||'').join('\n\n')],`${target}-${files[0].name.replace(/\.[^.]+$/,'')}.docx`);
  setResults([file]);
 }
 const isPdf=files[0]?.name.toLowerCase().endsWith('.pdf');
 return <div className="space-y-4" dir={lang==='ar'?'rtl':'ltr'}>
  <FileDropzone accept=".pdf,.docx,.pptx,.xlsx,.odt,.epub,.txt,.md,.srt,.vtt,.doc,.ppt,.xls" normalizeDocuments={false} files={files} disabled={busy} maxSizeMB={40} onChange={next=>{setFiles(next);docRef.current?.dispose();docRef.current=undefined;clearOutput()}}/>
  <p className="text-xs text-[var(--lx-muted)]">PDF · DOCX · PPTX · XLSX · ODT · EPUB · TXT · MD · SRT · VTT · DOC · PPT · XLS</p>
  <p className="text-xs text-[var(--lx-muted)]">{limitsCopy[lang]} <Link href="/tools/split-pdf" className="underline">PDF →</Link></p>
  <p className="rounded-lg border p-3 text-sm">{quotaCopy[lang]} <Link href="/tools/pass" className="underline">ToolPass →</Link></p>
  <div className="grid gap-3 sm:grid-cols-2"><label>{t[0]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={source} onChange={e=>{setSource(e.target.value);clearOutput()}}><option value="auto">{t[1]}</option>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label><label>{t[2]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);clearOutput()}}>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label></div>
  {isPdf&&<select aria-label="PDF" className="w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={layout} onChange={e=>{setLayout(e.target.value as typeof layout);setResults([])}}><option value="bilingual">{t[4]}</option><option value="layout">{t[3]}</option></select>}
  <p className="text-sm text-[var(--lx-muted)]">{DOCUMENT_TRANSLATION_PRIVACY[lang]}</p>
  {isPdf&&<p className="text-xs text-[var(--lx-muted)]">{layout==='bilingual'&&lang==='zh'?'扫描件请先识别文字。译文放不下时会自动排到独立的译文页。':layout==='bilingual'&&lang==='en'?'Run OCR on scans first. Text that does not fit flows onto separate translation pages.':t[12]}{" "}<Link className="underline" href="/tools/pdf-ocr">OCR →</Link></p>}
  <details className="text-sm"><summary className="cursor-pointer">{lang==="zh"?"自定义术语（可选，全篇强制）":"Custom terms (optional, enforced)"}</summary><label className="mt-2 block">{glossaryLabel[lang]}<textarea disabled={busy} value={glossaryText} maxLength={7260} onChange={e=>{setGlossaryText(e.target.value);clearOutput()}} rows={3} className="mt-2 w-full rounded-lg border bg-[var(--lx-panel)] p-2"/></label></details>
  <div className="flex flex-wrap gap-3"><button disabled={busy||!files.length} onClick={()=>void run()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{t[5]}</button>{busy&&<button onClick={()=>active.current?.abort()} className="rounded-xl border px-4 py-2">{t[6]}</button>}{failedIds.length>0&&!busy&&<button onClick={()=>void run(failedIds)} className="rounded-xl border px-4 py-2">{u.retry} ({failedIds.length})</button>}</div>
  {busy&&<div className="h-2 overflow-hidden rounded bg-[var(--lx-panel)]" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-[var(--lx-ink)] transition-all" style={{width:`${progress}%`}}/></div>}
  {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}{needsLogin&&<Link href="/account" target="_blank" rel="noreferrer" className="inline-block underline">{loginCopy[lang][1]} ↗</Link>}
  {segments.length>0&&<section className="space-y-3">
   <h3 className="font-semibold">{u.preview} · {segments.filter(seg=>drafts[seg.id]).length}/{segments.length}</h3>
   <div className="max-h-[32rem] space-y-3 overflow-auto">
    {segments.map((seg,index)=>{const report=reports[seg.id];const issues=drafts[seg.id]?checkSegmentTranslation(seg.text,drafts[seg.id],target):[];return <div key={seg.id} className={`grid gap-2 rounded-lg border p-3 sm:grid-cols-2 ${report?.status==='failed'||issues.length?'border-red-400':''}`}>
     <p className="whitespace-pre-wrap text-sm text-[var(--lx-muted)]"><span className="mr-2 font-mono text-xs">#{index+1} {seg.id}</span>{seg.text}</p>
     <div><textarea aria-label={`translation-${index+1}`} className="w-full rounded border bg-[var(--lx-panel)] p-2 text-sm" rows={Math.min(6,Math.max(2,Math.ceil((drafts[seg.id]?.length||20)/40)))} value={drafts[seg.id]||''} placeholder={report?.status==='failed'?`${u.failed}${report.issues.length?': '+report.issues.join(', '):''}`:'…'} onChange={e=>setDrafts(prev=>({...prev,[seg.id]:e.target.value}))}/>
     {(report?.status==='failed'||issues.length>0)&&<p className="text-xs text-red-500">{[...(report?.issues||[]),...issues].join(', ')}</p>}</div>
    </div>})}
   </div>
   <div className="flex flex-wrap gap-2">
    <button disabled={!allDone} onClick={()=>{void navigator.clipboard.writeText(segments.map(seg=>drafts[seg.id]).join('\n\n'));setCopied(true)}} className="rounded-lg border px-3 py-2 disabled:opacity-40">{copied?u.copied:u.copy}</button>
    <button disabled={!allDone||busy} onClick={()=>void exportOriginal()} className="rounded-lg border px-3 py-2 disabled:opacity-40">{u.original}</button>
    <button disabled={!allDone} onClick={()=>exportText(false)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{u.txt}</button>
    <button disabled={!allDone} onClick={()=>exportText(true)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{u.bilingual}</button>
    <button disabled={!allDone} onClick={()=>void exportDocx()} className="rounded-lg border px-3 py-2 disabled:opacity-40">{u.docx}</button>
   </div>
   {!allDone&&segments.some(seg=>drafts[seg.id])&&<p className="text-xs text-[var(--lx-muted)]">{u.failed}</p>}
  </section>}
  {results.length>0&&<ResultPanel sourceSlug="document-translate" files={results} messageZh="翻译文件已生成并通过完整性校验，请核对排版。" messageEn="Translation generated and completeness-checked. Review the layout."/>}
 </div>;
}
