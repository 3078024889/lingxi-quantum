"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import { openPdf, renderPdfPage, canvasToBlob } from "@/lib/tools/pdf-render-client";
import { consumeToolHandoff, createToolHandoff } from "@/lib/tools/workspace/handoff";
import { positionedTextPagesToXlsx, type PositionedTextToken } from "@/lib/tools/shared/pdf-to-xlsx";
import { buildEditableDocx } from "@/lib/tools/shared/docx-builder";
import { buildSearchablePdf, type OcrPageText } from "@/lib/tools/shared/pdf-ocr-export";
import {
  cleanOcrText, extractOcrLines, extractWordTokens, prepareOcrImage, scenePsm,
} from "@/lib/tools/shared/ocr-enhance";
import { createOcrWorker } from "@/lib/tools/shared/ocr-runtime";
import { ocrCopy } from "@/lib/tools/shared/ocr-copy";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import type { ToolResultFile } from "@/lib/tools/types";

/**
 * PDF OCR, ultimate edition: whole-document recognition on this device
 * (shared quality layer with image OCR), then every output a scan user
 * actually needs — searchable double-layer PDF first, plus Word, Excel,
 * TXT and copy-all — and one-tap continuation into PDF-to-Excel/Word with
 * the recognized file already attached. Quota is stated in plain language
 * on the first screen; there is no per-page pricing anywhere.
 */

const COPY: Record<LingxiLang, Record<string, string>> = {
  zh: {
    quota: "免费额度：每个工具每账户每 IP 免费完整识别 1 次，管理员每天每工具免费 10 次；超出后开通全场工具包更划算（7 天 29 元 / 30 天 99 元）。文件只在本机浏览器处理，不上传。",
    start: "开始识别整份 PDF", cancel: "取消", copy: "复制全文", copied: "已复制",
    recognizing: "正在识别第 {n}/{total} 页", building: "正在生成可搜索 PDF、Word 和 Excel…",
    done: "识别完成：可搜索 PDF、Word、TXT 已生成，Excel 见下方说明。",
    partial: "已取消，保留已识别的 {n} 页结果，可直接保存。",
    failed: "这次没有完成。请确认 PDF 能正常打开、不是加密文件，再重试；文件仍在本机。",
    searchableFail: "可搜索 PDF 生成失败（文件可能加密），已提供 Word、Excel 和 TXT，不会假装成功。",
    excelOk: "已从识别结果整理出 Excel：{pages} 个工作表，结构参考度 {score}%。",
    excelFail: "没有找到稳定的表格列结构，未强行生成错位 Excel；可点下方「去转 Excel」用可搜索 PDF 再试。",
    lowConf: "有 {n} 行把握不大，已在文字中保留，请对照原稿核对姓名、日期和金额。",
    toExcel: "带着结果去转 Excel", toWord: "带着结果去转 Word",
    editHint: "下面文字可直接修改；复制全文和 TXT 使用修改后的内容，可搜索 PDF、Word、Excel 按识别结果生成。",
    fromXlsx: "这是从 PDF 转 Excel 自动继续过来的扫描件。识别后会直接生成 Excel，不需要重新上传。",
    pages: "页", lang: "识别语言",
  },
  en: {
    quota: "Free allowance: 1 full recognition per tool, account and IP; admins get 10 per tool daily. After that the all-tools pass is better value (7 days ¥29 / 30 days ¥99). Files are processed only in your browser, never uploaded.",
    start: "Recognize the whole PDF", cancel: "Cancel", copy: "Copy all text", copied: "Copied",
    recognizing: "Recognizing page {n}/{total}", building: "Building searchable PDF, Word and Excel…",
    done: "Done: searchable PDF, Word and TXT are ready; see the Excel note below.",
    partial: "Cancelled. The {n} recognized page(s) are kept and can be saved.",
    failed: "This did not finish. Check the PDF opens normally and is not encrypted, then retry; your file stays on this device.",
    searchableFail: "The searchable PDF could not be built (the file may be encrypted). Word, Excel and TXT are provided instead.",
    excelOk: "Excel created from the recognized text: {pages} worksheet(s), structure score {score}%.",
    excelFail: "No stable table columns were found, so no misleading Excel was forced. Try “Continue to Excel” with the searchable PDF.",
    lowConf: "{n} line(s) look uncertain and were kept as-is. Check names, dates and amounts against the original.",
    toExcel: "Continue to Excel with this result", toWord: "Continue to Word with this result",
    editHint: "You can edit the text below; Copy and TXT use your edited version, while searchable PDF, Word and Excel use the recognized text.",
    fromXlsx: "This scanned PDF was continued from PDF to Excel. Excel will be created right after recognition, no re-upload needed.",
    pages: "pages", lang: "Recognition language",
  },
  ja: {
    quota: "無料枠：ツール・アカウント・IPごとに全文認識1回無料、管理者は1日10回。超過後は全ツールパス（7日29元／30日99元）がお得です。ファイルはブラウザ内でのみ処理し、アップロードしません。",
    start: "PDF全体を認識", cancel: "キャンセル", copy: "全文をコピー", copied: "コピー済み",
    recognizing: "{n}/{total} ページを認識中", building: "検索可能なPDF・Word・Excelを生成中…",
    done: "完了：検索可能なPDF・Word・TXTができました。Excelは下記の注記をご覧ください。",
    partial: "キャンセルしました。認識済みの{n}ページは保存できます。",
    failed: "完了できませんでした。PDFが開けること、暗号化されていないことを確認して再試行してください。",
    searchableFail: "検索可能なPDFを生成できませんでした（暗号化の可能性）。Word・Excel・TXTを提供します。",
    excelOk: "認識結果からExcelを作成：{pages}シート、構造スコア{score}%。",
    excelFail: "安定した表構造が見つからないため、Excelは強制生成していません。下の「Excelへ進む」をお試しください。",
    lowConf: "自信の低い行が{n}行あります。氏名・日付・金額を原本と照合してください。",
    toExcel: "この結果でExcelへ進む", toWord: "この結果でWordへ進む",
    editHint: "下のテキストは編集できます。コピーとTXTは編集後、検索可能なPDF・Word・Excelは認識結果を使用します。",
    fromXlsx: "PDF→Excelから引き継いだスキャンです。認識後すぐにExcelを生成します。",
    pages: "ページ", lang: "認識言語",
  },
  ko: {
    quota: "무료 한도: 도구·계정·IP당 전체 인식 1회 무료, 관리자는 도구당 하루 10회. 이후에는 전체 도구 패스(7일 29위안/30일 99위안)가 더 유리합니다. 파일은 브라우저에서만 처리되며 업로드되지 않습니다.",
    start: "PDF 전체 인식", cancel: "취소", copy: "전체 복사", copied: "복사됨",
    recognizing: "{n}/{total}페이지 인식 중", building: "검색 가능한 PDF·Word·Excel 생성 중…",
    done: "완료: 검색 가능한 PDF·Word·TXT가 준비됐습니다. Excel은 아래 안내를 확인하세요.",
    partial: "취소했습니다. 인식된 {n}페이지는 저장할 수 있습니다.",
    failed: "완료하지 못했습니다. PDF가 열리고 암호화되지 않았는지 확인 후 다시 시도하세요.",
    searchableFail: "검색 가능한 PDF를 만들지 못했습니다(암호화 가능성). Word·Excel·TXT를 제공합니다.",
    excelOk: "인식 결과로 Excel 생성: 워크시트 {pages}개, 구조 점수 {score}%.",
    excelFail: "안정적인 표 열 구조가 없어 Excel을 억지로 만들지 않았습니다. 아래 'Excel로 계속'을 시도하세요.",
    lowConf: "확신이 낮은 줄이 {n}줄 있습니다. 이름·날짜·금액을 원본과 대조하세요.",
    toExcel: "이 결과로 Excel 계속하기", toWord: "이 결과로 Word 계속하기",
    editHint: "아래 텍스트는 수정할 수 있습니다. 복사와 TXT는 수정본, 검색 가능한 PDF·Word·Excel은 인식 결과를 사용합니다.",
    fromXlsx: "PDF→Excel에서 이어진 스캔 파일입니다. 인식 후 바로 Excel을 만듭니다.",
    pages: "페이지", lang: "인식 언어",
  },
  fr: {
    quota: "Quota gratuit : 1 reconnaissance complète par outil, compte et IP ; les administrateurs ont 10 par outil et par jour. Ensuite, le pass tous outils est plus avantageux (7 jours 29 ¥ / 30 jours 99 ¥). Les fichiers restent dans votre navigateur, sans envoi.",
    start: "Reconnaître tout le PDF", cancel: "Annuler", copy: "Copier tout le texte", copied: "Copié",
    recognizing: "Reconnaissance de la page {n}/{total}", building: "Création du PDF consultable, Word et Excel…",
    done: "Terminé : PDF consultable, Word et TXT prêts ; voir la note Excel ci-dessous.",
    partial: "Annulé. Les {n} page(s) reconnue(s) sont conservées et enregistrables.",
    failed: "Échec. Vérifiez que le PDF s’ouvre et n’est pas chiffré, puis réessayez ; le fichier reste sur cet appareil.",
    searchableFail: "Le PDF consultable n’a pas pu être créé (fichier peut-être chiffré). Word, Excel et TXT sont fournis.",
    excelOk: "Excel créé depuis le texte reconnu : {pages} feuille(s), score de structure {score} %.",
    excelFail: "Aucune colonne de tableau stable ; aucun Excel trompeur n’a été forcé. Essayez « Continuer vers Excel ».",
    lowConf: "{n} ligne(s) incertaine(s) conservée(s). Vérifiez noms, dates et montants sur l’original.",
    toExcel: "Continuer vers Excel avec ce résultat", toWord: "Continuer vers Word avec ce résultat",
    editHint: "Le texte ci-dessous est modifiable ; Copier et TXT utilisent votre version, le PDF consultable, Word et Excel le texte reconnu.",
    fromXlsx: "Ce PDF numérisé vient de PDF vers Excel. Excel sera créé juste après la reconnaissance.",
    pages: "pages", lang: "Langue de reconnaissance",
  },
  de: {
    quota: "Gratiskontingent: 1 vollständige Erkennung pro Werkzeug, Konto und IP; Admins 10 pro Werkzeug täglich. Danach lohnt sich der Alle-Werkzeuge-Pass (7 Tage 29 ¥ / 30 Tage 99 ¥). Dateien werden nur im Browser verarbeitet, nie hochgeladen.",
    start: "Gesamtes PDF erkennen", cancel: "Abbrechen", copy: "Gesamten Text kopieren", copied: "Kopiert",
    recognizing: "Seite {n}/{total} wird erkannt", building: "Durchsuchbares PDF, Word und Excel werden erstellt…",
    done: "Fertig: durchsuchbares PDF, Word und TXT bereit; Excel-Hinweis unten beachten.",
    partial: "Abgebrochen. Die {n} erkannten Seiten bleiben erhalten und speicherbar.",
    failed: "Nicht abgeschlossen. Prüfen Sie, ob sich das PDF öffnen lässt und nicht verschlüsselt ist, dann erneut versuchen.",
    searchableFail: "Das durchsuchbare PDF konnte nicht erstellt werden (evtl. verschlüsselt). Word, Excel und TXT werden bereitgestellt.",
    excelOk: "Excel aus erkanntem Text erstellt: {pages} Blatt/Blätter, Strukturwert {score} %.",
    excelFail: "Keine stabile Tabellenstruktur gefunden; kein irreführendes Excel erzwungen. „Weiter zu Excel“ versuchen.",
    lowConf: "{n} Zeile(n) unsicher und unverändert übernommen. Namen, Daten und Beträge mit dem Original vergleichen.",
    toExcel: "Mit diesem Ergebnis zu Excel", toWord: "Mit diesem Ergebnis zu Word",
    editHint: "Text unten ist editierbar; Kopieren und TXT nutzen Ihre Fassung, durchsuchbares PDF, Word und Excel den erkannten Text.",
    fromXlsx: "Dieses Scan-PDF kommt aus PDF zu Excel. Excel wird direkt nach der Erkennung erstellt.",
    pages: "Seiten", lang: "Erkennungssprache",
  },
  es: {
    quota: "Cuota gratuita: 1 reconocimiento completo por herramienta, cuenta e IP; administradores, 10 por herramienta al día. Después compensa el pase de todas las herramientas (7 días 29 ¥ / 30 días 99 ¥). Los archivos solo se procesan en tu navegador, sin subidas.",
    start: "Reconocer todo el PDF", cancel: "Cancelar", copy: "Copiar todo el texto", copied: "Copiado",
    recognizing: "Reconociendo la página {n}/{total}", building: "Creando PDF buscable, Word y Excel…",
    done: "Listo: PDF buscable, Word y TXT preparados; revisa la nota de Excel abajo.",
    partial: "Cancelado. Se conservan las {n} página(s) reconocida(s) y se pueden guardar.",
    failed: "No se completó. Comprueba que el PDF se abre y no está cifrado, y reintenta; el archivo sigue en este dispositivo.",
    searchableFail: "No se pudo crear el PDF buscable (quizá está cifrado). Se ofrecen Word, Excel y TXT.",
    excelOk: "Excel creado desde el texto reconocido: {pages} hoja(s), estructura {score} %.",
    excelFail: "No se hallaron columnas estables; no se forzó un Excel engañoso. Prueba «Continuar a Excel».",
    lowConf: "{n} línea(s) dudosa(s) conservada(s). Compara nombres, fechas e importes con el original.",
    toExcel: "Continuar a Excel con este resultado", toWord: "Continuar a Word con este resultado",
    editHint: "El texto de abajo se puede editar; Copiar y TXT usan tu versión, y el PDF buscable, Word y Excel el texto reconocido.",
    fromXlsx: "Este PDF escaneado viene de PDF a Excel. Excel se creará justo después del reconocimiento.",
    pages: "páginas", lang: "Idioma de reconocimiento",
  },
  pt: {
    quota: "Cota gratuita: 1 reconhecimento completo por ferramenta, conta e IP; administradores, 10 por ferramenta ao dia. Depois vale o passe de todas as ferramentas (7 dias ¥29 / 30 dias ¥99). Os arquivos são processados só no navegador, sem envio.",
    start: "Reconhecer todo o PDF", cancel: "Cancelar", copy: "Copiar todo o texto", copied: "Copiado",
    recognizing: "Reconhecendo a página {n}/{total}", building: "Criando PDF pesquisável, Word e Excel…",
    done: "Pronto: PDF pesquisável, Word e TXT gerados; veja a nota do Excel abaixo.",
    partial: "Cancelado. As {n} página(s) reconhecida(s) foram mantidas e podem ser salvas.",
    failed: "Não concluiu. Verifique se o PDF abre e não está criptografado e tente de novo; o arquivo fica neste dispositivo.",
    searchableFail: "Não foi possível criar o PDF pesquisável (talvez criptografado). Word, Excel e TXT estão disponíveis.",
    excelOk: "Excel criado do texto reconhecido: {pages} planilha(s), estrutura {score}%.",
    excelFail: "Nenhuma coluna estável encontrada; nenhum Excel enganoso foi forçado. Tente “Continuar para Excel”.",
    lowConf: "{n} linha(s) incerta(s) mantida(s). Confira nomes, datas e valores no original.",
    toExcel: "Continuar para Excel com este resultado", toWord: "Continuar para Word com este resultado",
    editHint: "O texto abaixo pode ser editado; Copiar e TXT usam sua versão, e PDF pesquisável, Word e Excel usam o texto reconhecido.",
    fromXlsx: "Este PDF digitalizado veio de PDF para Excel. O Excel será criado logo após o reconhecimento.",
    pages: "páginas", lang: "Idioma de reconhecimento",
  },
  ar: {
    quota: "الحصة المجانية: تعرّف كامل واحد لكل أداة وحساب وعنوان IP، وللمسؤولين 10 يومياً لكل أداة. بعد ذلك تكون باقة كل الأدوات أوفر (7 أيام 29 يوان / 30 يوماً 99 يوان). تتم المعالجة في متصفحك فقط دون رفع الملفات.",
    start: "التعرّف على PDF كاملاً", cancel: "إلغاء", copy: "نسخ النص كاملاً", copied: "تم النسخ",
    recognizing: "جارٍ التعرّف على الصفحة {n}/{total}", building: "جارٍ إنشاء PDF قابل للبحث وWord وExcel…",
    done: "اكتمل: PDF القابل للبحث وWord وTXT جاهزة؛ راجع ملاحظة Excel أدناه.",
    partial: "أُلغي. تم الاحتفاظ بـ{n} صفحة متعرّف عليها ويمكن حفظها.",
    failed: "لم يكتمل. تأكد أن PDF يفتح وليس مشفراً ثم أعد المحاولة؛ يبقى الملف على هذا الجهاز.",
    searchableFail: "تعذر إنشاء PDF القابل للبحث (ربما مشفر). تم توفير Word وExcel وTXT بدلاً منه.",
    excelOk: "أُنشئ Excel من النص المتعرّف عليه: {pages} ورقة، درجة البنية {score}٪.",
    excelFail: "لم تُوجد أعمدة جدول مستقرة، فلم يُفرض Excel مضلل. جرّب «المتابعة إلى Excel».",
    lowConf: "يوجد {n} سطر غير مؤكد أُبقي كما هو. قارن الأسماء والتواريخ والمبالغ بالأصل.",
    toExcel: "المتابعة إلى Excel بهذه النتيجة", toWord: "المتابعة إلى Word بهذه النتيجة",
    editHint: "يمكن تحرير النص أدناه؛ يستخدم النسخ وTXT نسختك، بينما يستخدم PDF القابل للبحث وWord وExcel النص المتعرّف عليه.",
    fromXlsx: "هذا PDF الممسوح جاء من PDF إلى Excel. سيُنشأ Excel مباشرة بعد التعرّف.",
    pages: "صفحات", lang: "لغة التعرّف",
  },
};

const RENDER_SCALE = 2.2;
const LANGS: Array<[string, string]> = [
  ["chi_sim+eng", "简体中文 + English"],
  ["chi_tra+eng", "繁體中文 + English"],
  ["eng", "English"],
  ["jpn+eng", "日本語 + English"],
  ["kor+eng", "한국어 + English"],
  ["fra+eng", "Français + English"],
  ["deu+eng", "Deutsch + English"],
  ["spa+eng", "Español + English"],
  ["por+eng", "Português + English"],
  ["ara+eng", "العربية + English"],
];

type PageResult = { page: number; text: string; lines: OcrPageText["lines"]; tokens: PositionedTextToken[]; low: number };

export default function PdfOcrWorkbench() {
  const { lang } = useLingxiLang();
  const c = COPY[lang] || COPY.en;
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [pages, setPages] = useState(0);
  const [ocrLang, setOcrLang] = useState("chi_sim+eng");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [outputs, setOutputs] = useState<ToolResultFile[]>([]);
  const [copied, setCopied] = useState(false);
  const [handoffSource, setHandoffSource] = useState("");
  const stop = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const file = files[0] || null;

  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    let alive = true;
    const id = new URL(window.location.href).searchParams.get("handoff");
    if (!id) return;
    void consumeToolHandoff(id).then((payload) => {
      if (!alive || !payload?.files?.length) return;
      setFiles(payload.files.slice(0, 1));
      setHandoffSource(payload.sourceSlug);
      const clean = new URL(window.location.href);
      clean.searchParams.delete("handoff");
      history.replaceState(history.state, "", clean.pathname + clean.search + clean.hash);
    }).catch(() => {});
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let alive = true;
    if (!file) { setPages(0); return; }
    void openPdf(file)
      .then((pdf) => { if (alive) setPages(pdf.numPages); pdf.destroy?.(); })
      .catch(() => { if (alive) setPages(0); });
    return () => { alive = false; };
  }, [file]);

  function reset() {
    setText(""); setError(""); setNotes([]); setOutputs([]); setCopied(false); setStage("");
  }

  async function buildOutputs(source: File, results: PageResult[], partial: boolean) {
    const base = source.name.replace(/\.pdf$/i, "") || "ocr";
    const found: string[] = [];
    const filesOut: ToolResultFile[] = [];
    setStage(c.building);
    // 1) Searchable double-layer PDF — the archive-grade output.
    try {
      const searchable = await buildSearchablePdf(
        source,
        results.map((r) => ({ page: r.page, lines: r.lines })),
      );
      filesOut.push({
        name: `${base}-searchable.pdf`, blob: searchable.blob,
        mime: "application/pdf", size: searchable.blob.size,
      });
    } catch {
      found.push(c.searchableFail);
    }
    // 2) Word from cleaned per-page text.
    try {
      const docx = await buildEditableDocx(results.map((r) => r.text), `${base}.docx`);
      filesOut.push(docx);
    } catch { /* TXT below still covers the text */ }
    // 3) Excel whenever a stable table structure exists — always attempted,
    //    not only when arriving from PDF-to-Excel.
    try {
      const xlsx = await positionedTextPagesToXlsx(
        source.name,
        results.map((r) => ({ name: `Page ${r.page}`, tokens: r.tokens })),
      );
      filesOut.push({
        name: xlsx.name, blob: xlsx.blob,
        mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        size: xlsx.blob.size,
      });
      found.push(c.excelOk.replace("{pages}", String(xlsx.pages)).replace("{score}", String(Math.round(xlsx.confidence * 100))));
    } catch {
      found.push(c.excelFail);
    }
    const low = results.reduce((sum, r) => sum + r.low, 0);
    if (low) found.push(c.lowConf.replace("{n}", String(low)));
    setOutputs(filesOut);
    setNotes(found);
    setStage(partial ? c.partial.replace("{n}", String(results.length)) : c.done);
  }

  async function run() {
    if (!file || controller.current) return;
    const abort = new AbortController();
    controller.current = abort;
    stop.current = false;
    setBusy(true);
    reset();
    setStage(ocrCopy(lang).loading);
    let worker: any = null;
    let pdf: any = null;
    const results: PageResult[] = [];
    try {
      worker = await createOcrWorker(ocrLang, { signal: abort.signal });
      try {
        await worker.setParameters({
          tessedit_pageseg_mode: scenePsm("scan"),
          preserve_interword_spaces: "1",
          user_defined_dpi: "300",
        });
      } catch { /* older runtime: defaults still work */ }
      pdf = await openPdf(file);
      const total = pdf.numPages;
      for (let n = 1; n <= total; n++) {
        if (stop.current || abort.signal.aborted) break;
        setStage(c.recognizing.replace("{n}", String(n)).replace("{total}", String(total)));
        const rendered = await renderPdfPage(pdf, n, RENDER_SCALE);
        try {
          const raw = await canvasToBlob(rendered.canvas, "image/png", 1);
          const prep = await prepareOcrImage(raw, "scan");
          const recognized = await worker.recognize(prep.blob, {}, { text: true, blocks: true });
          const lines = extractOcrLines(recognized.data.blocks, n, prep.scaleBack);
          const pageText = lines.length
            ? lines.map((l) => l.text).join("\n")
            : cleanOcrText(String(recognized.data.text || ""));
          results.push({
            page: n,
            text: pageText,
            lines: lines.filter((l) => l.bbox).map((l) => ({
              text: l.text,
              x: l.bbox!.x0 / RENDER_SCALE,
              y: l.bbox!.y0 / RENDER_SCALE,
              width: (l.bbox!.x1 - l.bbox!.x0) / RENDER_SCALE,
              height: (l.bbox!.y1 - l.bbox!.y0) / RENDER_SCALE,
            })),
            tokens: extractWordTokens(recognized.data.blocks, prep.scaleBack).map((t) => ({
              ...t,
              x: t.x / RENDER_SCALE, y: t.y / RENDER_SCALE,
              width: t.width / RENDER_SCALE, height: t.height / RENDER_SCALE,
            })),
            low: lines.filter((l) => l.confidence > 0 && l.confidence < 60).length,
          });
          setText(results.map((r) => `===== Page ${r.page} =====\n${r.text}`).join("\n\n"));
        } finally {
          rendered.canvas.width = rendered.canvas.height = 1;
        }
      }
      if (!results.some((r) => r.text.trim())) throw new Error("OCR_EMPTY");
      await buildOutputs(file, results, results.length < total);
    } catch (cause) {
      const cancelled = abort.signal.aborted || stop.current;
      if (cancelled && results.some((r) => r.text.trim()) && file) {
        await buildOutputs(file, results, true).catch(() => setError(c.failed));
      } else {
        setStage("");
        setError(
          cancelled ? ocrCopy(lang).cancelled
            : cause instanceof Error && cause.message === "OCR_EMPTY" ? ocrCopy(lang).empty
            : c.failed,
        );
      }
    } finally {
      try { await worker?.terminate(); } catch {}
      try { pdf?.destroy?.(); } catch {}
      controller.current = null;
      setBusy(false);
    }
  }

  async function go(slug: string) {
    const carry = outputs.find((f) => f.mime === "application/pdf")
      || (file ? { name: file.name, blob: file, mime: "application/pdf", size: file.size } : null);
    if (!carry) return;
    try {
      const token = await createToolHandoff("pdf-ocr", [carry]);
      router.push(`/tools/${slug}?handoff=${encodeURIComponent(token)}`);
    } catch {
      setError(c.failed);
    }
  }

  const results: ToolResultFile[] = [...outputs];
  if (text && file) {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    results.push({
      name: `${file.name.replace(/\.pdf$/i, "") || "ocr"}.txt`,
      blob, mime: "text/plain", size: blob.size,
    });
  }

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">
        {c.quota}
        {pages ? ` · ${pages} ${c.pages}` : ""}
      </p>
      <FileDropzone
        accept="application/pdf,.pdf" files={files} disabled={busy} kind="pdf" maxSizeMB={200}
        onChange={(rows) => { setFiles(rows); reset(); setHandoffSource(""); }}
      />
      {handoffSource === "pdf-to-xlsx" && (
        <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm text-[var(--lx-muted)]">{c.fromXlsx}</p>
      )}
      <label className="flex flex-wrap items-center gap-3 text-sm text-[var(--lx-muted)]">
        {c.lang}
        <select
          value={ocrLang} onChange={(e) => setOcrLang(e.target.value)} disabled={busy}
          className="rounded-xl border px-3 py-2 text-[var(--lx-ink)]"
        >
          {LANGS.map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      <div className="flex flex-wrap gap-3">
        {file && !busy && (
          <button onClick={() => void run()} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)]">
            {c.start}
          </button>
        )}
        {busy && (
          <button
            onClick={() => { stop.current = true; controller.current?.abort(); }}
            className="rounded-xl border px-4 py-2"
          >
            {c.cancel}
          </button>
        )}
        {text && !busy && (
          <button
            onClick={() => {
              void navigator.clipboard?.writeText(text).then(() => setCopied(true)).catch(() => {});
            }}
            className="rounded-xl border px-5 py-2.5 text-sm"
          >
            {copied ? c.copied : c.copy}
          </button>
        )}
      </div>
      {stage && <p className="text-sm text-[var(--lx-muted)]">{stage}</p>}
      {notes.map((note, i) => (
        <p key={i} className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">{note}</p>
      ))}
      {text && (
        <>
          <p className="text-sm text-[var(--lx-muted)]">{c.editHint}</p>
          <textarea
            value={text} rows={18}
            onChange={(e) => { setText(e.target.value); setCopied(false); }}
            className="w-full rounded-2xl border p-4 font-mono text-sm"
          />
        </>
      )}
      {results.length > 0 && (
        <ResultPanel
          sourceSlug="pdf-ocr" files={results}
          messageZh="可搜索 PDF 与识别结果已生成。" messageEn="Searchable PDF and recognized results are ready."
        />
      )}
      {outputs.length > 0 && !busy && (
        <div className="flex flex-wrap gap-3">
          <button onClick={() => void go("pdf-to-xlsx")} className="rounded-xl border px-5 py-2.5 text-sm">{c.toExcel}</button>
          <button onClick={() => void go("pdf-to-word")} className="rounded-xl border px-5 py-2.5 text-sm">{c.toWord}</button>
        </div>
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
