import "server-only";
import {isIP} from "node:net";
import {URL} from "node:url";

/**
 * Read the client IP only from an explicitly trusted edge/proxy boundary.
 * On Vercel, x-vercel-forwarded-for/x-real-ip are assigned by Vercel.
 * Self-hosted deployments must explicitly opt into a sanitizing trusted proxy.
 * Untrusted user-supplied X-Forwarded-For must never create fresh quota buckets.
 */
export function trustedClientIp(request: Pick<Request,"headers">):string{
  const productionEdge=process.env.VERCEL==="1";
  const externalProxy=process.env.LINGXIFIELD_TRUST_PROXY_HEADERS==="true";
  if(!productionEdge&&!externalProxy)return "unknown";
  const fields=productionEdge
    ?["x-vercel-forwarded-for","x-real-ip"]
    :["x-forwarded-for","x-real-ip"];
  for(const field of fields){
    const raw=request.headers.get(field)?.trim()??"";
    // Never trust an unbounded forwarded chain or a user-supplied arbitrary key.
    if(!raw||raw.length>64||raw.includes(","))continue;
    if(isIP(raw)===4||isIP(raw)===6)return raw.toLowerCase();
  }
  return "unknown";
}

/** Only the Originals quota uses this dedicated, ingress-overwritten header. */
export function trustedOriginalsIp(request:Pick<Request,"headers">):string{
  const fromVercel=process.env.VERCEL==="1";
  if(!fromVercel&&process.env.LINGXIFIELD_TRUST_ORIGINALS_PROXY!=="true")return "unknown";
  const raw=fromVercel?trustedClientIp(request):request.headers.get("x-lingxi-originals-ip")?.trim()??"";
  const version=isIP(raw);
  if(!version||raw.includes("%"))return "unknown";
  let ip=version===6?new URL("http://["+raw+"]/").hostname.slice(1,-1):raw;
  const mapped=ip.match(/^::ffff:([\da-f]{1,4}):([\da-f]{1,4})$/i);
  if(mapped){
    const left=parseInt(mapped[1],16),right=parseInt(mapped[2],16);
    ip=[left>>8,left&255,right>>8,right&255].join(".");
  }
  // A loopback, unspecified address or Cloudflare's cross-zone Worker address
  // identifies the network hop, rather than the visitor.
  if(ip==="::1"||ip==="::"||ip==="0.0.0.0"||ip.startsWith("127.")||ip==="2a06:98c0:3600::103")return "unknown";
  return ip;
}
