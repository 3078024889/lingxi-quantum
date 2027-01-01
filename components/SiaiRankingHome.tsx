"use client";

import Link from "next/link";
import {numericPlans, planPriceLabel} from "@/lib/siai/directory-v3";
import LingxiMiniIcon from "@/components/LingxiMiniIcon";
import {useMemo,useRef,useEffect,useState,type CSSProperties} from "react";
import {SiaiSearchDiscovery} from "@/components/SiaiSearchDiscovery";
import {SIAI_ICON_BY_ID} from "@/lib/siai-brand-icon-ids";
import {localePath} from "@/lib/seo/global-seo";
import {RankingNavigation} from "@/components/siai/RankingNavigation";
import {trackSiaiInterest} from "@/lib/siai/track-interest";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
import {localizedCategory} from "../lingxifield-ai-market/lib/market-home-i18n";
import {localizedProductSummary} from "../lingxifield-ai-market/lib/market-product-locale";
import {localizedCatalogFact} from "../lingxifield-ai-market/lib/market-fact-locale";
import {globalRegionSummary} from "../lingxifield-ai-market/lib/region-presentation";
import {supplementalRegionFor} from "@/app/siai/official-region-supplements";
import {commercialEvidence} from "../lingxifield-ai-market/lib/market-commercial-evidence";
import {localizedPaymentName} from "../lingxifield-ai-market/lib/market-localized-payment";
import {type SiaiCapitalFact} from "@/lib/siai-capital";
import {SIAI_FACET_WORDS} from "../lib/siai-home-facet-labels";
import {readSiaiShareState,siaiSharePath,SIAI_SHARE_COPY} from "../lib/siai-share-state";
import {filterMarketRows,toggleMarketComparison,MAX_COMPARISONS,TASK_FACETS,PAYMENT_FACETS,EVIDENCE_FACETS,DEFAULT_MARKET_ORDER,
 type TaskFacet,type PaymentFacet,type EvidenceFacet,type MarketOrder} from "../lib/siai-home-facets";

type PreviewField="free"|"price"|"models"|"region"|"commercial"|"payment";
export type SiaiHomeRow={
 capital?:SiaiCapitalFact;capitalRank?:number|null;
 searchRank?:number|null;searchVolume?:number|null;
 searchChange?:number|null;
 searchVolumeSource?:{provider:string;scope:string;source:string;start:string;end:string}|null;
 id:string;name:string;company:string;legal:string|null;legalScope:"service_operator"|"group_parent"|null;
 creator:{en:string;zh:string;role:'founder'|'project_creator'|'lead_author';source:string}|null;
 kind:"company"|"open_source_project"|"software_library";listing:"listed_parent"|"listed_company"|"unconfirmed"|"not_applicable";
 ipoFiling:boolean;year:string|null;companySource:string|null;legalSource:string|null;listingSource:string|null;yearSource:string|null;
 category:string;about:string;strength:string;features:string[];searchTerms:string[];free:string;freeSource:string|null;
 price:string;priceSource:string|null;region:string;regionSource:string|null;payment:string;paymentSource:string|null;
 models:string;modelsSource:string|null;commercial:string;commercialSource:string|null;website:string;checkedAt:string|null;brandSource?:string|null;recordStatus?:"source_preview";verifiedPaymentRails?:readonly PaymentFacet[];verifiedFreeOffer?:boolean;previewEnglish?:Partial<Record<PreviewField,string>>;
};


const labels:Record<LingxiLang,{title:string,subtitle:string,search:string,all:string,tool:string,company:string,legal:string,parent:string,listed:string,founded:string,founder:string,projectCreator:string,leadAuthor:string,
 strength:string,free:string,price:string,region:string,payment:string,models:string,license:string,action:string,official:string,details:string,close:string,
 noResults:string,notConfirmed:string,listedParent:string,ipoFiled:string,na:string,project:string,source:string,sourceHeading:string,oldHome:string}>={
 zh:{title:"全球SIAI百强排行榜",subtitle:"精选 100 个 AI 产品与项目。按用途查找，比较官方来源、价格、免费额度和使用条件。",search:"搜索 SI/AI 工具、公司、功能或问题",all:"全部平台",tool:"SI / AI 工具 / 厂商",company:"公司名称",legal:"法律注册名称",parent:"集团注册名称",listed:"是否上市",founded:"成立时间",founder:"主要创始人",projectCreator:"项目原作者",leadAuthor:"初始研发者",strength:"擅长做什么",free:"免费额度",price:"真实价格",region:"地区可用",payment:"付款方式",models:"代表模型",license:"商用授权",action:"操作",official:"访问官网",details:"详情",close:"收起",noResults:"没有找到匹配的工具，换一个关键词试试。",notConfirmed:"未确认上市",listedParent:"所属集团已上市",ipoFiled:"已申请上市，尚未挂牌",na:"不适用",project:"维护方",source:"官方资料",sourceHeading:"官方依据",oldHome:"工具首页"},
 en:{title:"Global SIAI Top 100",subtitle:"Explore 100 selected AI products and projects. Compare official sources, pricing, free tiers, and usage conditions.",search:"Search SI/AI tools, publishers and tasks",all:"All platforms",tool:"Tool / Publisher",company:"Company",legal:"Legal entity",parent:"Parent entity",listed:"Listing",founded:"Founded",founder:"Founders",projectCreator:"Original creator",leadAuthor:"Initial authors",strength:"Best for",free:"Free usage",price:"Price",region:"Regions",payment:"Payment",models:"Models",license:"Commercial use",action:"Actions",official:"Official site",details:"Details",close:"Close",noResults:"No matching tools.",notConfirmed:"Not confirmed listed",listedParent:"Listed parent",ipoFiled:"IPO filed; not listed",na:"N/A",project:"Maintainer",source:"Official source",sourceHeading:"Official references",oldHome:"Tools home"},
 ja:{title:"世界の SIAI ランキング",subtitle:"SI/AIツールが多すぎて選べない？まず実際の用途、次に料金・無料枠・地域・支払い・商用条件を比較。",search:"SI/AIツール・会社・用途を検索",all:"すべて",tool:"ツール / 提供元",company:"会社名",legal:"法人名",parent:"親会社法人",listed:"上場状況",founded:"設立",founder:"主な創業者",projectCreator:"原作者",leadAuthor:"初期開発者",strength:"得意分野",free:"無料枠",price:"料金",region:"地域",payment:"支払",models:"モデル",license:"商用",action:"操作",official:"公式サイト",details:"詳細",close:"閉じる",noResults:"該当するツールがありません。",notConfirmed:"未確認",listedParent:"上場親会社",ipoFiled:"IPO申請中",na:"対象外",project:"管理者",source:"公式資料",sourceHeading:"公式情報",oldHome:"ツールのホーム"},
 ko:{title:"글로벌 SIAI 순위",subtitle:"SI/AI 도구가 많아도 정답은 작업에 있습니다. 실제 용도부터 무료 한도·가격·지역·결제·상업적 이용까지 확인하세요.",search:"SI/AI 도구·회사 검색",all:"전체",tool:"도구 / 회사",company:"회사명",legal:"법인",parent:"모기업",listed:"상장",founded:"설립",founder:"주요 창업자",projectCreator:"원작자",leadAuthor:"초기 개발자",strength:"주요 기능",free:"무료",price:"가격",region:"지역",payment:"결제",models:"모델",license:"상업적 이용",action:"작업",official:"공식 사이트",details:"상세",close:"닫기",noResults:"검색 결과가 없습니다.",notConfirmed:"미확인",listedParent:"상장 그룹",ipoFiled:"IPO 신청 중",na:"해당 없음",project:"관리 주체",source:"공식 자료",sourceHeading:"공식 출처",oldHome:"도구 홈"},
 fr:{title:"Classement mondial SIAI",subtitle:"Trop d’outils SI/IA ? Commencez par la tâche à accomplir, puis comparez tarifs, quotas, régions et droits commerciaux.",search:"Rechercher un outil ou une entreprise",all:"Tous",tool:"Outil / Éditeur",company:"Entreprise",legal:"Entité juridique",parent:"Société mère",listed:"Cotation",founded:"Fondation",founder:"Fondateurs",projectCreator:"Créateur original",leadAuthor:"Auteurs initiaux",strength:"Atouts",free:"Gratuit",price:"Prix",region:"Régions",payment:"Paiement",models:"Modèles",license:"Commercial",action:"Actions",official:"Site officiel",details:"Détails",close:"Fermer",noResults:"Aucun résultat.",notConfirmed:"Non confirmé",listedParent:"Groupe coté",ipoFiled:"IPO déposée",na:"Sans objet",project:"Responsable",source:"Source officielle",sourceHeading:"Sources",oldHome:"Accueil outils"},
 de:{title:"Globales SIAI-Ranking",subtitle:"Mehr KI-Tools, schwierigere Wahl? Erst konkrete Aufgaben prüfen, dann Preise, Freikontingente, Regionen und Nutzungsrechte.",search:"KI-Tool oder Anbieter suchen",all:"Alle",tool:"Tool / Anbieter",company:"Unternehmen",legal:"Rechtsträger",parent:"Muttergesellschaft",listed:"Börse",founded:"Gründung",founder:"Gründer",projectCreator:"Projekturheber",leadAuthor:"Erstautoren",strength:"Stärken",free:"Kostenlos",price:"Preis",region:"Regionen",payment:"Zahlung",models:"Modelle",license:"Gewerblich",action:"Aktion",official:"Offizielle Seite",details:"Details",close:"Schließen",noResults:"Keine Ergebnisse.",notConfirmed:"Nicht bestätigt",listedParent:"Börsennotierte Mutter",ipoFiled:"IPO beantragt",na:"Nicht zutreffend",project:"Betreiber",source:"Offizielle Quelle",sourceHeading:"Quellen",oldHome:"Werkzeuge"},
 es:{title:"Ranking mundial SIAI",subtitle:"¿Demasiadas herramientas de SI/IA? Empieza por la tarea real y compara precios, límites gratis, países y derechos de uso.",search:"Buscar herramientas y empresas",all:"Todas",tool:"Herramienta / Empresa",company:"Empresa",legal:"Entidad jurídica",parent:"Empresa matriz",listed:"Cotización",founded:"Fundación",founder:"Fundadores",projectCreator:"Creador original",leadAuthor:"Autores iniciales",strength:"Ventajas",free:"Gratis",price:"Precio",region:"Regiones",payment:"Pago",models:"Modelos",license:"Comercial",action:"Acciones",official:"Sitio oficial",details:"Detalles",close:"Cerrar",noResults:"Sin resultados.",notConfirmed:"Sin confirmar",listedParent:"Matriz cotizada",ipoFiled:"IPO presentada",na:"No aplica",project:"Responsable",source:"Fuente oficial",sourceHeading:"Fuentes",oldHome:"Inicio herramientas"},
 pt:{title:"Ranking global SIAI",subtitle:"Ferramentas de IA demais? Comece pela tarefa real e compare preço, limites grátis, regiões e direitos comerciais.",search:"Pesquisar ferramentas e empresas",all:"Todos",tool:"Ferramenta / Empresa",company:"Empresa",legal:"Entidade legal",parent:"Empresa controladora",listed:"Listagem",founded:"Fundação",founder:"Fundadores",projectCreator:"Criador original",leadAuthor:"Autores iniciais",strength:"Vantagens",free:"Grátis",price:"Preço",region:"Regiões",payment:"Pagamento",models:"Modelos",license:"Comercial",action:"Ações",official:"Site oficial",details:"Detalhes",close:"Fechar",noResults:"Sem resultados.",notConfirmed:"Não confirmado",listedParent:"Controladora listada",ipoFiled:"IPO solicitada",na:"Não se aplica",project:"Responsável",source:"Fonte oficial",sourceHeading:"Fontes",oldHome:"Início ferramentas"},
 ar:{title:"ترتيب SIAI العالمي",subtitle:"أدوات ذكاء اصطناعي كثيرة وقرار أصعب؟ ابدأ بالمهمة الفعلية ثم قارن الأسعار والحدود المجانية والمناطق وحقوق الاستخدام.",search:"ابحث عن أدوات وشركات الذكاء الاصطناعي",all:"جميع المنصات",tool:"الأداة / الشركة",company:"الشركة",legal:"الكيان القانوني",parent:"الشركة الأم",listed:"الإدراج",founded:"التأسيس",founder:"المؤسسون",projectCreator:"المنشئ الأصلي",leadAuthor:"المؤلفون الأصليون",strength:"المزايا",free:"المجاني",price:"السعر",region:"المناطق",payment:"الدفع",models:"النماذج",license:"الاستخدام التجاري",action:"إجراءات",official:"الموقع الرسمي",details:"التفاصيل",close:"إغلاق",noResults:"لا نتائج.",notConfirmed:"غير مؤكد",listedParent:"الشركة الأم مدرجة",ipoFiled:"طلب إدراج مقدم",na:"غير منطبق",project:"الجهة المطورة",source:"مصدر رسمي",sourceHeading:"المصادر",oldHome:"الرئيسية للأدوات"}
};

const RANKING_NEW_UI:Record<LingxiLang,Record<string,string>>={
 zh:{},
 en:{"厂商认领":"Claim product","找到":"Results:","项":"","厂商认领 · 提交 SI/AI 平台":"Claim or submit an SI/AI platform","视频／短剧和 API 费用计算器（点击展开）":"Video, short-film and API cost estimator","横向查看全部栏目":"Scroll across all columns","顶部横向滚动条":"Top horizontal scrollbar"},
 ja:{"厂商认领":"この製品を認証","找到":"検索結果","项":"件","厂商认领 · 提交 SI/AI 平台":"SI/AI製品の登録・認証","视频／短剧和 API 费用计算器（点击展开）":"動画・短編とAPIの料金計算","横向查看全部栏目":"横スクロールで全列を見る","顶部横向滚动条":"上部の横スクロール"},
 ko:{"厂商认领":"제품 인증","找到":"검색 결과","项":"개","厂商认领 · 提交 SI/AI 平台":"SI/AI 제품 등록·인증","视频／短剧和 API 费用计算器（点击展开）":"영상·단편 및 API 비용 계산기","横向查看全部栏目":"가로로 이동해 모든 항목 보기","顶部横向滚动条":"상단 가로 스크롤"},
 fr:{"厂商认领":"Revendiquer ce produit","找到":"Résultats :","项":"","厂商认领 · 提交 SI/AI 平台":"Revendiquer ou proposer une plateforme SI/IA","视频／短剧和 API 费用计算器（点击展开）":"Coûts vidéo, court-métrage et API","横向查看全部栏目":"Défiler pour toutes les colonnes","顶部横向滚动条":"Défilement horizontal supérieur"},
 de:{"厂商认领":"Produkt beanspruchen","找到":"Ergebnisse:","项":"","厂商认领 · 提交 SI/AI 平台":"SI/KI-Produkt beanspruchen oder einreichen","视频／短剧和 API 费用计算器（点击展开）":"Video- und API-Kostenrechner","横向查看全部栏目":"Alle Spalten horizontal anzeigen","顶部横向滚动条":"Obere horizontale Scrollleiste"},
 es:{"厂商认领":"Reclamar producto","找到":"Resultados:","项":"","厂商认领 · 提交 SI/AI 平台":"Reclamar o enviar plataforma SI/IA","视频／短剧和 API 费用计算器（点击展开）":"Coste de vídeo, cortometraje y API","横向查看全部栏目":"Desplazar para ver todas las columnas","顶部横向滚动条":"Barra de desplazamiento superior"},
 pt:{"厂商认领":"Reivindicar produto","找到":"Resultados:","项":"","厂商认领 · 提交 SI/AI 平台":"Reivindicar ou enviar plataforma SI/IA","视频／短剧和 API 费用计算器（点击展开）":"Custos de vídeo, curta e API","横向查看全部栏目":"Rolar para ver todas as colunas","顶部横向滚动条":"Rolagem horizontal superior"},
 ar:{"厂商认领":"المطالبة بهذا المنتج","找到":"النتائج:","项":"","厂商认领 · 提交 SI/AI 平台":"المطالبة بمنصة SI/AI أو تقديمها","视频／短剧和 API 费用计算器（点击展开）":"حاسبة تكلفة الفيديو و API","横向查看全部栏目":"مرر أفقياً لعرض جميع الأعمدة","顶部横向滚动条":"شريط التمرير العلوي"},
};
const CANDIDATE_CATEGORIES:Record<LingxiLang,Record<string,string>>={
 zh:{"编程":"编程","设计":"设计","演示":"演示文稿","视频":"视频","图片":"图片","文档":"文档","视频剪辑":"视频剪辑","综合助手":"综合助手","聚合模型":"聚合模型","图片视频":"图片与视频","图片设计":"图片设计","多模态创作":"多模态创作","AI视频":"SI/AI 视频","学术研究":"学术研究","模型API":"模型 API"},
 en:{"编程":"Coding","设计":"Design","演示":"Presentations","视频":"Video","图片":"Images","文档":"Documents","视频剪辑":"Video editing","综合助手":"General assistant","聚合模型":"Model aggregator","图片视频":"Images & video","图片设计":"Image design","多模态创作":"Multimodal creation","AI视频":"SI/AI video","学术研究":"Academic research","模型API":"Model APIs"},
 ja:{"编程":"プログラミング","设计":"デザイン","演示":"プレゼン","视频":"動画","图片":"画像","文档":"文書","视频剪辑":"動画編集","综合助手":"総合アシスタント","聚合模型":"モデル統合","图片视频":"画像と動画","图片设计":"画像デザイン","多模态创作":"マルチモーダル制作","AI视频":"SI/AI動画","学术研究":"学術研究","模型API":"モデルAPI"},
 ko:{"编程":"코딩","设计":"디자인","演示":"프레젠테이션","视频":"동영상","图片":"이미지","文档":"문서","视频剪辑":"동영상 편집","综合助手":"범용 어시스턴트","聚合模型":"모델 통합","图片视频":"이미지·동영상","图片设计":"이미지 디자인","多模态创作":"멀티모달 제작","AI视频":"SI/AI 동영상","学术研究":"학술 연구","模型API":"모델 API"},
 fr:{"编程":"Programmation","设计":"Design","演示":"Présentations","视频":"Vidéo","图片":"Images","文档":"Documents","视频剪辑":"Montage vidéo","综合助手":"Assistant général","聚合模型":"Agrégateur de modèles","图片视频":"Images et vidéo","图片设计":"Design d’images","多模态创作":"Création multimodale","AI视频":"Vidéo SI/AI","学术研究":"Recherche académique","模型API":"API de modèles"},
 de:{"编程":"Programmierung","设计":"Design","演示":"Präsentationen","视频":"Video","图片":"Bilder","文档":"Dokumente","视频剪辑":"Videobearbeitung","综合助手":"Allgemeiner Assistent","聚合模型":"Modell-Aggregator","图片视频":"Bilder und Video","图片设计":"Bildgestaltung","多模态创作":"Multimodale Erstellung","AI视频":"SI/AI-Video","学术研究":"Wissenschaftliche Forschung","模型API":"Modell-APIs"},
 es:{"编程":"Programación","设计":"Diseño","演示":"Presentaciones","视频":"Vídeo","图片":"Imágenes","文档":"Documentos","视频剪辑":"Edición de vídeo","综合助手":"Asistente general","聚合模型":"Agregador de modelos","图片视频":"Imagen y vídeo","图片设计":"Diseño de imágenes","多模态创作":"Creación multimodal","AI视频":"Vídeo SI/AI","学术研究":"Investigación académica","模型API":"API de modelos"},
 pt:{"编程":"Programação","设计":"Design","演示":"Apresentações","视频":"Vídeo","图片":"Imagens","文档":"Documentos","视频剪辑":"Edição de vídeo","综合助手":"Assistente geral","聚合模型":"Agregador de modelos","图片视频":"Imagens e vídeo","图片设计":"Design de imagens","多模态创作":"Criação multimodal","AI视频":"Vídeo SI/AI","学术研究":"Pesquisa acadêmica","模型API":"APIs de modelos"},
 ar:{"编程":"البرمجة","设计":"التصميم","演示":"العروض التقديمية","视频":"الفيديو","图片":"الصور","文档":"المستندات","视频剪辑":"تحرير الفيديو","综合助手":"مساعد عام","聚合模型":"مجمع نماذج","图片视频":"الصور والفيديو","图片设计":"تصميم الصور","多模态创作":"إنشاء متعدد الوسائط","AI视频":"فيديو SI/AI","学术研究":"بحث أكاديمي","模型API":"واجهات النماذج"}
};
const PREVIEW_RAW_LABEL:Record<LingxiLang,string>={zh:"",en:"Source summary (Chinese): ",ja:"資料要約（中国語）：",ko:"출처 요약(중국어): ",fr:"Résumé de source (chinois) : ",de:"Quellenzusammenfassung (Chinesisch): ",es:"Resumen de fuente (chino): ",pt:"Resumo da fonte (chinês): ",ar:"ملخص المصدر (بالصينية): "};
/** Blank source observations are unknown, not proof of worldwide availability. */
const NO_SOURCE_COPY:Record<LingxiLang,string>={
 zh:"待核实",en:"Pending verification",ja:"確認中",ko:"확인 중",fr:"À vérifier",de:"Noch zu prüfen",es:"Por verificar",pt:"A verificar",ar:"قيد التحقق"
};
const VIEW_COPY:Record<LingxiLang,{expand:string;exit:string}>={
 zh:{expand:"⛶ 全屏查看榜单",exit:"↙ 退出全屏"},en:{expand:"⛶ Expand rankings",exit:"↙ Exit full screen"},
 ja:{expand:"⛶ 全画面表示",exit:"↙ 全画面を終了"},ko:{expand:"⛶ 전체 화면",exit:"↙ 전체 화면 종료"},
 fr:{expand:"⛶ Plein écran",exit:"↙ Quitter le plein écran"},de:{expand:"⛶ Vollbild",exit:"↙ Vollbild schließen"},
 es:{expand:"⛶ Pantalla completa",exit:"↙ Salir de pantalla completa"},pt:{expand:"⛶ Tela cheia",exit:"↙ Sair da tela cheia"},
 ar:{expand:"⛶ عرض كامل",exit:"↙ إنهاء العرض الكامل"}
};
function Source({href,label,compact=false}:{href:string|null;label:string;compact?:boolean}){
 return href&&/^https:\/\//.test(href)?<a href={href} target="_blank" rel="nofollow noopener noreferrer" className={compact?"siai-source siai-source-compact":"siai-source"} aria-label={label} title={label}>{compact?"↗":label+" ↗"}</a>:null;
}
function BrandMark({id}:{id:string}){
 const [failed,setFailed]=useState(false);
 const localSlug=SIAI_ICON_BY_ID[id];
 const src=localSlug&&!failed?"/siai-brand-icons/"+localSlug+".svg":null;
 return src?<span className="siai-brand-mark"><img loading="lazy" decoding="async" src={src} alt="" onError={()=>setFailed(true)}/></span>:null;
}

export default function SiaiRankingHome({rows,context}:{rows:SiaiHomeRow[];context?:{hours:number;site:string;asOf:string|null}}){
 const {lang}=useLingxiLang(),t=labels[lang],ui=SIAI_FACET_WORDS[lang];
 const [fullscreen,setFullscreen]=useState(false);
 const [wideOffset,setWideOffset]=useState(0);
 const mainRef=useRef<HTMLElement>(null);
 const [budget,setBudget]=useState(""),[market,setMarket]=useState(""),[commercial,setCommercial]=useState("");
 const [query,setQuery]=useState(""),[category,setCategory]=useState("*");
 const [task,setTask]=useState<TaskFacet>("all"),[payment,setPayment]=useState<PaymentFacet>("any");
 const [evidence,setEvidence]=useState<EvidenceFacet>("all"),[sort,setSort]=useState<MarketOrder>(DEFAULT_MARKET_ORDER);
 const [compareIds,setCompareIds]=useState<string[]>([]),[comparisonOpen,setComparisonOpen]=useState(false);
 const [shareStatus,setShareStatus]=useState<'copied'|'fallback'|null>(null),[shareLink,setShareLink]=useState('');
 const sharedInitialized=useRef(false);
 const [filtersReady,setFiltersReady]=useState(false);
 const categoryName=(name:string)=>CANDIDATE_CATEGORIES[lang][name]||localizedCategory(lang,name);
 const categories=useMemo(()=>[...new Set(rows.map(r=>r.category))], [rows]);
 useEffect(()=>{
  if(sharedInitialized.current)return;sharedInitialized.current=true;
  const state=readSiaiShareState(location.search,rows.map(r=>r.id),categories);
  setQuery(state.query);setCategory(state.category);setTask(state.task);setPayment(state.payment);
  setEvidence(state.evidence);setSort(state.sort);setCompareIds(state.compareIds);setComparisonOpen(state.compareIds.length>=2);
  const filters=new URLSearchParams(location.search);
  const cap=filters.get("budget")??"";
  setBudget(["10","20","50","100"].includes(cap)?cap:"");
  setMarket(filters.get("market")==="US"?"US":"");
  setCommercial(filters.get("commercial")==="sourced"?"sourced":"");
  if(filters.get("intent")==="free")setEvidence("verified_free");
  if(filters.get("intent")==="company")setEvidence("company");
  if(filters.get("intent")==="video")setTask("video");
  if(filters.get("view")==="full")setFullscreen(true);
  setFiltersReady(true);
 },[rows,categories]);
 useEffect(()=>{setShareStatus(null);setShareLink('');},[query,category,task,payment,evidence,sort,compareIds,budget,market,commercial,lang,context?.hours]);
 function stateUrl(hours=context?.hours){
  const url=new URL(siaiSharePath({query,category,task,payment,evidence,sort,compareIds},lang),"https://lingxifield.com");
  for(const [key,value] of Object.entries({budget,market,commercial,hours:hours?.toString()}))if(value)url.searchParams.set(key,value);
  return url.pathname+url.search;
 }
 useEffect(()=>{
  if(filtersReady)history.replaceState(history.state,"",stateUrl()+location.hash);
 },[filtersReady,query,category,task,payment,evidence,sort,compareIds,budget,market,commercial,lang,context?.hours]);
 async function shareSelection(){
  const outgoing=new URL(stateUrl(),location.origin);
  outgoing.searchParams.set("utm_source","siai_share");
  outgoing.searchParams.set("utm_campaign","siai_compare");
  if(context)outgoing.searchParams.set("hours",String(context.hours));
  const url=outgoing.href;
  setShareLink(url);
  try{await navigator.clipboard.writeText(url);setShareStatus('copied');}
  catch{setShareStatus('fallback');}
 }
 const localizedRows=useMemo(()=>rows.map(p=>({...p,localizedSummary:localizedProductSummary(p.id,lang)||"",
  localizedCategory:categoryName(p.category)})),[rows,lang]);
 const shown=useMemo(()=>filterMarketRows(localizedRows,{query,category,task,payment,evidence,sort},lang).filter(row=>
   (!commercial||Boolean(row.commercialSource))&&(!market||numericPlans(row).some(plan=>plan[5]===market))&&
   (!budget||numericPlans(row).some(plan=>plan[1]==="monthly"&&plan[3]<=Number(budget)*100&&(!market||plan[5]===market)))),
  [localizedRows,query,category,task,payment,evidence,sort,lang,budget,market,commercial]);
 const visibleRows=shown.slice(0,100);
 const hasSearchRanks=rows.some(row=>row.searchRank!=null);
 const directoryOrder=new Map([...rows].sort((a,b)=>a.name.localeCompare(b.name,"en")||a.id.localeCompare(b.id)).map((row,index)=>[row.id,index+1]));

 const shortFact=(value:string)=> {
  const first=value.split(/[。；;\n]/u)[0]?.trim()||"";
  return first.length>46?first.slice(0,45)+"…":factOrUnknown(first);
 };
 const compared=rows.filter(p=>compareIds.includes(p.id));
 const claimUrl=(p?:SiaiHomeRow)=>"/siai/claim?lang="+lang+(p?"&product="+encodeURIComponent(p.id)+"&name="+encodeURIComponent(p.name):"");
 const label=(zh:string,en:string)=>lang==="zh"?zh:(RANKING_NEW_UI[lang]?.[zh]||en);
 useEffect(()=>{
  if(!fullscreen)return;
  const onEscape=(e:KeyboardEvent)=>{if(e.key==="Escape")setFullscreen(false)};
  window.addEventListener("keydown",onEscape);
  return()=>window.removeEventListener("keydown",onEscape);
 },[fullscreen]);
 const toggleWide=()=>{
  if(!fullscreen&&mainRef.current){
   const r=mainRef.current.getBoundingClientRect();
   setWideOffset(Math.max(0,lang==="ar"?window.innerWidth-r.right:r.left-12));
  }
  setFullscreen(v=>!v);
 };
 const toggleCompare=(id:string)=>{
  if(!compareIds.includes(id)&&compareIds.length<MAX_COMPARISONS)trackSiaiInterest("compare",id);
  setCompareIds(current=>toggleMarketComparison(current,id,rows.map(p=>p.id)));
 };
 function submitSearch(value:string){
  const key=(value:string)=>value.normalize("NFKC").trim().toLowerCase();
  const normalized=key(value);
  const aliases:Record<string,string>={"谷歌 Gemini":"gemini","微软 Copilot":"microsoft-copilot","通义千问":"qwen"};
  const alias=Object.entries(aliases).find(([name])=>key(name)===normalized)?.[1];
  const exact=normalized?rows.filter(row=>[row.name,row.id].some(item=>key(item)===normalized)||row.id===alias):[];
  if(exact.length===1)trackSiaiInterest("search",exact[0].id);
 }
 const hasFact=(value:string|null|undefined)=>Boolean(value?.trim()&&value.trim()!=="—"&&!/(?:官网资料|内容|资料).{0,8}补充中/.test(value)&&value?.trim()!=="尚无可靠资料");
 const previewValue=(value:string)=>!hasFact(value)?"":lang==="zh"?value:PREVIEW_RAW_LABEL[lang]+value;
 const previewField=(p:SiaiHomeRow,scope:PreviewField)=>(lang==="en"?p.previewEnglish?.[scope]:undefined)??previewValue(p[scope]);
 const displayFact=(p:SiaiHomeRow,scope:"price"|"free"|"models")=>p.recordStatus==="source_preview"?previewField(p,scope):localizedCatalogFact(p.id,lang,scope,p[scope]);
 const displayStrength=(p:SiaiHomeRow)=>lang==="zh"?p.strength||p.about:localizedProductSummary(p.id,lang)||(p.recordStatus==="source_preview"?previewValue(p.strength):p.strength||p.about);
 const displayRegion=(p:SiaiHomeRow)=>p.recordStatus==="source_preview"?(supplementalRegionFor(p.id,lang)||previewField(p,"region")):lang==="zh"?p.region:globalRegionSummary(p.id,lang);
 const displayCommercial=(p:SiaiHomeRow)=>p.recordStatus==="source_preview"?previewField(p,"commercial"):lang==="zh"?p.commercial:commercialEvidence(p.id,lang)?.condition||p.commercial;
 const displayPayment=(p:SiaiHomeRow)=>p.recordStatus==="source_preview"?previewField(p,"payment"):lang==="zh"?p.payment:p.payment.split(" · ").map(s=>localizedPaymentName(s,lang)).join(" · ");
 const factOrUnknown=(value:string)=>hasFact(value)?value:NO_SOURCE_COPY[lang];
 return <main ref={mainRef} style={fullscreen?({"--siai-wide-offset":wideOffset+"px"} as CSSProperties):undefined} className={fullscreen?"siai-home siai-home-fullscreen siai-v4":"siai-home siai-v4"} lang={lang==="zh"?"zh-CN":lang} dir={lang==="ar"?"rtl":"ltr"} id="siai-market">
  <header className="siai-v4-hero siai-v3-panel">
   <div className="siai-v4-hero-title"><div><p className="siai-kicker">{label("全球 AI 产品与工具行情","GLOBAL AI PRODUCTS & TOOLS")}</p><h1>{t.title}</h1><p>{label("发现全球 AI，按真实需求比较功能、价格和使用条件。","Discover AI tools and compare capabilities, prices and conditions.")}</p></div>
    <a className="siai-v3-button" href={claimUrl()}>{label("厂商认领 / 提交产品","Claim or submit a product")} ↗</a></div>
   <form className="siai-v4-search" onSubmit={event=>{event.preventDefault();submitSearch(query);}}><input disabled={!filtersReady} maxLength={96} value={query} onChange={e=>setQuery(e.target.value)} placeholder={t.search} aria-label={t.search}/><button className="siai-v3-button siai-v3-primary" disabled={!filtersReady}>{label("智能搜索","Search")}</button></form>
   <div className="siai-v4-shortcuts"><div>{(lang==="zh"?["免费方案","视频生成","开发网站","图片海报","文档分析","微信支付"]:["Free plans","Video generation","Website development","Image design","Document analysis","WeChat Pay"]).map(term=><button type="button" key={term} onClick={()=>{if(term==="免费方案"||term==="Free plans"){setQuery("");setEvidence("verified_free");}else{setQuery(term);submitSearch(term);}}}>{term}</button>)}</div><span>{rows.length} {label("项产品资料","product profiles")}</span></div>
  </header>
  <section className="siai-v4-block">
   <h2>{label("从具体任务开始选 AI","Find AI by task")}</h2>
   <p>{label("按要完成的工作查找，再比较价格和使用条件。","Start with the work you need to do.")}</p>
   <div className="siai-v4-cards">
    {([
      ["video","视频生成","Video generation","文生视频 · 图生视频","Text or image to video","/siai/tasks?task=video"],
      ["image","图片设计","Image design","海报 · 商品图 · 修图","Posters, product images and editing","/siai/tasks?task=image"],
      ["compare","编程建站","Coding","代码 · 测试 · 自动化","Code, tests and automation","/siai/tasks?task=code"],
      ["pdf","文档与研究","Documents & research","写作 · 长文 · 搜索","Writing, documents and search","/siai/tasks?task=research"],
      ["privacy","免费方案","Free plans","免费额度 · 试用","Free tiers and trials","/siai/value?billing=free"],
      ["ocr","更多任务","More tasks","全部领域与能力","Browse all capabilities","/siai/tasks?task=all"],
    ] as const).map(([icon,zh,en,detailZh,detailEn,href])=><Link className="siai-v3-panel siai-v4-card" key={href} href={href+(lang==="zh"?"":"&lang=en")}><LingxiMiniIcon name={icon}/><strong>{label(zh,en)}</strong><small>{label(detailZh,detailEn)}</small></Link>)}
   </div>
  </section>
  <section className="siai-v4-block" aria-labelledby="siai-v4-rank">
  <h2 id="siai-v4-rank">{label("每日动态排行榜","Daily rankings")}</h2>
  <p>{label("热搜名次按站内有效搜索会话计算。样本不足时显示按产品名称编排的目录序号。","Search ranks use valid on-site sessions. When samples are insufficient, directory numbers follow alphabetical order.")}</p>
  <div className="siai-v4-board">
  <RankingNavigation locale={lang}/>
  <div className="siai-v4-filters">
   <select aria-label={ui.task} value={task} onChange={e=>{setCategory("*");setTask(e.target.value as TaskFacet);}}>{TASK_FACETS.map(v=><option key={v} value={v}>{ui.taskLabels[v]}</option>)}</select>
   <select aria-label={label("免费条件","Free offer")} value={evidence} onChange={e=>setEvidence(e.target.value as EvidenceFacet)}>{EVIDENCE_FACETS.map(v=><option key={v} value={v}>{ui.evidenceLabels[v]}</option>)}</select>
   <select aria-label={label("预算范围","Budget")} value={budget} onChange={e=>setBudget(e.target.value)}><option value="">{label("预算范围","Budget")}</option>{[10,20,50,100].map(n=><option key={n} value={n}>≤ US${n} / {label("月","mo")}</option>)}</select>
   <select aria-label={label("标价地区","Price market")} value={market} onChange={e=>setMarket(e.target.value)}><option value="">{label("标价地区","Price market")}</option><option value="US">{label("美国标价","US price")}</option></select>
   <select aria-label={ui.payment} value={payment} onChange={e=>setPayment(e.target.value as PaymentFacet)}>{PAYMENT_FACETS.map(v=><option key={v} value={v}>{ui.paymentLabels[v]}</option>)}</select>
   <select aria-label={label("商用授权","Commercial terms")} value={commercial} onChange={e=>setCommercial(e.target.value)}><option value="">{label("商用授权","Commercial terms")}</option><option value="sourced">{label("有官方授权条款","Documented terms")}</option></select>
   {context&&<nav className="siai-v4-windows" aria-label={label("时间窗口","Time window")}>{[[24,"24H"],[168,"7D"],[720,"30D"]].map(([hours,name])=><a key={hours} className={hours===context.hours?"is-selected":""} href={stateUrl(Number(hours))} aria-current={hours===context.hours?"page":undefined}>{name}</a>)}</nav>}
  </div>
  <div className="siai-v4-status"><Link href={"/siai/methodology"+(stateUrl().includes("?")?"?"+stateUrl().split("?")[1]:"")}>{hasSearchRanks?label("真实站内搜索排名","On-site search rankings"):label("热搜样本不足 · 当前显示目录序号","Insufficient search samples · Showing directory numbers")} · {label("统计口径","Methodology")} ↗</Link><span>{context?.site} {context?.asOf&&<time dateTime={context.asOf}>{context.asOf.slice(0,16).replace("T"," ")} UTC</time>}</span></div>
  {shareStatus&&<div className="siai-v4-status"><p role="status">{SIAI_SHARE_COPY[lang][shareStatus]}</p>{shareStatus==='fallback'&&<input readOnly value={shareLink} aria-label={SIAI_SHARE_COPY[lang].link}/>}</div>}
  {comparisonOpen&&compared.length>=2&&<section className="siai-compare-section" id="siai-comparison" aria-label={ui.comparison}>
   <h2>{ui.comparison}</h2>
   <div className="siai-compare-scroller"><table><thead><tr><th scope="col">{ui.evidence}</th>
    {compared.map(p=><th scope="col" key={p.id}>{p.name}<a href={p.website} target="_blank" rel="noopener noreferrer">{t.official} ↗</a></th>)}
   </tr></thead><tbody>
    {([
     [t.strength,(p:SiaiHomeRow)=>displayStrength(p),(_p:SiaiHomeRow)=>null],
     [t.free,(p:SiaiHomeRow)=>displayFact(p,"free"),(p:SiaiHomeRow)=>p.freeSource],
     [t.price,(p:SiaiHomeRow)=>displayFact(p,"price"),(p:SiaiHomeRow)=>p.priceSource],
     [t.region,(p:SiaiHomeRow)=>displayRegion(p),(p:SiaiHomeRow)=>p.regionSource],
     [t.payment,(p:SiaiHomeRow)=>displayPayment(p),(p:SiaiHomeRow)=>p.paymentSource],
     [t.models,(p:SiaiHomeRow)=>displayFact(p,"models"),(p:SiaiHomeRow)=>p.modelsSource],
     [t.license,(p:SiaiHomeRow)=>displayCommercial(p),(p:SiaiHomeRow)=>p.commercialSource],
     [t.founder,(p:SiaiHomeRow)=>p.creator?(lang==="zh"?p.creator.zh:p.creator.en):NO_SOURCE_COPY[lang],(p:SiaiHomeRow)=>p.creator?.source||null],
     [t.founded,(p:SiaiHomeRow)=>p.year||NO_SOURCE_COPY[lang],(p:SiaiHomeRow)=>p.yearSource]
    ] as const).map(([label,value,source])=><tr key={label}><th scope="row">{label}</th>
     {compared.map(p=><td key={p.id}>{factOrUnknown(value(p))}<Source href={source(p)} label={t.source}/></td>)}</tr>)}
   </tbody></table></div>
  </section>}
  <section className="siai-ranking-data" aria-label={t.title}>
  <table className="siai-v4-rank">
   <thead><tr>{[hasSearchRanks?label("热搜名次","Search rank"):label("目录序号","Directory no."),label("有效搜索","Searches"),t.tool,t.strength,t.free,t.price,label("地区 / 付款","Region / payment"),t.license,t.action].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
   <tbody>{visibleRows.map(p=>{
    const productPath=localePath(lang,"/siai/product/"+encodeURIComponent(p.id));
    const fromRank=stateUrl().split("?")[1]||"";
    const detail=query||category!=="*"||task!=="all"||payment!=="any"||evidence!=="all"||sort!==DEFAULT_MARKET_ORDER||budget||market||commercial||compareIds.length||(context&&context.hours!==24)
     ?productPath+"?"+new URLSearchParams({fromRank}).toString():productPath;
    const plan=numericPlans(p).filter(item=>item[1]==="monthly").sort((a,b)=>a[3]-b[3])[0];
    const amount=plan?planPriceLabel(plan,lang):shortFact(displayFact(p,"price"));
    const regionSummary=shortFact(displayRegion(p));
    const paymentSummary=shortFact(displayPayment(p));
    return <tr key={p.id}>
     <td data-label={hasSearchRanks?label("热搜名次","Search rank"):label("目录序号","Directory no.")}>{p.searchRank??(hasSearchRanks?<small>{label("目录","Directory")} {directoryOrder.get(p.id)}</small>:directoryOrder.get(p.id))}</td>
     <td data-label={label("有效搜索","Searches")}>{p.searchVolume?.toLocaleString(lang)??"—"}<small>{label("变化","Change")} {p.searchChange==null?"—":(p.searchChange>0?"+":"")+p.searchChange}</small></td>
     <td className="siai-v4-name"><div className="siai-brand-line"><BrandMark id={p.id}/><div><Link onClick={()=>trackSiaiInterest("detail",p.id)} href={detail}><strong>{p.name}</strong></Link><small>{p.company}</small></div></div></td>
     <td data-label={t.strength}><span className="siai-v4-summary">{shortFact(displayStrength(p))}</span></td>
     <td data-label={t.free} className="siai-v4-free"><span className="siai-v4-summary">{shortFact(displayFact(p,"free"))}</span></td>
     <td data-label={t.price} className="siai-v4-price"><Link className="siai-v4-summary" href={detail+"#pricing"}>{amount}</Link>{plan&&<small>{plan[0]}{plan[5]?" · "+plan[5]:""}</small>}</td>
     <td data-label={label("地区 / 付款","Region / payment")}><Link className="siai-v4-summary" href={detail+"#region"}><span>{regionSummary}</span>{paymentSummary!==regionSummary&&<> · {paymentSummary}</>}</Link></td>
     <td data-label={t.license}><Link className="siai-v4-summary" href={detail+"#commercial"}>{shortFact(displayCommercial(p))}</Link></td>
     <td className="siai-v4-actions"><Link href={detail} onClick={()=>trackSiaiInterest("detail",p.id)}>{t.details}</Link><button type="button" onClick={()=>toggleCompare(p.id)} disabled={!compareIds.includes(p.id)&&compareIds.length>=MAX_COMPARISONS} aria-pressed={compareIds.includes(p.id)}>{compareIds.includes(p.id)?ui.remove:label("对比","Compare")}</button><a href={p.website} target="_blank" rel="noopener noreferrer" aria-label={t.official+" "+p.name} onClick={()=>trackSiaiInterest("official",p.id)}>↗</a></td>
    </tr>;
   })}</tbody>
  </table>
  {shown.length===0&&<p className="siai-home-empty">{t.noResults}</p>}
  <p className="siai-v4-status">{label("显示","Showing")} {visibleRows.length} / {shown.length} {label("条产品资料","product profiles")}</p>
 </section>
   {compareIds.length>0&&<aside className="siai-compare-toolbar siai-v3-compare-rail" aria-label={ui.selected}>
   <strong>{ui.selected} ({compareIds.length}/{MAX_COMPARISONS})</strong>
   <div>{compared.map(p=><button key={p.id} type="button" onClick={()=>toggleCompare(p.id)} aria-label={ui.remove+" "+p.name}>{p.name} ×</button>)}</div>
   <button type="button" disabled={compareIds.length<2} onClick={()=>setComparisonOpen(v=>!v)}>
  {comparisonOpen?ui.closeCompare:ui.compareNow}</button>
   <button type="button" onClick={()=>{setCompareIds([]);setComparisonOpen(false);}}>{ui.clear}</button>
   {compareIds.length>=2&&<a className="siai-v3-button" href={localePath(lang,"/siai/compare")+"?"+new URLSearchParams({compare:compareIds.join(",")})}>{label("打开完整对比","Open full comparison")}</a>}
   {compareIds.length<2&&<small>{ui.compareHint}</small>}
  </aside>}
   <div className="siai-v4-controls"><Link href={localePath(lang,"/siai/spend-diagnostic")}>{label("花费诊断","Spend diagnostic")}</Link><button onClick={shareSelection}>{SIAI_SHARE_COPY[lang].share}</button><button onClick={toggleWide}>{fullscreen?VIEW_COPY[lang].exit:VIEW_COPY[lang].expand}</button><button onClick={()=>{setQuery("");setCategory("*");setTask("all");setPayment("any");setEvidence("all");setBudget("");setMarket("");setCommercial("");}}>{label("清除筛选","Clear filters")}</button></div>
 </div></section>
 <section className="siai-v4-block"><h2>{label("需求趋势与新锐发现","Demand trends and discoveries")}</h2><div className="siai-v4-pair">
  <article className="siai-v3-panel"><h3>{label("站内需求趋势","On-site demand trends")}</h3><p className="siai-v4-trend">{rows.some(row=>row.searchRank!=null)?label("查看真实搜索增长","See search growth"):label("暂无足够真实样本","Insufficient verified samples")}</p><Link href="/siai/rising">{label("查看人气飙升","View rising products")} →</Link></article>
  <article className="siai-v3-panel"><h3>{label("全球未满足需求","Unmet needs")}</h3><p>{label("找不到符合预算、地区或授权条件的产品？","Can't find a product that fits your budget, region or licensing needs?")}</p><form className="siai-v4-search" action="/siai/demand"><input name="q" aria-label={label("需求描述","Describe your need")} maxLength={500} placeholder={label("例如：支持中文的低成本图生视频工具…","For example, affordable image-to-video tools…")}/>{lang!=="zh"&&<input type="hidden" name="lang" value="en"/>}<button className="siai-v3-button siai-v3-primary">{label("填写需求","Continue")}</button></form></article>
 </div></section>
 <section className="siai-v4-block"><h2>{label("价格与任务成本","Pricing and task costs")}</h2><div className="siai-v4-pair siai-v4-three">
 {([["video","视频 / 短剧成本","Video cost","/siai/cost-calculator"],["compare","API Token 成本","API token cost","/siai/cost-calculator?mode=api"],["translate","地区与付款查询","Region and payment","/siai/access"]] as const).map(([icon,zh,en,href])=><Link key={href} className="siai-v3-panel siai-v4-card" href={href}><LingxiMiniIcon name={icon}/><strong>{label(zh,en)}</strong><small>{label("查看详情","View details")} →</small></Link>)}
 </div></section>
 <aside className="siai-v4-claim siai-v3-panel"><div><h2>{label("让优秀的 AI 被真正需要它的人发现","Help users discover your AI product")}</h2><p>{label("免费入驻 · 官方资料核验 · 自然排名独立","Free listing · Official evidence · Independent rankings")}</p></div><Link className="siai-v3-button siai-v3-primary" href={claimUrl()}>{label("厂商免费认领 / 入驻","Claim a free listing")} ↗</Link></aside>
 <section className="siai-v4-block"><h2>{label("排名规则与常见问题","Ranking rules and FAQs")}</h2><div className="siai-v4-faq">
 {[[label("热搜数据来自哪里？","Where does search data come from?"),label("本站有效搜索会话，样本不足不发布名次。","Valid on-site search sessions, subject to a sample threshold.")],[label("怎样找到合适的 AI？","How do I find suitable AI?"),label("按任务、价格和付款条件比较，进入详情核对证据。","Compare tasks, costs and payment conditions, then check the evidence.")],[label("厂商付费能买排名吗？","Can vendors buy rankings?"),label("不能。厂商合作与自然排名独立。","No. Partnerships are independent from organic rankings.")],[label("价格与免费额度怎样核对？","How can I verify prices and free quotas?"),label("查看产品详情的官方来源、币种、计费单位和核验日期。","Check official sources, billing units, currencies and review dates.")]].map(([title,answer])=><article key={title} className="siai-v3-panel"><h3>{title}</h3><p>{answer}</p></article>)}
 </div><Link href="/siai/methodology">{label("查看完整排名规则","Read the full methodology")} →</Link></section>
 <SiaiSearchDiscovery variant="ranking"/>
 </main>;
}
