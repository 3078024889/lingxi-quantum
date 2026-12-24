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
import {createLocalTranslator,translateDocumentSegmentsLocal} from '@/lib/tools/autonomous/translation-local';
const names={zh:'中文',en:'English',ja:'日本語',ko:'한국어',fr:'Français',de:'Deutsch',es:'Español',pt:'Português',ar:'العربية'};
const limitsCopy={zh:'一次最多翻译 200 页。超长文档请先按章节拆分；暂不支持旧版 DOC / PPT / XLS。',en:'Up to 200 pages per document. Split longer documents by chapter. Legacy DOC / PPT / XLS are not supported.',ja:'1回に翻訳できるのは200ページまで。長い文書は章ごとに分割してください。旧形式DOC・PPT・XLSは未対応です。',ko:'한 번에 최대 200페이지까지 번역할 수 있습니다. 긴 문서는 장별로 나누세요. 구형 DOC / PPT / XLS는 지원하지 않습니다.',fr:'Limite PDF : 200 pages. Divisez les longs documents par chapitre. DOC / PPT / XLS anciens non pris en charge.',de:'PDF-Testlimit: 200 Seiten. Längere Dokumente kapitelweise teilen. Alte DOC- / PPT- / XLS-Formate werden nicht unterstützt.',es:'Límite PDF: 200 páginas. Divide documentos largos por capítulos. No admite DOC / PPT / XLS antiguos.',pt:'Limite PDF: 200 páginas. Divida documentos longos por capítulo. DOC / PPT / XLS antigos não são aceitos.',ar:'حد PDF التجريبي 200 صفحة. قسّم المستندات الطويلة حسب الفصول. صيغ DOC وPPT وXLS القديمة غير مدعومة.'};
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
export default function DocumentTranslateWorkbench(){
 const {lang}=useLingxiLang(),t=C[lang];
 const [files,setFiles]=useState<File[]>([]),[source,setSource]=useState('auto'),[target,setTarget]=useState<string>(lang==='en'?'zh':'en'),[layout,setLayout]=useState<'layout'|'bilingual'>('bilingual');
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[results,setResults]=useState<ToolResultFile[]>([]);
 const [glossaryText,setGlossaryText]=useState('');
 const [needsLogin,setNeedsLogin]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 function clearOutput(){setResults([]);setStatus('');setError('');setNeedsLogin(false)}
 async function run(){
  if(active.current||!files[0])return;const controller=new AbortController();active.current=controller;setBusy(true);setError('');setNeedsLogin(false);setResults([]);setStatus(t[10]);let document:TranslationDocument|undefined;let translator:Awaited<ReturnType<typeof createLocalTranslator>>|undefined;
  try{
   const glossary=glossaryText.split(/\r?\n/).filter(line=>line.trim()).map(line=>{const i=line.indexOf('=');if(i<1)throw Error('GLOSSARY_INVALID');return {source:line.slice(0,i).trim(),target:line.slice(i+1).trim()}});
   if(glossary.length>30||glossary.some(row=>!row.source||!row.target||row.source.length>120||row.target.length>120))throw Error('GLOSSARY_INVALID');
   document=await prepareTranslationDocument(files[0],controller.signal);if(!document.segments.length)throw Error('NO_TEXT');
   setStatus(lang==='zh'?`已读取 ${document.segments.length} 段文字，正在准备翻译…`:`Read ${document.segments.length} text sections. Preparing translation…`);
   translator=await createLocalTranslator(source,target,document.segments.slice(0,12).map(x=>x.text).join(' '),{signal:controller.signal,onProgress:setStatus});
   const translated=await translateDocumentSegmentsLocal(translator,document.segments,glossary,{signal:controller.signal,onProgress:(done,total)=>setStatus(`${done} / ${total}`)});
   setStatus(t[11]);const blob=await document.finish(translated,layout,controller.signal);if(controller.signal.aborted)throw Error('CANCELLED');
   setResults([{name:`${target}-${files[0].name}`,blob,mime:blob.type,size:blob.size}]);setStatus(t[7]);
  }catch(cause){setStatus('');const auth=cause instanceof Error&&cause.message==='AUTH_REQUIRED';setNeedsLogin(auth);setError(auth?loginCopy[lang][0]:cause instanceof Error&&cause.message==='TRANSLATION_RATE_LIMITED'&&lang==='zh'?'翻译请求较多，请稍后重试。原文件未被修改。':controller.signal.aborted?t[8]:cause instanceof Error&&cause.message==='LOCAL_TRANSLATION_TIMEOUT'?(lang==='zh'?'本次准备或翻译等待过久，已停止。请点开始翻译重试；若仍无进展，请重新打开页面。原文件未修改。':'Translation took too long and was stopped. Start again; if it remains stalled, reopen this page. Your original is unchanged.'):cause instanceof Error&&cause.message.startsWith('LOCAL_')?(lang==='zh'?'请明确选择原文语言并重试。本设备尚不能完成所选语言或术语的本地翻译，原文件未修改，也不会转用收费服务。':'Choose a source language and retry. This device cannot complete the selected local language or glossary. Your original is unchanged; no paid service will be used.'):cause instanceof Error&&/^PDF_(LAYOUT|ROTATED|SCAN)/.test(cause.message)?t[12]:t[9])}finally{translator?.destroy?.();document?.dispose();active.current=null;setBusy(false)}
 }
 return <div className="space-y-4" dir={lang==='ar'?'rtl':'ltr'}>
  <FileDropzone accept=".pdf,.docx,.pptx,.xlsx,.odt,.epub,.txt,.md,.srt,.vtt" normalizeDocuments={false} files={files} disabled={busy} maxSizeMB={40} onChange={next=>{setFiles(next);setResults([]);setError('');setStatus('')}}/>
  <p className="text-xs text-[var(--lx-muted)]">PDF · DOCX · PPTX · XLSX · ODT · EPUB · TXT · MD · SRT · VTT</p>
  <p className="text-xs text-[var(--lx-muted)]">{limitsCopy[lang]} <Link href="/tools/split-pdf" className="underline">PDF →</Link></p>
  <div className="grid gap-3 sm:grid-cols-2"><label>{t[0]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={source} onChange={e=>{setSource(e.target.value);clearOutput()}}><option value="auto">{t[1]}</option>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label><label>{t[2]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);clearOutput()}}>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label></div>
  {files[0]?.name.toLowerCase().endsWith('.pdf')&&<select aria-label="PDF" className="w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={layout} onChange={e=>{setLayout(e.target.value as typeof layout);clearOutput()}}><option value="bilingual">{t[4]}</option><option value="layout">{t[3]}</option></select>}
  <p className="text-sm text-[var(--lx-muted)]">{DOCUMENT_TRANSLATION_PRIVACY[lang]}</p>
  {files[0]?.name.toLowerCase().endsWith('.pdf')&&<p className="text-xs text-[var(--lx-muted)]">
   {layout==='bilingual'&&lang==='zh'?'扫描件请先识别文字。译文放不下时会自动排到独立的译文页。':layout==='bilingual'&&lang==='en'?'Run OCR on scans first. Text that does not fit the original layout flows onto separate translation pages.':t[12]}{" "}
   <Link className="underline" href="/tools/pdf-ocr">OCR →</Link>
  </p>}
  <details className="text-sm"><summary className="cursor-pointer">{lang==="zh"?"自定义术语（可选）":"Custom terms (optional)"}</summary><label className="mt-2 block">{glossaryLabel[lang]}<textarea disabled={busy} value={glossaryText} maxLength={7260} onChange={e=>{setGlossaryText(e.target.value);clearOutput()}} rows={3} className="mt-2 w-full rounded-lg border bg-[var(--lx-panel)] p-2"/></label></details>
  <button disabled={busy||!files.length} onClick={()=>void run()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{t[5]}</button>{busy&&<button onClick={()=>active.current?.abort()} className="mx-3 rounded-xl border px-4 py-2">{t[6]}</button>}
  {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}{needsLogin&&<Link href="/account" target="_blank" rel="noreferrer" className="inline-block underline">{loginCopy[lang][1]} ↗</Link>}{results.length>0&&<ResultPanel sourceSlug="document-translate" files={results} messageZh="翻译文件已生成，请核对内容与排版。" messageEn="Translation generated. Review the text and layout."/>}
 </div>;
}
