const PUBLIC_HOSTS = new Set(["lingxifield.cn", "lingxifield.com"]);

function publicHost(value: string | null) {
 const host = value?.trim().toLowerCase();
 return host && PUBLIC_HOSTS.has(host) ? host : null;
}

/** Match anonymous events to the exact site that issued them. */
export function analyticsRequestSite(headers: Headers, requestHostname: string) {
 const receivingHost = publicHost(headers.get("x-forwarded-host"))
  ?? publicHost(headers.get("host"))
  ?? publicHost(requestHostname);
 const site = headers.get("sec-fetch-site");
 if (!receivingHost || (site && site !== "same-origin")) return null;
 const origin = headers.get("origin");
 if (origin === "https://" + receivingHost) return receivingHost;
 if (site !== "same-origin" || headers.get("x-lingxi-public-host") !== "lingxifield.cn") return null;

 // The analytics proxy may send either public site's same-origin request to the CN service.
 if (receivingHost === "lingxifield.cn" && origin === "https://lingxifield.com") return "lingxifield.com";
 if (receivingHost === "lingxifield.com" && origin === "https://lingxifield.cn") return "lingxifield.cn";
 return null;
}
