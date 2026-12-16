// src/proxy.js
// Next.js 16 proxy:
//  1. /api/*: forward to the Express API, adding the shared PROXY_SECRET, the visitor's
//     real IP and their country (from Vercel) — the API needs these for visits too.
//  2. Pages: send people without a session cookie to /login. The API checks the session itself.
import { NextResponse } from "next/server";

const SESSION_COOKIE = "qup_admin_session";
const API_URL = (process.env.API_URL ?? "http://localhost:4100").replace(/\/$/, "");

function forwardToApi(req) {
  const { pathname, search } = req.nextUrl;
  const headers = new Headers(req.headers);
  const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "";
  headers.set("x-qup-client-ip", clientIp);
  headers.set("x-client-country", req.headers.get("x-vercel-ip-country") ?? "");
  if (process.env.PROXY_SECRET) headers.set("x-qup-proxy-secret", process.env.PROXY_SECRET);
  else headers.delete("x-qup-proxy-secret");
  return NextResponse.rewrite(new URL(pathname + search, API_URL), { request: { headers } });
}

export function proxy(req) {
  const { pathname, search } = req.nextUrl;
  if (pathname.startsWith("/api/")) return forwardToApi(req);
  if (pathname === "/login") return NextResponse.next();
  if (!req.cookies.get(SESSION_COOKIE)) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Static files (including the public tracking script t.js) skip the proxy
  matcher: ["/((?!_next/|t\\.js$|favicon\\.ico$|icon\\.svg$).*)"],
};
