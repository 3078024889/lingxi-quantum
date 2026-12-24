import Link from "next/link";
import { buildSearchOptimizedToolMetadata } from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ImageWatermarkWorkbench from "@/components/tools/ImageWatermarkWorkbench";
// 与批量版共用同一工作台：单图精修入口，多图走批量版漏斗（见 note）
export default function Page() {
  return (
    <AdvancedToolPage
      title={<LxText zh="图片去水印" en="Image Watermark Remover" ja="画像の透かし除去" ko="이미지 워터마크 제거" fr="Supprimer un filigrane d'image" de="Wasserzeichen aus Bild entfernen" es="Quitar marca de agua de imagen" pt="Remover marca de água de imagem" ar="إزالة العلامة المائية من الصور" />}
      intro={<LxText
        zh="智能识别水印位置，框选或涂抹一次修复；图片只在浏览器本地处理，不上传。每天免费 1 次，管理员每天 10 次，工具包 7 天 29 元不限次。"
        en="Auto-detect the watermark, then repair by box or brush. Images stay in your browser — never uploaded. 1 free use daily (admins 10/day); ToolPass ¥29/7 days unlimited."
        ja="透かしを自動検出して枠・ブラシで修復。画像はブラウザ内のみで処理され、アップロードされません。1日1回無料（管理者10回）、パス7日29元で無制限。"
        ko="워터마크를 자동 감지해 상자·브러시로 복원합니다. 이미지는 브라우저에서만 처리되며 업로드되지 않습니다. 하루 1회 무료(관리자 10회), 이용권 7일 29위안 무제한."
        fr="Détection automatique du filigrane, réparation au cadre ou au pinceau. L'image reste dans le navigateur, sans envoi. 1 usage gratuit par jour (admins 10/jour) ; pass 29 ¥/7 jours illimité."
        de="Wasserzeichen automatisch erkennen und per Rahmen oder Pinsel reparieren. Bilder bleiben im Browser, kein Upload. 1× täglich gratis (Admins 10/Tag); Pass 29 ¥/7 Tage unbegrenzt."
        es="Detecta la marca de agua y repárala con marco o pincel. La imagen se queda en tu navegador, sin subirla. 1 uso gratis al día (administradores 10/día); pase 29 ¥/7 días ilimitado."
        pt="Detete a marca de água e repare com caixa ou pincel. A imagem fica no navegador, sem envio. 1 uso grátis por dia (administradores 10/dia); passe 29 ¥/7 dias ilimitado."
        ar="اكتشف العلامة المائية تلقائياً وأصلحها بالإطار أو الفرشاة. تبقى الصورة في متصفحك ولا تُرفع. استخدام مجاني مرة يومياً (المسؤولون 10 مرات)؛ الباقة 29 يواناً/7 أيام بلا حدود." />}
      note={<>多张同位置水印？用 <Link className="underline" href="/tools/batch-image-watermark-remover">批量图片去水印</Link> 一次修复整批。仅处理你拥有版权、已获授权或自己制作的图片。</>}>
      <ImageWatermarkWorkbench />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("image-watermark-remover", "zh");
