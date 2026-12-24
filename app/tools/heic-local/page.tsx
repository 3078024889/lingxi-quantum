import {permanentRedirect} from "next/navigation";
// Legacy duplicate entry: the ultimate HEIC workbench now lives at the
// canonical keyword slug. next.config.js issues the 301; this is a fallback.
export default function Page(){permanentRedirect("/tools/heic-to-jpg")}
