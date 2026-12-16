// src/app/page.jsx
import { Dashboard } from "@/components/dashboard/Dashboard";
import { requireAdmin } from "@/lib/viewer";

export const metadata = { title: "Visits" };

export default async function HomePage() {
  const admin = await requireAdmin();
  return <Dashboard admin={admin} />;
}
