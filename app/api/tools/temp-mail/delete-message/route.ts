import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSameOriginMutation } from "@/lib/sasi/request-security";
import { authorizeTempMailbox } from "@/lib/tools/temp-mail-auth";

export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req)) return NextResponse.json({ error: "INVALID_REQUEST_ORIGIN" }, { status: 403 });
  const body = await req.json().catch(() => null);
  const id = typeof body?.id === "string" ? body.id : "";
  const messageId = typeof body?.messageId === "string" ? body.messageId : "";
  if (!id || !messageId) return NextResponse.json({ error: "MESSAGE_REQUIRED" }, { status: 400 });
  const box = await authorizeTempMailbox(req, id);
  if (!box) return NextResponse.json({ error: "MAILBOX_NOT_FOUND" }, { status: 404 });
  const admin = createAdminClient();
  const { data, error } = await admin.from("temp_mail_messages")
    .delete().eq("id", messageId).eq("mailbox_id", box.id).select("id").maybeSingle();
  if (error) return NextResponse.json({ error: "MESSAGE_DELETE_FAILED" }, { status: 503 });
  if (!data) return NextResponse.json({ error: "MESSAGE_NOT_FOUND" }, { status: 404 });
  return NextResponse.json({ ok: true });
}
