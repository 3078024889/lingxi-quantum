import Link from "next/link";
import {DirectoryFrame} from "@/components/siai/DirectoryReference";
import LingxiMiniIcon,{type LingxiIconName} from "@/components/LingxiMiniIcon";
import {languageAlternates,localePath,type SeoLocale} from "@/lib/seo/global-seo";
import {absolutePrimary} from "@/lib/seo/site-domains";

type Workflow=readonly [question:string,firstStep:string,secondStep:string];
type Copy=readonly [title:string,description:string,search:string,empty:string,clear:string,all:string,documents:string,images:string,signature:string,workflows:readonly [Workflow,Workflow,Workflow,Workflow]];
const copy:Record<SeoLocale,Copy>={
 zh:["今天想解决什么问题？","按步骤识别扫描件、处理报名照片、签名或压缩 PDF。","搜索问题","没有匹配的问题。","查看全部问题","全部","PDF 与文档","图片处理","电子签名",[
  ["扫描合同怎么变成可编辑文字？","对扫描页运行 PDF OCR","检查识别结果，提取或复制所需文字"],
  ["报名照片太大怎么处理？","按报名要求裁剪图片","调整图像质量，导出后检查文件大小"],
  ["合同如何在线签名？","打开 PDF 并添加签名","核对签名位置并下载副本"],
  ["PDF 太大，发不了邮件？","选择压缩强度并检查结果","仍超过附件限制时按页拆分"]]],
 en:["What do you need to solve today?","Follow practical steps for scanned documents, application photos, PDF signing and compression.","Search questions","No matching questions.","Show all questions","All","PDF and documents","Images","Signatures",[
  ["How can I edit text in a scanned contract?","Run OCR on the scanned PDF","Review the recognized text and copy what you need"],
  ["How do I shrink a photo for an application?","Crop to the dimensions the application requires","Adjust image quality and check the exported file size"],
  ["How do I sign a contract online?","Open the PDF and add a signature","Check its position and download a copy"],
  ["Is your PDF too large to email?","Compress the PDF and check the result","Split it into pages if it still exceeds the limit"]]],
 ja:["今日は何を解決しますか？","スキャン文書、申請写真、PDF の署名と圧縮の手順を確認できます。","質問を検索","該当する質問がありません。","すべての質問を表示","すべて","PDF と文書","画像","電子署名",[
  ["スキャンした契約書を編集可能な文字にするには？","スキャン PDF に OCR を実行","認識結果を確認して必要な文字をコピー"],
  ["申請写真のファイルが大きすぎる場合は？","申請条件に合わせて写真を切り抜く","画質を調整して書き出したサイズを確認"],
  ["オンラインで契約書に署名するには？","PDF を開き署名を追加","位置を確認してコピーを保存"],
  ["PDF が大きくてメールで送れない場合は？","PDF を圧縮して結果を確認","制限を超える場合はページ単位で分割"]]],
 ko:["오늘은 어떤 문제를 해결할까요?","스캔 문서, 지원 사진, PDF 서명과 압축 방법을 살펴보세요.","질문 검색","일치하는 질문이 없습니다.","모든 질문 보기","전체","PDF 및 문서","이미지","전자 서명",[
  ["스캔한 계약서의 텍스트를 편집하려면?","스캔 PDF에 OCR 실행","인식한 텍스트를 검토하고 필요한 부분 복사"],
  ["지원 사진 파일이 너무 크면 어떻게 하나요?","지원서 규격에 맞게 사진 자르기","화질을 조절하고 내보낸 파일 크기 확인"],
  ["온라인으로 계약서에 서명하려면?","PDF를 열고 서명 추가","위치를 확인한 후 사본 다운로드"],
  ["PDF가 커서 이메일로 보낼 수 없다면?","PDF 압축 후 결과 확인","한도를 넘으면 페이지 단위로 분할"]]],
 fr:["Quel problème souhaitez-vous résoudre ?","Suivez les étapes pour traiter les scans et les photos, signer ou compresser un PDF.","Rechercher une question","Aucune question correspondante.","Voir toutes les questions","Tout","PDF et documents","Images","Signatures",[
  ["Comment modifier le texte d’un contrat numérisé ?","Lancez l’OCR sur le PDF numérisé","Vérifiez le texte reconnu et copiez le passage utile"],
  ["Comment alléger une photo de candidature ?","Recadrez la photo aux dimensions demandées","Réglez la qualité puis vérifiez la taille du fichier exporté"],
  ["Comment signer un contrat en ligne ?","Ouvrez le PDF et ajoutez une signature","Vérifiez sa position et téléchargez une copie"],
  ["Votre PDF est trop volumineux pour un e-mail ?","Compressez-le et vérifiez le résultat","Divisez le PDF si la limite est toujours dépassée"]]],
 de:["Was möchten Sie heute lösen?","Schritte für gescannte Dokumente, Bewerbungsfotos, PDF-Signaturen und Komprimierung.","Fragen suchen","Keine passenden Fragen.","Alle Fragen anzeigen","Alle","PDF und Dokumente","Bilder","Signaturen",[
  ["Wie bearbeite ich den Text eines gescannten Vertrags?","OCR auf das gescannte PDF anwenden","Erkannten Text kontrollieren und benötigte Stellen kopieren"],
  ["Wie verkleinere ich ein Bewerbungsfoto?","Foto auf die geforderte Größe zuschneiden","Bildqualität anpassen und Dateigröße nach dem Export prüfen"],
  ["Wie unterschreibe ich einen Vertrag online?","PDF öffnen und Unterschrift einfügen","Position prüfen und eine Kopie herunterladen"],
  ["Ist die PDF-Datei zu groß für den Versand per E-Mail?","PDF komprimieren und Ergebnis prüfen","Bei Bedarf das Dokument in einzelne Teile aufteilen"]]],
 es:["¿Qué problema quieres resolver hoy?","Sigue los pasos para procesar escaneos y fotos, firmar o comprimir un PDF.","Buscar preguntas","No hay preguntas que coincidan.","Ver todas las preguntas","Todas","PDF y documentos","Imágenes","Firmas",[
  ["¿Cómo edito el texto de un contrato escaneado?","Aplica OCR al PDF escaneado","Revisa el texto reconocido y copia lo que necesites"],
  ["¿Cómo reduzco el tamaño de una foto de solicitud?","Recorta la foto con las dimensiones requeridas","Ajusta la calidad y revisa el tamaño después de exportar"],
  ["¿Cómo firmo un contrato en línea?","Abre el PDF y añade una firma","Comprueba su ubicación y descarga una copia"],
  ["¿El PDF es demasiado grande para enviarlo por correo?","Comprime el PDF y comprueba el resultado","Divídelo si todavía supera el límite"]]],
 pt:["Que problema quer resolver hoje?","Siga os passos para tratar documentos digitalizados e fotos, assinar ou compactar PDFs.","Buscar perguntas","Nenhuma pergunta encontrada.","Ver todas as perguntas","Todas","PDF e documentos","Imagens","Assinaturas",[
  ["Como editar o texto de um contrato digitalizado?","Use OCR no PDF digitalizado","Revise o texto reconhecido e copie os trechos necessários"],
  ["Como reduzir uma foto de candidatura?","Recorte a foto no tamanho pedido","Ajuste a qualidade e confira o tamanho após exportar"],
  ["Como assinar um contrato on-line?","Abra o PDF e adicione uma assinatura","Confira a posição e baixe uma cópia"],
  ["O PDF é grande demais para enviar por e-mail?","Compacte o PDF e confira o resultado","Divida o arquivo se ele ainda exceder o limite"]]],
 ar:["ما المشكلة التي تريد حلها اليوم؟","خطوات لمعالجة المستندات الممسوحة والصور وتوقيع ملفات PDF وضغطها.","ابحث عن سؤال","لا توجد أسئلة مطابقة.","اعرض كل الأسئلة","الكل","ملفات PDF والمستندات","الصور","التوقيع",[
  ["كيف أعدل نص عقد ممسوح ضوئياً؟","شغّل التعرف الضوئي على النص في ملف PDF","راجع النص المستخرج وانسخ ما تحتاج إليه"],
  ["كيف أصغّر صورة طلب التسجيل؟","قصّ الصورة حسب المقاسات المطلوبة","اضبط الجودة وتحقق من حجم الملف بعد التصدير"],
  ["كيف أوقّع عقداً عبر الإنترنت؟","افتح ملف PDF وأضف توقيعاً","تحقق من موضع التوقيع ونزّل نسخة"],
  ["هل ملف PDF أكبر من حد مرفقات البريد؟","اضغط الملف وتحقق من النتيجة","قسّم الملف إلى أجزاء إذا بقي فوق الحد"]]],
};
const workflows:readonly {category:string;icon:LingxiIconName;tools:readonly [string,string];terms:string}[]=[
 {category:"documents",icon:"ocr",tools:["pdf-ocr","pdf-to-text"],terms:"OCR scan scanned contract 扫描件 文字识别"},
 {category:"images",icon:"image",tools:["image-workspace","batch-image"],terms:"photo image crop 200KB 图片 裁剪"},
 {category:"signature",icon:"document",tools:["e-sign-pdf","e-sign-pdf"],terms:"sign signature contract 电子签名"},
 {category:"documents",icon:"pdf",tools:["pdf-compress","pdf-merge-split"],terms:"PDF compress email attachment 压缩 附件"},
];
const categories=["","documents","images","signature"] as const;
export type SolutionParams={q?:string;category?:string};

export function solutionsMetadata(locale:SeoLocale,params:SolutionParams){
 const [title,description]=copy[locale];
 const path="/solutions";
 return {title:title+"｜LINGXIFIELD",description,alternates:{canonical:absolutePrimary(localePath(locale,path)),
  languages:Object.fromEntries(Object.entries(languageAlternates(path)).map(([key,value])=>[key,absolutePrimary(value)]))},
  robots:{index:!params.q&&!params.category,follow:true}};
}

export function SolutionsCenter({locale,params}:{locale:SeoLocale;params:SolutionParams}){
 const [title,description,search,empty,clear,all,documents,images,signature,questions]=copy[locale];
 const query=typeof params.q==="string"?params.q.trim().slice(0,120):"";
 const category=categories.find(item=>item===params.category)??"";
 const path=localePath(locale,"/solutions");
 const words=query.toLocaleLowerCase(locale).split(/\s+/).filter(Boolean);
 const found=workflows.map((flow,index)=>({...flow,steps:questions[index]})).filter(({category:group,terms,steps})=>
  (!category||category===group)&&words.every(word=>(steps.join(" ")+" "+terms).toLocaleLowerCase(locale).includes(word)));
 return <DirectoryFrame title={title} locale={locale}>
  <p className="text-[var(--lx-muted)]">{description}</p>
  <form action={path} role="search" className="flex flex-wrap gap-2">
   {category&&<input type="hidden" name="category" value={category}/>}
   <input name="q" aria-label={search} defaultValue={query} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-3" placeholder={search}/>
   <button className="min-h-11 rounded-xl bg-indigo-600 px-5 text-white">{search}</button>
  </form>
  <nav className="flex flex-wrap gap-2" aria-label={title}>
   {categories.map((item,i)=>{
    const queryString=new URLSearchParams({...(query?{q:query}:{}),...(item?{category:item}:{})});
    return <Link key={item} aria-current={item===category?"page":undefined} className="rounded-xl border border-[var(--lx-line)] px-4 py-2 aria-[current=page]:bg-indigo-600 aria-[current=page]:text-white" href={path+(queryString.size?"?"+queryString:"")}>{[all,documents,images,signature][i]}</Link>;
   })}
  </nav>
  {found.length===0?<p>{empty} <Link className="underline" href={path}>{clear}</Link></p>:<div className="grid gap-4 md:grid-cols-2">
   {found.map(({steps:[question,...steps],tools,icon},index)=><article key={question} className={"rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-5 "+(index===0&&!query&&!category?"md:col-span-2 bg-gradient-to-br from-indigo-500/10 to-sky-400/10":"")}>
    <div className="flex items-center gap-3"><LingxiMiniIcon name={icon}/><h2 className="text-xl font-bold">{question}</h2></div>
    <ol className="mt-3 list-decimal space-y-2 ps-5">{steps.map((step,i)=><li key={step}><Link className="underline" href={"/tools/"+tools[i]+(locale==="zh"?"":"?lang="+locale)}>{step}</Link></li>)}</ol>
   </article>)}
  </div>}
 </DirectoryFrame>;
}
