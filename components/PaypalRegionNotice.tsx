"use client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
const copy:Record<LingxiLang,string>={
 zh:"中国大陆 PayPal 账户不能向另一中国大陆 PayPal 账户付款。国内用户请选择人民币，使用微信或支付宝；其他地区是否可付款以 PayPal 为准。",
 en:"PayPal does not support payments between two mainland China PayPal accounts. For domestic payments, select CNY and use WeChat Pay or Alipay. Availability elsewhere is determined by PayPal.",
 ja:"中国本土のPayPalアカウント同士では支払えません。中国国内のお支払いは人民元を選び、WeChat PayまたはAlipayをご利用ください。他の地域の利用可否はPayPalによります。",
 ko:"중국 본토 PayPal 계정 간에는 결제할 수 없습니다. 중국 내 결제는 CNY를 선택하고 WeChat Pay 또는 Alipay를 이용하세요. 다른 지역의 이용 가능 여부는 PayPal이 결정합니다.",
 fr:"PayPal ne permet pas les paiements entre deux comptes de Chine continentale. Pour un paiement national, choisissez CNY et WeChat Pay ou Alipay. Ailleurs, la disponibilité dépend de PayPal.",
 de:"PayPal unterstützt keine Zahlungen zwischen zwei Konten aus Festlandchina. Wählen Sie für inländische Zahlungen CNY und WeChat Pay oder Alipay. Andernorts entscheidet PayPal über die Verfügbarkeit.",
 es:"PayPal no permite pagos entre dos cuentas de China continental. Para pagos nacionales, elige CNY y usa WeChat Pay o Alipay. En otras regiones, la disponibilidad depende de PayPal.",
 pt:"O PayPal não permite pagamentos entre duas contas da China continental. Para pagamentos nacionais, escolha CNY e use WeChat Pay ou Alipay. Noutras regiões, a disponibilidade depende do PayPal.",
 ar:"لا يدعم PayPal الدفع بين حسابين مسجلين في البر الرئيسي للصين. للدفع المحلي، اختر CNY واستخدم WeChat Pay أو Alipay. يحدد PayPal توفر الخدمة في المناطق الأخرى."
};
export default function PaypalRegionNotice(){
 const {lang}=useLingxiLang();
 return <p className="mt-3 text-xs leading-6 text-[var(--lx-muted)]" dir={lang==="ar"?"rtl":undefined}>{copy[lang]}</p>;
}
