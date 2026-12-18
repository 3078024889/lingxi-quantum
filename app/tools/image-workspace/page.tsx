import {buildSearchOptimizedToolMetadata} from '@/lib/seo/search-tool-metadata';
import AdvancedToolPage from '@/components/tools/AdvancedToolPage';
import ImageWorkspace from '@/components/tools/ImageWorkspace';
import LxText from '@/components/LxText';
import ToolGuide from '@/components/seo/ToolGuide';
export const metadata=buildSearchOptimizedToolMetadata('image-workspace','zh');
export default function Page(){return <AdvancedToolPage title={<LxText zh="图片编辑工作区" en="Image workspace" ja="画像編集ワークスペース" ko="이미지 편집 작업 공간" fr="Espace de retouche d’images" de="Arbeitsbereich für Bildbearbeitung" es="Espacio de edición de imágenes" pt="Área de edição de imagens" ar="مساحة تحرير الصور"/>} intro="裁剪、缩放、签名与水印，在一个工作区完成。" guide={<ToolGuide slug="image-workspace"/>}><ImageWorkspace/></AdvancedToolPage>}
