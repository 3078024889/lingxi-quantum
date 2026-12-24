"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import FileDropzone from "./FileDropzone";
import ResultFileActions from "./ResultFileActions";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import { isFreeTranslationAcceptanceTool } from "@/lib/tools/commerce/free-acceptance";
import { TOOL_PASS_ENFORCED } from "@/lib/tools/commerce/tool-start-client";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import { translateSubtitleCues, type GlossaryTerm } from "@/lib/tools/autonomous/subtitle-local";
import {
  parseSubtitles, serializeSubtitles, bilingualCues, formatSubtitleTime,
  type ParsedSubtitles, type SubtitleCue, type SubtitleFormat,
} from "@/lib/tools/shared/subtitle-formats";
import { downloadBlob } from "@/lib/tools/shared/download";
import { filesToZip } from "@/lib/tools/shared/batch-files";

const LANGS = { zh: "中文", en: "English", ja: "日本語", ko: "한국어", fr: "Français", de: "Deutsch", es: "Español", pt: "Português", ar: "العربية" } as const;
type Mode = "translated" | "bilingual-top" | "bilingual-bottom";

const COPY: Record<LingxiLang, Record<string, string>> = {
  zh: { quota: "每天免费翻译 1 次（管理员每天 10 次），用完开通全场工具包更划算：7 天 29 元 / 30 天 99 元，100+ 工具随便用。", privacy: "字幕只在你的设备上翻译，不上传文字。首次使用需要下载语言包。支持 SRT、VTT、ASS、SSA、SBV，可批量添加多个文件。", source: "原语言", target: "目标语言", start: "开始翻译", cancel: "取消", working: "正在翻译", mode: "输出内容", only: "只要译文", biTop: "双语：译文在上", biBottom: "双语：原文在上", format: "输出格式", same: "与原文件相同", glossary: "术语表（可选，每行一条：原文=译文）", glossaryHint: "人名、品牌和专业词会按你写的译法固定下来。", download: "下载字幕", zip: "打包下载全部", burn: "把字幕烧录到视频", proof: "逐条校对（可直接修改译文）", failed: "翻译没有完成，请检查字幕文件或稍后重试。", sameLang: "原文语言和目标语言相同，请选择不同的目标语言。", cues: "条字幕", pass: "免费次数用完后，开通工具包即可继续下载。" },
  en: { quota: "One free translation a day (admins: 10 a day). After that, the all-tools pass is better value: 7 days ¥29 / 30 days ¥99 for 100+ tools.", privacy: "Subtitles are translated on your device only; no text is uploaded. A language pack downloads on first use. Supports SRT, VTT, ASS, SSA and SBV, in batches.", source: "Source", target: "Target", start: "Start translation", cancel: "Cancel", working: "Translating", mode: "Output", only: "Translation only", biTop: "Bilingual: translation first", biBottom: "Bilingual: original first", format: "Format", same: "Same as source", glossary: "Glossary (optional, one per line: source=target)", glossaryHint: "Names, brands and terms keep your chosen wording.", download: "Download subtitles", zip: "Download all as ZIP", burn: "Burn subtitles into a video", proof: "Review line by line (edit translations directly)", failed: "Translation did not finish. Check the file or retry later.", sameLang: "Source and target are the same. Pick a different target language.", cues: "cues", pass: "When the free turn is used up, a tools pass unlocks downloads." },
  ja: { quota: "毎日1回無料（管理者は10回）。以降は全ツールパスがお得です。", privacy: "字幕は端末内でのみ翻訳され、送信されません。SRT/VTT/ASS/SSA/SBV対応、一括処理可。", source: "原文", target: "訳文", start: "翻訳を開始", cancel: "キャンセル", working: "翻訳中", mode: "出力", only: "訳文のみ", biTop: "二言語：訳文が上", biBottom: "二言語：原文が上", format: "形式", same: "元と同じ", glossary: "用語集（任意、1行1件：原文=訳文）", glossaryHint: "人名やブランド名を固定できます。", download: "字幕をダウンロード", zip: "ZIPで一括ダウンロード", burn: "動画に字幕を焼き込む", proof: "1行ずつ確認・編集", failed: "翻訳が完了しませんでした。", sameLang: "原文と訳文が同じ言語です。", cues: "件", pass: "無料枠の後はツールパスで続けられます。" },
  ko: { quota: "매일 1회 무료(관리자 10회). 이후에는 전체 도구 이용권이 더 경제적입니다.", privacy: "자막은 기기에서만 번역되며 업로드되지 않습니다. SRT/VTT/ASS/SSA/SBV, 일괄 처리 지원.", source: "원문", target: "번역", start: "번역 시작", cancel: "취소", working: "번역 중", mode: "출력", only: "번역만", biTop: "이중 언어: 번역 위", biBottom: "이중 언어: 원문 위", format: "형식", same: "원본과 동일", glossary: "용어집(선택, 한 줄에 하나: 원문=번역)", glossaryHint: "이름과 브랜드 표기를 고정합니다.", download: "자막 다운로드", zip: "ZIP으로 모두 다운로드", burn: "영상에 자막 입히기", proof: "줄별로 확인·수정", failed: "번역이 완료되지 않았습니다.", sameLang: "원문과 번역 언어가 같습니다.", cues: "개", pass: "무료 횟수 후에는 이용권으로 계속할 수 있습니다." },
  fr: { quota: "Une traduction gratuite par jour (admin : 10). Ensuite, le pass tous outils est plus avantageux.", privacy: "Les sous-titres sont traduits sur votre appareil, sans envoi. SRT/VTT/ASS/SSA/SBV, par lot.", source: "Source", target: "Cible", start: "Lancer la traduction", cancel: "Annuler", working: "Traduction", mode: "Sortie", only: "Traduction seule", biTop: "Bilingue : traduction d'abord", biBottom: "Bilingue : original d'abord", format: "Format", same: "Comme la source", glossary: "Glossaire (optionnel, un par ligne : source=cible)", glossaryHint: "Noms et marques gardent votre formulation.", download: "Télécharger", zip: "Tout télécharger en ZIP", burn: "Incruster dans une vidéo", proof: "Relire ligne par ligne (modifiable)", failed: "La traduction n'a pas abouti.", sameLang: "Source et cible identiques.", cues: "répliques", pass: "Après l'essai gratuit, le pass débloque les téléchargements." },
  de: { quota: "Eine kostenlose Übersetzung pro Tag (Admin: 10). Danach lohnt sich der Alle-Werkzeuge-Pass.", privacy: "Untertitel werden nur auf deinem Gerät übersetzt, nichts wird hochgeladen. SRT/VTT/ASS/SSA/SBV, Stapel möglich.", source: "Quelle", target: "Ziel", start: "Übersetzung starten", cancel: "Abbrechen", working: "Übersetzen", mode: "Ausgabe", only: "Nur Übersetzung", biTop: "Zweisprachig: Übersetzung oben", biBottom: "Zweisprachig: Original oben", format: "Format", same: "Wie Quelle", glossary: "Glossar (optional, je Zeile: Quelle=Ziel)", glossaryHint: "Namen und Marken bleiben wie angegeben.", download: "Herunterladen", zip: "Alle als ZIP", burn: "In Video einbrennen", proof: "Zeile für Zeile prüfen (editierbar)", failed: "Übersetzung nicht abgeschlossen.", sameLang: "Quelle und Ziel sind gleich.", cues: "Zeilen", pass: "Nach dem Gratiszugang schaltet der Pass Downloads frei." },
  es: { quota: "Una traducción gratis al día (admin: 10). Después, el pase de herramientas sale mejor.", privacy: "Los subtítulos se traducen solo en tu dispositivo, sin subir texto. SRT/VTT/ASS/SSA/SBV, por lotes.", source: "Origen", target: "Destino", start: "Iniciar traducción", cancel: "Cancelar", working: "Traduciendo", mode: "Salida", only: "Solo traducción", biTop: "Bilingüe: traducción arriba", biBottom: "Bilingüe: original arriba", format: "Formato", same: "Como el origen", glossary: "Glosario (opcional, uno por línea: origen=destino)", glossaryHint: "Nombres y marcas quedan como los escribas.", download: "Descargar", zip: "Descargar todo en ZIP", burn: "Quemar en un vídeo", proof: "Revisar línea por línea (editable)", failed: "La traducción no terminó.", sameLang: "Origen y destino coinciden.", cues: "líneas", pass: "Tras el turno gratis, el pase desbloquea las descargas." },
  pt: { quota: "Uma tradução grátis por dia (admin: 10). Depois, o passe de ferramentas compensa mais.", privacy: "As legendas são traduzidas só no seu aparelho, sem envio. SRT/VTT/ASS/SSA/SBV, em lote.", source: "Origem", target: "Destino", start: "Iniciar tradução", cancel: "Cancelar", working: "Traduzindo", mode: "Saída", only: "Só tradução", biTop: "Bilíngue: tradução em cima", biBottom: "Bilíngue: original em cima", format: "Formato", same: "Como a origem", glossary: "Glossário (opcional, um por linha: origem=destino)", glossaryHint: "Nomes e marcas ficam como você escrever.", download: "Baixar", zip: "Baixar tudo em ZIP", burn: "Queimar num vídeo", proof: "Revisar linha a linha (editável)", failed: "A tradução não terminou.", sameLang: "Origem e destino iguais.", cues: "linhas", pass: "Após o turno grátis, o passe libera os downloads." },
  ar: { quota: "ترجمة مجانية واحدة يومياً (المسؤول: 10). بعدها باقة جميع الأدوات أوفر.", privacy: "تُترجم الترجمة على جهازك فقط دون رفع أي نص. يدعم SRT/VTT/ASS/SSA/SBV والدفعات.", source: "المصدر", target: "الهدف", start: "ابدأ الترجمة", cancel: "إلغاء", working: "جارٍ الترجمة", mode: "الإخراج", only: "الترجمة فقط", biTop: "ثنائي اللغة: الترجمة أولاً", biBottom: "ثنائي اللغة: الأصل أولاً", format: "التنسيق", same: "مثل المصدر", glossary: "المسرد (اختياري، واحد في كل سطر: المصدر=الهدف)", glossaryHint: "تبقى الأسماء والعلامات كما تكتبها.", download: "تنزيل", zip: "تنزيل الكل ZIP", burn: "حرق الترجمة في فيديو", proof: "مراجعة سطراً بسطر (قابل للتحرير)", failed: "لم تكتمل الترجمة.", sameLang: "المصدر والهدف متماثلان.", cues: "سطراً", pass: "بعد الدور المجاني تفتح الباقة التنزيلات." },
};

type Job = { file: File; parsed: ParsedSubtitles; translated: SubtitleCue[] | null };

function parseGlossary(raw: string): GlossaryTerm[] {
  return raw.split("\n").map((line) => {
    const at = line.indexOf("=");
    if (at < 1) return null;
    const source = line.slice(0, at).trim();
    const target = line.slice(at + 1).trim();
    return source && target ? { source, target } : null;
  }).filter((t): t is GlossaryTerm => Boolean(t)).slice(0, 200);
}

export default function SubtitleTranslateWorkbench() {
  const { lang } = useLingxiLang();
  const c = COPY[lang] ?? COPY.en;
  const [jobs, setJobs] = useState<Job[]>([]);
  const [source, setSource] = useState("zh");
  const [target, setTarget] = useState("en");
  const [mode, setMode] = useState<Mode>("translated");
  const [format, setFormat] = useState<"same" | SubtitleFormat>("same");
  const [glossary, setGlossary] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [delivered, setDelivered] = useState<{ blob: Blob; name: string } | null>(null);
  const active = useRef<AbortController | null>(null);
  const downloadAuthorized = isFreeTranslationAcceptanceTool("subtitle-translate") || TOOL_PASS_ENFORCED;

  async function acceptFiles(files: File[]) {
    setError(""); setDelivered(null);
    try {
      const next: Job[] = [];
      for (const file of files.slice(0, 20)) {
        next.push({ file, parsed: parseSubtitles(await file.text(), file.name), translated: null });
      }
      setJobs(next);
    } catch {
      setJobs([]); setError(c.failed);
    }
  }

  async function run() {
    if (!jobs.length || busy || source === target) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true); setError(""); setDelivered(null);
    try {
      const terms = parseGlossary(glossary);
      const done: Job[] = [];
      for (const [index, job] of jobs.entries()) {
        const translated = await translateSubtitleCues(
          job.parsed.cues, target, source, controller.signal,
          { glossary: terms, onProgress: (n, total) => setProgress(`${index + 1}/${jobs.length} · ${n}/${total}`) },
        );
        done.push({ ...job, translated });
        setJobs([...done, ...jobs.slice(index + 1)]);
      }
    } catch {
      if (!controller.signal.aborted) setError(c.failed);
    } finally {
      active.current = null; setBusy(false); setProgress("");
    }
  }

  function outputFor(job: Job): { name: string; blob: Blob } | null {
    if (!job.translated) return null;
    const outFormat = format === "same" ? job.parsed.format : format;
    const cues = mode === "translated"
      ? job.translated
      : bilingualCues(job.parsed.cues, job.translated, mode === "bilingual-top" ? "translated-first" : "original-first");
    const text = serializeSubtitles(cues, outFormat, { assHeader: job.parsed.assHeader });
    const stem = job.file.name.replace(/\.[^.]+$/, "");
    const suffix = mode === "translated" ? target : `${source}-${target}`;
    const mime = outFormat === "vtt" ? "text/vtt" : outFormat === "srt" ? "application/x-subrip" : "text/plain";
    return { name: `${stem}.${suffix}.${outFormat}`, blob: new Blob([text], { type: `${mime};charset=utf-8` }) };
  }

  async function downloadAll() {
    const outputs = jobs.map(outputFor).filter((o): o is { name: string; blob: Blob } => Boolean(o));
    if (!outputs.length) return;
    try {
      if (outputs.length === 1) {
        await downloadBlob(outputs[0].blob, outputs[0].name);
        setDelivered(outputs[0]);
      } else {
        const zip = await filesToZip(outputs, "lingxifield-subtitles.zip");
        await downloadBlob(zip.blob, zip.name);
        setDelivered(zip);
      }
    } catch { setError(c.failed); }
  }

  const ready = jobs.length > 0 && jobs.every((j) => j.translated);
  const selectClass = "ml-2 rounded-xl border px-3 py-2";

  return (
    <div className="space-y-4">
      <p className="text-sm text-[var(--lx-muted)]">{c.quota}</p>
      <p className="text-sm text-[var(--lx-muted)]">{c.privacy}</p>
      {delivered && <ResultFileActions blob={delivered.blob} name={delivered.name} />}
      <FileDropzone
        accept=".srt,.vtt,.ass,.ssa,.sbv,text/plain,text/vtt"
        multiple maxFiles={20} maxSizeMB={5}
        files={jobs.map((j) => j.file)}
        normalizeDocuments={false} disabled={busy} kind="subtitle"
        onChange={(files) => void acceptFiles(files)}
      />
      {jobs.length > 0 && (
        <ul className="space-y-1 text-sm text-[var(--lx-muted)]">
          {jobs.map((job) => (
            <li key={job.file.name + job.file.size}>
              {job.file.name} · {job.parsed.format.toUpperCase()} · {job.parsed.cues.length} {c.cues}
              {job.translated ? " ✓" : ""}
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">{c.source}
          <select disabled={busy} value={source} onChange={(e) => setSource(e.target.value)} className={selectClass}>
            {Object.entries(LANGS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
        <label className="text-sm">{c.target}
          <select disabled={busy} value={target} onChange={(e) => setTarget(e.target.value)} className={selectClass}>
            {Object.entries(LANGS).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
          </select>
        </label>
        <label className="text-sm">{c.mode}
          <select disabled={busy} value={mode} onChange={(e) => setMode(e.target.value as Mode)} className={selectClass}>
            <option value="translated">{c.only}</option>
            <option value="bilingual-top">{c.biTop}</option>
            <option value="bilingual-bottom">{c.biBottom}</option>
          </select>
        </label>
        <label className="text-sm">{c.format}
          <select disabled={busy} value={format} onChange={(e) => setFormat(e.target.value as "same" | SubtitleFormat)} className={selectClass}>
            <option value="same">{c.same}</option>
            <option value="srt">SRT</option>
            <option value="vtt">WebVTT</option>
            <option value="ass">ASS</option>
            <option value="sbv">SBV</option>
            <option value="txt">TXT</option>
          </select>
        </label>
      </div>
      <label className="block text-sm">{c.glossary}
        <textarea
          value={glossary} disabled={busy} rows={3}
          onChange={(e) => setGlossary(e.target.value)}
          placeholder={"LingxiField=灵犀场\nCopernicus SI=哥白尼 SI"}
          className="mt-1 w-full rounded-2xl border bg-[var(--lx-soft)] p-3 text-sm"
        />
        <span className="text-xs text-[var(--lx-muted)]">{c.glossaryHint}</span>
      </label>
      {jobs.length > 0 && source === target && <p role="status">{c.sameLang}</p>}
      {jobs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={busy || source === target} onClick={() => void run()} className="min-h-11 rounded-xl border px-4 py-2 disabled:opacity-50">
            {busy ? `${c.working} ${progress}` : c.start}
          </button>
          {busy && (
            <button onClick={() => active.current?.abort()} className="min-h-11 rounded-xl border px-4 py-2">{c.cancel}</button>
          )}
        </div>
      )}
      {ready && (
        <>
          <details className="rounded-2xl border p-4" open={jobs.length === 1}>
            <summary className="cursor-pointer text-sm font-medium">{c.proof}</summary>
            <div className="mt-3 max-h-[32rem] space-y-4 overflow-auto">
              {jobs.map((job, jobIndex) => (
                <div key={job.file.name + job.file.size} className="space-y-2">
                  {jobs.length > 1 && <p className="text-sm font-medium">{job.file.name}</p>}
                  {job.parsed.cues.map((cue, cueIndex) => (
                    <div key={cueIndex} className="grid gap-2 sm:grid-cols-[7rem_1fr_1fr]">
                      <span className="text-xs tabular-nums text-[var(--lx-muted)]">
                        {formatSubtitleTime(cue.start, "srt")}
                      </span>
                      <p className="whitespace-pre-wrap text-sm text-[var(--lx-muted)]">{cue.text}</p>
                      <textarea
                        aria-label={`${job.file.name} ${cueIndex + 1}`}
                        rows={Math.max(1, (job.translated?.[cueIndex]?.text || "").split("\n").length)}
                        value={job.translated?.[cueIndex]?.text || ""}
                        onChange={(e) => setJobs((prev) => prev.map((j, ji) => ji !== jobIndex || !j.translated ? j : {
                          ...j,
                          translated: j.translated.map((t, ti) => ti === cueIndex ? { ...t, text: e.target.value } : t),
                        }))}
                        className="w-full rounded-xl border bg-[var(--lx-soft)] p-2 text-sm"
                      />
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </details>
          {downloadAuthorized ? (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" onClick={() => void downloadAll()} className="min-h-11 rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-[var(--lx-bg)]">
                {jobs.length > 1 ? c.zip : c.download}
              </button>
              <Link href="/tools/video-toolkit" className="text-sm underline">{c.burn} →</Link>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-[var(--lx-muted)]">{c.pass}</p>
              <ToolPassUpgradeLink />
            </div>
          )}
        </>
      )}
      {error && <p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
    </div>
  );
}
