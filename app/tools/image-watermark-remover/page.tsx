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
        zh="智能识别水印位置，框选或涂抹一次修复；图片只在浏览器本地处理，不上传。每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。"
        en="Auto-detect the watermark, then repair by box or brush. Images stay in your browser — never uploaded. Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value."
        ja="透かしを自動検出して枠・ブラシで修復。画像はブラウザ内のみで処理され、アップロードされません。1日1回無料、パス7日29元で無制限。"
        ko="워터마크를 자동 감지해 상자·브러시로 복원합니다. 이미지는 브라우저에서만 처리되며 업로드되지 않습니다. 하루 1회 무료, 이용권 7일 29위안 무제한."
        fr="Détection automatique du filigrane, réparation au cadre ou au pinceau. L'image reste dans le navigateur, sans envoi. Gratuit dans la limite quotidienne. Au-delà, activez le pass pour utiliser plus de 100 outils en illimité pendant sa validité — très avantageux."
        de="Wasserzeichen automatisch erkennen und per Rahmen oder Pinsel reparieren. Bilder bleiben im Browser, kein Upload. Innerhalb des täglichen Gratislimits kostenlos. Darüber hinaus mit dem Pass über 100 Tools während der Laufzeit unbegrenzt nutzen — sehr günstig."
        es="Detecta la marca de agua y repárala con marco o pincel. La imagen se queda en tu navegador, sin subirla. Gratis dentro del límite diario. Después, activa el pase para usar más de 100 herramientas sin límite durante su vigencia: muy rentable."
        pt="Detete a marca de água e repare com caixa ou pincel. A imagem fica no navegador, sem envio. Grátis dentro do limite diário. Depois, ative o passe para usar mais de 100 ferramentas sem limite durante a validade — muito vantajoso."
        ar="اكتشف العلامة المائية تلقائياً وأصلحها بالإطار أو الفرشاة. تبقى الصورة في متصفحك ولا تُرفع. استخدام مجاني مرة يومياً ؛ الباقة 29 يواناً/7 أيام بلا حدود." />}
      note={<>多张同位置水印？用 <Link className="underline" href="/tools/batch-image-watermark-remover">批量图片去水印</Link> 一次修复整批。仅处理你拥有版权、已获授权或自己制作的图片。</>}>
      <ImageWatermarkWorkbench />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("image-watermark-remover", "zh");
