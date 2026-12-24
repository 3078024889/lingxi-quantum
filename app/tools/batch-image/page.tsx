import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import BatchImageWorkbench from "@/components/tools/BatchImageWorkbench";
export default function Page(){return <AdvancedToolPage
 title={<LxText zh="批量图片处理" en="Batch Image Processing" ja="画像をまとめて変換" ko="이미지 일괄 변환" fr="Traitement d’images par lot" de="Bilder stapelweise verarbeiten" es="Procesar imágenes por lotes" pt="Processamento de imagens em lote" ar="معالجة الصور دفعة واحدة"/>}
 intro={<LxText zh="一次处理最多 50 张：场景预设、改尺寸、转格式、压到目标大小、加水印、批量重命名，整批算 1 次，核对明细后打包 ZIP。"
 en="Process up to 50 images at once: scene presets, resize, convert, target size, watermark and batch rename — the whole batch counts as one use."
 ja="複数の画像を選び、サイズと画質を指定して保存します。" ko="여러 이미지를 선택하고 크기와 품질을 설정해 저장하세요。"
 fr="Choisissez des images, puis la taille et la qualité. Vérifiez avant d’enregistrer."
 de="Bilder auswählen, Größe und Qualität wählen und vor dem Speichern prüfen."
 es="Selecciona imágenes, elige tamaño y calidad y revisa antes de guardar."
 pt="Escolha imagens, tamanho e qualidade. Confira antes de salvar."
 ar="اختر عدة صور وحدد الحجم والجودة ثم راجع النتائج قبل الحفظ."/>}>
 <BatchImageWorkbench/>
 </AdvancedToolPage>}
export const metadata=buildSearchOptimizedToolMetadata("batch-image","zh");
