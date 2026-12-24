import {buildSearchOptimizedToolMetadata} from "@/lib/seo/search-tool-metadata";
import LxText from "@/components/LxText";
import AdvancedToolPage from "@/components/tools/AdvancedToolPage";
import PdfPageToolsWorkbench from "@/components/tools/PdfPageToolsWorkbench";
export default function Page(){
 return <AdvancedToolPage
  title={<LxText zh="PDF 拆分 / 提取 / 删除页面" en="Split, Extract & Delete PDF Pages" ja="PDF分割・抽出・ページ削除" ko="PDF 분리·추출·페이지 삭제" fr="Diviser, extraire et supprimer des pages PDF" de="PDF teilen, Seiten extrahieren und löschen" es="Dividir, extraer y eliminar páginas PDF" pt="Dividir, extrair e excluir páginas PDF" ar="تقسيم واستخراج وحذف صفحات PDF"/>}
  intro={<LxText
    zh="一个工作台搞定拆分：按范围提取、逐页、每 N 页、奇偶页、按书签拆章节，还能删页。先看缩略图和拆分预览，再下载或打包 ZIP。本地处理，文件不上传。"
    en="One workbench for splitting: extract ranges, every page, every N pages, odd/even, chapters by bookmarks, or delete pages. Preview thumbnails and the split plan first, then download or grab one ZIP. Processed locally, never uploaded."
    ja="分割はこのワークベンチで完結：範囲抽出、1ページずつ、Nページごと、奇数・偶数、しおりで章分割、ページ削除。サムネイルとプレビューを確認して保存またはZIP。処理はブラウザ内のみです。"
    ko="분리는 이 작업대에서 한 번에: 범위 추출, 페이지별, N페이지마다, 홀수/짝수, 책갈피 장별 분리, 페이지 삭제. 썸네일과 미리보기를 확인하고 다운로드하거나 ZIP으로 받으세요. 브라우저에서만 처리됩니다."
    fr="Un seul atelier pour diviser : plages, chaque page, toutes les N pages, impair/pair, chapitres par signets, ou suppression de pages. Aperçu des vignettes et du plan, puis téléchargement ou ZIP. Traitement local, aucun envoi."
    de="Eine Werkbank zum Teilen: Bereiche, jede Seite, alle N Seiten, ungerade/gerade, Kapitel nach Lesezeichen oder Seiten löschen. Miniaturen und Teilungsvorschau prüfen, dann herunterladen oder als ZIP. Lokale Verarbeitung, kein Upload."
    es="Un solo taller para dividir: rangos, cada página, cada N páginas, impar/par, capítulos por marcadores o eliminar páginas. Revisa miniaturas y la vista previa, y descarga o llévate un ZIP. Procesamiento local, sin subidas."
    pt="Uma só bancada para dividir: intervalos, cada página, a cada N páginas, ímpar/par, capítulos por marcadores ou excluir páginas. Veja miniaturas e a pré-visualização e baixe ou leve um ZIP. Processamento local, sem envio."
    ar="منصة واحدة للتقسيم: نطاقات، كل صفحة، كل N صفحة، فردي/زوجي، فصول حسب الإشارات المرجعية أو حذف الصفحات. عاين المصغرات وخطة التقسيم ثم نزّل أو خذ ZIP واحدًا. المعالجة محلية دون رفع."
  />}>
  <PdfPageToolsWorkbench toolId="split-pdf" preset="each"/>
 </AdvancedToolPage>;
}
export const metadata=buildSearchOptimizedToolMetadata("split-pdf","zh");
