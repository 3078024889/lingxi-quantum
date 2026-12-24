import { NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isSameOriginMutation } from "@/lib/sasi/request-security";
import { enforceAbuseGuard } from "@/lib/security/abuse-guard";
import { boundedRequestJson } from "@/lib/security/bounded-request-json";
import { r2Delete } from "@/lib/r2-private";

export const runtime = "nodejs";

// Sender-side management for a burn-after-read link: check whether it has
// been viewed yet, or destroy it immediately. Only the signed-in owner of
// the note can do either; the recipient link alone grants neither right.
export async function POST(req: NextRequest) {
  if (!isSameOriginMutation(req))
    return NextResponse.json({ error: "REQUEST_REJECTED" }, { status: 403 });

  const {
    data: { user },
  } = await createClient().auth.getUser();
  if (!user) return NextResponse.json({ error: "LOGIN_REQUIRED" }, { status: 401 });

  const abuse = await enforceAbuseGuard(req, {
    scope: "burn-manage",
    userId: user.id,
    accountLimit: 120,
    ipLimit: 240,
  });
  if (!abuse.ok) return NextResponse.json({ error: abuse.error }, { status: abuse.status });

  const body = (await boundedRequestJson(req, 4096).catch(() => null)) as Record<
    string,
    unknown
  > | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const action = body?.action === "destroy" ? "destroy" : "status";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
    return NextResponse.json({ error: "NOTE_ID_REQUIRED" }, { status: 400 });

  const admin = createAdminClient();
  const { data: note, error } = await admin
    .from("burn_notes")
    .select("id,owner_user_id,expires_at,consumed_at,views_used,max_views,mode,has_files")
    .eq("id", id)
    .eq("owner_user_id", user.id)
    .maybeSingle();
  if (error) return NextResponse.json({ error: "SERVICE_BUSY" }, { status: 503 });
  if (!note) return NextResponse.json({ error: "NOTE_NOT_FOUND" }, { status: 404 });

  if (action === "destroy") {
    if (note.has_files) {
      const { data: files } = await admin
        .from("burn_files")
        .select("object_key")
        .eq("note_id", id);
      // Best effort: removing the note row (and its file rows via cascade)
      // already makes every link unusable; orphaned objects are swept by
      // the scheduled privacy cleanup.
      await Promise.allSettled((files || []).map((f) => r2Delete(String(f.object_key))));
    }
    const { error: deleteError } = await admin
      .from("burn_notes")
      .delete()
      .eq("id", id)
      .eq("owner_user_id", user.id);
    if (deleteError) return NextResponse.json({ error: "DESTROY_FAILED" }, { status: 503 });
    return NextResponse.json(
      { ok: true, state: "destroyed" },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const expired = Date.parse(note.expires_at) <= Date.now();
  const state = expired
    ? "expired"
    : note.consumed_at || note.views_used >= note.max_views
      ? "consumed"
      : note.views_used > 0
        ? "viewed"
        : "waiting";
  return NextResponse.json(
    {
      ok: true,
      state,
      viewsUsed: note.views_used,
      maxViews: note.max_views,
      expiresAt: note.expires_at,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
