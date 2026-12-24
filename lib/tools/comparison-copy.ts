// 「天选之工具」对比文案：只讲公开标价的真实对比，不贬损、不暗示合作。
// 价格核对日期 2026-12-24；投放前复核官网并更新日期。
export type CompareLang = "zh"|"en"|"ja"|"ko"|"fr"|"de"|"es"|"pt"|"ar";

export interface MarketCompare {
  anchor: string;        // 一瞬间看懂的数字锚点
  heading: string;
  taskCol: string; elsewhereCol: string; lingxiCol: string;
  rows: Array<[string, string, string]>;
  total: [string, string, string];
  footnote: string;
}

export const MARKET_COMPARE: Record<CompareLang, MarketCompare> = {
  zh: {
    anchor: "外面四项工具一个月 ¥300+ 还限量，这里 100+ 工具 7 天 ¥29 不限次。",
    heading: "算笔账：单独买 vs 一个工具包",
    taskCol: "你要做的事", elsewhereCol: "别家单独买（公开标价）", lingxiCol: "灵犀场工具包",
    rows: [
      ["电子签名", "Docusign $10/月起，每月仅 5 份", "包含，不限次"],
      ["文档翻译", "DeepL $10.49/月，每月仅 3 个文件", "包含，不限次"],
      ["PDF 工具套装", "iLovePDF $9/月，约 30 个工具", "包含，还不止 PDF"],
      ["图片抠图", "remove.bg 曾 $0.23/张，独立站已关闭", "包含，不限次"],
    ],
    total: ["合计", "四项约 $43.49/月（约 ¥300+），处处限量", "100+ 工具全含：7 天 ¥29 / 30 天 ¥99"],
    footnote: "以上为各品牌公开标价（美元，未含税），2026-12-24 核对，以其官网为准。灵犀场工具包有效期内不限使用次数；单文件大小等技术上限见各工具页。每个工具每天可免费试 1 次。",
  },
  en: {
    anchor: "Four single tools elsewhere: $43+/month, with limits. Here: 100+ tools, 7 days for ¥29, unlimited.",
    heading: "Do the math: buying separately vs one pass",
    taskCol: "What you need", elsewhereCol: "Bought separately (list prices)", lingxiCol: "LINGXIFIELD ToolPass",
    rows: [
      ["E-signing", "Docusign from $10/mo, only 5 envelopes", "Included, unlimited"],
      ["Document translation", "DeepL $10.49/mo, only 3 files", "Included, unlimited"],
      ["PDF toolkit", "iLovePDF $9/mo, ~30 tools", "Included — and much more than PDF"],
      ["Background removal", "remove.bg was ~$0.23/image; standalone site closed", "Included, unlimited"],
    ],
    total: ["Total", "About $43.49/mo for four tools, all capped", "All 100+ tools: 7 days ¥29 / 30 days ¥99"],
    footnote: "List prices in USD before tax, checked 2026-12-24; see each brand's site for current pricing. ToolPass means unlimited uses during its term; per-file technical limits are shown on each tool page. Every tool is free to try once a day.",
  },
  ja: {
    anchor: "他社で4つのツールを買うと月$43以上で制限付き。ここでは100以上のツールが7日¥29で無制限。",
    heading: "計算してみましょう：個別購入 vs 1つのパス",
    taskCol: "やりたいこと", elsewhereCol: "他社で個別購入（公開価格）", lingxiCol: "LINGXIFIELD ToolPass",
    rows: [
      ["電子署名", "Docusign 月$10〜、月5件まで", "含む、無制限"],
      ["文書翻訳", "DeepL 月$10.49、月3ファイルまで", "含む、無制限"],
      ["PDFツール", "iLovePDF 月$9、約30ツール", "含む、PDF以外も"],
      ["背景削除", "remove.bg は1枚約$0.23、単独サイトは閉鎖", "含む、無制限"],
    ],
    total: ["合計", "4つで月約$43.49、すべて制限付き", "100以上のツール全部：7日¥29 / 30日¥99"],
    footnote: "各ブランドの公開価格（米ドル、税別）、2026-12-24確認。最新価格は各公式サイトをご確認ください。ToolPassは期間中利用回数無制限。ファイルサイズ等の技術的上限は各ツールページに表示。各ツール毎日1回無料で試せます。",
  },
  ko: {
    anchor: "다른 곳에서 도구 4개를 사면 월 $43 이상에 제한까지. 여기서는 100개 이상 도구가 7일 ¥29에 무제한.",
    heading: "계산해 보세요: 따로 사기 vs 이용권 하나",
    taskCol: "필요한 작업", elsewhereCol: "따로 구매 시 (공개 가격)", lingxiCol: "LINGXIFIELD ToolPass",
    rows: [
      ["전자 서명", "Docusign 월 $10부터, 월 5건만", "포함, 무제한"],
      ["문서 번역", "DeepL 월 $10.49, 월 3개 파일만", "포함, 무제한"],
      ["PDF 도구", "iLovePDF 월 $9, 약 30개 도구", "포함, PDF 그 이상"],
      ["배경 제거", "remove.bg 장당 약 $0.23, 독립 사이트 종료", "포함, 무제한"],
    ],
    total: ["합계", "4개 약 월 $43.49, 모두 제한 있음", "100개 이상 도구 전부: 7일 ¥29 / 30일 ¥99"],
    footnote: "각 브랜드 공개 가격(미국 달러, 세금 제외), 2026-12-24 확인. 최신 가격은 각 공식 사이트를 확인하세요. ToolPass는 기간 내 사용 횟수 무제한이며 파일 크기 등 기술 제한은 각 도구 페이지에 표시됩니다. 모든 도구는 하루 1회 무료 체험 가능.",
  },
  fr: {
    anchor: "Quatre outils ailleurs : 43 $+/mois, avec limites. Ici : 100+ outils, 7 jours pour ¥29, illimité.",
    heading: "Faites le calcul : séparément ou un seul pass",
    taskCol: "Votre besoin", elsewhereCol: "Acheté séparément (prix publics)", lingxiCol: "ToolPass LINGXIFIELD",
    rows: [
      ["Signature électronique", "Docusign dès 10 $/mois, 5 envois seulement", "Inclus, illimité"],
      ["Traduction de documents", "DeepL 10,49 $/mois, 3 fichiers seulement", "Inclus, illimité"],
      ["Outils PDF", "iLovePDF 9 $/mois, ~30 outils", "Inclus — et bien plus que le PDF"],
      ["Suppression de fond", "remove.bg ~0,23 $/image ; site fermé", "Inclus, illimité"],
    ],
    total: ["Total", "Environ 43,49 $/mois pour quatre outils, tous limités", "Les 100+ outils : 7 jours ¥29 / 30 jours ¥99"],
    footnote: "Prix publics en USD hors taxes, vérifiés le 2026-12-24 ; voir le site de chaque marque. ToolPass = usages illimités pendant sa durée ; les limites techniques par fichier sont indiquées sur chaque page d'outil. Chaque outil est gratuit une fois par jour.",
  },
  de: {
    anchor: "Vier einzelne Tools anderswo: 43 $+/Monat, mit Limits. Hier: 100+ Tools, 7 Tage für ¥29, unbegrenzt.",
    heading: "Rechnen Sie nach: einzeln kaufen oder ein Pass",
    taskCol: "Was Sie brauchen", elsewhereCol: "Einzeln gekauft (Listenpreise)", lingxiCol: "LINGXIFIELD ToolPass",
    rows: [
      ["E-Signatur", "Docusign ab 10 $/Monat, nur 5 Sendungen", "Inklusive, unbegrenzt"],
      ["Dokumentübersetzung", "DeepL 10,49 $/Monat, nur 3 Dateien", "Inklusive, unbegrenzt"],
      ["PDF-Tools", "iLovePDF 9 $/Monat, ~30 Tools", "Inklusive — und weit mehr als PDF"],
      ["Hintergrund entfernen", "remove.bg ca. 0,23 $/Bild; Seite geschlossen", "Inklusive, unbegrenzt"],
    ],
    total: ["Gesamt", "Ca. 43,49 $/Monat für vier Tools, alle begrenzt", "Alle 100+ Tools: 7 Tage ¥29 / 30 Tage ¥99"],
    footnote: "Listenpreise in USD zzgl. Steuern, geprüft am 2026-12-24; aktuelle Preise auf den Markenseiten. ToolPass bedeutet unbegrenzte Nutzungen in der Laufzeit; technische Limits pro Datei stehen auf jeder Tool-Seite. Jedes Tool einmal täglich gratis testen.",
  },
  es: {
    anchor: "Cuatro herramientas sueltas: $43+/mes, con límites. Aquí: más de 100 herramientas, 7 días por ¥29, sin límites.",
    heading: "Haz las cuentas: por separado o un solo pase",
    taskCol: "Lo que necesitas", elsewhereCol: "Por separado (precios públicos)", lingxiCol: "ToolPass LINGXIFIELD",
    rows: [
      ["Firma electrónica", "Docusign desde $10/mes, solo 5 envíos", "Incluido, ilimitado"],
      ["Traducción de documentos", "DeepL $10.49/mes, solo 3 archivos", "Incluido, ilimitado"],
      ["Herramientas PDF", "iLovePDF $9/mes, ~30 herramientas", "Incluido, y mucho más que PDF"],
      ["Quitar fondo", "remove.bg ~$0.23/imagen; sitio cerrado", "Incluido, ilimitado"],
    ],
    total: ["Total", "Unos $43.49/mes por cuatro herramientas, todas con límites", "Las más de 100 herramientas: 7 días ¥29 / 30 días ¥99"],
    footnote: "Precios públicos en USD sin impuestos, verificados el 2026-12-24; consulta el sitio de cada marca. ToolPass = usos ilimitados durante su vigencia; los límites técnicos por archivo se muestran en cada herramienta. Cada herramienta se puede probar gratis una vez al día.",
  },
  pt: {
    anchor: "Quatro ferramentas avulsas: $43+/mês, com limites. Aqui: mais de 100 ferramentas, 7 dias por ¥29, ilimitado.",
    heading: "Faça as contas: separado ou um passe só",
    taskCol: "O que você precisa", elsewhereCol: "Comprado separado (preços públicos)", lingxiCol: "ToolPass LINGXIFIELD",
    rows: [
      ["Assinatura eletrônica", "Docusign a partir de $10/mês, só 5 envios", "Incluído, ilimitado"],
      ["Tradução de documentos", "DeepL $10,49/mês, só 3 arquivos", "Incluído, ilimitado"],
      ["Ferramentas PDF", "iLovePDF $9/mês, ~30 ferramentas", "Incluído — e muito além do PDF"],
      ["Remover fundo", "remove.bg ~$0,23/imagem; site encerrado", "Incluído, ilimitado"],
    ],
    total: ["Total", "Cerca de $43,49/mês por quatro ferramentas, todas limitadas", "Todas as 100+ ferramentas: 7 dias ¥29 / 30 dias ¥99"],
    footnote: "Preços públicos em USD sem impostos, verificados em 2026-12-24; veja o site de cada marca. ToolPass = usos ilimitados durante a vigência; limites técnicos por arquivo estão em cada página de ferramenta. Cada ferramenta pode ser testada grátis uma vez ao dia.",
  },
  ar: {
    anchor: "أربع أدوات منفصلة في أماكن أخرى: أكثر من 43 دولاراً شهرياً مع حدود. هنا: أكثر من 100 أداة، 7 أيام مقابل ¥29، بلا حدود.",
    heading: "احسبها: الشراء منفصلاً أم باقة واحدة",
    taskCol: "ما تحتاجه", elsewhereCol: "شراء منفصل (الأسعار المعلنة)", lingxiCol: "ToolPass من LINGXIFIELD",
    rows: [
      ["التوقيع الإلكتروني", "Docusign من 10 دولارات/شهر، 5 إرسالات فقط", "مشمول، بلا حدود"],
      ["ترجمة المستندات", "DeepL ‏10.49 دولار/شهر، 3 ملفات فقط", "مشمول، بلا حدود"],
      ["أدوات PDF", "iLovePDF ‏9 دولارات/شهر، نحو 30 أداة", "مشمول — وأكثر بكثير من PDF"],
      ["إزالة الخلفية", "remove.bg نحو 0.23 دولار/صورة؛ أُغلق الموقع المستقل", "مشمول، بلا حدود"],
    ],
    total: ["المجموع", "نحو 43.49 دولاراً/شهر لأربع أدوات، كلها محدودة", "كل الأدوات الـ100+: ‏7 أيام ¥29 / 30 يوماً ¥99"],
    footnote: "الأسعار المعلنة بالدولار الأمريكي قبل الضريبة، تم التحقق في 2026-12-24؛ راجع موقع كل علامة. ToolPass يعني استخداماً غير محدود خلال مدته؛ الحدود التقنية لكل ملف موضحة في صفحة كل أداة. كل أداة مجانية للتجربة مرة يومياً.",
  },
};

export const COMPARE_SOURCES = [
  { label: "Docusign", url: "https://ecom.docusign.com/en-us/plans-and-pricing/esignature" },
  { label: "DeepL", url: "https://en.fairufy.com/2026/12/deepl-translate-documents-glossary.html" },
  { label: "iLovePDF", url: "https://pdfluxe.com/guides/ilovepdf-review/" },
  { label: "remove.bg", url: "https://medium.com/@zimson7777/remove-bg-is-gone-canva-pro-vs-adobe-express-free-background-removal-compress-and-resize-in-2026-8a73acd7a29d" },
];
