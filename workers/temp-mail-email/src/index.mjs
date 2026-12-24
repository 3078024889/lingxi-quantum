import PostalMime from "postal-mime";

// Cloudflare Email Worker: one catch-all route per receiving domain points
// here (lingxifield.com today; add mail.lingxifield.com / inbox.lingxifield.cn
// etc. in Email Routing and list them in TEMP_MAIL_DOMAINS to rotate).
// Text-only extraction keeps tracking pixels and remote images out of the
// inbox; attachments are forwarded capped and stored until mailbox expiry.
const MAX_RAW = 2_000_000;
const MAX_ATTACH_TOTAL_B64 = 1_800_000;

function toBase64(buffer) {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(binary);
}

export default {
  async email(message, env) {
    if (message.rawSize > MAX_RAW) {
      message.setReject("Message exceeds the temporary mailbox size limit");
      return;
    }
    const parsed = await PostalMime.parse(message.raw);
    const text = (parsed.text || String(parsed.html || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()).slice(0, 200000);
    const attachments = [];
    let total = 0;
    for (const a of (parsed.attachments || []).slice(0, 10)) {
      if (!a.content) continue;
      const content = toBase64(a.content);
      if (content.length > 1_600_000 || total + content.length > MAX_ATTACH_TOTAL_B64) continue;
      total += content.length;
      attachments.push({
        filename: String(a.filename || "attachment").slice(0, 200),
        mimeType: String(a.mimeType || "application/octet-stream").slice(0, 120),
        size: a.content.byteLength || 0,
        content,
      });
    }
    const response = await fetch(env.INGEST_URL, {
      method: "POST",
      headers: { "content-type": "application/json", "x-temp-mail-ingest-secret": env.INGEST_SECRET },
      body: JSON.stringify({
        to: message.to,
        from: parsed.from?.address || message.from,
        subject: parsed.subject || "(无主题)",
        text,
        sizeBytes: Number(message.rawSize || 0),
        attachments,
      }),
    });
    if (!response.ok) throw new Error(`LINGXIFIELD_INGEST_${response.status}`);
    const result = await response.json();
    if (result.accepted === false) {
      message.setReject("Temporary mailbox does not exist or has expired");
      return;
    }
    if (result.accepted !== true) throw new Error("LINGXIFIELD_INGEST_UNCONFIRMED");
  }
};
