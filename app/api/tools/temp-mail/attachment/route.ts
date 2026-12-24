import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { authorizeTempMailbox } from "@/lib/tools/temp-mail-auth";

export const runtime = "nodejs";
// Attachment download: same mailbox authorization as inbox reads, served as
// an opaque download (never inline) so hostile files cannot render in-site.
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const id = url.searchParams.get("id") || "";
  const messageId = url.searchParams.get("messageId") || "";
  const index = Number(url.searchParams.get("index") || 0);
  const box = await authorizeTempMailbox(req, id);
  if (!box || !messageId || !Number.isInteger(index) || index < 0)
    return NextResponse.json({ error: "ATTACHMENT_NOT_FOUND" }, { status: 404 });
  const admin = createAdminClient();
  const { data, error } = await admin.from("temp_mail_messages")
    .select("attachments").eq("id", messageId).eq("mailbox_id", box.id).maybeSingle();
  if (error || !data) return NextResponse.json({ error: "ATTACHMENT_NOT_FOUND" }, { status: 404 });
  const list = Array.isArray(data.attachments) ? data.attachments : [];
  const item = list[index] as { filename?: string; mimeType?: string; content?: string } | undefined;
  if (!item?.content) return NextResponse.json({ error: "ATTACHMENT_NOT_FOUND" }, { status: 404 });
  const bytes = Buffer.from(item.content, "base64");
  const name = String(item.filename || "attachment").replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "attachment";
  return new NextResponse(bytes, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Content-Length": String(bytes.length),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
