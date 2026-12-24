import { buildSearchOptimizedToolMetadata } from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PrivacyCleanerWorkbench from "@/components/tools/PrivacyCleanerWorkbench";
export default function Page() {
  return (
    <AdvancedToolPage
      title={<LxText zh="文件隐私清理" en="File Privacy Cleaner" ja="ファイルのプライバシー清理" ko="파일 개인정보 정리" fr="Nettoyage de confidentialité des fichiers" de="Datei-Datenschutzbereinigung" es="Limpieza de privacidad de archivos" pt="Limpeza de privacidade de arquivos" ar="تنظيف خصوصية الملفات" />}
      intro={<LxText
        zh="发文件前先看清它藏了什么：拍摄位置、相机型号、作者姓名。本地处理不上传，扫描免费不限次，清理无损不伤画质。"
        en="See what your file reveals — location, camera, author — before you share it. Local only, free unlimited scanning, lossless cleaning."
        ja="共有前に位置・カメラ・作者などの隠れた情報を確認。ローカル処理、スキャン無料・無制限、無劣化で削除。"
        ko="공유 전에 위치·카메라·작성자 등 숨은 정보를 확인하세요. 로컬 처리, 검사 무료 무제한, 무손실 정리."
        fr="Voyez ce que votre fichier révèle — lieu, appareil, auteur — avant de le partager. Local, analyse gratuite illimitée, nettoyage sans perte."
        de="Sieh vor dem Teilen, was deine Datei verrät: Ort, Kamera, Autor. Lokal, Prüfen gratis unbegrenzt, verlustfrei bereinigen."
        es="Mira lo que tu archivo revela —ubicación, cámara, autor— antes de compartirlo. Local, análisis gratis ilimitado, limpieza sin pérdida."
        pt="Veja o que o seu arquivo revela —local, câmara, autor— antes de partilhar. Local, análise grátis ilimitada, limpeza sem perda."
        ar="اعرف ما يكشفه ملفك —الموقع والكاميرا والمؤلف— قبل مشاركته. معالجة محلية وفحص مجاني غير محدود وتنظيف دون فقدان الجودة." />}>
      <PrivacyCleanerWorkbench />
    </AdvancedToolPage>
  );
}
export const metadata = buildSearchOptimizedToolMetadata("privacy-cleaner", "zh");
