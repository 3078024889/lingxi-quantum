"use client";
import ToolWorkspaceFrame from './ToolWorkspaceFrame';
import {useLingxiLang} from '@/lib/lingxi-i18n';
import FoodCalorieWorkbench from './FoodCalorieWorkbench';
import ToolPromoStrip from './ToolPromoStrip';
const FOOD_PROMO_IMAGES=Array.from({length:9},(_,i)=>({
 src:`/images/tool-stories/food-calorie/food-calorie-${String(i+1).padStart(2,"0")}.webp`,
 alt:`灵犀场卡路里与食物热量识别场景 ${i+1}`,
}));
const copy={
 zh:['卡路里识别','看懂这一餐，轻松安排下一餐。拍照或输入食物，确认份量后查看营养与搭配建议。','用于日常饮食记录参考，不作为医疗或营养诊断。','全部工具'],
 en:['Food & calories','Understand this meal and plan the next. Add photos or foods, confirm portions, then explore nutrition and meal ideas.','For everyday food records, not medical or nutritional diagnosis.','All tools'],
 ja:['食事とカロリー','この食事を知り、次の食事を考える。写真や食品を追加し、量を確認すると栄養と献立のヒントが見られます。','日々の食事記録用です。医療・栄養診断ではありません。','すべてのツール'],
 ko:['음식과 칼로리','이번 식사를 이해하고 다음 식사를 준비하세요. 사진이나 음식을 추가하고 양을 확인하면 영양과 식사 제안을 볼 수 있습니다.','일상 식사 기록용이며 의료·영양 진단이 아닙니다.','모든 도구'],
 fr:['Aliments et calories','Comprenez ce repas et préparez le prochain. Ajoutez des photos ou des aliments, confirmez les portions et découvrez les apports et idées de repas.','Pour le suivi alimentaire quotidien, sans diagnostic médical ou nutritionnel.','Tous les outils'],
 de:['Essen und Kalorien','Diese Mahlzeit verstehen und die nächste planen. Fotos oder Lebensmittel hinzufügen, Portionen bestätigen und Nährwerte und Essensideen ansehen.','Für alltägliche Ernährungsaufzeichnungen, keine medizinische oder Ernährungsdiagnose.','Alle Werkzeuge'],
 es:['Alimentos y calorías','Conoce esta comida y prepara la siguiente. Añade fotos o alimentos, confirma las porciones y descubre nutrientes e ideas para comer.','Para el registro diario, no para diagnósticos médicos o nutricionales.','Todas las herramientas'],
 pt:['Alimentos e calorias','Entenda esta refeição e planeje a próxima. Adicione fotos ou alimentos, confirme as porções e veja nutrientes e ideias de refeições.','Para registros diários, não para diagnóstico médico ou nutricional.','Todas as ferramentas'],
 ar:['الطعام والسعرات','افهم وجبتك وخطط للتالية. أضف الصور أو الأطعمة وأكد الكميات ثم اطلع على العناصر الغذائية وأفكار الوجبات.','للتسجيل الغذائي اليومي وليس للتشخيص الطبي أو الغذائي.','كل الأدوات'],
};
export default function FoodCaloriePage(){const {lang}=useLingxiLang();const c=copy[lang];return <ToolWorkspaceFrame title={c[0]} intro={c[1]} note={c[2]} guide={<ToolPromoStrip eyebrow="LINGXIFIELD · FOOD" title={lang==="zh"?"拍下这一餐，看懂热量、营养和份量。":"Understand calories, nutrients and portions from this meal"} intro={lang==="zh"?"从食物和份量开始，查看热量与主要营养信息，帮助你更轻松地记录这一餐。":"Start from the food and portion, then review calories and key nutrients for an easier meal record."} images={FOOD_PROMO_IMAGES}/>}><FoodCalorieWorkbench/></ToolWorkspaceFrame>}
