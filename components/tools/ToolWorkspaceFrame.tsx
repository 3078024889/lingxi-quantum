"use client";

import Link from "next/link";
import {usePathname} from "next/navigation";
import type {ReactNode} from "react";
import LxText from "@/components/LxText";
import {useLingxiLang} from "@/lib/lingxi-i18n";
import {localePath, SEO_LOCALES} from "@/lib/seo/global-seo";
import {toolDisplayCategory} from "@/lib/tools/display-taxonomy";
import {toolHubCopy} from "@/lib/tools/hub-copy-v1470";
import ToolPassUpgradeLink from "./ToolPassUpgradeLink";
import {ToolUiLocaleProvider} from "./ToolUiText";
import styles from "./ToolWorkspace.module.css";

export default function ToolWorkspaceFrame({
  title, intro, note, children, guide,
}: {
  title: ReactNode;
  intro?: ReactNode;
  note?: ReactNode;
  children: ReactNode;
  guide?: ReactNode;
}) {
  const {lang, t} = useLingxiLang();
  const locale = SEO_LOCALES[lang];
  const slug = usePathname().split("/").filter(Boolean).at(-1) ?? "";
  const directory = localePath(lang, "/tools");
  const toolsLabel = toolHubCopy(lang, "kicker");

  return (
    <ToolUiLocaleProvider lang={lang}>
      <main className={styles.page} data-tool-workspace={slug} lang={locale.hreflang} dir={locale.dir}>
        <div className={styles.rail}>
          <nav className={styles.breadcrumb} aria-label={toolsLabel}>
            <Link href={localePath(lang, "/")}>{t("home")}</Link>
            <span aria-hidden="true">/</span>
            <Link href={directory}>{toolsLabel}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{title}</span>
          </nav>
          <header className={styles.header}>
            <div>
              <h1>{title}</h1>
              {intro && <p>{intro}</p>}
              {note && <p className={styles.note}>{note}</p>}
            </div>
            <Link className={styles.directory} href={directory}>
              {toolsLabel} <span aria-hidden="true">{locale.dir === "rtl" ? "←" : "→"}</span>
            </Link>
          </header>
          <div className={styles.workbench} data-tool-workbench data-tool-category={toolDisplayCategory(slug)}>
            {children}
          </div>
          {guide && <div className={styles.guide}>{guide}</div>}
          <div className={styles.actions}>
            <ToolPassUpgradeLink afterResult />
            <Link href="/account/orders" className={styles.orders}>
              <LxText zh="订单与使用记录" en="Orders & usage" ja="注文と利用履歴" ko="주문 및 사용 기록"
                fr="Commandes et utilisation" de="Bestellungen & Nutzung" es="Pedidos y uso"
                pt="Pedidos e uso" ar="الطلبات والاستخدام" />
            </Link>
          </div>
        </div>
      </main>
    </ToolUiLocaleProvider>
  );
}
