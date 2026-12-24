"use client";
import Link from "next/link";
import { useLingxiLang, type LingxiLang } from "@/lib/lingxi-i18n";
import { MARKET_COMPARE, COMPARE_SOURCES } from "@/lib/tools/comparison-copy";

type Copy = {
  kicker: string; h1: string; hero: string; cta: string; ctaPass: string;
  chips: string[]; tableTitle: string; colA: string; colB: string;
  rows: Array<[string, string, string]>; footnote: string;
  faqTitle: string; faq: Array<[string, string]>; disclaimer: string;
};

const COPY: Record<LingxiLang, Copy> = {
  zh: {
    kicker: "remove.bg 独立站已于 2026 年 12 月 1 日关闭",
    h1: "抠图不用再按张付费了",
    hero: "以前抠一张高清图约 $0.23，批量 100 张要 ¥160+。灵犀场抠图包含在工具包里：100+ 工具 7 天 ¥29 不限次，图片只在你的浏览器本地处理、不上传，每天还能免费试 1 次。",
    cta: "立即免费抠图", ctaPass: "看工具包 ¥29/7天",
    chips: ["批量 20 张打包 ZIP", "透明 PNG 高清导出", "换纯色 / 渐变 / 背景图", "本地处理不上传", "每日免费限额内可用"],
    tableTitle: "一秒看懂：按张付费 vs 一个工具包",
    colA: "remove.bg（原公开标价）", colB: "灵犀场抠图",
    rows: [
      ["价格", "$9/月仅 40 张，约 $0.23/张", "工具包 7 天 ¥29，抠图不限次"],
      ["批量 100 张", "约 $23（¥160+）", "已包含，不另收费"],
      ["图片去向", "上传到服务器处理", "浏览器本地处理，不上传"],
      ["换背景", "需另行编辑", "纯色 / 渐变 / 背景图 / 投影一站完成"],
      ["还能做什么", "只有抠图", "另有 100+ 工具：PDF、翻译、签名、去水印…"],
      ["现状", "独立站已关闭，并入 Canva", "正常运营，双站可用"],
    ],
    footnote: "remove.bg 价格为其关闭前公开标价（美元，未含税），2026-12-24 核对。灵犀场工具包有效期内不限使用次数；单文件大小等技术上限见抠图工具页。",
    faqTitle: "常见问题",
    faq: [
      ["remove.bg 真的关了吗？", "其独立网站已于 2026 年 12 月 1 日关闭，功能并入 Canva，未用完的积分已过期。灵犀场与 remove.bg、Canva 无合作关系，本页只是帮你找到替代方案。"],
      ["灵犀场抠图效果怎么样？", "人像、商品、宠物一键抠出，导出透明 PNG，可换背景、加投影，边缘可用修复画笔补。每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。"],
      ["图片会上传吗？", "不会。抠图在你的浏览器本地运行，图片不离开你的设备。"],
      ["¥29 只是抠图吗？", "不是。7 天 ¥29 是全站工具包：100+ 工具（PDF、图片、音视频、翻译、电子签名、批量去水印等）全部不限次。30 天 ¥99。"],
    ],
    disclaimer: "remove.bg 与 Canva 为其各自权利人的商标。本页为事实性对比，不代表与上述品牌有任何合作或背书关系。",
  },
  en: {
    kicker: "The remove.bg standalone site closed on December 1, 2026",
    h1: "Stop paying per image to remove backgrounds",
    hero: "A full-resolution cutout used to cost about $0.23 — 100 product photos meant $23+. At LINGXIFIELD, background removal is inside the ToolPass: 100+ tools, 7 days for ¥29, unlimited use, processed locally in your browser with no upload. Try it free once a day.",
    cta: "Remove a background free", ctaPass: "See ToolPass — ¥29 / 7 days",
    chips: ["Batch 20 images + ZIP", "Transparent PNG, full size", "Solid / gradient / image backgrounds", "Local processing, no upload", "Free within the daily limit. Beyond that, get a ToolPass for unlimited use of 100+ tools during its validity — great value.bg (former list prices)", colB: "LINGXIFIELD Background Remover",
    rows: [
      ["Price", "$9/mo for 40 images, ~$0.23 each", "ToolPass ¥29 / 7 days, unlimited cutouts"],
      ["100 images", "About $23", "Included, no extra charge"],
      ["Where images go", "Uploaded to servers", "Processed locally, never uploaded"],
      ["New background", "Edit elsewhere", "Solid / gradient / image / shadow in one place"],
      ["What else", "Cutouts only", "100+ more tools: PDF, translation, e-signing, watermark cleanup…"],
      ["Status", "Standalone site closed, moved into Canva", "Running, on both domains"],
    ],
    footnote: "remove.bg prices are its public list prices before closing (USD, before tax), checked 2026-12-24. ToolPass means unlimited uses during its term; per-file technical limits are on the tool page.",
    faqTitle: "FAQ",
    faq: [
      ["Did remove.bg really shut down?", "Its standalone website closed on December 1, 2026 and the feature moved into Canva; unused credits expired. LINGXIFIELD is not affiliated with remove.bg or Canva — this page simply helps you find an alternative."],
      ["How good are the cutouts?", "Portraits, products and pets in one click, transparent PNG export, background swap and shadow, plus a repair brush for edges. Try free once a day and judge for yourself."],
      ["Are my images uploaded?", "No. Removal runs locally in your browser; images never leave your device."],
      ["Is ¥29 only for cutouts?", "No. ¥29 for 7 days is the all-tools pass: 100+ tools (PDF, images, audio/video, translation, e-signing, batch watermark cleanup…) with unlimited use. 30 days is ¥99."],
    ],
    disclaimer: "remove.bg and Canva are trademarks of their respective owners. This is a factual comparison and does not imply any partnership or endorsement.",
  },
  ja: {
    kicker: "remove.bg の単独サイトは2026年12月1日に閉鎖されました",
    h1: "背景削除に1枚ごとの課金はもう不要",
    hero: "高解像度の切り抜きは1枚約$0.23、100枚で$23以上でした。LINGXIFIELDでは背景削除がToolPassに含まれます：100以上のツール、7日¥29で無制限、ブラウザ内ローカル処理でアップロードなし。毎日1回無料で試せます。",
    cta: "無料で背景を削除", ctaPass: "ToolPassを見る ¥29/7日",
    chips: ["20枚一括＋ZIP", "透明PNG高解像度", "単色/グラデーション/背景画像", "ローカル処理", "毎日1回無料"],
    tableTitle: "一目で分かる：1枚課金 vs 1つのパス",
    colA: "remove.bg（旧公開価格）", colB: "LINGXIFIELD 背景削除",
    rows: [
      ["価格", "月$9で40枚、1枚約$0.23", "ToolPass 7日¥29、切り抜き無制限"],
      ["100枚", "約$23", "含む、追加料金なし"],
      ["画像の行き先", "サーバーへアップロード", "ローカル処理、送信なし"],
      ["背景変更", "別途編集", "単色/グラデーション/画像/影まで一括"],
      ["その他", "切り抜きのみ", "PDF・翻訳・電子署名など100以上"],
      ["現状", "単独サイト閉鎖、Canvaへ統合", "通常運営中"],
    ],
    footnote: "remove.bgの価格は閉鎖前の公開価格（米ドル、税別）、2026-12-24確認。ToolPassは期間中無制限。技術的上限はツールページに表示。",
    faqTitle: "よくある質問",
    faq: [
      ["remove.bgは本当に閉鎖？", "単独サイトは2026年12月1日に閉鎖されCanvaに統合、未使用クレジットは失効しました。LINGXIFIELDは両社と提携関係にありません。"],
      ["切り抜きの品質は？", "人物・商品・ペットをワンクリック、透明PNG、背景変更と影、縁の修復ブラシ付き。毎日1回無料でお試しください。"],
      ["画像はアップロードされますか？", "いいえ。ブラウザ内で処理され、端末から出ません。"],
      ["¥29は切り抜きだけ？", "いいえ。7日¥29で100以上の全ツールが無制限。30日は¥99です。"],
    ],
    disclaimer: "remove.bgとCanvaは各権利者の商標です。本ページは事実の比較であり、提携や推奨を示すものではありません。",
  },
  ko: {
    kicker: "remove.bg 독립 사이트는 2026년 12월 1일 종료되었습니다",
    h1: "배경 제거, 이제 장당 결제하지 마세요",
    hero: "고해상도 누끼 한 장에 약 $0.23, 100장이면 $23 이상이었습니다. LINGXIFIELD에서는 배경 제거가 ToolPass에 포함됩니다: 100개 이상 도구, 7일 ¥29 무제한, 브라우저 로컬 처리로 업로드 없음. 하루 1회 무료 체험.",
    cta: "무료로 배경 제거", ctaPass: "ToolPass 보기 ¥29/7일",
    chips: ["20장 일괄 + ZIP", "투명 PNG 고해상도", "단색/그라데이션/배경 이미지", "로컬 처리", "하루 1회 무료"],
    tableTitle: "한눈에: 장당 결제 vs 이용권 하나",
    colA: "remove.bg (기존 공개 가격)", colB: "LINGXIFIELD 배경 제거",
    rows: [
      ["가격", "월 $9에 40장, 장당 약 $0.23", "ToolPass 7일 ¥29, 누끼 무제한"],
      ["100장", "약 $23", "포함, 추가 요금 없음"],
      ["이미지 이동", "서버 업로드", "로컬 처리, 업로드 없음"],
      ["배경 교체", "별도 편집", "단색/그라데이션/이미지/그림자 한 번에"],
      ["그 외", "누끼만", "PDF·번역·전자서명 등 100개 이상"],
      ["현황", "독립 사이트 종료, Canva 통합", "정상 운영 중"],
    ],
    footnote: "remove.bg 가격은 종료 전 공개 가격(미국 달러, 세금 제외), 2026-12-24 확인. ToolPass는 기간 내 무제한이며 기술 제한은 도구 페이지에 표시됩니다.",
    faqTitle: "자주 묻는 질문",
    faq: [
      ["remove.bg가 정말 종료됐나요?", "독립 사이트는 2026년 12월 1일 종료되어 Canva로 통합됐고 미사용 크레딧은 만료됐습니다. LINGXIFIELD는 두 회사와 제휴 관계가 없습니다."],
      ["누끼 품질은 어떤가요?", "인물·상품·반려동물 원클릭, 투명 PNG, 배경 교체와 그림자, 가장자리 복구 브러시 포함. 하루 1회 무료로 확인하세요."],
      ["이미지가 업로드되나요?", "아니요. 브라우저에서 처리되며 기기를 떠나지 않습니다."],
      ["¥29가 누끼 전용인가요?", "아니요. 7일 ¥29로 100개 이상 전 도구가 무제한입니다. 30일은 ¥99입니다."],
    ],
    disclaimer: "remove.bg와 Canva는 각 권리자의 상표입니다. 이 페이지는 사실 비교이며 제휴나 보증을 의미하지 않습니다.",
  },
  fr: {
    kicker: "Le site autonome remove.bg a fermé le 1er décembre 2026",
    h1: "Ne payez plus à l'image pour supprimer un fond",
    hero: "Un détourage haute résolution coûtait environ 0,23 $ — 100 photos produits, plus de 23 $. Chez LINGXIFIELD, la suppression de fond est dans le ToolPass : 100+ outils, 7 jours pour ¥29, illimité, traitement local dans votre navigateur sans envoi. Essayez gratuitement une fois par jour.",
    cta: "Supprimer un fond gratuitement", ctaPass: "Voir le ToolPass — ¥29 / 7 jours",
    chips: ["Lot de 20 + ZIP", "PNG transparent pleine taille", "Fonds unis / dégradés / images", "Traitement local, sans envoi", "Gratuit une fois par jour"],
    tableTitle: "En un coup d'œil : à l'image ou un seul pass",
    colA: "remove.bg (anciens prix publics)", colB: "Suppression de fond LINGXIFIELD",
    rows: [
      ["Prix", "9 $/mois pour 40 images, ~0,23 $ pièce", "ToolPass ¥29 / 7 jours, détourage illimité"],
      ["100 images", "Environ 23 $", "Inclus, sans supplément"],
      ["Destination des images", "Envoyées sur des serveurs", "Traitement local, jamais envoyées"],
      ["Nouveau fond", "À éditer ailleurs", "Uni / dégradé / image / ombre au même endroit"],
      ["Et aussi", "Détourage seulement", "100+ outils : PDF, traduction, signature, nettoyage de filigranes…"],
      ["Statut", "Site fermé, intégré à Canva", "En service, sur les deux domaines"],
    ],
    footnote: "Prix remove.bg publics avant fermeture (USD hors taxes), vérifiés le 2026-12-24. ToolPass = usages illimités pendant sa durée ; limites techniques sur la page de l'outil.",
    faqTitle: "FAQ",
    faq: [
      ["remove.bg a vraiment fermé ?", "Son site autonome a fermé le 1er décembre 2026, la fonction a rejoint Canva et les crédits inutilisés ont expiré. LINGXIFIELD n'est affilié ni à remove.bg ni à Canva."],
      ["Quelle qualité de détourage ?", "Portraits, produits et animaux en un clic, PNG transparent, changement de fond et ombre, pinceau de réparation des bords. Essayez gratuitement une fois par jour."],
      ["Mes images sont-elles envoyées ?", "Non. Le traitement est local dans votre navigateur ; les images ne quittent pas votre appareil."],
      ["¥29, c'est seulement le détourage ?", "Non. ¥29 pour 7 jours couvre les 100+ outils en illimité. 30 jours : ¥99."],
    ],
    disclaimer: "remove.bg et Canva sont des marques de leurs propriétaires respectifs. Comparaison factuelle, sans partenariat ni approbation.",
  },
  de: {
    kicker: "Die eigenständige remove.bg-Website wurde am 1. Dezember 2026 geschlossen",
    h1: "Hintergrund entfernen ohne Zahlung pro Bild",
    hero: "Ein Freisteller in voller Auflösung kostete ca. 0,23 $ — 100 Produktfotos über 23 $. Bei LINGXIFIELD ist das Entfernen im ToolPass enthalten: 100+ Tools, 7 Tage für ¥29, unbegrenzt, lokal im Browser ohne Upload. Einmal täglich gratis testen.",
    cta: "Hintergrund gratis entfernen", ctaPass: "ToolPass ansehen — ¥29 / 7 Tage",
    chips: ["20 Bilder im Stapel + ZIP", "Transparentes PNG in voller Größe", "Farb-/Verlauf-/Bildhintergründe", "Lokale Verarbeitung, kein Upload", "Einmal täglich gratis"],
    tableTitle: "Auf einen Blick: pro Bild zahlen oder ein Pass",
    colA: "remove.bg (frühere Listenpreise)", colB: "LINGXIFIELD Hintergrund entfernen",
    rows: [
      ["Preis", "9 $/Monat für 40 Bilder, ca. 0,23 $/Bild", "ToolPass ¥29 / 7 Tage, unbegrenzt freistellen"],
      ["100 Bilder", "Ca. 23 $", "Inklusive, kein Aufpreis"],
      ["Wohin Bilder gehen", "Upload auf Server", "Lokale Verarbeitung, kein Upload"],
      ["Neuer Hintergrund", "Anderswo bearbeiten", "Farbe / Verlauf / Bild / Schatten an einem Ort"],
      ["Was noch", "Nur Freistellen", "100+ Tools: PDF, Übersetzung, E-Signatur, Wasserzeichen…"],
      ["Status", "Seite geschlossen, in Canva aufgegangen", "In Betrieb, beide Domains"],
    ],
    footnote: "remove.bg-Listenpreise vor der Schließung (USD zzgl. Steuern), geprüft am 2026-12-24. ToolPass = unbegrenzte Nutzungen in der Laufzeit; technische Limits auf der Tool-Seite.",
    faqTitle: "Häufige Fragen",
    faq: [
      ["Ist remove.bg wirklich geschlossen?", "Die eigenständige Website schloss am 1. Dezember 2026, die Funktion ging in Canva auf, ungenutzte Credits verfielen. LINGXIFIELD ist mit remove.bg und Canva nicht verbunden."],
      ["Wie gut sind die Freisteller?", "Porträts, Produkte und Tiere per Klick, transparentes PNG, Hintergrundwechsel und Schatten, Reparaturpinsel für Kanten. Einmal täglich gratis testen."],
      ["Werden Bilder hochgeladen?", "Nein. Die Verarbeitung läuft lokal im Browser; Bilder verlassen Ihr Gerät nicht."],
      ["Sind ¥29 nur fürs Freistellen?", "Nein. ¥29 für 7 Tage umfasst alle 100+ Tools unbegrenzt. 30 Tage kosten ¥99."],
    ],
    disclaimer: "remove.bg und Canva sind Marken ihrer jeweiligen Inhaber. Sachlicher Vergleich, keine Partnerschaft oder Empfehlung.",
  },
  es: {
    kicker: "El sitio independiente de remove.bg cerró el 1 de diciembre de 2026",
    h1: "Deja de pagar por imagen para quitar fondos",
    hero: "Un recorte en alta resolución costaba unos $0.23: 100 fotos de producto, más de $23. En LINGXIFIELD, quitar el fondo está dentro del ToolPass: más de 100 herramientas, 7 días por ¥29, ilimitado, procesado localmente en tu navegador sin subir nada. Pruébalo gratis una vez al día.",
    cta: "Quitar un fondo gratis", ctaPass: "Ver ToolPass — ¥29 / 7 días",
    chips: ["Lote de 20 + ZIP", "PNG transparente a tamaño completo", "Fondos sólidos / degradados / imagen", "Proceso local, sin subir", "Gratis una vez al día"],
    tableTitle: "De un vistazo: pago por imagen o un solo pase",
    colA: "remove.bg (precios públicos anteriores)", colB: "Quitar fondo en LINGXIFIELD",
    rows: [
      ["Precio", "$9/mes por 40 imágenes, ~$0.23 cada una", "ToolPass ¥29 / 7 días, recortes ilimitados"],
      ["100 imágenes", "Unos $23", "Incluido, sin cargo extra"],
      ["Destino de las imágenes", "Subidas a servidores", "Proceso local, nunca se suben"],
      ["Fondo nuevo", "Editar en otro sitio", "Sólido / degradado / imagen / sombra en un lugar"],
      ["Qué más", "Solo recortes", "Más de 100 herramientas: PDF, traducción, firma, limpieza de marcas…"],
      ["Estado", "Sitio cerrado, integrado en Canva", "En funcionamiento, ambos dominios"],
    ],
    footnote: "Precios públicos de remove.bg antes del cierre (USD sin impuestos), verificados el 2026-12-24. ToolPass = usos ilimitados durante su vigencia; límites técnicos en la página de la herramienta.",
    faqTitle: "Preguntas frecuentes",
    faq: [
      ["¿remove.bg cerró de verdad?", "Su sitio independiente cerró el 1 de diciembre de 2026, la función pasó a Canva y los créditos sin usar caducaron. LINGXIFIELD no está afiliado a remove.bg ni a Canva."],
      ["¿Qué tal la calidad?", "Retratos, productos y mascotas en un clic, PNG transparente, cambio de fondo y sombra, pincel de reparación de bordes. Pruébalo gratis una vez al día."],
      ["¿Se suben mis imágenes?", "No. El proceso es local en tu navegador; las imágenes no salen de tu dispositivo."],
      ["¿¥29 es solo para recortes?", "No. ¥29 por 7 días cubre las más de 100 herramientas sin límites. 30 días: ¥99."],
    ],
    disclaimer: "remove.bg y Canva son marcas de sus respectivos propietarios. Comparación factual, sin afiliación ni respaldo.",
  },
  pt: {
    kicker: "O site independente do remove.bg encerrou em 1º de dezembro de 2026",
    h1: "Pare de pagar por imagem para remover fundos",
    hero: "Um recorte em alta resolução custava cerca de $0,23 — 100 fotos de produto, mais de $23. No LINGXIFIELD, remover fundo está dentro do ToolPass: mais de 100 ferramentas, 7 dias por ¥29, ilimitado, processado localmente no navegador sem enviar nada. Teste grátis uma vez ao dia.",
    cta: "Remover fundo grátis", ctaPass: "Ver ToolPass — ¥29 / 7 dias",
    chips: ["Lote de 20 + ZIP", "PNG transparente em tamanho total", "Fundos sólidos / degradê / imagem", "Processo local, sem envio", "Grátis uma vez ao dia"],
    tableTitle: "Num relance: pagar por imagem ou um passe só",
    colA: "remove.bg (preços públicos anteriores)", colB: "Remover fundo no LINGXIFIELD",
    rows: [
      ["Preço", "$9/mês por 40 imagens, ~$0,23 cada", "ToolPass ¥29 / 7 dias, recortes ilimitados"],
      ["100 imagens", "Cerca de $23", "Incluído, sem custo extra"],
      ["Destino das imagens", "Enviadas a servidores", "Processo local, nunca enviadas"],
      ["Novo fundo", "Editar em outro lugar", "Sólido / degradê / imagem / sombra num só lugar"],
      ["E mais", "Só recortes", "Mais de 100 ferramentas: PDF, tradução, assinatura, limpeza de marcas…"],
      ["Status", "Site encerrado, integrado ao Canva", "Em funcionamento, nos dois domínios"],
    ],
    footnote: "Preços públicos do remove.bg antes do encerramento (USD sem impostos), verificados em 2026-12-24. ToolPass = usos ilimitados durante a vigência; limites técnicos na página da ferramenta.",
    faqTitle: "Perguntas frequentes",
    faq: [
      ["O remove.bg encerrou mesmo?", "O site independente encerrou em 1º de dezembro de 2026, a função foi para o Canva e créditos não usados expiraram. O LINGXIFIELD não é afiliado ao remove.bg nem ao Canva."],
      ["Qual a qualidade dos recortes?", "Retratos, produtos e pets em um clique, PNG transparente, troca de fundo e sombra, pincel de reparo de bordas. Teste grátis uma vez ao dia."],
      ["Minhas imagens são enviadas?", "Não. O processo é local no navegador; as imagens não saem do seu dispositivo."],
      ["¥29 é só para recortes?", "Não. ¥29 por 7 dias cobre as mais de 100 ferramentas sem limites. 30 dias: ¥99."],
    ],
    disclaimer: "remove.bg e Canva são marcas de seus respectivos proprietários. Comparação factual, sem parceria ou endosso.",
  },
  ar: {
    kicker: "أُغلق موقع remove.bg المستقل في 1 ديسمبر 2026",
    h1: "توقف عن الدفع لكل صورة لإزالة الخلفية",
    hero: "كانت الصورة المقصوصة عالية الدقة تكلف نحو 0.23 دولار — أي أكثر من 23 دولاراً لمئة صورة منتج. في LINGXIFIELD إزالة الخلفية مشمولة في ToolPass: أكثر من 100 أداة، 7 أيام مقابل ¥29، بلا حدود، وتتم المعالجة محلياً في متصفحك دون رفع. جرّب مجاناً مرة يومياً.",
    cta: "إزالة خلفية مجاناً", ctaPass: "شاهد ToolPass — ‏¥29 / 7 أيام",
    chips: ["دفعة 20 صورة + ZIP", "PNG شفاف بالحجم الكامل", "خلفيات صلبة / متدرجة / صورة", "معالجة محلية دون رفع", "مجاناً مرة يومياً"],
    tableTitle: "بنظرة واحدة: الدفع لكل صورة أم باقة واحدة",
    colA: "remove.bg (الأسعار المعلنة سابقاً)", colB: "إزالة الخلفية في LINGXIFIELD",
    rows: [
      ["السعر", "9 دولارات/شهر مقابل 40 صورة، نحو 0.23 دولار للصورة", "ToolPass ‏¥29 / 7 أيام، قص بلا حدود"],
      ["100 صورة", "نحو 23 دولاراً", "مشمول، دون رسوم إضافية"],
      ["وجهة الصور", "تُرفع إلى خوادم", "معالجة محلية، لا تُرفع أبداً"],
      ["خلفية جديدة", "التحرير في مكان آخر", "صلبة / متدرجة / صورة / ظل في مكان واحد"],
      ["وماذا أيضاً", "القص فقط", "أكثر من 100 أداة: PDF، ترجمة، توقيع، تنظيف العلامات…"],
      ["الحالة", "أُغلق الموقع ودُمج في Canva", "يعمل على النطاقين"],
    ],
    footnote: "أسعار remove.bg المعلنة قبل الإغلاق (بالدولار قبل الضريبة)، تم التحقق في 2026-12-24. ToolPass يعني استخداماً غير محدود خلال مدته؛ الحدود التقنية في صفحة الأداة.",
    faqTitle: "الأسئلة الشائعة",
    faq: [
      ["هل أُغلق remove.bg فعلاً؟", "أُغلق موقعه المستقل في 1 ديسمبر 2026 وانتقلت الميزة إلى Canva وانتهت الأرصدة غير المستخدمة. LINGXIFIELD غير تابع لـ remove.bg أو Canva."],
      ["ما جودة القص؟", "صور شخصية ومنتجات وحيوانات بنقرة واحدة، PNG شفاف، تبديل خلفية وظل، وفرشاة إصلاح للحواف. جرّب مجاناً مرة يومياً."],
      ["هل تُرفع صوري؟", "لا. تتم المعالجة محلياً في متصفحك ولا تغادر الصور جهازك."],
      ["هل ¥29 للقص فقط؟", "لا. ¥29 لسبعة أيام تشمل أكثر من 100 أداة بلا حدود. 30 يوماً مقابل ¥99."],
    ],
    disclaimer: "remove.bg وCanva علامتان تجاريتان لمالكيهما. هذه مقارنة واقعية ولا تعني أي شراكة أو تأييد.",
  },
};

const wrap: React.CSSProperties = { maxWidth: 880, margin: "0 auto", padding: "32px 20px 64px", lineHeight: 1.65 };
const btn: React.CSSProperties = { display: "inline-block", padding: "14px 28px", borderRadius: 12, background: "#0b5fff", color: "#fff", fontWeight: 700, textDecoration: "none", fontSize: 17 };
const btnAlt: React.CSSProperties = { ...btn, background: "transparent", color: "inherit", border: "1.5px solid currentColor" };
const chip: React.CSSProperties = { display: "inline-block", padding: "5px 12px", borderRadius: 999, border: "1px solid rgba(128,128,128,.45)", fontSize: 14, margin: "0 6px 8px 0" };
const cell: React.CSSProperties = { padding: "11px 14px", borderBottom: "1px solid rgba(128,128,128,.3)", textAlign: "left", verticalAlign: "top" };

export default function RemoveBgAlternative() {
  const { lang } = useLingxiLang();
  const c = COPY[lang] ?? COPY.en;
  const m = MARKET_COMPARE[lang] ?? MARKET_COMPARE.en;
  return (
    <main style={wrap} dir={lang === "ar" ? "rtl" : undefined}>
      <p style={{ fontWeight: 700, opacity: 0.75 }}>{c.kicker}</p>
      <h1 style={{ fontSize: "clamp(30px,6vw,46px)", lineHeight: 1.2, margin: "8px 0 14px" }}>{c.h1}</h1>
      <p style={{ fontSize: 19 }}>{c.hero}</p>
      <p style={{ margin: "22px 0 10px" }}>
        <Link href="/tools/background-remover" style={btn}>{c.cta} →</Link>{" "}
        <Link href="/tools/pass" style={btnAlt}>{c.ctaPass}</Link>
      </p>
      <p>{c.chips.map((x) => <span key={x} style={chip}>{x}</span>)}</p>

      <h2 style={{ marginTop: 40 }}>{c.tableTitle}</h2>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
          <thead><tr><th style={cell}></th><th style={cell}>{c.colA}</th><th style={cell}>{c.colB}</th></tr></thead>
          <tbody>
            {c.rows.map((r) => (
              <tr key={r[0]}><th style={cell} scope="row">{r[0]}</th><td style={cell}>{r[1]}</td><td style={{ ...cell, fontWeight: 600 }}>{r[2]}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 13, opacity: 0.75 }}>{c.footnote}</p>

      <h2 style={{ marginTop: 40 }}>{m.heading}</h2>
      <p style={{ fontSize: 18, fontWeight: 700 }}>{m.anchor}</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 560 }}>
          <thead><tr><th style={cell}>{m.taskCol}</th><th style={cell}>{m.elsewhereCol}</th><th style={cell}>{m.lingxiCol}</th></tr></thead>
          <tbody>
            {m.rows.map((r) => (
              <tr key={r[0]}><th style={cell} scope="row">{r[0]}</th><td style={cell}>{r[1]}</td><td style={{ ...cell, fontWeight: 600 }}>{r[2]}</td></tr>
            ))}
            <tr><th style={cell} scope="row">{m.total[0]}</th><td style={cell}>{m.total[1]}</td><td style={{ ...cell, fontWeight: 700 }}>{m.total[2]}</td></tr>
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 13, opacity: 0.75 }}>
        {m.footnote}{" "}
        {COMPARE_SOURCES.map((s) => (
          <span key={s.label}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a>{" · "}</span>
        ))}
      </p>
      <p style={{ margin: "22px 0" }}>
        <Link href="/tools/background-remover" style={btn}>{c.cta} →</Link>{" "}
        <Link href="/tools/pass" style={btnAlt}>{c.ctaPass}</Link>
      </p>

      <h2 style={{ marginTop: 40 }}>{c.faqTitle}</h2>
      {c.faq.map(([q, a]) => (
        <details key={q} style={{ marginBottom: 12 }}>
          <summary style={{ fontWeight: 700, cursor: "pointer" }}>{q}</summary>
          <p style={{ margin: "8px 0 0" }}>{a}</p>
        </details>
      ))}
      <p style={{ fontSize: 13, opacity: 0.7, marginTop: 32 }}>{c.disclaimer}</p>
    </main>
  );
}
