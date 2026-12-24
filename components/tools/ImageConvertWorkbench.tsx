"use client";
import {usePathname} from 'next/navigation';
import Link from "next/link";
import {toolTitle} from '@/lib/tools/card-i18n';
import {useState} from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import ResultPanel from "@/components/tools/ResultPanel";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import type {ToolResultFile} from "@/lib/tools/types";
import {convertImage} from '@/lib/tools/shared/image-canvas';
type Props={output:"jpeg"|"png"|"webp";accept?:string;title:string;allowPngOutput?:boolean};
type C={quality:string;run:string;busy:string;ready:string;error:string};
const D:Record<LingxiLang,C>={
 zh:{quality:"输出质量",run:"开始转换",busy:"正在转换…",ready:"图片转换完成，可以核对结果后单独下载或打包下载。",error:"图片转换没有完成"},
 en:{quality:"Output quality",run:"Convert",busy:"Converting…",ready:"Conversion finished. Review the results, then download individually or as a ZIP.",error:"Image conversion did not finish"},
 ja:{quality:"出力品質",run:"変換",busy:"変換中…",ready:"変換が完了しました。確認後、個別または ZIP でダウンロードできます。",error:"画像変換を完了できませんでした"},
 ko:{quality:"출력 품질",run:"변환",busy:"변환 중…",ready:"변환이 완료되었습니다. 확인 후 개별 또는 ZIP으로 다운로드하세요.",error:"이미지 변환을 완료하지 못했습니다"},
 fr:{quality:"Qualité de sortie",run:"Convertir",busy:"Conversion…",ready:"Conversion terminée. Vérifiez les résultats puis téléchargez-les séparément ou en ZIP.",error:"La conversion n’a pas abouti"},
 de:{quality:"Ausgabequalität",run:"Konvertieren",busy:"Konvertierung…",ready:"Konvertierung abgeschlossen. Ergebnisse prüfen und einzeln oder als ZIP herunterladen.",error:"Bildkonvertierung fehlgeschlagen"},
 es:{quality:"Calidad de salida",run:"Convertir",busy:"Convirtiendo…",ready:"Conversión terminada. Revisa los resultados y descarga individualmente o en ZIP.",error:"No se pudo completar la conversión"},
 pt:{quality:"Qualidade de saída",run:"Converter",busy:"Convertendo…",ready:"Conversão concluída. Revise os resultados e baixe individualmente ou em ZIP.",error:"Não foi possível concluir a conversão"},
 ar:{quality:"جودة الإخراج",run:"تحويل",busy:"جارٍ التحويل…",ready:"اكتمل التحويل. راجع النتائج ثم نزّلها منفردة أو في ZIP.",error:"تعذر إكمال تحويل الصور"}
};
const FORMAT:Record<LingxiLang,string>={zh:'输出格式',en:'Output format',ja:'出力形式',ko:'출력 형식',fr:'Format de sortie',de:'Ausgabeformat',es:'Formato de salida',pt:'Formato de saída',ar:'صيغة الإخراج'};
const FORMAT_UNSUPPORTED:Record<LingxiLang,string>={zh:'此浏览器暂不支持生成该格式，请换用 JPG 或 PNG。',en:'This browser cannot create that format. Please choose JPG or PNG.',ja:'このブラウザーではこの形式を作成できません。JPG または PNG を選択してください。',ko:'이 브라우저에서는 이 형식을 만들 수 없습니다. JPG 또는 PNG를 선택하세요.',fr:'Ce navigateur ne peut pas créer ce format. Choisissez JPG ou PNG.',de:'Dieser Browser kann dieses Format nicht erstellen. Bitte JPG oder PNG wählen.',es:'Este navegador no puede crear ese formato. Elige JPG o PNG.',pt:'Este navegador não pode criar esse formato. Escolha JPG ou PNG.',ar:'لا يدعم هذا المتصفح إنشاء هذه الصيغة. اختر JPG أو PNG.'};
export default function ImageConvertWorkbench({output,accept="image/*",title,allowPngOutput=false}:Props){
 const{lang}=useLingxiLang();const pathname=usePathname();const localizedTitle=toolTitle(lang,pathname.split("/").filter(Boolean).pop()||"",title);const c=D[lang]??D.en;
 const[files,setFiles]=useState<File[]>([]),[quality,setQuality]=useState(.92),[busy,setBusy]=useState(false),[error,setError]=useState(""),[results,setResults]=useState<ToolResultFile[]>([]);
 const[selectedOutput,setSelectedOutput]=useState(output);
 async function run(){
  setBusy(true);setError("");setResults([]);
  try{
   const ext=selectedOutput==="jpeg"?"jpg":selectedOutput,out:ToolResultFile[]=[];
   for(const f of files){
    const {blob}=await convertImage(f,`image/${selectedOutput}`,Math.min(1,Math.max(.4,quality)));
    out.push({name:`${f.name.replace(/\.[^.]+$/,"")}.${ext}`,blob,mime:blob.type||`image/${selectedOutput}`,size:blob.size});
   }
   setResults(out);
  }catch(e){setError(e instanceof Error&&e.message==='IMAGE_OUTPUT_FORMAT_UNSUPPORTED'?FORMAT_UNSUPPORTED[lang]:c.error)}
  finally{setBusy(false)}
 }
 return <div className="space-y-4">
  <FileDropzone accept={accept} multiple append maxFiles={50} maxSizeMB={40} files={files} onChange={f=>{setFiles(f);setResults([]);setError("")}} disabled={busy} kind="image"/>
  {allowPngOutput&&<label className="block text-sm">{FORMAT[lang]}<select disabled={busy} value={selectedOutput} onChange={e=>{setSelectedOutput(e.target.value as 'jpeg'|'png');setResults([]);setError('')}} className="ml-3 rounded-lg border bg-[var(--lx-panel)] px-3 py-2"><option value="jpeg">JPG</option><option value="png">PNG</option></select></label>}
  {selectedOutput!=="png"&&<label className="block text-sm text-[var(--lx-muted)]">{c.quality}<input disabled={busy} type="range" min=".4" max="1" step=".05" value={quality} onChange={e=>{setQuality(Math.min(1,Math.max(.4,Number(e.target.value)||.92)));setResults([]);setError("")}} className="ml-3 align-middle"/><span className="ml-2">{Math.round(quality*100)}%</span></label>}
  <button disabled={!files.length||busy} onClick={run} className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm text-[var(--lx-bg)] disabled:opacity-40">{busy?c.busy:`${c.run} · ${allowPngOutput?'WebP → '+(selectedOutput==='jpeg'?'JPG':'PNG'):localizedTitle}`}</button>
  {!!results.length&&<ResultPanel files={results} messageZh={c.ready} messageEn={c.ready}/>}
  {error&&<p role="alert" className="text-sm text-[var(--lx-danger)]">{error}</p>}
  <p className="text-sm text-[var(--lx-muted)]"><Link href="/tools/image-converter" className="underline">{({zh:"需要任意格式互转？打开统一图片格式转换（批量50张）",en:"Need any-format conversion? Open the unified Image Format Converter (50 at once)",ja:"任意の形式変換は統一画像形式変換へ（最大50枚）",ko:"모든 형식 변환은 통합 이미지 형식 변환에서 (최대 50장)",fr:"Conversion tous formats : ouvrez le convertisseur unifié (50 à la fois)",de:"Alle Formate: zum einheitlichen Bildformat-Konverter (50 auf einmal)",es:"¿Cualquier formato? Abre el conversor unificado (50 a la vez)",pt:"Qualquer formato? Abra o conversor unificado (50 de uma vez)",ar:"لأي صيغة: افتح محول صيغ الصور الموحد (50 دفعة واحدة)"} as Record<LingxiLang,string>)[lang]}</Link></p>
 </div>;
}
