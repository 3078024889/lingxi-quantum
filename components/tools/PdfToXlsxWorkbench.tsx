"use client";
import { useEffect, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import { openPdf } from "@/lib/tools/pdf-render-client";
import { createToolHandoff } from "@/lib/tools/workspace/handoff";
import {
  pdfToXlsx, parsePageRange, PdfTableError,
  type PdfSheetMode, type PdfTableOutput, type PdfToXlsxResult,
} from "@/lib/tools/shared/pdf-to-xlsx";
import type { ToolResultFile } from "@/lib/tools/types";

type Copy = {
  quota: string; pages: string; pagesHint: string; pagesAll: string; invalidRange: string;
  sheetMode: string; perPage: string; merged: string; output: string;
  numbers: string; mergeSpans: string; sourceText: string;
  convert: string; working: string; reading: string; building: string;
  readyTable: string; readyNoTable: string; noText: string; noTextHint: string;
  ocrContinue: string; ocrStarting: string; encrypted: string; failed: string;
  preview: string; sheet: string; rowsUnit: string; colsUnit: string; confidence: string;
};

const C: Record<LingxiLang, Copy> = {
  zh: {
    quota: "免费额度：每个工具每账户每 IP 免费 1 次，管理员每天每工具免费 10 次；超出后开通全场工具包更划算（7 天 29 元 / 30 天 99 元）。在本机浏览器转换，文件不上传。扫描件没有文字层时，会自动转到 PDF OCR 继续识别并生成 Excel。",
    pages: "页码范围", pagesHint: "留空 = 全部页面，也可填 1-3,5", pagesAll: "共 {n} 页",
    invalidRange: "页码有误，请输入如 1-3,5 的有效页码。",
    sheetMode: "工作表方式", perPage: "每页一个工作表", merged: "合并为一个工作表（跨页表格推荐）",
    output: "输出格式", numbers: "数字、金额、百分比、日期转成可计算的 Excel 值",
    mergeSpans: "保留标题与合并单元格", sourceText: "附原文核对表",
    convert: "生成 Excel", working: "处理中…", reading: "正在读取第 {a}/{b} 页…", building: "正在生成表格…",
    readyTable: "已整理 {rows} 行表格、{cols} 列，另附 {lines} 行原文供核对。下载前可先看下方预览。",
    readyNoTable: "这个 PDF 有文字，但没有识别到稳定的表格结构（不是扫描件，OCR 也帮不上）。已把 {lines} 行原文保存到 Excel 供核对；如果表格只在某几页，可缩小页码范围再试。",
    noText: "这个 PDF 没有可提取的文字层，属于扫描件或图片型 PDF。",
    noTextHint: "不用重新上传：点下面按钮会自动继续 OCR 识别，并尝试直接生成 Excel。",
    ocrContinue: "自动继续 OCR 转 Excel", ocrStarting: "正在继续…",
    encrypted: "这个 PDF 打不开，可能是加密或文件损坏。请先用「PDF 解锁」处理，或换一份能正常打开的文件。",
    failed: "这次没有完成，请确认 PDF 能正常打开后重试。",
    preview: "结果预览（每张表前 20 行）", sheet: "工作表", rowsUnit: "行", colsUnit: "列", confidence: "结构参考度",
  },
  en: {
    quota: "Free allowance: 1 free use per tool, account and IP; admins get 10 free uses per tool daily. Beyond that, the all-tools pass is better value (7 days / 30 days). Converted locally in your browser; files are not uploaded. Scanned PDFs without a text layer continue automatically to PDF OCR and then to Excel.",
    pages: "Page range", pagesHint: "Blank = all pages, or enter 1-3,5", pagesAll: "{n} pages total",
    invalidRange: "Invalid page range. Enter pages such as 1-3,5.",
    sheetMode: "Worksheets", perPage: "One sheet per page", merged: "Merge into one sheet (best for tables spanning pages)",
    output: "Output format", numbers: "Convert numbers, money, percents and dates to calculable Excel values",
    mergeSpans: "Keep titles and merged cells", sourceText: "Include source-text sheet for checking",
    convert: "Create Excel", working: "Working…", reading: "Reading page {a}/{b}…", building: "Building the spreadsheet…",
    readyTable: "Organized {rows} table rows × {cols} columns, plus {lines} lines of source text for checking. Preview below before downloading.",
    readyNoTable: "This PDF has text but no stable table structure was found (it is not a scan, so OCR would not help). {lines} lines of source text were saved to Excel for checking; if the table is only on some pages, narrow the page range and retry.",
    noText: "This PDF has no extractable text layer; it is a scanned or image-based PDF.",
    noTextHint: "No need to re-upload: the button below continues with OCR automatically and tries to create the Excel file directly.",
    ocrContinue: "Continue with OCR to Excel", ocrStarting: "Continuing…",
    encrypted: "This PDF could not be opened; it may be encrypted or damaged. Unlock it first, or use a file that opens normally.",
    failed: "This did not finish. Check that the PDF opens normally and retry.",
    preview: "Preview (first 20 rows per sheet)", sheet: "Sheet", rowsUnit: "rows", colsUnit: "columns", confidence: "Structure score",
  },
  ja: {
    quota: "無料枠：各ツール・アカウント・IPごとに1回無料、管理者は毎日各ツール10回無料。超過後は全ツールパスがお得です。ブラウザ内で変換し、ファイルはアップロードされません。文字層のないスキャンPDFは自動でPDF OCRに進み、Excelを作成します。",
    pages: "ページ範囲", pagesHint: "空欄＝全ページ、1-3,5 のように入力も可", pagesAll: "全 {n} ページ",
    invalidRange: "ページ範囲が正しくありません。例：1-3,5。",
    sheetMode: "ワークシート", perPage: "ページごとに1シート", merged: "1シートに統合（ページをまたぐ表におすすめ）",
    output: "出力形式", numbers: "数値・金額・％・日付を計算可能なExcel値に変換",
    mergeSpans: "タイトルと結合セルを保持", sourceText: "確認用の原文シートを付ける",
    convert: "Excelを作成", working: "処理中…", reading: "{a}/{b} ページを読み取り中…", building: "表を作成中…",
    readyTable: "{rows} 行 × {cols} 列の表を整理し、確認用に原文 {lines} 行を付けました。ダウンロード前に下のプレビューをご確認ください。",
    readyNoTable: "このPDFには文字がありますが、安定した表構造が見つかりませんでした（スキャンではないためOCRは不要です）。原文 {lines} 行をExcelに保存しました。表が一部のページだけの場合は範囲を絞って再試行してください。",
    noText: "このPDFには抽出できる文字層がありません。スキャンまたは画像型PDFです。",
    noTextHint: "再アップロードは不要です。下のボタンでOCRを自動継続し、Excel作成を試みます。",
    ocrContinue: "OCRでExcelへ自動継続", ocrStarting: "継続中…",
    encrypted: "このPDFを開けません。暗号化または破損の可能性があります。先にロック解除するか、正常に開けるファイルを使ってください。",
    failed: "完了しませんでした。PDFが正常に開けるか確認して再試行してください。",
    preview: "プレビュー（各シート先頭20行）", sheet: "シート", rowsUnit: "行", colsUnit: "列", confidence: "構造スコア",
  },
  ko: {
    quota: "무료 한도: 도구·계정·IP당 1회 무료, 관리자는 매일 도구당 10회 무료. 초과 시 전체 도구 패스가 더 경제적입니다. 브라우저에서 변환되며 파일은 업로드되지 않습니다. 텍스트 층이 없는 스캔 PDF는 자동으로 PDF OCR로 이어져 Excel을 만듭니다.",
    pages: "페이지 범위", pagesHint: "비우면 전체 페이지, 1-3,5처럼 입력 가능", pagesAll: "총 {n}페이지",
    invalidRange: "페이지 범위가 잘못되었습니다. 예: 1-3,5.",
    sheetMode: "워크시트", perPage: "페이지마다 시트 하나", merged: "시트 하나로 합치기(여러 페이지 표에 권장)",
    output: "출력 형식", numbers: "숫자·금액·퍼센트·날짜를 계산 가능한 Excel 값으로 변환",
    mergeSpans: "제목과 병합 셀 유지", sourceText: "확인용 원문 시트 포함",
    convert: "Excel 만들기", working: "처리 중…", reading: "{a}/{b}페이지 읽는 중…", building: "표 만드는 중…",
    readyTable: "{rows}행 × {cols}열 표를 정리하고 확인용 원문 {lines}줄을 넣었습니다. 다운로드 전에 아래 미리보기를 확인하세요.",
    readyNoTable: "이 PDF에는 텍스트가 있지만 안정적인 표 구조를 찾지 못했습니다(스캔본이 아니므로 OCR은 도움이 되지 않습니다). 원문 {lines}줄을 Excel에 저장했습니다. 표가 일부 페이지에만 있으면 범위를 좁혀 다시 시도하세요.",
    noText: "이 PDF에는 추출할 텍스트 층이 없습니다. 스캔본 또는 이미지형 PDF입니다.",
    noTextHint: "다시 업로드할 필요 없습니다. 아래 버튼으로 OCR을 자동 계속해 Excel 만들기를 시도합니다.",
    ocrContinue: "OCR로 Excel 자동 계속", ocrStarting: "계속 중…",
    encrypted: "이 PDF를 열 수 없습니다. 암호화되었거나 손상되었을 수 있습니다. 먼저 잠금을 해제하거나 정상적으로 열리는 파일을 사용하세요.",
    failed: "완료되지 않았습니다. PDF가 정상적으로 열리는지 확인 후 다시 시도하세요.",
    preview: "미리보기(시트당 처음 20행)", sheet: "시트", rowsUnit: "행", colsUnit: "열", confidence: "구조 점수",
  },
  fr: {
    quota: "Quota gratuit : 1 utilisation gratuite par outil, compte et IP ; les admins ont 10 utilisations gratuites par outil et par jour. Au-delà, le pass tous outils est plus avantageux. Conversion locale, aucun envoi de fichier. Les PDF scannés sans couche texte continuent automatiquement vers l'OCR puis Excel.",
    pages: "Pages", pagesHint: "Vide = toutes les pages, ou 1-3,5", pagesAll: "{n} pages au total",
    invalidRange: "Pages invalides. Exemple : 1-3,5.",
    sheetMode: "Feuilles", perPage: "Une feuille par page", merged: "Fusionner en une feuille (tableaux sur plusieurs pages)",
    output: "Format de sortie", numbers: "Convertir nombres, montants, pourcentages et dates en valeurs Excel calculables",
    mergeSpans: "Conserver titres et cellules fusionnées", sourceText: "Inclure la feuille du texte source",
    convert: "Créer Excel", working: "Traitement…", reading: "Lecture de la page {a}/{b}…", building: "Création du tableau…",
    readyTable: "{rows} lignes × {cols} colonnes organisées, plus {lines} lignes de texte source. Vérifiez l'aperçu avant de télécharger.",
    readyNoTable: "Ce PDF contient du texte mais aucune structure de tableau stable n'a été trouvée (ce n'est pas un scan, l'OCR n'aiderait pas). {lines} lignes de texte source ont été enregistrées dans Excel ; si le tableau n'est que sur certaines pages, réduisez la plage et réessayez.",
    noText: "Ce PDF n'a pas de couche texte extractible ; c'est un PDF scanné ou en image.",
    noTextHint: "Inutile de renvoyer le fichier : le bouton ci-dessous continue automatiquement avec l'OCR et tente de créer Excel directement.",
    ocrContinue: "Continuer avec OCR vers Excel", ocrStarting: "Continuation…",
    encrypted: "Ce PDF n'a pas pu être ouvert ; il est peut-être chiffré ou endommagé. Déverrouillez-le d'abord ou utilisez un fichier qui s'ouvre normalement.",
    failed: "Cela n'a pas abouti. Vérifiez que le PDF s'ouvre normalement et réessayez.",
    preview: "Aperçu (20 premières lignes par feuille)", sheet: "Feuille", rowsUnit: "lignes", colsUnit: "colonnes", confidence: "Score de structure",
  },
  de: {
    quota: "Gratis-Kontingent: 1 kostenlose Nutzung pro Tool, Konto und IP; Admins erhalten täglich 10 pro Tool. Darüber ist der All-Tools-Pass günstiger. Lokale Umwandlung im Browser, kein Upload. Gescannte PDFs ohne Textebene gehen automatisch zur PDF-OCR und dann zu Excel weiter.",
    pages: "Seitenbereich", pagesHint: "Leer = alle Seiten, oder 1-3,5", pagesAll: "{n} Seiten insgesamt",
    invalidRange: "Ungültiger Seitenbereich. Beispiel: 1-3,5.",
    sheetMode: "Arbeitsblätter", perPage: "Ein Blatt pro Seite", merged: "In ein Blatt zusammenführen (Tabellen über mehrere Seiten)",
    output: "Ausgabeformat", numbers: "Zahlen, Beträge, Prozente und Daten in berechenbare Excel-Werte umwandeln",
    mergeSpans: "Titel und verbundene Zellen behalten", sourceText: "Quelltext-Blatt zur Prüfung beilegen",
    convert: "Excel erstellen", working: "Wird bearbeitet…", reading: "Seite {a}/{b} wird gelesen…", building: "Tabelle wird erstellt…",
    readyTable: "{rows} Zeilen × {cols} Spalten organisiert, plus {lines} Zeilen Quelltext zur Prüfung. Vorschau unten vor dem Download prüfen.",
    readyNoTable: "Dieses PDF hat Text, aber keine stabile Tabellenstruktur wurde gefunden (kein Scan, OCR würde nicht helfen). {lines} Zeilen Quelltext wurden in Excel gespeichert; liegt die Tabelle nur auf manchen Seiten, Bereich eingrenzen und erneut versuchen.",
    noText: "Dieses PDF hat keine auslesbare Textebene; es ist ein gescanntes oder bildbasiertes PDF.",
    noTextHint: "Kein erneutes Hochladen nötig: Die Schaltfläche unten fährt automatisch mit OCR fort und versucht, Excel direkt zu erstellen.",
    ocrContinue: "Mit OCR zu Excel fortfahren", ocrStarting: "Wird fortgesetzt…",
    encrypted: "Dieses PDF konnte nicht geöffnet werden; es ist möglicherweise verschlüsselt oder beschädigt. Zuerst entsperren oder eine Datei verwenden, die sich normal öffnen lässt.",
    failed: "Das wurde nicht abgeschlossen. Prüfen, ob sich das PDF normal öffnen lässt, und erneut versuchen.",
    preview: "Vorschau (erste 20 Zeilen pro Blatt)", sheet: "Blatt", rowsUnit: "Zeilen", colsUnit: "Spalten", confidence: "Strukturwert",
  },
  es: {
    quota: "Cuota gratuita: 1 uso gratis por herramienta, cuenta e IP; los administradores tienen 10 al día por herramienta. Después, el pase de todas las herramientas conviene más. Conversión local, sin subir archivos. Los PDF escaneados sin capa de texto continúan automáticamente al OCR y luego a Excel.",
    pages: "Rango de páginas", pagesHint: "Vacío = todas las páginas, o 1-3,5", pagesAll: "{n} páginas en total",
    invalidRange: "Rango de páginas inválido. Ejemplo: 1-3,5.",
    sheetMode: "Hojas", perPage: "Una hoja por página", merged: "Combinar en una hoja (tablas en varias páginas)",
    output: "Formato de salida", numbers: "Convertir números, importes, porcentajes y fechas en valores de Excel calculables",
    mergeSpans: "Conservar títulos y celdas combinadas", sourceText: "Incluir hoja de texto original para revisar",
    convert: "Crear Excel", working: "Procesando…", reading: "Leyendo la página {a}/{b}…", building: "Creando la tabla…",
    readyTable: "{rows} filas × {cols} columnas organizadas, más {lines} líneas de texto original. Revisa la vista previa antes de descargar.",
    readyNoTable: "Este PDF tiene texto pero no se encontró una estructura de tabla estable (no es un escaneo, el OCR no ayudaría). Se guardaron {lines} líneas de texto original en Excel; si la tabla está solo en algunas páginas, reduce el rango y reintenta.",
    noText: "Este PDF no tiene capa de texto extraíble; es un PDF escaneado o de imagen.",
    noTextHint: "No hace falta volver a subirlo: el botón de abajo continúa automáticamente con OCR e intenta crear Excel directamente.",
    ocrContinue: "Continuar con OCR a Excel", ocrStarting: "Continuando…",
    encrypted: "Este PDF no se pudo abrir; puede estar cifrado o dañado. Desbloquéalo primero o usa un archivo que se abra normalmente.",
    failed: "Esto no terminó. Comprueba que el PDF se abre normalmente y reintenta.",
    preview: "Vista previa (primeras 20 filas por hoja)", sheet: "Hoja", rowsUnit: "filas", colsUnit: "columnas", confidence: "Puntuación de estructura",
  },
  pt: {
    quota: "Cota gratuita: 1 uso grátis por ferramenta, conta e IP; administradores têm 10 por dia e ferramenta. Depois, o passe de todas as ferramentas compensa mais. Conversão local, sem envio de arquivos. PDFs digitalizados sem camada de texto continuam automaticamente para OCR e depois Excel.",
    pages: "Intervalo de páginas", pagesHint: "Vazio = todas as páginas, ou 1-3,5", pagesAll: "{n} páginas no total",
    invalidRange: "Intervalo de páginas inválido. Exemplo: 1-3,5.",
    sheetMode: "Planilhas", perPage: "Uma planilha por página", merged: "Combinar em uma planilha (tabelas em várias páginas)",
    output: "Formato de saída", numbers: "Converter números, valores, percentuais e datas em valores de Excel calculáveis",
    mergeSpans: "Manter títulos e células mescladas", sourceText: "Incluir planilha do texto original para conferir",
    convert: "Criar Excel", working: "Processando…", reading: "Lendo a página {a}/{b}…", building: "Criando a tabela…",
    readyTable: "{rows} linhas × {cols} colunas organizadas, mais {lines} linhas do texto original. Confira a prévia antes de baixar.",
    readyNoTable: "Este PDF tem texto, mas nenhuma estrutura de tabela estável foi encontrada (não é digitalização, o OCR não ajudaria). {lines} linhas do texto original foram salvas no Excel; se a tabela estiver só em algumas páginas, reduza o intervalo e tente de novo.",
    noText: "Este PDF não tem camada de texto extraível; é um PDF digitalizado ou de imagem.",
    noTextHint: "Não precisa enviar de novo: o botão abaixo continua automaticamente com OCR e tenta criar o Excel diretamente.",
    ocrContinue: "Continuar com OCR para Excel", ocrStarting: "Continuando…",
    encrypted: "Este PDF não pôde ser aberto; pode estar criptografado ou danificado. Desbloqueie primeiro ou use um arquivo que abra normalmente.",
    failed: "Isso não foi concluído. Verifique se o PDF abre normalmente e tente de novo.",
    preview: "Prévia (primeiras 20 linhas por planilha)", sheet: "Planilha", rowsUnit: "linhas", colsUnit: "colunas", confidence: "Pontuação de estrutura",
  },
  ar: {
    quota: "الحصة المجانية: استخدام مجاني واحد لكل أداة وحساب وعنوان IP، وللمسؤولين 10 مرات يومياً لكل أداة. بعد ذلك تكون باقة كل الأدوات أوفر. التحويل محلي في المتصفح دون رفع الملفات. ملفات PDF الممسوحة بلا طبقة نص تنتقل تلقائياً إلى OCR ثم إلى Excel.",
    pages: "نطاق الصفحات", pagesHint: "فارغ = كل الصفحات، أو 1-3,5", pagesAll: "{n} صفحة إجمالاً",
    invalidRange: "نطاق الصفحات غير صالح. مثال: 1-3,5.",
    sheetMode: "أوراق العمل", perPage: "ورقة لكل صفحة", merged: "دمج في ورقة واحدة (جداول عبر صفحات)",
    output: "صيغة الإخراج", numbers: "تحويل الأرقام والمبالغ والنسب والتواريخ إلى قيم Excel قابلة للحساب",
    mergeSpans: "الاحتفاظ بالعناوين والخلايا المدمجة", sourceText: "إرفاق ورقة النص الأصلي للمراجعة",
    convert: "إنشاء Excel", working: "جارٍ المعالجة…", reading: "قراءة الصفحة {a}/{b}…", building: "إنشاء الجدول…",
    readyTable: "تم تنظيم {rows} صف × {cols} عمود، إضافة إلى {lines} سطر من النص الأصلي للمراجعة. راجع المعاينة قبل التنزيل.",
    readyNoTable: "يحتوي هذا PDF على نص لكن لم يُعثر على بنية جدول مستقرة (ليس مسحاً ضوئياً، لذا لن يساعد OCR). حُفظ {lines} سطر من النص الأصلي في Excel؛ إذا كان الجدول في صفحات معينة فقط، ضيّق النطاق وحاول مجدداً.",
    noText: "لا يحتوي هذا PDF على طبقة نص قابلة للاستخراج؛ إنه PDF ممسوح أو صوري.",
    noTextHint: "لا حاجة لإعادة الرفع: الزر أدناه يتابع تلقائياً بـ OCR ويحاول إنشاء Excel مباشرة.",
    ocrContinue: "المتابعة بـ OCR إلى Excel", ocrStarting: "جارٍ المتابعة…",
    encrypted: "تعذّر فتح هذا PDF؛ قد يكون مشفراً أو تالفاً. فكّ قفله أولاً أو استخدم ملفاً يفتح بشكل طبيعي.",
    failed: "لم يكتمل هذا. تحقق من أن PDF يفتح بشكل طبيعي وحاول مجدداً.",
    preview: "معاينة (أول 20 صفاً في كل ورقة)", sheet: "ورقة", rowsUnit: "صف", colsUnit: "عمود", confidence: "درجة البنية",
  },
};

function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));
}

export default function PdfToXlsxWorkbench() {
  const { lang } = useLingxiLang();
  const c = C[lang] || C.en;
  const [files, setFiles] = useState<File[]>([]);
  const [pageCount, setPageCount] = useState(0);
  const [range, setRange] = useState("");
  const [sheetMode, setSheetMode] = useState<PdfSheetMode>("per-page");
  const [output, setOutput] = useState<PdfTableOutput>("xlsx");
  const [detectNumbers, setDetectNumbers] = useState(true);
  const [mergeSpans, setMergeSpans] = useState(true);
  const [sourceText, setSourceText] = useState(true);
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [noTextLayer, setNoTextLayer] = useState(false);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [result, setResult] = useState<PdfToXlsxResult | null>(null);
  const file = files[0] || null;

  useEffect(() => {
    let alive = true;
    if (!file) { setPageCount(0); return; }
    void openPdf(file).then((pdf) => { if (alive) setPageCount(pdf.numPages); pdf.destroy?.(); }).catch(() => { if (alive) setPageCount(0); });
    return () => { alive = false; };
  }, [file]);

  const reset = () => { setResult(null); setError(""); setNoTextLayer(false); setStage(""); };

  async function run() {
    if (!file || busy) return;
    if (pageCount && range.trim() && !parsePageRange(range, pageCount).length) { setError(c.invalidRange); return; }
    setBusy(true); reset();
    try {
      const out = await pdfToXlsx(file, {
        pages: range, sheetMode, output, detectNumbers, mergeSpans,
        includeSourceText: sourceText,
        onProgress: (kind, a, b) => setStage(kind === "read" ? fill(c.reading, { a, b }) : c.building),
      });
      setResult(out);
    } catch (cause) {
      if (cause instanceof PdfTableError && cause.code === "NO_TEXT_LAYER") setNoTextLayer(true);
      else if (cause instanceof PdfTableError && cause.code === "INVALID_PAGE_RANGE") setError(c.invalidRange);
      else if (cause instanceof PdfTableError && cause.code === "ENCRYPTED_OR_DAMAGED") setError(c.encrypted);
      else setError(c.failed);
    } finally {
      setBusy(false); setStage("");
    }
  }

  async function continueWithOcr() {
    if (!file || ocrBusy) return;
    setOcrBusy(true);
    try {
      const token = await createToolHandoff("pdf-to-xlsx", [{
        name: file.name, blob: file, mime: file.type || "application/pdf", size: file.size,
      }]);
      window.location.href = `/tools/pdf-ocr?handoff=${encodeURIComponent(token)}`;
    } catch {
      setOcrBusy(false);
      setError(c.failed);
    }
  }

  const resultFiles: ToolResultFile[] = result
    ? result.files.map((f) => ({ name: f.name, blob: f.blob, mime: f.mime, size: f.size }))
    : [];
  const message = result
    ? result.hasTables
      ? fill(c.readyTable, { rows: result.tableRows, cols: result.columns, lines: result.textLines })
      : fill(c.readyNoTable, { lines: result.textLines })
    : "";

  const radio = (active: boolean) =>
    `flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-[var(--lx-line)] px-3 py-2 text-sm text-[var(--lx-ink)] ${active ? "bg-[var(--lx-soft)] font-semibold" : ""}`;
  const check = "flex min-h-11 cursor-pointer items-center gap-2 text-sm text-[var(--lx-ink)]";

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-ink)]">{c.quota}</p>
      <FileDropzone
        accept=".pdf,application/pdf" files={files} maxFiles={1} maxSizeMB={100} kind="pdf"
        disabled={busy}
        onChange={(rows) => { setFiles(rows); setRange(""); reset(); }}
      />
      {file && (
        <div className="space-y-4 rounded-2xl border border-[var(--lx-line)] p-4">
          <label className="block text-sm text-[var(--lx-ink)]">
            {c.pages}{pageCount ? ` · ${fill(c.pagesAll, { n: pageCount })}` : ""}
            <input
              value={range} disabled={busy} inputMode="numeric" placeholder={c.pagesHint}
              onChange={(e) => { setRange(e.target.value); reset(); }}
              className="mt-1 w-full rounded-xl border border-[var(--lx-line)] bg-transparent px-3 py-2.5 text-sm outline-none focus:border-[var(--lx-ink)]"
            />
          </label>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-[var(--lx-ink)]">{c.sheetMode}</legend>
            <div className="flex flex-wrap gap-2">
              <label className={radio(sheetMode === "per-page")}>
                <input type="radio" name="sheet-mode" checked={sheetMode === "per-page"} disabled={busy}
                  onChange={() => { setSheetMode("per-page"); reset(); }} />
                {c.perPage}
              </label>
              <label className={radio(sheetMode === "merged")}>
                <input type="radio" name="sheet-mode" checked={sheetMode === "merged"} disabled={busy}
                  onChange={() => { setSheetMode("merged"); reset(); }} />
                {c.merged}
              </label>
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-[var(--lx-ink)]">{c.output}</legend>
            <div className="flex flex-wrap gap-2">
              {(["xlsx", "csv", "both"] as PdfTableOutput[]).map((value) => (
                <label key={value} className={radio(output === value)}>
                  <input type="radio" name="output" checked={output === value} disabled={busy}
                    onChange={() => { setOutput(value); reset(); }} />
                  {value === "both" ? "XLSX + CSV" : value.toUpperCase()}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="space-y-1">
            <label className={check}>
              <input type="checkbox" checked={detectNumbers} disabled={busy}
                onChange={(e) => { setDetectNumbers(e.target.checked); reset(); }} />
              {c.numbers}
            </label>
            <label className={check}>
              <input type="checkbox" checked={mergeSpans} disabled={busy}
                onChange={(e) => { setMergeSpans(e.target.checked); reset(); }} />
              {c.mergeSpans}
            </label>
            <label className={check}>
              <input type="checkbox" checked={sourceText} disabled={busy}
                onChange={(e) => { setSourceText(e.target.checked); reset(); }} />
              {c.sourceText}
            </label>
          </div>
          <button
            type="button" disabled={busy} onClick={() => void run()}
            className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-semibold text-[var(--lx-bg)] disabled:opacity-40"
          >
            {busy ? c.working : c.convert}
          </button>
          {stage && <p className="text-sm text-[var(--lx-muted)]" role="status">{stage}</p>}
        </div>
      )}

      {noTextLayer && (
        <div role="alert" className="space-y-3 rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-soft)] p-4">
          <p className="text-sm font-medium text-[var(--lx-ink)]">{c.noText}</p>
          <p className="text-sm leading-6 text-[var(--lx-muted)]">{c.noTextHint}</p>
          <button
            type="button" disabled={ocrBusy} onClick={() => void continueWithOcr()}
            className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-semibold text-[var(--lx-bg)] disabled:opacity-40"
          >
            {ocrBusy ? c.ocrStarting : c.ocrContinue}
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}

      {result && (
        <>
          <p className="text-sm text-[var(--lx-muted)]">
            {c.confidence} {Math.round(result.confidence * 100)}% · {result.tableRows} {c.rowsUnit} · {result.columns} {c.colsUnit}
          </p>
          {result.preview.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--lx-ink)]">{c.preview}</h3>
              {result.preview.map((sheet) => (
                <div key={sheet.sheet} className="overflow-x-auto rounded-2xl border border-[var(--lx-line)]">
                  <p className="border-b border-[var(--lx-line)] bg-[var(--lx-soft)] px-3 py-2 text-xs font-medium text-[var(--lx-ink)]">
                    {c.sheet}: {sheet.sheet}
                  </p>
                  <table className="w-full border-collapse text-left text-sm">
                    <tbody>
                      {sheet.rows.map((row, i) => (
                        <tr key={i} className="border-b border-[var(--lx-line)] last:border-0">
                          {row.map((cell, j) => (
                            <td key={j} className="max-w-56 truncate px-3 py-1.5 text-[var(--lx-ink)]" title={cell}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
          <ResultPanel sourceSlug="pdf-to-xlsx" files={resultFiles} messageZh={message} messageEn={message} />
        </>
      )}
    </div>
  );
}
