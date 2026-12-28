"use client";
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import {DOCUMENT_TRANSLATION_PRIVACY} from '@/lib/tools/product-copy';
import FileDropzone from './FileDropzone';
import ResultPanel from './ResultPanel';
import {prepareTranslationDocument,type PdfTranslationLayout,type TranslationDocument} from '@/lib/tools/shared/document-translation';
import {TRANSLATION_LANGUAGES} from '@/lib/tools/document-translation-contract';
import {downloadBlob} from "@/lib/tools/shared/download";
import type {ToolResultFile} from '@/lib/tools/types';
import {createLocalTranslator,translateDocumentSegmentsLocal} from '@/lib/tools/autonomous/translation-local';
const names={zh:'中文',en:'English',ja:'日本語',ko:'한국어',fr:'Français',de:'Deutsch',es:'Español',pt:'Português',ar:'العربية'};
const ocrReview:Record<string,(page:number)=>string>={
 zh:page=>`［原文第 ${page} 页有图片文字无法可靠识别，请核对原件。］`,
 en:page=>`[Check source page ${page}. Some image text could not be read reliably.]`,
 ja:page=>`［原文の ${page} ページに正確に認識できなかった画像内の文字があります。原本を確認してください。］`,
 ko:page=>`[원본 ${page}쪽의 이미지에서 일부 글자를 정확히 읽지 못했습니다. 원본을 확인하세요.]`,
 fr:page=>`[Vérifiez la page ${page} de l’original. Une partie du texte de l’image est illisible.]`,
 de:page=>`[Bitte Originalseite ${page} prüfen. Ein Teil des Bildtexts war nicht zuverlässig lesbar.]`,
 es:page=>`[Revisa la página ${page} del original. Parte del texto de la imagen no se pudo leer con fiabilidad.]`,
 pt:page=>`[Confira a página ${page} do original. Parte do texto da imagem não pôde ser lida com confiança.]`,
 ar:page=>`[راجع الصفحة ${page} من الأصل. تعذرت قراءة بعض النصوص في الصورة بشكل موثوق.]`,
};
const translationReview={
 zh:['此段翻译待核对，已保留原文。',(n:number)=>`有 ${n} 个文字片段未能可靠翻译，已保留并标注原文。`],
 en:['Translation needs review. The source text is retained.',(n:number)=>`${n} text sections could not be translated reliably. Their source text is marked and retained.`],
 ja:['翻訳の確認が必要です。原文を保持しています。',(n:number)=>`${n} か所は翻訳を確認できなかったため、原文を残して印を付けました。`],
 ko:['번역 확인이 필요합니다. 원문을 보존했습니다.',(n:number)=>`번역을 확인할 수 없는 ${n}개 구간은 원문을 보존하고 표시했습니다.`],
 fr:['Traduction à vérifier. Le texte source est conservé.',(n:number)=>`La traduction de ${n} passages n’a pas pu être vérifiée. Le texte source est signalé et conservé.`],
 de:['Übersetzung prüfen. Der Originaltext ist erhalten.',(n:number)=>`${n} Textabschnitte konnten nicht zuverlässig übersetzt werden. Der Originaltext ist markiert und erhalten.`],
 es:['Revisa la traducción. Se conserva el texto original.',(n:number)=>`No se pudieron traducir con fiabilidad ${n} fragmentos. El texto original está marcado y se conserva.`],
 pt:['Revise a tradução. O texto original foi mantido.',(n:number)=>`Não foi possível traduzir ${n} trechos com segurança. O texto original foi marcado e mantido.`],
 ar:['تحتاج الترجمة إلى مراجعة. تم الاحتفاظ بالنص الأصلي.',(n:number)=>`تعذرت ترجمة ${n} مقاطع بشكل موثوق. تم تمييز النص الأصلي والاحتفاظ به.`],
} as const;
const flowLabel={zh:'仅译文 PDF（按原页顺序重排）',en:'Translation only PDF (readable layout)',ja:'訳文のみのPDF（読みやすいレイアウト）',ko:'번역 전용 PDF (읽기 쉬운 배치)',fr:'PDF traduit seul (mise en page lisible)',de:'Nur Übersetzung als PDF (lesbares Layout)',es:'PDF solo traducido (diseño legible)',pt:'PDF só com a tradução (formato legível)',ar:'ملف PDF للترجمة فقط (تنسيق مقروء)'};
const limitsCopy={zh:'PDF 试用上限 200 页。超长文档请先按章节拆分；暂不支持旧版 DOC / PPT / XLS。',en:'PDF preview limit: 200 pages. Split longer documents by chapter. Legacy DOC / PPT / XLS are not supported.',ja:'PDF試用は200ページまで。長い文書は章ごとに分割してください。旧形式DOC・PPT・XLSは未対応です。',ko:'PDF 시험은 최대 200페이지입니다. 긴 문서는 장별로 나누세요. 구형 DOC / PPT / XLS는 지원하지 않습니다.',fr:'Limite PDF : 200 pages. Divisez les longs documents par chapitre. DOC / PPT / XLS anciens non pris en charge.',de:'PDF-Testlimit: 200 Seiten. Längere Dokumente kapitelweise teilen. Alte DOC- / PPT- / XLS-Formate werden nicht unterstützt.',es:'Límite PDF: 200 páginas. Divide documentos largos por capítulos. No admite DOC / PPT / XLS antiguos.',pt:'Limite PDF: 200 páginas. Divida documentos longos por capítulo. DOC / PPT / XLS antigos não são aceitos.',ar:'حد PDF التجريبي 200 صفحة. قسّم المستندات الطويلة حسب الفصول. صيغ DOC وPPT وXLS القديمة غير مدعومة.'};
const loginCopy={zh:['请先登录账户，再回到本页重试。文件仍保留在当前页面。','登录账户'],en:['Sign in, then retry here. Your file remains on this page.','Sign in'],ja:['ログインしてからこのページで再試行してください。ファイルはこのページに保持されます。','ログイン'],ko:['로그인 후 이 페이지에서 다시 시도하세요. 파일은 이 페이지에 유지됩니다.','로그인'],fr:['Connectez-vous puis réessayez ici. Votre fichier reste sur cette page.','Se connecter'],de:['Anmelden und hier erneut versuchen. Die Datei bleibt auf dieser Seite.','Anmelden'],es:['Inicia sesión y reintenta aquí. El archivo permanece en esta página.','Iniciar sesión'],pt:['Entre e tente novamente aqui. O arquivo permanece nesta página.','Entrar'],ar:['سجّل الدخول ثم أعد المحاولة هنا. يبقى الملف في هذه الصفحة.','تسجيل الدخول']};
const glossaryLabel={zh:'术语表（每行：原词 = 译词，最多 30 条）',en:'Glossary (source = target per line, up to 30)',ja:'用語集（原語 = 訳語、1行1組、最大30）',ko:'용어집 (원문 = 번역, 한 줄에 하나, 최대 30개)',fr:'Glossaire (source = cible par ligne, 30 maximum)',de:'Glossar (Quelle = Ziel pro Zeile, maximal 30)',es:'Glosario (origen = destino por línea, máximo 30)',pt:'Glossário (origem = destino por linha, até 30)',ar:'المصطلحات (المصدر = الترجمة في كل سطر، حتى 30)'};
const C={
 zh:['源语言','自动检测','目标语言','原版式译文 PDF（试用）','原文＋译文对照 PDF','开始翻译','停止','已完成','已停止。未完成的文件不会作为成功结果导出。','处理未完成。请检查文件或稍后重试；没有自动付费重试。','正在读取文档…','正在生成并核验文件…','扫描件请先做 OCR；旋转文字或译文无法放入原区域时会停止，避免静默截断。'],
 en:['Source','Detect automatically','Target','Translated PDF layout (preview)','Original + translation PDF','Translate','Stop','Complete','Stopped. Incomplete files are never exported as successful results.','Processing incomplete. Check the file or try later. No automatic paid retries.','Reading document…','Building and checking file…','Scans need OCR first. Rotated text or translations that do not fit stop processing rather than silently clipping.'],
 ja:['原文の言語','自動検出','翻訳先','元のレイアウトの翻訳PDF（試用）','原文＋訳文PDF','翻訳開始','停止','完了','停止しました。未完了のファイルは出力しません。','処理未完了。ファイルを確認するか再試行してください。有料の自動再試行はありません。','文書を読込中…','ファイルを生成・検証中…','スキャンは先にOCRが必要です。回転文字や領域に収まらない訳文では停止します。'],
 ko:['원문 언어','자동 감지','대상 언어','원본 배치 번역 PDF (시험)','원문 + 번역 PDF','번역 시작','중지','완료','중지했습니다. 미완성 파일은 내보내지 않습니다.','완료하지 못했습니다. 파일을 확인하거나 나중에 다시 시도하세요. 자동 유료 재시도는 없습니다.','문서 읽는 중…','파일 생성 및 검증 중…','스캔은 먼저 OCR이 필요합니다. 회전된 텍스트나 영역에 맞지 않는 번역은 중지됩니다.'],
 fr:['Langue source','Détection automatique','Langue cible','PDF traduit avec mise en page (essai)','PDF original + traduction','Traduire','Arrêter','Terminé','Arrêté. Les fichiers incomplets ne sont pas exportés.','Traitement incomplet. Vérifiez le fichier ou réessayez. Aucune relance payante automatique.','Lecture du document…','Création et vérification…','Les scans nécessitent un OCR. Le texte tourné ou trop long arrête le traitement.'],
 de:['Ausgangssprache','Automatisch erkennen','Zielsprache','PDF mit übersetztem Layout (Test)','Original + Übersetzung als PDF','Übersetzen','Stoppen','Fertig','Gestoppt. Unvollständige Dateien werden nicht exportiert.','Nicht abgeschlossen. Datei prüfen oder später versuchen. Keine automatischen kostenpflichtigen Wiederholungen.','Dokument wird gelesen…','Datei wird erstellt und geprüft…','Scans erfordern OCR. Gedrehter oder nicht passender Text stoppt die Verarbeitung.'],
 es:['Idioma original','Detectar automáticamente','Idioma destino','PDF traducido con formato (prueba)','PDF original + traducción','Traducir','Detener','Completado','Detenido. No se exportan archivos incompletos.','Proceso incompleto. Revise el archivo o reintente. Sin reintentos de pago automáticos.','Leyendo documento…','Creando y verificando…','Los escaneos necesitan OCR. El texto girado o que no cabe detiene el proceso.'],
 pt:['Idioma de origem','Detectar automaticamente','Idioma de destino','PDF traduzido com layout (teste)','PDF original + tradução','Traduzir','Parar','Concluído','Interrompido. Arquivos incompletos não são exportados.','Processo incompleto. Verifique o arquivo ou tente depois. Sem novas tentativas pagas automáticas.','Lendo documento…','Criando e verificando…','Digitalizações precisam de OCR. Texto girado ou que não cabe interrompe o processo.'],
 ar:['لغة المصدر','اكتشاف تلقائي','اللغة الهدف','PDF مترجم مع التخطيط (تجريبي)','PDF الأصل والترجمة','ترجمة','إيقاف','اكتمل','تم الإيقاف. لا يتم تصدير الملفات غير المكتملة.','لم تكتمل المعالجة. تحقق من الملف أو أعد المحاولة لاحقًا. لا توجد إعادة محاولة مدفوعة تلقائية.','جارٍ قراءة المستند…','جارٍ إنشاء الملف والتحقق…','تحتاج النسخ الممسوحة إلى OCR أولًا. تتوقف المعالجة عند وجود نص مدوّر أو ترجمة لا تتسع.'],
};
export default function DocumentTranslateWorkbench(){
 const {lang}=useLingxiLang(),t=C[lang];
 const [files,setFiles]=useState<File[]>([]),[source,setSource]=useState('auto'),[target,setTarget]=useState<string>(lang==='en'||lang==='zh'?'zh':'en'),[layout,setLayout]=useState<PdfTranslationLayout>('flow');
 const [busy,setBusy]=useState(false),[status,setStatus]=useState(''),[error,setError]=useState(''),[results,setResults]=useState<ToolResultFile[]>([]);
 const [glossaryText,setGlossaryText]=useState('');
 const [textCopy,setTextCopy]=useState<{blob:Blob;name:string}|null>(null);
 const [needsLogin,setNeedsLogin]=useState(false);
 const active=useRef<AbortController|null>(null);
 useEffect(()=>()=>active.current?.abort(),[]);
 function clearOutput(){setTextCopy(null);setResults([]);setStatus('');setError('');setNeedsLogin(false)}
 async function run(){
  if(active.current||!files[0])return;const controller=new AbortController();active.current=controller;setBusy(true);setError('');setNeedsLogin(false);setTextCopy(null);setResults([]);setStatus(t[10]);let document:TranslationDocument|undefined;let translator:Awaited<ReturnType<typeof createLocalTranslator>>|undefined;
  try{
   if(source===target)throw Error('TRANSLATION_SAME_LANGUAGE');
   const glossary=glossaryText.split(/\r?\n/).filter(line=>line.trim()).map(line=>{const i=line.indexOf('=');if(i<1)throw Error('GLOSSARY_INVALID');return {source:line.slice(0,i).trim(),target:line.slice(i+1).trim()}});
   if(glossary.length>30||glossary.some(row=>!row.source||!row.target||row.source.length>120||row.target.length>120))throw Error('GLOSSARY_INVALID');
   document=await prepareTranslationDocument(files[0],controller.signal,{layout,source,ocrReviewText:ocrReview[target],onOcr:(page,total)=>setStatus(lang==='zh'?`正在识别第 ${page} / ${total} 页中的图片文字…`:`Recognizing image text on page ${page} of ${total}…`)});if(!document.segments.length)throw Error('NO_TEXT');
   setStatus(lang==='zh'?`已读取 ${document.segments.length} 段文字，正在准备翻译…`:`Read ${document.segments.length} text sections. Preparing translation…`);
   const isSubtitle=/\.(?:srt|vtt)$/i.test(files[0].name);
   translator=await createLocalTranslator(source,target,document.segments.slice(0,12).map(x=>x.text).join(' '),{signal:controller.signal,onProgress:setStatus,requireDifferentLanguage:true,preserveParagraphContext:!isSubtitle});
   let reviewSections=0;
   const retainForReview=layout==='flow'&&files[0].name.toLowerCase().endsWith('.pdf')?(original:string)=>{
    reviewSections++;
    const copy=translationReview[target as keyof typeof translationReview]||translationReview.en;
    return `[${copy[0]}]\n${original}`;
   }:undefined;
   const translated=await translateDocumentSegmentsLocal(translator,document.segments,glossary,{signal:controller.signal,preserveParagraphContext:!isSubtitle,retainForReview,onProgress:(done,total)=>setStatus(`${done} / ${total}`)});
   setStatus(t[11]);const blob=await document.finish(translated,layout,controller.signal);if(controller.signal.aborted)throw Error('CANCELLED');
   const prefix=target+(reviewSections?'-review-':'-');
   if(layout==='flow'&&document.flowText){
    const text=document.flowText(translated,controller.signal);
    const name=prefix+files[0].name.replace(/\.pdf$/i,'.txt');
    setTextCopy({blob:new Blob([text],{type:'text/plain;charset=utf-8'}),name});
   }
   setResults([{name:prefix+files[0].name,blob,mime:blob.type,size:blob.size}]);
   const reviewPages=document.ocrReviewPages;
   const completion=reviewPages?.length
    ?lang==='zh'?`译文已生成。原文第 ${reviewPages.join('、')} 页有无法可靠识别的图片文字，已在译文中标明。`:`Translation generated. Unreadable image text is flagged for review on source page(s) ${reviewPages.join(', ')}.`
    :document.ocrPages?.length?(lang==='zh'?`已完成 ${document.pages} 页。第 ${document.ocrPages.join('、')} 页使用了图片文字识别，请核对。`:`Completed ${document.pages} source pages. Review OCR on page(s) ${document.ocrPages.join(', ')}.`):t[7];
   setStatus(reviewSections?`${translationReview[lang][1](reviewSections)}${reviewPages?.length?' '+completion:''}`:completion);
  }catch(cause){
   setStatus('');
   const code=cause instanceof Error?cause.message:'';
   const auth=code==='AUTH_REQUIRED';setNeedsLogin(auth);
   const page=code.split(':')[1];
   if(controller.signal.aborted)setError(t[8]);
   else if(auth)setError(loginCopy[lang][0]);
   else if(code==='TRANSLATION_SAME_LANGUAGE')setError(lang==='zh'?'原文语言和目标语言相同，请选择其他目标语言。':'The source and target languages match. Choose a different target language.');
   else if(code.startsWith('PDF_OCR_SOURCE_REQUIRED'))setError(lang==='zh'?`第 ${page} 页需要识别图片文字，请手动选择原文语言后重试。`:`Page ${page} needs image text recognition. Select the source language and retry.`);
   else if(code.startsWith('PDF_SCAN_NEEDS_OCR')&&page)setError(lang==='zh'?`第 ${page} 页的图片文字无法纳入当前模式。请选「仅译文 PDF」并指定原文语言，或先用 PDF 文字识别。`:`Image text on page ${page} could not be included in this mode. Select Translation only and set the source language, or run PDF OCR first.`);
   else if(code.startsWith('PDF_'))setError(t[12]);
   else if(code==='LOCAL_TRANSLATION_TIMEOUT')setError(lang==='zh'?'语言包准备或翻译超时。原文件未修改，请重试。':'Preparing the language pack or translating timed out. Your original is unchanged. Try again.');
   else if(code.startsWith('LOCAL_TRANSLATION_INCOMPLETE'))setError(lang==='zh'?`第 ${page} 段未返回完整译文，本次未生成文件。`:`The model did not return a complete translation for section ${page}. No output file was created.`);
   else if(code.startsWith('LOCAL_'))setError(lang==='zh'?'请明确选择原文语言并重试。本设备可能不支持所选语言。':'Choose a source language and retry. The selected language may be unavailable on this device.');
   else setError(t[9]);
  }finally{translator?.destroy?.();document?.dispose();active.current=null;setBusy(false)}
 }
 return <div className="space-y-4" dir={lang==='ar'?'rtl':'ltr'}>
  <FileDropzone accept=".pdf,.docx,.pptx,.xlsx,.odt,.epub,.txt,.md,.srt,.vtt" normalizeDocuments={false} files={files} disabled={busy} maxSizeMB={40} onChange={next=>{setFiles(next);clearOutput()}}/>
  <p className="text-xs text-[var(--lx-muted)]">PDF · DOCX · PPTX · XLSX · ODT · EPUB · TXT · MD · SRT · VTT</p>
  <p className="text-xs text-[var(--lx-muted)]">{limitsCopy[lang]} <Link href="/tools/split-pdf" className="underline">PDF →</Link></p>
  <div className="grid gap-3 sm:grid-cols-2"><label>{t[0]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={source} onChange={e=>{setSource(e.target.value);clearOutput()}}><option value="auto">{t[1]}</option>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label><label>{t[2]}<select className="mt-1 w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={target} onChange={e=>{setTarget(e.target.value);clearOutput()}}>{TRANSLATION_LANGUAGES.map(x=><option key={x} value={x}>{names[x]}</option>)}</select></label></div>
  {files[0]?.name.toLowerCase().endsWith('.pdf')&&<select aria-label="PDF" className="w-full rounded-lg border bg-[var(--lx-panel)] p-2" disabled={busy} value={layout} onChange={e=>{setLayout(e.target.value as PdfTranslationLayout);clearOutput()}}><option value="flow">{flowLabel[lang]}</option><option value="layout">{t[3]}</option><option value="bilingual">{t[4]}</option></select>}
  <p className="text-sm text-[var(--lx-muted)]">{DOCUMENT_TRANSLATION_PRIVACY[lang]}</p>
  {files[0]?.name.toLowerCase().endsWith('.pdf')&&<p className="text-xs text-[var(--lx-muted)]">
   {layout==='flow'?(lang==='zh'?'按原页顺序重排，只输出译文。检测到扫描页或带少量文字的图片页时，会尝试识别图片中的文字。': 'Output only the translation in source-page order. Detected scans and image pages with sparse text are checked with OCR.'):t[12]}{" "}
   <Link className="underline" href="/tools/pdf-ocr">OCR →</Link>
  </p>}
  <details className="text-sm"><summary className="cursor-pointer">{lang==="zh"?"自定义术语（可选）":"Custom terms (optional)"}</summary><label className="mt-2 block">{glossaryLabel[lang]}<textarea disabled={busy} value={glossaryText} maxLength={7260} onChange={e=>{setGlossaryText(e.target.value);clearOutput()}} rows={3} className="mt-2 w-full rounded-lg border bg-[var(--lx-panel)] p-2"/></label></details>
  <button disabled={busy||!files.length} onClick={()=>void run()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)] disabled:opacity-40">{t[5]}</button>{busy&&<button onClick={()=>active.current?.abort()} className="mx-3 rounded-xl border px-4 py-2">{t[6]}</button>}
  {status&&<p role="status">{status}</p>}{error&&<p role="alert">{error}</p>}{needsLogin&&<Link href="/account" target="_blank" rel="noreferrer" className="inline-block underline">{loginCopy[lang][1]} ↗</Link>}{results.length>0&&<ResultPanel sourceSlug="document-translate" files={results} messageZh="翻译文件已生成，请核对内容与排版。" messageEn="Translation generated. Review the text and layout."/>}
  {textCopy&&<button type="button" className="rounded-xl border border-[var(--lx-line)] px-4 py-2"
   onClick={()=>void downloadBlob(textCopy.blob,textCopy.name).catch(()=>setError(lang==='zh'?'未能保存纯文本，请重试。':'Could not save the text file. Try again.'))}>
   {lang==='zh'?'保存可复制译文（TXT）':'Save editable translation (TXT)'}
  </button>}
 </div>;
}
