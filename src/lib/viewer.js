// src/lib/viewer.js
// Server-only: asks the API who is signed in, forwarding the browser's cookies.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

const API_URL = (process.env.API_URL ?? "http://localhost:4100").replace(/\/$/, "");

export const getAdmin = cache(async () => {
  const store = await cookies();
  const cookieHeader = store.getAll().map((c) => `${c.name}=${encodeURIComponent(c.value)}`).join("; ");
  if (!cookieHeader) return null;
  const headers = { cookie: cookieHeader };
  if (process.env.PROXY_SECRET) headers["x-qup-proxy-secret"] = process.env.PROXY_SECRET;
  const res = await fetch(`${API_URL}/api/auth/me`, { headers, cache: "no-store" });
  if (res.status === 401) return null;
  if (!res.ok) throw new Error(`Qup admin API error ${res.status} on /api/auth/me`);
  return (await res.json()).admin;
});

export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/login?expired=1");
  return admin;
}
