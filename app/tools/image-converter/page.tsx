import { buildSearchOptimizedToolMetadata } from "@/lib/seo/search-tool-metadata";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ImageConverterWorkbench from "@/components/tools/ImageConverterWorkbench";
import LxText from "@/components/LxText";

export default function Page() {
  return (
    <AdvancedToolPage
      title={<LxText zh="图片格式转换" en="Image Format Converter" ja="画像形式変換" ko="이미지 형식 변환" fr="Convertisseur de format d'image" de="Bildformat-Konverter" es="Conversor de formato de imagen" pt="Conversor de formato de imagem" ar="محول صيغ الصور" />}
      intro={<LxText
        zh="JPG、PNG、WebP、AVIF、BMP、GIF、TIFF、HEIC 任意互转，批量 50 张，浏览器本地完成不上传。"
        en="Convert between JPG, PNG, WebP, AVIF, BMP, GIF, TIFF and HEIC — up to 50 at once, locally in your browser."
        ja="JPG・PNG・WebP・AVIF・BMP・GIF・TIFF・HEICを相互変換。最大50枚、ブラウザ内で完結。"
        ko="JPG·PNG·WebP·AVIF·BMP·GIF·TIFF·HEIC 상호 변환, 최대 50장, 브라우저에서 바로 처리."
        fr="Convertissez entre JPG, PNG, WebP, AVIF, BMP, GIF, TIFF et HEIC — jusqu'à 50 à la fois, dans votre navigateur."
        de="Zwischen JPG, PNG, WebP, AVIF, BMP, GIF, TIFF und HEIC konvertieren – bis zu 50 auf einmal, lokal im Browser."
        es="Convierte entre JPG, PNG, WebP, AVIF, BMP, GIF, TIFF y HEIC, hasta 50 a la vez, en tu navegador."
        pt="Converta entre JPG, PNG, WebP, AVIF, BMP, GIF, TIFF e HEIC, até 50 de uma vez, no navegador."
        ar="حوّل بين JPG وPNG وWebP وAVIF وBMP وGIF وTIFF وHEIC حتى 50 صورة دفعة واحدة داخل المتصفح."
      />}
    >
      <ImageConverterWorkbench />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("image-converter", "zh");
