"use client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
/** Unified first-screen quota line (9 languages): free 1/day. Shared by the video long-tail tools so the
 *  wording never drifts between pages. */
const QUOTA:Record<LingxiLang,string>={
 zh:"每日免费限额内可用，超出开通工具包，有效期内无限使用全场100+实用工具，超级划算。",
 en:"One free use a day . After that, the all-tools pass is better value: ¥29 for 7 days, unlimited, 100+ tools included.",
 ja:"毎日の無料枠内で利用できます。超過後はツールパスで、有効期間中100以上のツールを無制限に使えます。とてもお得です。",
 ko:"매일 무료 한도 내에서 사용할 수 있습니다. 초과 시 이용권을 개통하면 유효기간 동안 100개 이상의 도구를 무제한으로 사용할 수 있어 매우 경제적입니다.",
 fr:"Gratuit dans la limite quotidienne. Au-delà, activez le pass pour utiliser plus de 100 outils en illimité pendant sa validité — très avantageux. Ensuite, le pass tout-en-un est plus avantageux : ¥29 pour 7 jours en illimité, 100+ outils.",
 de:"Innerhalb des täglichen Gratislimits kostenlos. Darüber hinaus mit dem Pass über 100 Tools während der Laufzeit unbegrenzt nutzen — sehr günstig.",
 es:"Gratis dentro del límite diario. Después, activa el pase para usar más de 100 herramientas sin límite durante su vigencia: muy rentable.",
 pt:"Grátis dentro do limite diário. Depois, ative o passe para usar mais de 100 ferramentas sem limite durante a validade — muito vantajoso.",
 ar:"استخدام مجاني واحد يوميًا (للمشرفين 10 يوميًا). بعد ذلك تكون باقة كل الأدوات أوفر: ¥29 لمدة 7 أيام بلا حدود، وتشمل أكثر من 100 أداة.",
};
export default function VideoLongtailQuota({extra}:{extra?:Partial<Record<LingxiLang,string>>}){
 const {lang}=useLingxiLang();
 return <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">{QUOTA[lang]}{extra?.[lang]||extra?.en?` ${extra?.[lang]||extra?.en}`:""}</p>;
}
