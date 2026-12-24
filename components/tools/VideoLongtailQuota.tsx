"use client";
import {useLingxiLang,type LingxiLang} from "@/lib/lingxi-i18n";
/** Unified first-screen quota line (9 languages): free 1/day, admins 10/day,
 *  ToolPass 7 days ¥29 unlimited. Shared by the video long-tail tools so the
 *  wording never drifts between pages. */
const QUOTA:Record<LingxiLang,string>={
 zh:"每天免费 1 次，管理员每天 10 次；用完开通全场工具包更划算：7 天 ¥29 不限次，100+ 工具随便用。",
 en:"One free use a day (admins: 10 a day). After that, the all-tools pass is better value: ¥29 for 7 days, unlimited, 100+ tools included.",
 ja:"毎日1回無料（管理者は1日10回）。以降は全ツールパスがお得：7日間¥29で無制限、100以上のツール利用可。",
 ko:"매일 1회 무료(관리자 하루 10회). 이후에는 전체 도구 패스가 유리합니다: 7일 ¥29 무제한, 100개 이상 도구 포함.",
 fr:"1 utilisation gratuite par jour (admins : 10/jour). Ensuite, le pass tout-en-un est plus avantageux : ¥29 pour 7 jours en illimité, 100+ outils.",
 de:"1× täglich kostenlos (Admins: 10×/Tag). Danach lohnt sich der Alles-Pass: ¥29 für 7 Tage unbegrenzt, über 100 Tools inklusive.",
 es:"1 uso gratis al día (admins: 10/día). Después compensa el pase completo: ¥29 por 7 días sin límite, más de 100 herramientas.",
 pt:"1 uso grátis por dia (admins: 10/dia). Depois vale o passe completo: ¥29 por 7 dias ilimitado, mais de 100 ferramentas.",
 ar:"استخدام مجاني واحد يوميًا (للمشرفين 10 يوميًا). بعد ذلك تكون باقة كل الأدوات أوفر: ¥29 لمدة 7 أيام بلا حدود، وتشمل أكثر من 100 أداة.",
};
export default function VideoLongtailQuota({extra}:{extra?:Partial<Record<LingxiLang,string>>}){
 const {lang}=useLingxiLang();
 return <p className="rounded-xl border border-[var(--lx-line)] bg-[var(--lx-soft)] px-4 py-3 text-sm leading-6 text-[var(--lx-muted)]">{QUOTA[lang]}{extra?.[lang]||extra?.en?` ${extra?.[lang]||extra?.en}`:""}</p>;
}
