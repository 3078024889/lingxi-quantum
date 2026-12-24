import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfToImageWorkbench from "@/components/tools/PdfToImageWorkbench";
export default function Page(){return <AdvancedToolPage
 title={<LxText zh="PDF 转图片 JPG / PNG / WebP" en="PDF to Image JPG / PNG / WebP" ja="PDFからJPG / PNG" ko="PDF를 JPG / PNG로" fr="PDF en JPG / PNG" de="PDF zu JPG / PNG" es="PDF a JPG / PNG" pt="PDF para JPG / PNG" ar="تحويل PDF إلى JPG / PNG"/>}
 intro={<LxText zh="点选页面转成 JPG、PNG 或 WebP 图片，单张直接保存，多张可打包。" en="Pick pages and convert to JPG, PNG or WebP. Save one image directly or pack several." ja="ページを選んで画像に変換し、確認して保存します。" ko="페이지를 선택해 이미지로 변환하고 확인한 뒤 저장하세요." fr="Choisissez les pages, convertissez-les en images puis vérifiez avant d’enregistrer." de="Seiten auswählen, in Bilder umwandeln und vor dem Speichern prüfen." es="Selecciona páginas, convierte a imágenes y revisa antes de guardar." pt="Selecione páginas, converta em imagens e confira antes de salvar." ar="حدد الصفحات وحوّلها إلى صور ثم راجعها قبل الحفظ."/>}>
 <PdfToImageWorkbench/>
 </AdvancedToolPage>}
export const metadata=buildSearchOptimizedToolMetadata("pdf-to-jpg","zh");
