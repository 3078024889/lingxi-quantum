"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import FileDropzone from "@/components/tools/FileDropzone";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import { analyzeQrPayload, type QrAnalysis, type RiskLevel } from "@/lib/tools/shared/qr-safety";
import { decodeQrCanvas, decodeQrFile } from "@/lib/tools/shared/qr-reader";

/* 二维码安全读取极致版：先看清再打开。
   安全判定为本地启发式（仿冒域名/IP直连/短链/下载文件/支付码等），不联网、不上传、不查黑名单；
   免费不限次（零服务器成本，引流入口），不走工具包门控，复制走原生剪贴板。
   多码识别、摄像头扫码、粘贴截图、历史记录（仅本机）、打开二次确认、与生成互链。 */

type L9 = Record<LingxiLang, string>;
const T: Record<string, L9> = {
  free: { zh: "免费不限次 · 本地识别，图片不上传", en: "Free, unlimited · read locally, images never uploaded", ja: "無料・無制限 · ローカル読取、画像は送信されません", ko: "무료 무제한 · 로컬 인식, 이미지 업로드 없음", fr: "Gratuit illimité · lecture locale, aucune image envoyée", de: "Kostenlos unbegrenzt · lokal gelesen, kein Upload", es: "Gratis ilimitado · lectura local, sin subir imágenes", pt: "Grátis ilimitado · leitura local, sem upload", ar: "مجاني بلا حدود · قراءة محلية دون رفع الصور" },
  how: { zh: "怎么判安全：本地检查域名是否仿冒品牌、是否为 IP 直连/短链接/下载文件/支付码等特征，不联网也不查黑名单。没发现明显风险不等于保证安全，打开前请再核对域名。", en: "How it checks: locally flags brand-impersonating domains, raw IPs, short links, downloads and payment codes. No network, no blacklist lookup. “No obvious risk” is not a safety guarantee — always re-check the domain.", ja: "判定方法：ブランド偽装ドメイン、IP直結、短縮リンク、ダウンロード、決済コードをローカルで検出。通信もブラックリスト照会もなし。「目立つ危険なし」は安全保証ではありません。", ko: "판정 방식: 브랜드 사칭 도메인, IP 직접 연결, 단축 링크, 다운로드, 결제 코드를 로컬에서 탐지합니다. 네트워크·블랙리스트 조회 없음. '뚜렷한 위험 없음'이 안전 보장은 아닙니다.", fr: "Méthode : détection locale des domaines usurpant une marque, IP brutes, liens courts, téléchargements et codes de paiement. Aucun réseau. « Aucun risque évident » ne garantit pas la sécurité.", de: "So wird geprüft: lokal werden Marken-Imitate, rohe IPs, Kurzlinks, Downloads und Zahlungscodes markiert. Kein Netzwerk. „Kein offensichtliches Risiko“ ist keine Sicherheitsgarantie.", es: "Cómo comprueba: detecta localmente dominios que suplantan marcas, IP directas, enlaces cortos, descargas y códigos de pago. Sin red. «Sin riesgo evidente» no garantiza seguridad.", pt: "Como verifica: detecta localmente domínios que imitam marcas, IPs diretos, links curtos, downloads e códigos de pagamento. Sem rede. «Sem risco óbvio» não garante segurança.", ar: "طريقة الفحص: كشف محلي للنطاقات المنتحلة للعلامات وعناوين IP والروابط المختصرة والتنزيلات ورموز الدفع. دون شبكة. «لا خطر واضح» ليس ضمان أمان." },
  read: { zh: "识别二维码", en: "Read QR codes", ja: "QRコードを読み取る", ko: "QR 코드 읽기", fr: "Lire les QR", de: "QR-Codes lesen", es: "Leer códigos QR", pt: "Ler códigos QR", ar: "قراءة رموز QR" },
  reading: { zh: "正在识别…", en: "Reading…", ja: "読み取り中…", ko: "읽는 중…", fr: "Lecture…", de: "Wird gelesen…", es: "Leyendo…", pt: "Lendo…", ar: "جارٍ القراءة…" },
  camera: { zh: "摄像头扫码", en: "Scan with camera", ja: "カメラでスキャン", ko: "카메라로 스캔", fr: "Scanner avec la caméra", de: "Mit Kamera scannen", es: "Escanear con cámara", pt: "Escanear com câmera", ar: "المسح بالكاميرا" },
  stopCamera: { zh: "关闭摄像头", en: "Stop camera", ja: "カメラを閉じる", ko: "카메라 끄기", fr: "Arrêter la caméra", de: "Kamera stoppen", es: "Detener cámara", pt: "Parar câmera", ar: "إيقاف الكاميرا" },
  cameraHint: { zh: "把二维码对准画面，识别后自动停止。画面只在本机处理。", en: "Point at a QR code; scanning stops once read. Video stays on this device.", ja: "QRコードに向けると自動で読み取って停止します。映像は端末内のみ。", ko: "QR 코드에 맞추면 인식 후 자동 정지합니다. 영상은 기기 안에서만 처리됩니다.", fr: "Visez un QR ; l’arrêt est automatique après lecture. La vidéo reste sur l’appareil.", de: "QR-Code anvisieren; Stopp nach dem Lesen. Video bleibt auf dem Gerät.", es: "Apunta a un QR; se detiene al leerlo. El vídeo queda en el dispositivo.", pt: "Aponte para um QR; para ao ler. O vídeo fica no dispositivo.", ar: "وجّه نحو رمز QR؛ يتوقف بعد القراءة. يبقى الفيديو على الجهاز." },
  cameraFail: { zh: "摄像头打不开（可能未授权或设备不支持），请改用上传截图。", en: "Camera unavailable (permission or device). Upload a screenshot instead.", ja: "カメラを開けません。スクリーンショットをアップロードしてください。", ko: "카메라를 열 수 없습니다. 스크린샷을 업로드하세요.", fr: "Caméra indisponible. Envoyez une capture d’écran.", de: "Kamera nicht verfügbar. Bitte Screenshot hochladen.", es: "Cámara no disponible. Sube una captura.", pt: "Câmera indisponível. Envie uma captura de tela.", ar: "الكاميرا غير متاحة. ارفع لقطة شاشة بدلًا من ذلك." },
  pasteHint: { zh: "也可以直接粘贴截图（Ctrl/⌘+V），一张图里多个码会全部读出。", en: "You can also paste a screenshot (Ctrl/⌘+V). Multiple codes in one image are all read.", ja: "スクリーンショットの貼り付け（Ctrl/⌘+V）も可。1枚に複数のQRがあっても全部読み取ります。", ko: "스크린샷 붙여넣기(Ctrl/⌘+V)도 가능합니다. 한 이미지에 여러 코드가 있어도 모두 읽습니다.", fr: "Collez aussi une capture (Ctrl/⌘+V). Tous les codes d’une image sont lus.", de: "Screenshot einfügen geht auch (Strg/⌘+V). Alle Codes eines Bildes werden gelesen.", es: "También puedes pegar una captura (Ctrl/⌘+V). Se leen todos los códigos de la imagen.", pt: "Também pode colar uma captura (Ctrl/⌘+V). Todos os códigos da imagem são lidos.", ar: "يمكنك أيضًا لصق لقطة شاشة (Ctrl/⌘+V). تُقرأ كل الرموز في الصورة." },
  notFound: { zh: "没有识别到二维码。试试更清晰、更完整的截图，或裁掉多余背景。", en: "No QR code found. Try a sharper, complete screenshot or crop the background.", ja: "QRコードが見つかりません。より鮮明で全体が写った画像をお試しください。", ko: "QR 코드를 찾지 못했습니다. 더 선명하고 전체가 보이는 이미지를 시도하세요.", fr: "Aucun QR trouvé. Essayez une capture plus nette et complète.", de: "Kein QR-Code gefunden. Schärferen, vollständigen Screenshot versuchen.", es: "No se encontró QR. Prueba una captura más nítida y completa.", pt: "Nenhum QR encontrado. Tente uma captura mais nítida e completa.", ar: "لم يُعثر على رمز QR. جرّب لقطة أوضح وكاملة." },
  copy: { zh: "复制内容", en: "Copy", ja: "コピー", ko: "복사", fr: "Copier", de: "Kopieren", es: "Copiar", pt: "Copiar", ar: "نسخ" },
  copied: { zh: "已复制", en: "Copied", ja: "コピー済み", ko: "복사됨", fr: "Copié", de: "Kopiert", es: "Copiado", pt: "Copiado", ar: "تم النسخ" },
  open: { zh: "打开链接", en: "Open link", ja: "リンクを開く", ko: "링크 열기", fr: "Ouvrir le lien", de: "Link öffnen", es: "Abrir enlace", pt: "Abrir link", ar: "فتح الرابط" },
  confirmOpen: { zh: "确认域名无误，再点一次打开", en: "Check the domain, tap again to open", ja: "ドメインを確認し、もう一度タップで開く", ko: "도메인 확인 후 다시 눌러 열기", fr: "Vérifiez le domaine, touchez encore pour ouvrir", de: "Domain prüfen, erneut tippen zum Öffnen", es: "Verifica el dominio, toca de nuevo para abrir", pt: "Confira o domínio, toque de novo para abrir", ar: "تحقق من النطاق، انقر مجددًا للفتح" },
  domainIs: { zh: "你要去的网站是", en: "You are about to visit", ja: "アクセス先サイト", ko: "이동할 사이트", fr: "Site de destination", de: "Ziel-Website", es: "Sitio de destino", pt: "Site de destino", ar: "الموقع الذي ستزوره" },
  show: { zh: "显示", en: "Show", ja: "表示", ko: "보기", fr: "Afficher", de: "Anzeigen", es: "Mostrar", pt: "Mostrar", ar: "إظهار" },
  hide: { zh: "隐藏", en: "Hide", ja: "非表示", ko: "숨기기", fr: "Masquer", de: "Verbergen", es: "Ocultar", pt: "Ocultar", ar: "إخفاء" },
  history: { zh: "最近识别（只存本机）", en: "Recent scans (this device only)", ja: "最近の読み取り（端末内のみ）", ko: "최근 인식 (기기 내에만 저장)", fr: "Lectures récentes (appareil uniquement)", de: "Letzte Scans (nur dieses Gerät)", es: "Lecturas recientes (solo este dispositivo)", pt: "Leituras recentes (só neste dispositivo)", ar: "عمليات قراءة حديثة (على هذا الجهاز فقط)" },
  clearHistory: { zh: "清空", en: "Clear", ja: "消去", ko: "지우기", fr: "Effacer", de: "Leeren", es: "Borrar", pt: "Limpar", ar: "مسح" },
  makeQr: { zh: "需要生成二维码？去二维码生成（免费不限次）→", en: "Need to create a QR code? QR generator (free, unlimited) →", ja: "QRコードを作る？生成ツールへ（無料・無制限）→", ko: "QR 코드 생성이 필요하세요? 생성 도구로 (무료 무제한) →", fr: "Créer un QR ? Générateur gratuit illimité →", de: "QR-Code erstellen? Generator (kostenlos, unbegrenzt) →", es: "¿Crear un QR? Generador gratis ilimitado →", pt: "Criar um QR? Gerador grátis ilimitado →", ar: "تحتاج إنشاء رمز QR؟ المولّد مجاني بلا حدود ←" },
  levelHigh: { zh: "高风险", en: "High risk", ja: "高リスク", ko: "고위험", fr: "Risque élevé", de: "Hohes Risiko", es: "Riesgo alto", pt: "Risco alto", ar: "خطر عالٍ" },
  levelMedium: { zh: "需警惕", en: "Be careful", ja: "注意", ko: "주의", fr: "Prudence", de: "Vorsicht", es: "Precaución", pt: "Cuidado", ar: "تنبّه" },
  levelLow: { zh: "小提示", en: "Note", ja: "ヒント", ko: "참고", fr: "Remarque", de: "Hinweis", es: "Nota", pt: "Nota", ar: "ملاحظة" },
  levelInfo: { zh: "未见明显风险", en: "No obvious risk", ja: "目立つ危険なし", ko: "뚜렷한 위험 없음", fr: "Aucun risque évident", de: "Kein offensichtliches Risiko", es: "Sin riesgo evidente", pt: "Sem risco óbvio", ar: "لا خطر واضح" },
};

const KIND: Record<string, L9> = {
  url: { zh: "链接", en: "Link", ja: "リンク", ko: "링크", fr: "Lien", de: "Link", es: "Enlace", pt: "Link", ar: "رابط" },
  wifi: { zh: "Wi‑Fi 连接", en: "Wi‑Fi join", ja: "Wi‑Fi接続", ko: "Wi‑Fi 연결", fr: "Connexion Wi‑Fi", de: "WLAN-Beitritt", es: "Conexión Wi‑Fi", pt: "Conexão Wi‑Fi", ar: "اتصال واي فاي" },
  vcard: { zh: "名片", en: "Contact card", ja: "連絡先", ko: "연락처", fr: "Carte de contact", de: "Kontaktkarte", es: "Tarjeta de contacto", pt: "Cartão de contato", ar: "بطاقة جهة اتصال" },
  email: { zh: "邮件", en: "Email", ja: "メール", ko: "이메일", fr: "E-mail", de: "E-Mail", es: "Correo", pt: "E-mail", ar: "بريد" },
  sms: { zh: "短信", en: "SMS", ja: "SMS", ko: "문자", fr: "SMS", de: "SMS", es: "SMS", pt: "SMS", ar: "رسالة نصية" },
  tel: { zh: "电话", en: "Phone", ja: "電話", ko: "전화", fr: "Téléphone", de: "Telefon", es: "Teléfono", pt: "Telefone", ar: "هاتف" },
  geo: { zh: "位置", en: "Location", ja: "位置", ko: "위치", fr: "Position", de: "Standort", es: "Ubicación", pt: "Local", ar: "موقع" },
  event: { zh: "日程", en: "Event", ja: "予定", ko: "일정", fr: "Événement", de: "Termin", es: "Evento", pt: "Evento", ar: "حدث" },
  payment: { zh: "支付码", en: "Payment code", ja: "決済コード", ko: "결제 코드", fr: "Code de paiement", de: "Zahlungscode", es: "Código de pago", pt: "Código de pagamento", ar: "رمز دفع" },
  crypto: { zh: "加密货币地址", en: "Crypto address", ja: "暗号資産アドレス", ko: "암호화폐 주소", fr: "Adresse crypto", de: "Krypto-Adresse", es: "Dirección cripto", pt: "Endereço cripto", ar: "عنوان عملة رقمية" },
  text: { zh: "纯文本", en: "Plain text", ja: "テキスト", ko: "텍스트", fr: "Texte", de: "Text", es: "Texto", pt: "Texto", ar: "نص" },
};

const FIELD: Record<string, L9> = {
  protocol: { zh: "协议", en: "Protocol", ja: "プロトコル", ko: "프로토콜", fr: "Protocole", de: "Protokoll", es: "Protocolo", pt: "Protocolo", ar: "البروتوكول" },
  host: { zh: "域名", en: "Domain", ja: "ドメイン", ko: "도메인", fr: "Domaine", de: "Domain", es: "Dominio", pt: "Domínio", ar: "النطاق" },
  path: { zh: "路径", en: "Path", ja: "パス", ko: "경로", fr: "Chemin", de: "Pfad", es: "Ruta", pt: "Caminho", ar: "المسار" },
  ssid: { zh: "Wi‑Fi 名称", en: "Wi‑Fi name", ja: "Wi‑Fi名", ko: "Wi‑Fi 이름", fr: "Nom Wi‑Fi", de: "WLAN-Name", es: "Nombre Wi‑Fi", pt: "Nome Wi‑Fi", ar: "اسم الواي فاي" },
  security: { zh: "加密方式", en: "Security", ja: "暗号化", ko: "보안 방식", fr: "Sécurité", de: "Sicherheit", es: "Seguridad", pt: "Segurança", ar: "التشفير" },
  password: { zh: "Wi‑Fi 密码", en: "Wi‑Fi password", ja: "Wi‑Fiパスワード", ko: "Wi‑Fi 비밀번호", fr: "Mot de passe Wi‑Fi", de: "WLAN-Passwort", es: "Contraseña Wi‑Fi", pt: "Senha Wi‑Fi", ar: "كلمة مرور الواي فاي" },
  name: { zh: "姓名", en: "Name", ja: "名前", ko: "이름", fr: "Nom", de: "Name", es: "Nombre", pt: "Nome", ar: "الاسم" },
  org: { zh: "单位", en: "Organization", ja: "組織", ko: "소속", fr: "Organisation", de: "Organisation", es: "Organización", pt: "Organização", ar: "الجهة" },
  title: { zh: "标题/职位", en: "Title", ja: "肩書き/題名", ko: "직함/제목", fr: "Titre", de: "Titel", es: "Título", pt: "Título", ar: "العنوان" },
  tel: { zh: "电话", en: "Phone", ja: "電話", ko: "전화", fr: "Téléphone", de: "Telefon", es: "Teléfono", pt: "Telefone", ar: "الهاتف" },
  email: { zh: "邮箱", en: "Email", ja: "メール", ko: "이메일", fr: "E-mail", de: "E-Mail", es: "Correo", pt: "E-mail", ar: "البريد" },
  url: { zh: "网址", en: "URL", ja: "URL", ko: "URL", fr: "URL", de: "URL", es: "URL", pt: "URL", ar: "الرابط" },
  address: { zh: "地址", en: "Address", ja: "住所", ko: "주소", fr: "Adresse", de: "Adresse", es: "Dirección", pt: "Endereço", ar: "العنوان" },
  channel: { zh: "支付渠道", en: "Payment channel", ja: "決済チャネル", ko: "결제 채널", fr: "Canal de paiement", de: "Zahlungskanal", es: "Canal de pago", pt: "Canal de pagamento", ar: "قناة الدفع" },
  subject: { zh: "主题", en: "Subject", ja: "件名", ko: "제목", fr: "Objet", de: "Betreff", es: "Asunto", pt: "Assunto", ar: "الموضوع" },
  message: { zh: "短信内容", en: "Message", ja: "本文", ko: "내용", fr: "Message", de: "Nachricht", es: "Mensaje", pt: "Mensagem", ar: "نص الرسالة" },
  coords: { zh: "坐标", en: "Coordinates", ja: "座標", ko: "좌표", fr: "Coordonnées", de: "Koordinaten", es: "Coordenadas", pt: "Coordenadas", ar: "الإحداثيات" },
  start: { zh: "开始时间", en: "Starts", ja: "開始", ko: "시작", fr: "Début", de: "Beginn", es: "Inicio", pt: "Início", ar: "البداية" },
};

// 风险文案：{d} 为细节（域名/品牌/文件名等）
const RISK: Record<string, L9> = {
  "brand-impersonation": { zh: "域名里有「{d}」字样，但并不是它的官方网站，高度疑似仿冒诈骗。", en: "The domain contains “{d}” but is not its official site — likely impersonation.", ja: "ドメインに「{d}」を含みますが公式サイトではありません。なりすましの疑い。", ko: "도메인에 '{d}'가 있지만 공식 사이트가 아닙니다. 사칭 의심.", fr: "Le domaine contient « {d} » sans être le site officiel — usurpation probable.", de: "Domain enthält „{d}“, ist aber nicht die offizielle Seite — wohl ein Imitat.", es: "El dominio contiene «{d}» pero no es el sitio oficial: probable suplantación.", pt: "O domínio contém «{d}» mas não é o site oficial — provável imitação.", ar: "يحتوي النطاق على «{d}» لكنه ليس الموقع الرسمي — انتحال محتمل." },
  "lookalike": { zh: "域名用形近字符冒充「{d}」（如把 l 换成 1、o 换成 0），是典型仿冒手法。", en: "Look-alike characters imitate “{d}” (l→1, o→0) — a classic spoofing trick.", ja: "似た文字で「{d}」を装っています（l→1、o→0）。典型的な偽装です。", ko: "비슷한 문자로 '{d}'를 흉내 냅니다(l→1, o→0). 전형적인 사칭 수법.", fr: "Des caractères ressemblants imitent « {d} » (l→1, o→0) — usurpation classique.", de: "Ähnliche Zeichen imitieren „{d}“ (l→1, o→0) — klassischer Trick.", es: "Caracteres parecidos imitan «{d}» (l→1, o→0): truco clásico de suplantación.", pt: "Caracteres parecidos imitam «{d}» (l→1, o→0) — truque clássico.", ar: "أحرف متشابهة تنتحل «{d}» (l→1، o→0) — حيلة انتحال كلاسيكية." },
  "fake-gov": { zh: "域名带 gov 字样却不是 .gov.cn 政府网站，疑似冒充官方。", en: "Contains “gov” but is not a .gov.cn government site — possible official impersonation.", ja: "gov を含みますが .gov.cn の政府サイトではありません。公式なりすましの疑い。", ko: "gov가 있지만 .gov.cn 정부 사이트가 아닙니다. 공식 사칭 의심.", fr: "Contient « gov » sans être un site .gov.cn — usurpation possible.", de: "Enthält „gov“, ist aber keine .gov.cn-Behördenseite — mögliches Imitat.", es: "Contiene «gov» pero no es un sitio .gov.cn: posible suplantación oficial.", pt: "Contém «gov» mas não é site .gov.cn — possível imitação oficial.", ar: "يحتوي على gov لكنه ليس موقعًا حكوميًا .gov.cn — انتحال رسمي محتمل." },
  "ip-host": { zh: "直接用 IP 地址（{d}）而不是域名，正规服务很少这样，常见于诈骗/恶意链接。", en: "Uses a raw IP address ({d}) instead of a domain — rare for legit services, common in scams.", ja: "ドメインではなくIPアドレス（{d}）を直接使用。正規サービスでは稀で、詐欺に多い形です。", ko: "도메인이 아닌 IP 주소({d})를 직접 사용합니다. 정상 서비스에선 드물고 사기에 흔합니다.", fr: "Adresse IP brute ({d}) au lieu d’un domaine — rare chez les services légitimes, fréquent dans les arnaques.", de: "Rohe IP-Adresse ({d}) statt Domain — bei seriösen Diensten selten, bei Betrug häufig.", es: "Usa una IP directa ({d}) en vez de dominio: raro en servicios legítimos, común en estafas.", pt: "Usa IP direto ({d}) em vez de domínio — raro em serviços legítimos, comum em golpes.", ar: "يستخدم عنوان IP مباشرًا ({d}) بدل النطاق — نادر لدى الخدمات الشرعية وشائع في الاحتيال." },
  "punycode": { zh: "域名是 punycode 编码（{d}），可能用外国字母伪装成知名网站。", en: "Punycode domain ({d}) — foreign letters may disguise a well-known site.", ja: "punycode ドメイン（{d}）。外国文字で有名サイトを装う可能性があります。", ko: "punycode 도메인({d})입니다. 외국 문자로 유명 사이트를 위장할 수 있습니다.", fr: "Domaine punycode ({d}) — des lettres étrangères peuvent déguiser un site connu.", de: "Punycode-Domain ({d}) — fremde Buchstaben können eine bekannte Seite vortäuschen.", es: "Dominio punycode ({d}): letras extranjeras pueden disfrazar un sitio conocido.", pt: "Domínio punycode ({d}) — letras estrangeiras podem disfarçar um site conhecido.", ar: "نطاق punycode ({d}) — قد تُخفي أحرف أجنبية موقعًا معروفًا." },
  "unicode-host": { zh: "域名含非英文字符（{d}），注意是否形近仿冒。", en: "Domain contains non-ASCII characters ({d}); check for look-alike spoofing.", ja: "ドメインに非ASCII文字（{d}）。似せた偽装に注意。", ko: "도메인에 비ASCII 문자({d})가 있습니다. 유사 문자 사칭 주의.", fr: "Domaine avec caractères non ASCII ({d}) ; attention aux imitations.", de: "Domain mit Nicht-ASCII-Zeichen ({d}); auf Imitate achten.", es: "Dominio con caracteres no ASCII ({d}); cuidado con imitaciones.", pt: "Domínio com caracteres não ASCII ({d}); atenção a imitações.", ar: "يحتوي النطاق على أحرف غير ASCII ({d})؛ انتبه للانتحال المتشابه." },
  "url-credentials": { zh: "链接里藏了账号信息（{d}@…），真实去向在 @ 后面，是经典钓鱼手法。", en: "Credentials hidden in the link ({d}@…) — the real destination is after @. Classic phishing.", ja: "リンクに認証情報（{d}@…）が隠れています。本当の宛先は @ の後。典型的なフィッシング。", ko: "링크에 계정 정보({d}@…)가 숨겨져 있습니다. 실제 목적지는 @ 뒤입니다. 전형적 피싱.", fr: "Identifiants cachés dans le lien ({d}@…) — la vraie destination est après @. Hameçonnage classique.", de: "Zugangsdaten im Link versteckt ({d}@…) — echtes Ziel steht nach @. Klassisches Phishing.", es: "Credenciales ocultas en el enlace ({d}@…): el destino real va tras @. Phishing clásico.", pt: "Credenciais ocultas no link ({d}@…) — o destino real está após @. Phishing clássico.", ar: "بيانات اعتماد مخفية في الرابط ({d}@…) — الوجهة الحقيقية بعد @. تصيّد كلاسيكي." },
  "at-trick": { zh: "链接含 @ 符号，@ 前面的部分只是障眼法，真实域名看 @ 后面。", en: "The link contains @ — everything before it is a decoy; the real domain follows @.", ja: "@ を含むリンク。@ より前は目くらましで、本当のドメインは @ の後です。", ko: "@가 포함된 링크입니다. @ 앞부분은 눈속임이고 실제 도메인은 @ 뒤입니다.", fr: "Lien avec @ : tout avant est un leurre, le vrai domaine suit @.", de: "Link mit @: Alles davor ist Tarnung, echte Domain folgt nach @.", es: "Enlace con @: lo anterior es un señuelo; el dominio real va tras @.", pt: "Link com @: tudo antes é isca; o domínio real vem após @.", ar: "رابط يحتوي @: ما قبله تمويه، والنطاق الحقيقي بعده." },
  "download-file": { zh: "链接直接下载文件「{d}」，安装包/程序可能带病毒，非官方来源不要安装。", en: "Direct file download “{d}” — installers may carry malware. Don't install from unofficial sources.", ja: "ファイル「{d}」を直接ダウンロード。インストーラにウイルスが含まれる場合があります。", ko: "파일 '{d}' 직접 다운로드입니다. 설치 파일에 악성코드가 있을 수 있습니다.", fr: "Téléchargement direct « {d} » — les installateurs peuvent contenir des malwares.", de: "Direkter Download „{d}“ — Installer können Malware enthalten.", es: "Descarga directa «{d}»: los instaladores pueden traer malware.", pt: "Download direto «{d}» — instaladores podem conter malware.", ar: "تنزيل مباشر للملف «{d}» — قد تحمل المثبّتات برمجيات خبيثة." },
  "archive-file": { zh: "链接下载压缩包「{d}」，解压前先杀毒，不要运行里面的程序。", en: "Archive download “{d}” — scan before extracting; don't run programs inside.", ja: "圧縮ファイル「{d}」のダウンロード。展開前にウイルスチェックを。", ko: "압축 파일 '{d}' 다운로드입니다. 압축 해제 전 검사하세요.", fr: "Archive « {d} » — analysez avant extraction, n’exécutez rien dedans.", de: "Archiv „{d}“ — vor dem Entpacken scannen, nichts darin ausführen.", es: "Archivo comprimido «{d}»: analiza antes de extraer y no ejecutes su contenido.", pt: "Arquivo compactado «{d}» — verifique antes de extrair.", ar: "أرشيف «{d}» — افحصه قبل فك الضغط ولا تشغّل ما بداخله." },
  "shortener": { zh: "这是短链接（{d}），真实去向被藏起来了。本工具不联网展开，打开后请立刻核对最终域名。", en: "Short link ({d}) — the real destination is hidden. We don't expand it online; check the final domain right after opening.", ja: "短縮リンク（{d}）で宛先が隠れています。オンライン展開はしないため、開いたら最終ドメインを確認してください。", ko: "단축 링크({d})라 실제 목적지가 숨겨져 있습니다. 온라인으로 펼치지 않으니 연 뒤 최종 도메인을 확인하세요.", fr: "Lien court ({d}) — destination cachée. Non déplié en ligne ; vérifiez le domaine final après ouverture.", de: "Kurzlink ({d}) — echtes Ziel verborgen. Wird nicht online aufgelöst; Enddomain nach dem Öffnen prüfen.", es: "Enlace corto ({d}): destino oculto. No lo expandimos en línea; verifica el dominio final al abrir.", pt: "Link curto ({d}) — destino oculto. Não expandimos online; confira o domínio final ao abrir.", ar: "رابط مختصر ({d}) — الوجهة الحقيقية مخفية. لا نفكّه عبر الشبكة؛ تحقق من النطاق النهائي بعد الفتح." },
  "http-plain": { zh: "使用未加密的 HTTP，传输内容可能被窃听或篡改，不要在里面输入密码/验证码。", en: "Unencrypted HTTP — traffic can be intercepted. Never enter passwords or codes there.", ja: "暗号化されていないHTTP。盗聴・改ざんの恐れ。パスワードや認証コードを入力しないでください。", ko: "암호화되지 않은 HTTP입니다. 비밀번호·인증번호를 입력하지 마세요.", fr: "HTTP non chiffré — trafic interceptable. N’y saisissez ni mot de passe ni code.", de: "Unverschlüsseltes HTTP — Verkehr abhörbar. Keine Passwörter/Codes eingeben.", es: "HTTP sin cifrar: el tráfico puede interceptarse. No introduzcas contraseñas ni códigos.", pt: "HTTP sem criptografia — tráfego interceptável. Não digite senhas nem códigos.", ar: "HTTP غير مشفّر — يمكن اعتراض البيانات. لا تُدخل كلمات مرور أو رموزًا." },
  "odd-port": { zh: "使用了非常规端口 {d}，正规网站很少这样。", en: "Unusual port {d} — legitimate sites rarely do this.", ja: "通常でないポート {d} を使用。正規サイトでは稀です。", ko: "비정상 포트 {d}를 사용합니다. 정상 사이트에선 드뭅니다.", fr: "Port inhabituel {d} — rare pour un site légitime.", de: "Ungewöhnlicher Port {d} — bei seriösen Seiten selten.", es: "Puerto inusual {d}: raro en sitios legítimos.", pt: "Porta incomum {d} — raro em sites legítimos.", ar: "منفذ غير معتاد {d} — نادر لدى المواقع الشرعية." },
  "many-subdomains": { zh: "子域名层级很多（{d}），真实归属看最后的主域名，别被前面的品牌词迷惑。", en: "Many subdomain levels ({d}) — ownership is the final main domain; ignore brand words up front.", ja: "サブドメインが多層（{d}）。所有者は最後の主ドメインです。前方のブランド名に惑わされないで。", ko: "하위 도메인이 많습니다({d}). 실제 소유는 마지막 주 도메인입니다.", fr: "Nombreux sous-domaines ({d}) — le propriétaire est le domaine principal final.", de: "Viele Subdomain-Ebenen ({d}) — maßgeblich ist die letzte Hauptdomain.", es: "Muchos subdominios ({d}): manda el dominio principal final.", pt: "Muitos subdomínios ({d}) — vale o domínio principal final.", ar: "نطاقات فرعية كثيرة ({d}) — العبرة بالنطاق الرئيسي الأخير." },
  "many-hyphens": { zh: "域名连字符很多（{d}），是仿冒站常见特征。", en: "Many hyphens in the domain ({d}) — common in impersonation sites.", ja: "ドメインにハイフンが多い（{d}）。偽装サイトに多い特徴。", ko: "도메인에 하이픈이 많습니다({d}). 사칭 사이트의 흔한 특징.", fr: "Nombreux tirets dans le domaine ({d}) — fréquent sur les sites d’usurpation.", de: "Viele Bindestriche in der Domain ({d}) — typisch für Imitate.", es: "Muchos guiones en el dominio ({d}): típico de sitios suplantados.", pt: "Muitos hífens no domínio ({d}) — comum em sites de imitação.", ar: "شرطات كثيرة في النطاق ({d}) — شائع في مواقع الانتحال." },
  "sensitive-params": { zh: "链接参数里带 token/验证码类敏感字段，转发给别人可能泄露你的登录状态。", en: "URL parameters contain token/code-like fields — forwarding may leak your session.", ja: "URLパラメータに token/コード系の機密項目。転送するとログイン状態が漏れる恐れ。", ko: "URL 파라미터에 토큰/코드성 민감 항목이 있습니다. 공유하면 로그인 상태가 샐 수 있습니다.", fr: "Paramètres avec champs token/code — le partage peut fuiter votre session.", de: "URL-Parameter mit Token/Code-Feldern — Weiterleiten kann die Sitzung lecken.", es: "Parámetros con campos token/código: compartir puede filtrar tu sesión.", pt: "Parâmetros com campos token/código — compartilhar pode vazar sua sessão.", ar: "معلمات الرابط تحتوي حقول رمز/توكن — المشاركة قد تسرّب جلستك." },
  "long-query": { zh: "链接参数异常长，可能携带跟踪或一次性凭证。", en: "Unusually long URL parameters — may carry tracking or one-time credentials.", ja: "URLパラメータが異常に長く、追跡や一回限り認証を含む可能性。", ko: "URL 파라미터가 비정상적으로 깁니다. 추적·일회성 자격 증명 가능.", fr: "Paramètres anormalement longs — suivi ou identifiants à usage unique possibles.", de: "Ungewöhnlich lange URL-Parameter — Tracking oder Einmal-Zugang möglich.", es: "Parámetros anormalmente largos: posible seguimiento o credenciales únicas.", pt: "Parâmetros anormalmente longos — rastreamento ou credenciais únicas.", ar: "معلمات طويلة بشكل غير معتاد — قد تحمل تتبعًا أو بيانات لمرة واحدة." },
  "bare-domain": { zh: "码里是没带 https:// 的裸域名，打开前更要核对拼写。", en: "Bare domain without https:// — double-check the spelling before opening.", ja: "https:// のない裸ドメイン。開く前に綴りを再確認。", ko: "https:// 없는 맨 도메인입니다. 열기 전 철자를 재확인하세요.", fr: "Domaine nu sans https:// — revérifiez l’orthographe avant d’ouvrir.", de: "Nackte Domain ohne https:// — Schreibweise vor dem Öffnen prüfen.", es: "Dominio sin https://: revisa la ortografía antes de abrir.", pt: "Domínio sem https:// — confira a grafia antes de abrir.", ar: "نطاق مجرد دون https:// — تحقق من الإملاء قبل الفتح." },
  "url-unparsable": { zh: "链接格式不规范，无法解析域名，谨慎打开。", en: "Malformed link; domain can't be parsed. Open with caution.", ja: "リンク形式が不正でドメイン解析不可。慎重に。", ko: "링크 형식이 잘못되어 도메인解析 불가. 주의하세요.", fr: "Lien mal formé, domaine illisible. Prudence.", de: "Fehlerhafter Link, Domain nicht lesbar. Vorsicht.", es: "Enlace mal formado; no se puede analizar el dominio. Precaución.", pt: "Link malformado; domínio ilegível. Cuidado.", ar: "رابط غير سليم ولا يمكن تحليل النطاق. توخَّ الحذر." },
  "no-obvious-risk": { zh: "未发现仿冒/IP/短链/下载等明显风险特征（{d}）。这不是安全保证，输入密码前再核对一次域名。", en: "No impersonation/IP/short-link/download signals found ({d}). Not a guarantee — re-check the domain before entering passwords.", ja: "偽装/IP/短縮/ダウンロード等の目立つ危険は見つかりません（{d}）。安全保証ではないため、パスワード入力前にドメインを再確認。", ko: "사칭/IP/단축/다운로드 등 뚜렷한 위험 신호가 없습니다({d}). 안전 보장은 아니니 비밀번호 입력 전 도메인을 재확인하세요.", fr: "Aucun signal d’usurpation/IP/lien court/téléchargement ({d}). Pas une garantie : revérifiez le domaine avant tout mot de passe.", de: "Keine Imitat-/IP-/Kurzlink-/Download-Signale ({d}). Keine Garantie — Domain vor Passworteingabe erneut prüfen.", es: "Sin señales de suplantación/IP/enlace corto/descarga ({d}). No es garantía: reverifica el dominio antes de contraseñas.", pt: "Sem sinais de imitação/IP/link curto/download ({d}). Não é garantia — confira o domínio antes de senhas.", ar: "لا إشارات انتحال/IP/رابط مختصر/تنزيل ({d}). ليس ضمانًا — أعد التحقق من النطاق قبل إدخال كلمات المرور." },
  "payment-code": { zh: "这是{d}支付码。扫码付款前确认收款方与金额，陌生人发来的「退款/收款」码尤其要警惕。", en: "This is a {d} payment code. Verify payee and amount; beware “refund” codes from strangers.", ja: "{d} の決済コードです。支払先と金額を確認。知らない人からの「返金」コードに注意。", ko: "{d} 결제 코드입니다. 수취인과 금액을 확인하세요. 낯선 사람의 '환불' 코드 주의.", fr: "Code de paiement {d}. Vérifiez bénéficiaire et montant ; méfiez-vous des « remboursements » d’inconnus.", de: "{d}-Zahlungscode. Empfänger und Betrag prüfen; Vorsicht bei „Rückerstattung“ von Fremden.", es: "Código de pago {d}. Verifica destinatario e importe; cuidado con «reembolsos» de desconocidos.", pt: "Código de pagamento {d}. Verifique recebedor e valor; cuidado com «reembolsos» de estranhos.", ar: "هذا رمز دفع {d}. تحقق من المستلم والمبلغ؛ احذر رموز «الاسترداد» من الغرباء." },
  "crypto-address": { zh: "加密货币收款地址。转账不可撤销，务必逐字核对地址，谨防剪贴板篡改。", en: "Crypto receiving address. Transfers are irreversible — verify every character; beware clipboard tampering.", ja: "暗号資産の受取アドレス。送金は取消不可。アドレスを一字ずつ確認し、クリップボード改ざんに注意。", ko: "암호화폐 수신 주소입니다. 전송은 취소 불가하니 주소를 글자 단위로 확인하세요.", fr: "Adresse crypto. Transferts irréversibles — vérifiez chaque caractère.", de: "Krypto-Empfangsadresse. Überweisungen sind unumkehrbar — jedes Zeichen prüfen.", es: "Dirección cripto. Las transferencias son irreversibles: verifica cada carácter.", pt: "Endereço cripto. Transferências irreversíveis — confira cada caractere.", ar: "عنوان استلام عملة رقمية. التحويلات لا تُعكس — تحقق من كل حرف." },
  "app-deeplink": { zh: "这是唤起 App 的深链（{d}://），会打开对应应用，确认来源可信再点。", en: "App deep link ({d}://) — opens the corresponding app. Only tap if you trust the source.", ja: "アプリ起動のディープリンク（{d}://）。信頼できる出所か確認してから。", ko: "앱 실행 딥링크({d}://)입니다. 출처가 신뢰될 때만 누르세요.", fr: "Lien profond d’application ({d}://) — ouvre l’app correspondante.", de: "App-Deeplink ({d}://) — öffnet die entsprechende App.", es: "Enlace profundo de app ({d}://): abre la aplicación correspondiente.", pt: "Deep link de app ({d}://) — abre o aplicativo correspondente.", ar: "رابط عميق لتطبيق ({d}://) — يفتح التطبيق المقابل." },
  "wifi-open": { zh: "这是无密码的开放 Wi‑Fi，连接后流量可能被监听，不要登录银行/支付。", en: "Open Wi‑Fi without password — traffic may be monitored. Avoid banking/payment logins.", ja: "パスワードなしの開放Wi‑Fi。通信が監視される恐れ。銀行・決済ログインは避けて。", ko: "비밀번호 없는 개방 Wi‑Fi입니다. 트래픽이 감시될 수 있으니 은행·결제 로그인은 피하세요.", fr: "Wi‑Fi ouvert sans mot de passe — trafic surveillable. Évitez banque/paiement.", de: "Offenes WLAN ohne Passwort — Verkehr überwachbar. Kein Banking/Payment.", es: "Wi‑Fi abierto sin contraseña: tráfico vigilable. Evita banca/pagos.", pt: "Wi‑Fi aberto sem senha — tráfego monitorável. Evite banco/pagamentos.", ar: "واي فاي مفتوح دون كلمة مرور — قد تُراقب البيانات. تجنب البنوك والدفع." },
  "wifi-wep": { zh: "WEP 加密已过时，很容易被破解。", en: "WEP encryption is obsolete and easily cracked.", ja: "WEP暗号化は旧式で簡単に解読されます。", ko: "WEP 암호화는 구식이라 쉽게 깨집니다.", fr: "Le chiffrement WEP est obsolète et facile à casser.", de: "WEP-Verschlüsselung ist veraltet und leicht zu knacken.", es: "El cifrado WEP está obsoleto y es fácil de romper.", pt: "A criptografia WEP está obsoleta e é fácil de quebrar.", ar: "تشفير WEP قديم وسهل الكسر." },
  "wifi-join": { zh: "扫码会连接这个 Wi‑Fi。公共场所的陌生 Wi‑Fi 可能钓鱼，确认名称与店家公示一致。", en: "Scanning joins this Wi‑Fi. Public look-alike networks can phish — match the name with the venue's posted one.", ja: "スキャンでこのWi‑Fiに接続。公共の偽Wi‑Fiに注意し、店の掲示名と照合を。", ko: "스캔하면 이 Wi‑Fi에 연결됩니다. 공공장소 가짜 Wi‑Fi 주의, 매장 안내 이름과 대조하세요.", fr: "Le scan rejoint ce Wi‑Fi. Attention aux faux réseaux publics : comparez le nom affiché.", de: "Scannen verbindet mit diesem WLAN. Gefälschte öffentliche Netze möglich — Namen mit Aushang abgleichen.", es: "Al escanear te unes a este Wi‑Fi. Cuidado con redes públicas falsas: compara el nombre publicado.", pt: "Escanear conecta a este Wi‑Fi. Cuidado com redes públicas falsas: compare o nome afixado.", ar: "المسح يصلك بهذا الواي فاي. احذر الشبكات العامة المزيفة وقارن الاسم المعلن." },
  "contact-save": { zh: "保存联系人前核对姓名与电话，陌生名片不要直接存。", en: "Verify name and number before saving an unknown contact.", ja: "知らない連絡先は保存前に名前と電話を確認。", ko: "낯선 연락처는 저장 전 이름과 번호를 확인하세요.", fr: "Vérifiez nom et numéro avant d’enregistrer un contact inconnu.", de: "Name und Nummer vor dem Speichern unbekannter Kontakte prüfen.", es: "Verifica nombre y número antes de guardar un contacto desconocido.", pt: "Verifique nome e número antes de salvar contato desconhecido.", ar: "تحقق من الاسم والرقم قبل حفظ جهة اتصال مجهولة." },
  "sms-send": { zh: "会预填一条短信，发送前看清收件号码与内容，谨防订购/扣费短信。", en: "Pre-fills an SMS — check recipient and content before sending; beware subscription traps.", ja: "SMSが事前入力されます。送信前に宛先と内容を確認。課金登録に注意。", ko: "문자가 미리 입력됩니다. 보내기 전 수신 번호와 내용을 확인하세요.", fr: "SMS pré-rempli — vérifiez destinataire et contenu avant envoi.", de: "SMS wird vorausgefüllt — Empfänger und Inhalt vor dem Senden prüfen.", es: "SMS prellenado: revisa destinatario y contenido antes de enviar.", pt: "SMS pré-preenchido — confira destinatário e conteúdo antes de enviar.", ar: "رسالة مُعدّة مسبقًا — تحقق من المستلم والمحتوى قبل الإرسال." },
  "contains-code": { zh: "文本里含验证码类数字，不要把验证码告诉任何人。", en: "Text contains a verification-code-like number. Never share codes with anyone.", ja: "認証コードらしき数字を含みます。コードは誰にも教えないで。", ko: "인증번호로 보이는 숫자가 있습니다. 코드는 누구에게도 알려주지 마세요.", fr: "Le texte contient un code de vérification. Ne le partagez jamais.", de: "Text enthält einen Verifizierungscode. Niemals weitergeben.", es: "El texto contiene un código de verificación. No lo compartas nunca.", pt: "O texto contém um código de verificação. Nunca compartilhe.", ar: "يحتوي النص على رمز تحقق. لا تشاركه مع أي شخص." },
};

const LEVEL_STYLE: Record<RiskLevel, { color: string; bg: string; key: string }> = {
  high: { color: "#b91c1c", bg: "rgba(220,38,38,.10)", key: "levelHigh" },
  medium: { color: "#b45309", bg: "rgba(245,158,11,.12)", key: "levelMedium" },
  low: { color: "#1d4ed8", bg: "rgba(59,130,246,.10)", key: "levelLow" },
  info: { color: "#15803d", bg: "rgba(34,197,94,.10)", key: "levelInfo" },
};

interface ResultItem { source: string; analysis: QrAnalysis }
const HISTORY_KEY = "lx-qr-reader-history";

export default function QrSafeReader() {
  const { lang } = useLingxiLang();
  const t = (k: string) => T[k]?.[lang] ?? T[k]?.en ?? k;
  const [files, setFiles] = useState<File[]>([]);
  const [results, setResults] = useState<ResultItem[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState("");
  const [armed, setArmed] = useState("");
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimer = useRef<number | null>(null);

  useEffect(() => {
    try { setHistory(JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]")); } catch { /* 本机历史损坏则忽略 */ }
  }, []);

  const pushResults = useCallback((items: ResultItem[]) => {
    setResults((prev) => [...items, ...prev].slice(0, 60));
    setHistory((prev) => {
      const next = [...items.map((i) => i.analysis.raw), ...prev.filter((h) => !items.some((i) => i.analysis.raw === h))].slice(0, 20);
      try { localStorage.setItem(HISTORY_KEY, JSON.stringify(next)); } catch { /* 隐私模式下忽略 */ }
      return next;
    });
  }, []);

  const runFiles = useCallback(async (list: File[]) => {
    if (!list.length) return;
    setBusy(true); setErrors([]);
    const items: ResultItem[] = []; const errs: string[] = [];
    for (const file of list) {
      try {
        const found = await decodeQrFile(file);
        if (!found.length) errs.push(file.name);
        for (const f of found) items.push({ source: file.name, analysis: analyzeQrPayload(f.value) });
      } catch { errs.push(file.name); }
    }
    if (items.length) pushResults(items);
    setErrors(errs);
    setBusy(false);
  }, [pushResults]);

  // 粘贴截图直接识别
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const imgs = [...(e.clipboardData?.items || [])]
        .filter((i) => i.type.startsWith("image/"))
        .map((i) => i.getAsFile()).filter((f): f is File => !!f);
      if (imgs.length) { e.preventDefault(); void runFiles(imgs); }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [runFiles]);

  const stopCamera = useCallback(() => {
    if (scanTimer.current) { window.clearInterval(scanTimer.current); scanTimer.current = null; }
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  async function startCamera() {
    setCameraError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      requestAnimationFrame(() => {
        if (videoRef.current) { videoRef.current.srcObject = stream; void videoRef.current.play(); }
      });
      const canvas = document.createElement("canvas");
      scanTimer.current = window.setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2 || !video.videoWidth) return;
        const scale = Math.min(1, 1280 / video.videoWidth);
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const found = await decodeQrCanvas(canvas);
        if (found.length) {
          stopCamera();
          pushResults(found.map((f) => ({ source: t("camera"), analysis: analyzeQrPayload(f.value) })));
        }
      }, 350);
    } catch {
      setCameraError(t("cameraFail"));
    }
  }

  async function copy(value: string) {
    try { await navigator.clipboard.writeText(value); } catch { /* 剪贴板不可用时静默 */ }
    setCopied(value);
    setTimeout(() => setCopied(""), 1200);
  }

  function openLink(a: QrAnalysis) {
    if (armed !== a.raw) { setArmed(a.raw); return; }
    setArmed("");
    const href = /^https?:\/\//i.test(a.raw) ? a.raw : `https://${a.raw}`;
    window.open(href, "_blank", "noopener,noreferrer");
  }

  const riskText = (code: string, detail?: string) =>
    (RISK[code]?.[lang] ?? RISK[code]?.en ?? code).replace("{d}", detail || "");

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
        <p className="text-sm font-medium text-[var(--lx-ink)]">{t("free")}</p>
        <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">{t("how")}</p>
        <p className="mt-1 text-xs leading-5 text-[var(--lx-muted)]">{t("pasteHint")}</p>
      </div>

      <FileDropzone accept="image/*" multiple maxFiles={30} maxSizeMB={20} files={files}
        onChange={(f) => { setFiles(f); }} disabled={busy} kind="image" />

      <div className="flex flex-wrap gap-2">
        <button disabled={!files.length || busy} onClick={() => void runFiles(files)}
          className="rounded-xl bg-[var(--lx-ink)] px-5 py-2.5 text-sm font-medium text-[var(--lx-bg)] disabled:opacity-40">
          {busy ? t("reading") : files.length > 1 ? `${t("read")} (${files.length})` : t("read")}
        </button>
        {!cameraOn ? (
          <button onClick={() => void startCamera()}
            className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm text-[var(--lx-ink)]">
            {t("camera")}
          </button>
        ) : (
          <button onClick={stopCamera}
            className="rounded-xl border border-[var(--lx-line)] px-5 py-2.5 text-sm text-[var(--lx-ink)]">
            {t("stopCamera")}
          </button>
        )}
      </div>
      {cameraError && <p role="alert" className="text-sm" style={{ color: "#b91c1c" }}>{cameraError}</p>}
      {cameraOn && (
        <div className="space-y-2">
          <video ref={videoRef} playsInline muted className="w-full max-w-md rounded-2xl border border-[var(--lx-line)]" />
          <p className="text-xs text-[var(--lx-muted)]">{t("cameraHint")}</p>
        </div>
      )}
      {errors.length > 0 && (
        <p role="alert" className="text-sm" style={{ color: "#b45309" }}>
          {t("notFound")} ({errors.join(", ")})
        </p>
      )}

      {results.map((item, idx) => {
        const a = item.analysis;
        const style = LEVEL_STYLE[a.level];
        const isUrl = a.kind === "url";
        return (
          <section key={`${item.source}-${idx}-${a.raw}`} className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full px-2.5 py-1 text-xs font-medium" style={{ color: style.color, background: style.bg }}>
                {t(style.key)}
              </span>
              <span className="rounded-full border border-[var(--lx-line)] px-2.5 py-1 text-xs text-[var(--lx-ink)]">
                {KIND[a.kind]?.[lang] ?? KIND[a.kind]?.en}
              </span>
              <span className="text-xs text-[var(--lx-faint)]">{item.source}</span>
            </div>

            {isUrl && a.host && (
              <p className="mt-3 text-sm text-[var(--lx-muted)]">
                {t("domainIs")}：
                <span className="ml-1 rounded-md px-1.5 py-0.5 font-mono text-base font-semibold text-[var(--lx-ink)]" style={{ background: style.bg }}>
                  {a.host}
                </span>
              </p>
            )}

            <div className="mt-3 break-all rounded-xl bg-[var(--lx-soft)] p-3 font-mono text-sm text-[var(--lx-ink)]">{a.raw}</div>

            {a.fields.length > 0 && (
              <dl className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                {a.fields.map((f) => (
                  <div key={f.key} className="flex items-center gap-2">
                    <dt className="shrink-0 text-[var(--lx-muted)]">{FIELD[f.key]?.[lang] ?? FIELD[f.key]?.en ?? f.key}</dt>
                    <dd className="break-all font-medium text-[var(--lx-ink)]">
                      {f.secret && !revealed.has(a.raw + f.key) ? "••••••••" : f.value}
                      {f.secret && (
                        <button className="ml-2 text-xs underline text-[var(--lx-muted)]"
                          onClick={() => setRevealed((prev) => {
                            const next = new Set(prev);
                            const k = a.raw + f.key;
                            if (next.has(k)) next.delete(k); else next.add(k);
                            return next;
                          })}>
                          {revealed.has(a.raw + f.key) ? t("hide") : t("show")}
                        </button>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {a.risks.length > 0 && (
              <ul className="mt-3 space-y-1.5">
                {a.risks.map((r, i) => (
                  <li key={i} className="rounded-lg px-3 py-2 text-sm leading-5"
                    style={{ color: LEVEL_STYLE[r.level].color, background: LEVEL_STYLE[r.level].bg }}>
                    {riskText(r.code, r.detail)}
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button onClick={() => void copy(a.raw)}
                className="rounded-xl border border-[var(--lx-line)] px-4 py-2 text-sm text-[var(--lx-ink)]">
                {copied === a.raw ? t("copied") : t("copy")}
              </button>
              {isUrl && (
                <button onClick={() => openLink(a)}
                  className="rounded-xl border px-4 py-2 text-sm font-medium"
                  style={armed === a.raw
                    ? { color: "#fff", background: a.level === "high" ? "#b91c1c" : "#b45309", borderColor: "transparent" }
                    : { color: "var(--lx-ink)", borderColor: "var(--lx-line)" }}>
                  {armed === a.raw ? `${t("confirmOpen")}：${a.host || ""} ↗` : `${t("open")} ↗`}
                </button>
              )}
            </div>
          </section>
        );
      })}

      {history.length > 0 && (
        <section className="rounded-2xl border border-[var(--lx-line)] bg-[var(--lx-panel)] p-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--lx-ink)]">{t("history")}</h2>
            <button className="text-xs underline text-[var(--lx-muted)]"
              onClick={() => { setHistory([]); try { localStorage.removeItem(HISTORY_KEY); } catch { /* 忽略 */ } }}>
              {t("clearHistory")}
            </button>
          </div>
          <ul className="mt-2 space-y-1">
            {history.map((h, i) => {
              const a = analyzeQrPayload(h);
              return (
                <li key={i} className="flex items-center gap-2 text-xs">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: LEVEL_STYLE[a.level].color }} />
                  <span className="truncate font-mono text-[var(--lx-muted)]">{h}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <p className="text-sm">
        <a href="/tools/qr-code-generator" className="underline text-[var(--lx-ink)]">{t("makeQr")}</a>
      </p>
    </div>
  );
}
