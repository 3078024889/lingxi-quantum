import "server-only";
import { createHmac, randomUUID } from "node:crypto";

export function documentGatewayConfig() {
  const secret = (process.env.LINGXIFIELD_DOCUMENT_GATEWAY_SECRET || "").trim();
  if (secret.length < 32) return null;
  try {
    const url = new URL((process.env.LINGXIFIELD_DOCUMENT_GATEWAY_PUBLIC_URL || "").trim());
    const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    url.username = "";
    url.password = "";
    url.hash = "";
    url.search = "";
    return { base: url.toString().replace(/\/+$/, ""), secret };
  } catch {
    return null;
  }
}

export function issueDocumentGatewayTicket(
  gateway: NonNullable<ReturnType<typeof documentGatewayConfig>>,
  file: { name: string; size: number; type: string },
) {
  const version = "v1";
  const exp = Math.floor(Date.now() / 1000) + 300;
  const nonce = randomUUID();
  const payload = [version, exp, nonce, file.size, file.name, file.type].join("\n");
  const token = createHmac("sha256", gateway.secret).update(payload).digest("base64url");
  return { version, url: gateway.base + "/convert", exp, nonce, token };
}
