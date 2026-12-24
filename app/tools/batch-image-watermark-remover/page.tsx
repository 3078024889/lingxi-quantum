import Link from "next/link";
import { buildSearchOptimizedToolMetadata } from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ImageWatermarkWorkbench from "@/components/tools/ImageWatermarkWorkbench";
// 与单图版共用同一工作台：批量漏斗入口（整批同位置 + 单张解锁调整）
export default function Page() {
  return (
    <AdvancedToolPage
      title={<LxText zh="批量图片去水印" en="Batch Watermark Remover" ja="画像の透かし一括除去" ko="이미지 워터마크 일괄 제거" fr="Supprimer des filigranes en lot" de="Wasserzeichen im Stapel entfernen" es="Quitar marcas de agua por lote" pt="Remover marcas de água em lote" ar="إزالة العلامات المائية دفعة واحدة" />}
      intro={<LxText
        zh="智能识别水印位置，框选或涂抹一次修复整批；逐张保存或 ZIP 打包。图片只在浏览器本地处理，不上传。每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。"
        en="Auto-detect the watermark and repair the whole batch at once; save individually or as ZIP. Images stay in your browser — never uploaded. Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value."
        ja="透かしを自動検出し、バッチ全体を一度に修復。個別保存またはZIP。画像はブラウザ内のみ、アップロードなし。1日1回無料、パス7日29元で無制限。"
        ko="워터마크를 자동 감지해 전체 묶음을 한 번에 복원합니다. 개별 저장 또는 ZIP. 이미지는 브라우저에서만 처리됩니다. 하루 1회 무료, 이용권 7일 29위안 무제한."
        fr="Détection automatique et réparation de tout le lot ; enregistrement individuel ou ZIP. Images uniquement dans le navigateur, sans envoi. Gratuit dans la limite quotidienne. Au-delà, activez le pass pour utiliser plus de 100 outils en illimité pendant sa validité — très avantageux."
        de="Wasserzeichen automatisch erkennen und den ganzen Stapel reparieren; einzeln oder als ZIP speichern. Bilder nur im Browser, kein Upload. Innerhalb des täglichen Gratislimits kostenlos. Darüber hinaus mit dem Pass über 100 Tools während der Laufzeit unbegrenzt nutzen — sehr günstig."
        es="Detecta la marca de agua y repara todo el lote; guarda por separado o en ZIP. Imágenes solo en tu navegador, sin subirlas. Gratis dentro del límite diario. Después, activa el pase para usar más de 100 herramientas sin límite durante su vigencia: muy rentable."
        pt="Detete a marca de água e repare todo o lote; guarde em separado ou em ZIP. Imagens apenas no navegador, sem envio. Grátis dentro do limite diário. Depois, ative o passe para usar mais de 100 ferramentas sem limite durante a validade — muito vantajoso."
        ar="اكتشف العلامة المائية وأصلح الدفعة كاملة؛ احفظ منفرداً أو ZIP. الصور في متصفحك فقط ولا تُرفع. استخدام مجاني مرة يومياً ؛ الباقة 29 يواناً/7 أيام بلا حدود." />}
      note={<>只有一张、想精细涂抹？用 <Link className="underline" href="/tools/image-watermark-remover">图片去水印（单图版）</Link>。仅处理自有或已授权图片。</>}>
      <ImageWatermarkWorkbench batch />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("batch-image-watermark-remover", "zh");
