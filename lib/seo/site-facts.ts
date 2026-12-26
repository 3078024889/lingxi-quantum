import {GLOBAL_TOOL_CATALOG,SEO_LOCALES,SITE,localePath,toolTitle,toolDescription,type SeoLocale} from './global-seo';
import {DOCUMENT_TRANSLATION_PRIVACY} from '@/lib/tools/product-copy';
import {FACT_LABELS} from './product-facts';
import {getTool} from '@/lib/tools/registry';
import {isPublicPaidToolId} from '@/lib/tools/paid-catalog';
import {allToolBillingPolicies} from '@/lib/pricing/tool-policy-data';
import {documentUploadDisclosure} from '@/lib/tools/document/upload-disclosure';
import {TEMP_MAIL_BATCH_SALES_ENABLED} from '@/lib/tools/temp-mail-policy';
import {isFreeLocalAcceptanceTool,isFreeTranslationAcceptanceTool} from '@/lib/tools/commerce/free-acceptance';
import {acceptanceNotice,toolPassUsageNotice} from '@/lib/tools/commerce/acceptance-copy';
export type {SeoLocale} from './global-seo';

const LOCALES:SeoLocale[]=['zh','en','ja','ko','fr','de','es','pt','ar'];
function text(values:string[],locale:SeoLocale){return values[LOCALES.indexOf(locale)];}
const POLICY=new Map(allToolBillingPolicies().map(p=>[p.toolId,p]));
const CN_SITE='https://lingxifield.cn';
export const GEO_PAGE_IDS=['home','products','tools','about','sasi','sasi-pricing','discoveries'] as const;
export const GEO_TOOL_SLUGS=GLOBAL_TOOL_CATALOG.map(t=>t.slug);
type PageId=(typeof GEO_PAGE_IDS)[number];
type FactKind='free-local'|'free-online'|'paid-local'|'paid-online'|'pass'|'later';
const PASS_ENABLED=process.env.NEXT_PUBLIC_TOOL_PASS_ENFORCED==='true';
export type GeoFact={title:string;description:string;question:string;answer:string;com:string;cn:string;kind?:FactKind};
const LOCAL=['在浏览器本地处理，文件不会上传。','Processing runs in your browser; files are not uploaded.','ブラウザ内で処理し、ファイルはアップロードしません。','브라우저에서 처리하며 파일은 업로드되지 않습니다.','Le traitement se fait dans le navigateur ; les fichiers ne sont pas téléversés.','Die Verarbeitung erfolgt im Browser; Dateien werden nicht hochgeladen.','El procesamiento se realiza en el navegador; los archivos no se suben.','O processamento ocorre no navegador; os arquivos não são enviados.','تجري المعالجة في المتصفح ولا تُرفع الملفات.'];
const ONLINE=['使用在线处理，请先查看页面中的隐私说明。','Uses online processing; review the privacy information on the page first.','オンライン処理を使用します。事前にプライバシー説明を確認してください。','온라인 처리를 사용합니다. 먼저 페이지의 개인정보 안내를 확인하세요.','Utilise un traitement en ligne ; consultez d’abord les informations de confidentialité.','Nutzt Online-Verarbeitung; prüfe zuerst die Datenschutzhinweise der Seite.','Utiliza procesamiento en línea; consulta primero la información de privacidad.','Usa processamento online; confira primeiro as informações de privacidade.','يستخدم المعالجة عبر الإنترنت؛ راجع معلومات الخصوصية في الصفحة أولاً.'];
const FREE=['提供每日免费体验，超出后请确认导出价格。','Daily free trial; confirm the export price beyond the allowance.','毎日無料体験があり、枠を超える書き出しは料金確認が必要です。','매일 무료 체험이 있으며 한도 초과 내보내기는 요금을 확인하세요.','Essai gratuit quotidien ; confirmez le prix des exports supplémentaires.','Tägliche kostenlose Testnutzung; Preis zusätzlicher Exporte bestätigen.','Prueba diaria gratuita; confirma el precio de exportaciones adicionales.','Teste diário gratuito; confirme o preço das exportações extras.','تجربة مجانية يومية؛ أكد سعر التصدير بعد انتهاء الحصة.'];
const PAID=['需要付费，请在执行前确认页面显示的费用。','Paid processing; confirm the price shown before proceeding.','有料処理です。実行前に表示料金を確認してください。','유료 처리입니다. 실행 전에 표시된 요금을 확인하세요.','Traitement payant ; confirmez le tarif affiché avant de continuer.','Kostenpflichtige Verarbeitung; bestätige vorab den angezeigten Preis.','Procesamiento de pago; confirma el precio indicado antes de continuar.','Processamento pago; confirme o preço exibido antes de continuar.','المعالجة مدفوعة؛ أكد السعر المعروض قبل المتابعة.'];
const MIXED=['部分功能免费，文件分享或批量处理等功能需要付费，请在执行前确认费用。','Some features are free; file sharing or batch processing is paid. Confirm the price before proceeding.','一部は無料です。ファイル共有や一括処理などは有料のため、実行前に料金を確認してください。','일부 기능은 무료이며 파일 공유나 일괄 처리 등은 유료입니다. 실행 전 요금을 확인하세요.','Certaines fonctions sont gratuites ; le partage de fichiers ou le traitement par lots est payant. Confirmez le tarif avant de continuer.','Einige Funktionen sind kostenlos; Dateifreigabe oder Stapelverarbeitung sind kostenpflichtig. Bestätige den Preis vorab.','Algunas funciones son gratuitas; compartir archivos o procesar lotes es de pago. Confirma el precio antes de continuar.','Algumas funções são gratuitas; compartilhar arquivos ou processar lotes é pago. Confirme o preço antes de continuar.','بعض الوظائف مجانية؛ مشاركة الملفات أو المعالجة المجمعة مدفوعة. أكد السعر قبل المتابعة.'];
const LATER=['尚未开放，暂时不能使用。','Not open yet; currently unavailable.','未公開のため、現在は利用できません。','아직 공개되지 않아 현재 사용할 수 없습니다.','Pas encore ouvert ; indisponible pour le moment.','Noch nicht freigegeben; derzeit nicht verfügbar.','Aún no está abierto; no está disponible actualmente.','Ainda não está aberto; indisponível no momento.','لم يُفتح بعد وهو غير متاح حالياً.'];
const QUESTION=['文件如何处理？这个工具收费吗？','How are files processed, and is this tool paid?','ファイルはどのように処理されますか。有料ですか。','파일은 어떻게 처리되나요? 유료 도구인가요?','Comment les fichiers sont-ils traités et cet outil est-il payant ?','Wie werden Dateien verarbeitet und ist das Tool kostenpflichtig?','¿Cómo se procesan los archivos y esta herramienta es de pago?','Como os arquivos são processados e esta ferramenta é paga?','كيف تُعالج الملفات وهل هذه الأداة مدفوعة؟'];
function fact(title:string,description:string,path:string,locale:SeoLocale,kind?:FactKind):GeoFact{
 const hasLocaleRoute=path==='/'||path==='/products'||path==='/discoveries'||path.startsWith('/tools');
 const localized=hasLocaleRoute?localePath(locale,path):path+(locale==='zh'?'':'?lang='+locale),com=SITE+localized,cn=CN_SITE+localized;
 return {title,description,question:text(QUESTION,locale),answer:description+' '+com+' '+cn,com,cn,kind};
}
export function toolGeoFact(slug:string,locale:SeoLocale):GeoFact|null{
 const tool=GLOBAL_TOOL_CATALOG.find(t=>t.slug===slug);if(!tool)return null;
 if(slug==='document-translate'){
  const acceptance=isFreeTranslationAcceptanceTool(slug);
  const pass=PASS_ENABLED&&!acceptance;
  const description=[toolDescription(locale,tool),DOCUMENT_TRANSLATION_PRIVACY[locale],pass?toolPassUsageNotice(locale):acceptance?acceptanceNotice(locale):text(FREE,locale)].join(' ');
  return fact(toolTitle(locale,tool),description,'/tools/'+slug,locale,pass?'pass':'free-local');
 }
 if(isFreeLocalAcceptanceTool(slug)||isFreeTranslationAcceptanceTool(slug)){
  const privacy=['video-toolkit','video-watermark-remover','video-translate'].includes(slug)?text(ONLINE,locale):text(LOCAL,locale);
  return fact(toolTitle(locale,tool),[toolDescription(locale,tool),privacy,acceptanceNotice(locale)].join(' '),'/tools/'+slug,locale,'free-local');
 }
 if(PASS_ENABLED&&!['ai-image-check','ai-video-audio-check','video-watermark-remover'].includes(slug)&&getTool(slug)?.status!=='planned'){
  const deviceOnly=['id-photo-ai','image-translator','subtitle-translate','audio-transcription','video-transcription','video-dubbing'].includes(slug);
  const local=deviceOnly||(POLICY.get(slug)?.executionMode??tool.mode)==='local';
  const pdf=local&&(getTool(slug)?.category==='pdf'||slug.startsWith('pdf-')||['e-sign-pdf','merge-pdf','split-pdf','compress-pdf'].includes(slug));
  const privacy=pdf?documentUploadDisclosure(locale).notice:text(local?LOCAL:ONLINE,locale);
  return fact(toolTitle(locale,tool),[toolDescription(locale,tool),privacy,toolPassUsageNotice(locale)].join(' '),'/tools/'+slug,locale,'pass');
 }
 if(slug==='video-dubbing'){
  const allowance=['登录后可按每日额度试用，用完可选购全场工具包。','Sign in to use your daily allowance. A tools pass is available when it runs out.','ログインすると毎日の利用枠を使えます。上限に達したらツールパスを購入できます。','로그인하면 일일 이용 한도가 적용됩니다. 소진 후 도구 이용권을 구매할 수 있습니다.','Connectez-vous pour utiliser votre quota quotidien. Un pass est disponible une fois ce quota épuisé.','Melde dich an, um dein Tageskontingent zu nutzen. Danach ist ein Tool-Pass erhältlich.','Inicia sesión para usar tu cuota diaria. Al agotarla, puedes adquirir un pase.','Entre para usar sua cota diária. Ao esgotá-la, você pode comprar um passe.','سجّل الدخول لاستخدام حصتك اليومية، ويمكنك شراء حزمة الأدوات عند نفادها.'];
  return fact(toolTitle(locale,tool),[text(LOCAL,locale),text(allowance,locale)].join(' '),'/tools/'+slug,locale,'paid-local');
 }
 if(slug==="ai-image-check"||slug==="ai-video-audio-check"){
  const copy={"zh":"免费检测，来源签名与可选 AI 分析在设备内运行；首次使用模型可能需要下载。没有 C2PA 签名不等于 AI 生成，模型得分也不代表真实性概率。","en":"Free, on-device provenance and optional AI-indicator checks. The model may download on first use. Missing C2PA signatures do not imply AI origin, and scores are not authenticity probabilities.","ja":"無料で端末内のC2PA検証と任意AI分析を提供。初回はモデルをダウンロードする場合があります。署名の有無やスコアで真偽は判断できません。","ko":"무료 기기 내 C2PA 확인과 선택적 AI 분석입니다. 최초 사용 시 모델을 받을 수 있습니다. 서명 유무나 점수로 진위를 단정할 수 없습니다.","fr":"Vérification C2PA et analyse IA facultative sur l’appareil, gratuites. Un modèle peut être téléchargé. Absence de signature et scores ne prouvent pas l’origine.","de":"Kostenlose lokale C2PA-Prüfung und optionale KI-Analyse. Ein Modell kann heruntergeladen werden. Fehlende Signaturen und Scores beweisen keine Herkunft.","es":"Verificación C2PA y análisis IA opcional, gratuitos y locales. Puede descargarse un modelo. La falta de firma y los resultados no demuestran el origen.","pt":"Verificação C2PA e análise IA opcional, gratuitas e locais. Pode ser necessário descarregar um modelo. Ausência de assinatura e pontuações não comprovam a origem.","ar":"فحص C2PA وتحليل مؤشرات الذكاء الاصطناعي اختياريًا على الجهاز مجانًا. قد يُنزّل نموذج عند أول استخدام. غياب التوقيع أو الدرجة لا يثبت المصدر."};
  return fact(toolTitle(locale,tool),toolDescription(locale,tool)+" "+copy[locale],"/tools/"+slug,locale,"free-local");
 }
 if(slug==="video-watermark-remover"){
  const copy={"zh":"上传本地文件后由浏览器中的 FFmpeg 处理；如从公开视频链接载入，则先由服务器获取公开视频再送回浏览器。收费处理前先确认价格。仅适用于固定位置的水印。","en":"Uploaded files are processed by browser FFmpeg. Public video links are fetched server-side and returned to the browser. Price confirmation precedes paid processing. Best for fixed-position watermarks.","ja":"ローカルファイルはブラウザのFFmpegで処理。公開リンクはサーバーで取得し、ブラウザへ返します。有料処理前に料金を確認。固定位置の透かし向けです。","ko":"로컬 파일은 브라우저 FFmpeg로 처리합니다. 공개 링크는 서버가 가져와 브라우저로 보냅니다. 유료 처리 전에 요금을 확인합니다. 고정 워터마크에 적합합니다.","fr":"Les fichiers importés sont traités par FFmpeg dans le navigateur ; les liens publics sont récupérés par le serveur. Le prix est confirmé avant traitement. Filigranes fixes uniquement.","de":"Dateien werden im Browser per FFmpeg verarbeitet; öffentliche Links ruft der Server ab. Vor der Verarbeitung wird der Preis bestätigt. Nur für feste Wasserzeichen.","es":"Los archivos se procesan en el navegador con FFmpeg; los enlaces públicos los recupera el servidor. El precio se confirma antes de procesar. Solo marcas fijas.","pt":"Os ficheiros são processados no navegador por FFmpeg; links públicos são obtidos pelo servidor. O preço é confirmado antes de processar. Apenas marcas fixas.","ar":"تُعالج الملفات عبر FFmpeg في المتصفح؛ أما الروابط العامة فيجلبها الخادم أولًا. يؤكد السعر قبل المعالجة. مناسب للعلامات الثابتة فقط."};
  const passCopy=[
   '本机视频在浏览器中处理。使用公开链接时，服务器获取视频后交给浏览器处理。',
   'Local videos are processed in the browser. Public video links are fetched by the server for browser processing.',
   'ローカル動画はブラウザ内で処理します。公開リンクの動画はサーバーで取得してからブラウザで処理します。',
   '내 기기의 동영상은 브라우저에서 처리합니다. 공개 링크의 동영상은 서버에서 가져와 브라우저에서 처리합니다.',
   'Les vidéos locales sont traitées dans le navigateur. Le serveur récupère les vidéos des liens publics pour le traitement dans le navigateur.',
   'Lokale Videos werden im Browser verarbeitet. Öffentliche Videolinks ruft der Server zur Verarbeitung im Browser ab.',
   'Los videos locales se procesan en el navegador. El servidor obtiene los videos de enlaces públicos para procesarlos en el navegador.',
   'Os vídeos locais são processados no navegador. O servidor obtém os vídeos de links públicos para processamento no navegador.',
   'تُعالج مقاطع الفيديو المحلية في المتصفح، ويجلب الخادم المقاطع من الروابط العامة ليعالجها المتصفح.',
  ];
  const usage=PASS_ENABLED?text(passCopy,locale)+" "+toolPassUsageNotice(locale):copy[locale];
  return fact(toolTitle(locale,tool),toolDescription(locale,tool)+" "+usage,"/tools/"+slug,locale,PASS_ENABLED?"pass":"paid-online");
 }
 if(slug==='temp-mail'&&!TEMP_MAIL_BATCH_SALES_ENABLED){const copy=['每天免费 10 个，同时按 IP 和账户限制。批量生成暂未开放，不接受新的批量付费。','10 free inboxes daily, limited by both IP and account. Batch purchases are paused.','1日10個まで無料。IPとアカウントで制限。一括購入は停止中。','하루 무료 10개, IP와 계정별 제한. 일괄 구매 중단.','10 boîtes gratuites par jour, limitées par IP et compte. Achats par lot suspendus.','10 kostenlose Postfächer täglich, begrenzt nach IP und Konto. Stapelkäufe pausiert.','10 buzones gratis diarios, limitados por IP y cuenta. Compras por lotes suspendidas.','10 caixas gratuitas diárias, limitadas por IP e conta. Compras em lote suspensas.','10 صناديق مجانية يومياً بحدود لعنوان IP والحساب. شراء الدفعات معلق.'];return fact(toolTitle(locale,tool),[toolDescription(locale,tool),text(ONLINE,locale),text(copy,locale)].join(' '),'/tools/'+slug,locale,'free-online');}
 const billingSlug=slug==='burn-after-read'?'burn-after-read-file':slug==='temp-mail'?'temp-mail-batch':slug;
 const mixed=billingSlug!==slug;
 const meta=getTool(slug),policy=POLICY.get(billingSlug);
 const unavailable=meta?.status==='planned'||policy?.billingClass==='DISABLED';
 const local=policy?policy.executionMode==='local':meta?.localOnly??tool.mode==='local';
 const paid=isPublicPaidToolId(billingSlug)||policy?.billingClass==='PAID_TOOL'||policy?.billingClass==='SASI_BALANCE';
 const kind:FactKind=unavailable?'later':paid?(local?'paid-local':'paid-online'):(local?'free-local':'free-online');
 const privacy=local&&(meta?.category==='pdf'||slug.startsWith('pdf-')||['e-sign-pdf','merge-pdf','split-pdf','compress-pdf'].includes(slug))?documentUploadDisclosure(locale).notice:text(local?LOCAL:ONLINE,locale);
 const description=unavailable?toolTitle(locale,tool)+' · '+text(LATER,locale):[toolDescription(locale,tool),privacy,text(mixed?MIXED:paid?PAID:FREE,locale)].join(' ');
 return fact(toolTitle(locale,tool),description,'/tools/'+slug,locale,kind);
}
const DIRECTORY=['查看实用工具与 SASI，按页面说明选择处理方式。免费和付费功能分别标明，尚未开放的工具不能使用。','Explore practical tools and SASI. Free and paid features are labeled separately; tools not open yet are unavailable.','実用ツールとSASIを確認できます。無料・有料機能を区別し、未公開ツールは利用できません。','실용 도구와 SASI를 확인하세요. 무료와 유료 기능을 구분하며 미공개 도구는 사용할 수 없습니다.','Découvrez les outils pratiques et SASI. Les fonctions gratuites et payantes sont distinguées ; les outils non ouverts sont indisponibles.','Entdecke praktische Tools und SASI. Kostenlose und kostenpflichtige Funktionen sind gekennzeichnet; nicht freigegebene Tools sind nicht nutzbar.','Explora herramientas prácticas y SASI. Las funciones gratuitas y de pago se identifican; las herramientas no abiertas no están disponibles.','Explore ferramentas práticas e SASI. Funções gratuitas e pagas são identificadas; ferramentas não abertas estão indisponíveis.','استكشف الأدوات العملية وSASI. تُميّز الوظائف المجانية والمدفوعة، والأدوات غير المفتوحة غير متاحة.'];
const SASI=["SASI 是灵犀场的智能软件市场，提供经过审核的成品软件、MT5 EA、量化交易源码、源码授权、安装与使用教程。开发者可提交软件包和许可资料，经安全审核后展示；订单仅在付款与授权核验通过后自动交付。","SASI is LINGXIFIELD’s intelligent software marketplace for reviewed finished software, MT5 EAs, trading source code, source licenses, installation guides and user manuals. Developers can submit software packages and license materials for security review; orders are delivered only after payment and entitlement verification.","SASIはLINGXIFIELDのインテリジェントソフトウェア市場です。審査済みの完成ソフトウェア、MT5 EA、取引ソースコード、ソースライセンス、インストールガイドと使用マニュアルを提供します。開発者はソフトウェアパッケージとライセンス資料を審査に提出でき、支払いと利用権の確認後に注文が自動納品されます。","SASI는 LINGXIFIELD의 지능형 소프트웨어 마켓플레이스입니다. 검토된 완성 소프트웨어, MT5 EA, 거래 소스 코드, 소스 라이선스, 설치 가이드와 사용 설명서를 제공합니다. 개발자는 보안 심사를 위해 소프트웨어 패키지와 라이선스 자료를 제출할 수 있으며, 결제와 권한 확인 후 주문이 자동 전달됩니다.","SASI est le marché de logiciels intelligents de LINGXIFIELD : logiciels finalisés vérifiés, EA MT5, code source de trading, licences, guides d’installation et manuels. Les développeurs soumettent leurs paquets et licences à un contrôle de sécurité ; la livraison intervient après vérification du paiement et des droits.","SASI ist der Marktplatz für intelligente Software von LINGXIFIELD: geprüfte fertige Software, MT5-EAs, Trading-Quellcode, Quellcode-Lizenzen, Installationsanleitungen und Handbücher. Entwickler reichen Pakete und Lizenzunterlagen zur Sicherheitsprüfung ein; die Lieferung erfolgt nach Zahlungs- und Rechteprüfung.","SASI es el mercado de software inteligente de LINGXIFIELD: software terminado revisado, EA de MT5, código fuente de trading, licencias, guías de instalación y manuales. Los desarrolladores envían paquetes y licencias para revisión de seguridad; la entrega se realiza tras verificar el pago y los derechos.","O SASI é o mercado de software inteligente da LINGXIFIELD: software pronto revisado, EAs MT5, código-fonte de trading, licenças, guias de instalação e manuais. Os desenvolvedores enviam pacotes e licenças para análise de segurança; a entrega ocorre após a verificação do pagamento e dos direitos.","SASI هو سوق البرمجيات الذكية من LINGXIFIELD، ويعرض برامج جاهزة خضعت للمراجعة ومستشاري MT5 وشيفرات التداول وتراخيص المصدر وأدلة التثبيت والاستخدام. يرسل المطورون الحزم ومواد الترخيص للفحص الأمني؛ ويتم التسليم بعد التحقق من الدفع والاستحقاق."];
const DISCOVERIES=[
 '奇闻发现与资料核验：以耶鲁贝内克图书馆的伏尼契手稿和 NASA/AARO 的公开 UAP 报告为例，区分原始来源、确认事实与未解问题，并链接到 PDF 提取、翻译、比较和 OCR 工具。',
 'Evidence-led discoveries and source verification: use the Yale Beinecke Voynich Manuscript and public NASA/AARO UAP reports to separate primary sources, documented facts and unresolved questions, with practical links for PDF extraction, translation, comparison and OCR.',
 '不思議な発見と資料検証：イェール大学ベイネッケ図書館のヴォイニッチ手稿とNASA/AAROのUAP公開報告を例に、一次資料・確認済み事実・未解決の問いを分け、PDF抽出・翻訳・比較・OCRツールへ案内します。',
 '근거 기반 발견과 자료 검증: 예일대 베이니키 도서관의 보이니치 필사본과 NASA/AARO의 공개 UAP 보고서를 통해 원자료, 확인된 사실, 미해결 질문을 구분하고 PDF 추출·번역·비교·OCR 도구로 연결합니다.',
 'Découvertes fondées sur les preuves et vérification des sources : le manuscrit de Voynich de la bibliothèque Beinecke de Yale et les rapports publics NASA/AARO sur les UAP permettent de distinguer sources primaires, faits établis et questions ouvertes, avec des outils PDF, traduction, comparaison et OCR.',
 'Quellenbasierte Entdeckungen und Quellenprüfung: Das Voynich-Manuskript der Beinecke Library in Yale und öffentliche NASA/AARO-UAP-Berichte trennen Primärquellen, belegte Fakten und offene Fragen und verweisen auf PDF-Extraktion, Übersetzung, Vergleich und OCR.',
 'Descubrimientos basados en evidencias y verificación de fuentes: el manuscrito Voynich de la Biblioteca Beinecke de Yale y los informes públicos de NASA/AARO sobre UAP separan fuentes primarias, hechos documentados y preguntas abiertas, con herramientas de extracción, traducción, comparación y OCR.',
 'Descobertas baseadas em evidências e verificação de fontes: o manuscrito Voynich da Biblioteca Beinecke de Yale e os relatórios públicos da NASA/AARO sobre UAP separam fontes primárias, fatos documentados e questões em aberto, com ferramentas de extração, tradução, comparação e OCR.',
 'اكتشافات قائمة على الأدلة والتحقق من المصادر: تساعد مخطوطة فوينيتش في مكتبة Beinecke بجامعة Yale وتقارير UAP العامة من NASA/AARO على فصل المصادر الأولية والوقائع الموثقة والأسئلة المفتوحة، مع أدوات استخراج PDF والترجمة والمقارنة وOCR.'
];
const BALANCE=['管理人民币和美元余额，充值并查看原路退款进度。费用以付款前显示为准。','Manage CNY and USD balances, top up and track refunds to the original payment method. Confirm the displayed price before payment.','人民元・米ドル残高を管理し、入金と元の支払い方法への返金状況を確認できます。支払い前に料金を確認してください。','위안화와 달러 잔액을 관리하고 충전 및 원 결제수단 환불 진행을 확인하세요. 결제 전 표시 요금을 확인하세요.','Gérez les soldes CNY et USD, rechargez et suivez les remboursements vers le moyen d’origine. Vérifiez le prix avant paiement.','Verwalte CNY- und USD-Guthaben, lade auf und verfolge Erstattungen zur ursprünglichen Zahlungsart. Prüfe den Preis vor der Zahlung.','Gestiona saldos CNY y USD, recarga y consulta reembolsos al método original. Confirma el precio antes del pago.','Gerencie saldos CNY e USD, recarregue e acompanhe reembolsos ao método original. Confirme o preço antes de pagar.','أدر أرصدة CNY وUSD واشحنها وتابع الاسترداد إلى وسيلة الدفع الأصلية. أكد السعر قبل الدفع.'];
export function pageGeoFact(id:PageId,locale:SeoLocale):GeoFact{
 const c=SEO_LOCALES[locale];const titles:Record<PageId,string>={home:c.brand,tools:c.toolsTitle,products:FACT_LABELS.products[locale],about:text(['关于灵犀场','About LINGXIFIELD','LINGXIFIELDについて','LINGXIFIELD 소개','À propos de LINGXIFIELD','Über LINGXIFIELD','Acerca de LINGXIFIELD','Sobre o LINGXIFIELD','حول LINGXIFIELD'],locale),sasi:'SASI','sasi-pricing':text(['余额','Balance','残高','잔액','Solde','Guthaben','Saldo','Saldo','الرصيد'],locale),discoveries:text(['奇闻发现与资料核验','Discoveries and source verification','不思議な発見と資料検証','미스터리 발견과 자료 검증','Découvertes et vérification des sources','Entdeckungen und Quellenprüfung','Descubrimientos y verificación de fuentes','Descobertas e verificação de fontes','اكتشافات والتحقق من المصادر'],locale)};
 const paths:Record<PageId,string>={home:'/',tools:'/tools',products:'/products',about:'/about',sasi:'/sasi','sasi-pricing':'/sasi/pricing',discoveries:'/discoveries'};
 return fact(titles[id],text(id==='sasi'?SASI:id==='sasi-pricing'?BALANCE:id==='discoveries'?DISCOVERIES:DIRECTORY,locale),paths[id],locale);
}

export function toolZhSeoTitle(slug:string){const tool=GLOBAL_TOOL_CATALOG.find(tool=>tool.slug===slug);return tool?toolTitle("zh",tool):null;}
