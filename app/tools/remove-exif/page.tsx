import { buildSearchOptimizedToolMetadata } from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import ExifWorkbench from "@/components/tools/ExifWorkbench";
export default function Page() {
  return (
    <AdvancedToolPage
      title={<LxText zh="EXIF 查看与清除" en="EXIF Viewer & Remover" ja="EXIF 表示・削除" ko="EXIF 보기 및 제거" fr="Afficher et supprimer l’EXIF" de="EXIF anzeigen und entfernen" es="Ver y eliminar EXIF" pt="Ver e remover EXIF" ar="عرض EXIF وإزالته" />}
      intro={<LxText
        zh="先看清照片里藏了什么：拍摄位置、相机型号、时间。本地处理不上传，无损清除不伤画质。"
        en="See what your photo reveals — location, camera, time. Local processing, lossless removal."
        ja="写真に含まれる位置・カメラ・時刻を確認。ローカル処理で無劣化削除。"
        ko="사진 속 위치·카메라·시간을 확인하세요. 로컬 처리, 무손실 제거."
        fr="Voyez ce que votre photo révèle : lieu, appareil, heure. Traitement local, suppression sans perte."
        de="Sieh, was dein Foto verrät: Ort, Kamera, Zeit. Lokal und verlustfrei."
        es="Mira lo que revela tu foto: lugar, cámara, hora. Procesamiento local y sin pérdida."
        pt="Veja o que a sua foto revela: local, câmara, hora. Processamento local e sem perda."
        ar="اعرف ما تكشفه صورتك: الموقع والكاميرا والوقت. معالجة محلية وإزالة دون فقدان الجودة." />}>
      <ExifWorkbench />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("remove-exif", "zh");
