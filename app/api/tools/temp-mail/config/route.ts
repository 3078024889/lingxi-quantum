import { NextResponse } from "next/server";
import { tempMailDomains } from "@/lib/tools/temp-mail";
import { TEMP_MAIL_ADMIN_DAILY_LIMIT, TEMP_MAIL_FREE_DAILY_LIMIT, TEMP_MAIL_TTL_OPTIONS_MINUTES } from "@/lib/tools/temp-mail-policy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public, cache-light config so the first screen can show real domains,
// lifetime options and the free rule before the user creates anything.
export async function GET() {
  return NextResponse.json({
    domains: tempMailDomains(),
    ttlOptionsMinutes: [...TEMP_MAIL_TTL_OPTIONS_MINUTES],
    freePerDay: TEMP_MAIL_FREE_DAILY_LIMIT,
    adminPerDay: TEMP_MAIL_ADMIN_DAILY_LIMIT,
    maxMessageBytes: 2_000_000,
  }, { headers: { "Cache-Control": "public, max-age=60" } });
}
