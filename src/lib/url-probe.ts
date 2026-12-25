// Checks whether a submitted demo or video URL responds, with SSRF protection:
// only http(s) on default ports, every hostname (including each redirect hop)
// must resolve to public addresses, small timeout, body never read.
// Residual risk: DNS rebinding between lookup and connect is not prevented.

import dns from "dns/promises";
import net from "net";

export type UrlProbe =
  | { status: "REACHABLE"; httpStatus: number; finalUrl: string }
  | { status: "UNREACHABLE"; reason: string; httpStatus?: number }
  | { status: "BLOCKED"; reason: string };

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 8000;

/** True for loopback, private, link-local, CGNAT, multicast and other non-public ranges. */
export function isPrivateAddress(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === "::" || v === "::1") return true;
    if (v.startsWith("::ffff:")) {
      const tail = v.slice(7);
      if (net.isIPv4(tail)) return isPrivateAddress(tail);
      // Handle WHATWG-normalized hex form, e.g. ::ffff:7f00:1 -> 127.0.0.1
      const m = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (m) {
        const hi = parseInt(m[1], 16);
        const lo = parseInt(m[2], 16);
        return isPrivateAddress(`${hi >> 8}.${hi & 0xff}.${lo >> 8}.${lo & 0xff}`);
      }
      return true;
    }
    return /^(fc|fd|fe8|fe9|fea|feb|fec|fed|fee|fef|ff)/.test(v);
  }
  return true;
}

/** Validates the URL shape before any network access. Returns an error message or null. */
export function validateProbeUrl(raw: string): string | null {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return "Not a valid URL.";
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return "Only http and https URLs are checked.";
  if (u.port && u.port !== "80" && u.port !== "443") return "Only default ports are checked.";
  if (u.username || u.password) return "URLs with credentials are not checked.";
  const host = u.hostname.replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".internal") || host.endsWith(".local")) {
    return "Points to a local or internal host.";
  }
  if (net.isIP(host) && isPrivateAddress(host)) return "Points to a private network address.";
  return null;
}

async function resolvesPublic(hostname: string): Promise<string | null> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) return isPrivateAddress(host) ? "Points to a private network address." : null;
  try {
    const addrs = await dns.lookup(host, { all: true });
    if (addrs.length === 0) return "Hostname did not resolve.";
    if (addrs.some((a) => isPrivateAddress(a.address))) return "Hostname resolves to a private network address.";
    return null;
  } catch {
    return "Hostname did not resolve.";
  }
}

export async function probeUrl(raw: string): Promise<UrlProbe> {
  let current = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const invalid = validateProbeUrl(current);
    if (invalid) return { status: "BLOCKED", reason: invalid };
    const dnsProblem = await resolvesPublic(new URL(current).hostname);
    if (dnsProblem) return dnsProblem.includes("private") ? { status: "BLOCKED", reason: dnsProblem } : { status: "UNREACHABLE", reason: dnsProblem };

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      // GET (not HEAD): many hosts reject HEAD. The body is never read.
      const res = await fetch(current, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": "NEMO-JUDGE-LinkCheck/1.0" },
        cache: "no-store",
      });
      res.body?.cancel().catch(() => {});
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        current = new URL(res.headers.get("location")!, current).toString();
        continue;
      }
      if (res.status < 400) return { status: "REACHABLE", httpStatus: res.status, finalUrl: current };
      return { status: "UNREACHABLE", httpStatus: res.status, reason: `Responded with HTTP ${res.status}.` };
    } catch (err: any) {
      return { status: "UNREACHABLE", reason: err?.name === "AbortError" ? `No response within ${TIMEOUT_MS / 1000}s.` : "Connection failed." };
    } finally {
      clearTimeout(timer);
    }
  }
  return { status: "UNREACHABLE", reason: `More than ${MAX_REDIRECTS} redirects.` };
}
