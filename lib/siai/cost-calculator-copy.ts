import type {SeoLocale} from "@/lib/seo/global-seo";

const headings:Record<SeoLocale,readonly [string,string,string,string,string,string]> = {
 zh:["AI 生成成本计算器","按实际单价、生成数量或 Token 用量估算成本，显示公式与币种。","自定义单价","币种","预计总成本","复制测算结果"],
 en:["AI generation cost calculator","Estimate video, image and API token costs from unit rates and usage.","User-provided unit prices","Currency","Estimated total","Copy estimate"],
 ja:["AI 生成費用の計算","単価と使用量から動画・画像・API トークンの費用を計算。","単価を入力","通貨","推定合計","結果をコピー"],
 ko:["AI 생성 비용 계산기","단가와 사용량으로 영상, 이미지, API 토큰 비용을 계산합니다.","단가 직접 입력","통화","예상 합계","결과 복사"],
 fr:["Calculateur de coût de génération IA","Estimez les coûts vidéo, image et jetons API selon vos tarifs et votre usage.","Tarifs saisis","Devise","Total estimé","Copier le calcul"],
 de:["Kostenrechner für KI-Generierung","Berechnen Sie Kosten für Videos, Bilder und API-Tokens anhand von Preis und Nutzung.","Eigene Einheitspreise","Währung","Geschätzte Gesamtkosten","Berechnung kopieren"],
 es:["Calculadora de costes de generación con IA","Estima costes de vídeo, imagen y tokens de API con tarifas y uso.","Tarifas personalizadas","Moneda","Total estimado","Copiar cálculo"],
 pt:["Calculadora de custos de geração por IA","Estime os custos de vídeo, imagem e tokens de API com preços e uso.","Preços informados","Moeda","Total estimado","Copiar cálculo"],
 ar:["حاسبة تكلفة التوليد بالذكاء الاصطناعي","احسب تكلفة الفيديو والصور ورموز الواجهة من سعر الوحدة والاستخدام.","أسعار الوحدات المدخلة","العملة","الإجمالي التقديري","نسخ التقدير"]
};

type Labels=readonly [string,string,string,string,string,string,string,string,string,string,string,string,string,string];
const labels:Record<SeoLocale,Labels> = {
 zh:["视频生成","API Token","图片生成","每秒单价","单条时长（秒）","成片数量","每条生成次数（含首次）","百万输入 Token 单价","百万输出 Token 单价","输入 Token","输出 Token","每张单价","图片数量","每张生成次数（含首次）"],
 en:["Video","API tokens","Images","Price per second","Seconds per clip","Number of clips","Attempts per clip","Price per million input tokens","Price per million output tokens","Input tokens","Output tokens","Price per image","Number of images","Attempts per image"],
 ja:["動画","API トークン","画像","秒単価","1 本の秒数","動画の本数","1 本あたりの生成回数","入力 100 万トークンの単価","出力 100 万トークンの単価","入力トークン","出力トークン","画像の単価","画像の枚数","1 枚あたりの生成回数"],
 ko:["영상","API 토큰","이미지","초당 가격","클립 길이(초)","클립 수","클립당 생성 횟수","입력 토큰 100만 개 가격","출력 토큰 100만 개 가격","입력 토큰","출력 토큰","이미지당 가격","이미지 수","이미지당 생성 횟수"],
 fr:["Vidéo","Jetons API","Images","Prix par seconde","Secondes par clip","Nombre de clips","Tentatives par clip","Prix par million de jetons entrants","Prix par million de jetons sortants","Jetons entrants","Jetons sortants","Prix par image","Nombre d’images","Tentatives par image"],
 de:["Video","API-Tokens","Bilder","Preis pro Sekunde","Sekunden pro Clip","Anzahl der Clips","Versuche pro Clip","Preis pro Million Eingabetokens","Preis pro Million Ausgabetokens","Eingabetokens","Ausgabetokens","Preis pro Bild","Anzahl der Bilder","Versuche pro Bild"],
 es:["Vídeo","Tokens de API","Imágenes","Precio por segundo","Segundos por clip","Número de clips","Intentos por clip","Precio por millón de tokens de entrada","Precio por millón de tokens de salida","Tokens de entrada","Tokens de salida","Precio por imagen","Número de imágenes","Intentos por imagen"],
 pt:["Vídeo","Tokens de API","Imagens","Preço por segundo","Segundos por clipe","Número de clipes","Tentativas por clipe","Preço por milhão de tokens de entrada","Preço por milhão de tokens de saída","Tokens de entrada","Tokens de saída","Preço por imagem","Número de imagens","Tentativas por imagem"],
 ar:["الفيديو","رموز الواجهة","الصور","السعر لكل ثانية","الثواني لكل مقطع","عدد المقاطع","المحاولات لكل مقطع","السعر لكل مليون رمز إدخال","السعر لكل مليون رمز إخراج","رموز الإدخال","رموز الإخراج","السعر لكل صورة","عدد الصور","المحاولات لكل صورة"]
};

export function costCalculatorCopy(locale:SeoLocale){
 const [title,description,source,currency,total,copy]=headings[locale];
 const [video,tokens,images,rate,seconds,clips,attempts,inRate,outRate,input,output,imageRate,imageCount,imageAttempts]=labels[locale];
 return {title,description,source,currency,total,copy,modes:{video,tokens,images},
  fields:{video:[rate,seconds,clips,attempts],tokens:[inRate,outRate,input,output],images:[imageRate,imageCount,imageAttempts]}};
}
