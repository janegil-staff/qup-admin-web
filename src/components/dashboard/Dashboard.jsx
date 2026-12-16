// src/components/dashboard/Dashboard.jsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { formatDay, formatDecimal, formatNumber } from "@/lib/format";
import { Alert, Button, Card, cx } from "../ui";
import { PackagesCard } from "./PackagesCard";
import { countryRows, deviceRows, LiveCard, Ranked, Stat, TabbedList } from "./parts";
import { VisitsChart } from "./VisitsChart";

const TZ = "Europe/Oslo";
const SITE_COLORS = ["var(--site-1)", "var(--site-2)", "var(--site-3)", "var(--site-4)", "var(--site-5)"];

const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
const addDays = (day, n) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

const RANGES = [
  { key: "today", label: "Today", get: () => [today(), today()] },
  { key: "yesterday", label: "Yesterday", get: () => [addDays(today(), -1), addDays(today(), -1)] },
  { key: "7d", label: "Last 7 days", get: () => [addDays(today(), -6), today()] },
  { key: "30d", label: "Last 30 days", get: () => [addDays(today(), -29), today()] },
  { key: "90d", label: "Last 90 days", get: () => [addDays(today(), -89), today()] },
  { key: "12m", label: "Last 12 months", get: () => [addDays(today(), -364), today()] },
  { key: "custom", label: "Custom…" },
];

const STORE_LABELS = { app_store_click: "App Store", play_store_click: "Google Play" };

async function signOut() {
  await api("/api/auth/logout", { method: "POST", body: {} }).catch(() => {});
  window.location.assign("/login");
}

export function Dashboard({ admin }) {
  const [site, setSite] = useState("all");
  const [range, setRange] = useState("30d");
  const [custom, setCustom] = useState(() => [addDays(today(), -29), today()]);
  const [metric, setMetric] = useState("visitors");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [from, to] = range === "custom" ? custom : RANGES.find((r) => r.key === range).get();

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const q = new URLSearchParams({ site, from, to, tz: TZ });
      setData(await api(`/api/stats/summary?${q}`));
    } catch (err) {
      if (err.status === 401) window.location.assign("/login?expired=1");
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [site, from, to]);

  useEffect(() => {
    load();
  }, [load]);

  // Colours follow the site, not its position in a filtered list
  const colors = useMemo(() => Object.fromEntries((data?.sites ?? []).map((s, i) => [s.id, SITE_COLORS[i % SITE_COLORS.length]])), [data?.sites]);
  const chartSites = (data?.bySite ?? []).map((s) => ({ id: s.site, name: s.name, color: colors[s.site] }));
  const siteName = (id) => data?.sites.find((s) => s.id === id)?.name ?? id;

  const storeBySite = useMemo(() => {
    const rows = {};
    for (const e of data?.events ?? []) {
      if (!STORE_LABELS[e.name]) continue;
      rows[e.site] ??= { app_store_click: 0, play_store_click: 0 };
      rows[e.site][e.name] += e.count;
    }
    return rows;
  }, [data?.events]);
  const customEvents = (data?.events ?? []).filter((e) => !STORE_LABELS[e.name]);

  const periodText = data && (from === to ? formatDay(from, { weekday: "long", day: "numeric", month: "long" }) : `${formatDay(from)} – ${formatDay(to, { day: "numeric", month: "short", year: "numeric" })}`);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 bg-slate-900 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <img src="/icon.svg" alt="" className="size-7" />
            <span className="font-semibold tracking-tight">Qup admin</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-slate-300 sm:inline">{admin.name}</span>
            <button type="button" onClick={signOut} className="rounded-md px-3 py-1.5 text-slate-200 ring-1 ring-white/20 hover:bg-white/10">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:py-6">
        {/* Filters */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:px-0">
            <div role="tablist" aria-label="Site" className="inline-flex gap-1 rounded-lg bg-white p-1 shadow-sm ring-1 ring-slate-200">
              {[{ id: "all", name: "All sites" }, ...(data?.sites ?? [])].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={site === s.id}
                  onClick={() => setSite(s.id)}
                  className={cx(
                    "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap",
                    site === s.id ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                  )}
                >
                  {s.id !== "all" && <span className="size-2 rounded-sm" style={{ background: colors[s.id] }} />}
                  {s.name}
                </button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={range}
              onChange={(e) => setRange(e.target.value)}
              aria-label="Period"
              className="rounded-md border-0 bg-white py-2 pr-8 pl-3 text-sm font-medium text-slate-800 shadow-sm ring-1 ring-slate-200"
            >
              {RANGES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
            </select>
            {range === "custom" && (
              <>
                <input type="date" aria-label="From" value={custom[0]} max={custom[1]} onChange={(e) => e.target.value && setCustom([e.target.value, custom[1]])} className="rounded-md border-0 bg-white px-2 py-1.5 text-sm shadow-sm ring-1 ring-slate-200" />
                <span className="text-slate-400">–</span>
                <input type="date" aria-label="To" value={custom[1]} min={custom[0]} max={today()} onChange={(e) => e.target.value && setCustom([custom[0], e.target.value])} className="rounded-md border-0 bg-white px-2 py-1.5 text-sm shadow-sm ring-1 ring-slate-200" />
              </>
            )}
            <Button variant="secondary" onClick={load} loading={loading} aria-label="Refresh">
              ↻
            </Button>
          </div>
        </div>

        <Alert>{error}</Alert>

        {!data && !error && <div className="h-[34rem] animate-pulse rounded-xl bg-slate-200/70" aria-hidden="true" />}

        {data && (
          <div className={cx("space-y-5 transition-opacity", loading && "opacity-60")}>
            <p className="text-sm text-slate-500">
              {periodText} · compared with the {data.period.days === 1 ? "day" : `${data.period.days} days`} before
            </p>

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Stat label="Visitors" value={formatNumber(data.totals.visitors)} change={data.change.visitors} hint="Unique per day" />
              <Stat label="Page views" value={formatNumber(data.totals.pageviews)} change={data.change.pageviews} />
              <Stat label="Pages per visitor" value={formatDecimal(data.totals.pagesPerVisitor)} />
              <Stat label="App store clicks" value={formatNumber(data.totals.storeClicks)} change={data.change.storeClicks} hint="App Store + Google Play" />
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <Card
                className="lg:col-span-2"
                title={metric === "visitors" ? "Visitors" : "Page views"}
                description={data.period.granularity === "hour" ? "Per hour, Norwegian time" : "Per day, Norwegian time"}
                actions={
                  <div role="tablist" className="flex gap-1 rounded-md bg-slate-100 p-0.5 text-xs">
                    {[["visitors", "Visitors"], ["pageviews", "Page views"]].map(([key, text]) => (
                      <button key={key} type="button" role="tab" aria-selected={metric === key} onClick={() => setMetric(key)} className={cx("rounded px-2 py-1 font-medium", metric === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}>
                        {text}
                      </button>
                    ))}
                  </div>
                }
              >
                <VisitsChart series={data.series} sites={chartSites} metric={metric} granularity={data.period.granularity} />
              </Card>
              <LiveCard colors={colors} />
            </div>

            {site === "all" && (
              <Card title="Sites" description="Visitors, page views and app store clicks per site in the period" bodyClassName="px-0 sm:px-0 pb-2">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr className="border-b border-slate-100">
                        <th className="px-4 py-2 font-medium sm:px-5">Site</th>
                        <th className="px-3 py-2 text-right font-medium">Visitors</th>
                        <th className="px-3 py-2 text-right font-medium">Page views</th>
                        <th className="px-3 py-2 text-right font-medium">Pages / visitor</th>
                        <th className="px-4 py-2 text-right font-medium sm:px-5">Store clicks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {data.bySite.map((s) => (
                        <tr key={s.site} className="cursor-pointer hover:bg-slate-50" onClick={() => setSite(s.site)}>
                          <td className="px-4 py-2.5 sm:px-5">
                            <span className="flex items-center gap-2 font-medium text-slate-800">
                              <span className="size-2.5 rounded-sm" style={{ background: colors[s.site] }} />
                              {s.name}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right">{formatNumber(s.visitors)}</td>
                          <td className="px-3 py-2.5 text-right">{formatNumber(s.pageviews)}</td>
                          <td className="px-3 py-2.5 text-right">{s.visitors ? formatDecimal(s.pageviews / s.visitors) : "—"}</td>
                          <td className="px-4 py-2.5 text-right sm:px-5">{formatNumber(s.storeClicks)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {/* Not tied to a site, so only on the "All sites" view */}
            {site === "all" && <PackagesCard from={from} to={to} />}

            <div className="grid gap-5 md:grid-cols-2">
              <TabbedList
                title="Pages"
                tabs={[
                  {
                    key: "pages",
                    label: "Top pages",
                    valueLabel: "Views",
                    rows: data.pages.map((p) => ({
                      key: `${p.site}${p.path}`,
                      label: site === "all" ? `${siteName(p.site)} ${p.path}` : p.path,
                      dot: site === "all" ? colors[p.site] : null,
                      value: p.pageviews,
                    })),
                  },
                ]}
              />
              <TabbedList
                title="Where visitors come from"
                tabs={[
                  { key: "sources", label: "Sources", rows: data.sources.map((s) => ({ key: s.key, label: s.key, value: s.visitors })) },
                  { key: "countries", label: "Countries", rows: countryRows(data.countries) },
                ]}
              />
              <TabbedList
                title="Devices"
                tabs={[
                  { key: "devices", label: "Type", rows: deviceRows(data.devices) },
                  { key: "browsers", label: "Browser", rows: data.browsers.map((b) => ({ key: b.key, label: b.key, value: b.visitors })) },
                  { key: "os", label: "System", rows: data.os.map((o) => ({ key: o.key, label: o.key, value: o.visitors })) },
                ]}
              />
              <Card title="App store clicks" description="Clicks on App Store and Google Play links">
                {Object.keys(storeBySite).length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-400">No clicks in this period</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead className="text-left text-xs text-slate-500">
                      <tr>
                        <th className="py-1.5 font-medium">Site</th>
                        <th className="py-1.5 text-right font-medium"> App Store</th>
                        <th className="py-1.5 text-right font-medium">▶ Google Play</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {Object.entries(storeBySite).map(([id, c]) => (
                        <tr key={id}>
                          <td className="py-2">
                            <span className="flex items-center gap-2 text-slate-700">
                              <span className="size-2 rounded-sm" style={{ background: colors[id] }} />
                              {siteName(id)}
                            </span>
                          </td>
                          <td className="py-2 text-right">{formatNumber(c.app_store_click)}</td>
                          <td className="py-2 text-right">{formatNumber(c.play_store_click)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {customEvents.length > 0 && (
                  <div className="mt-4">
                    <div className="mb-1 text-xs font-medium text-slate-500">Other events</div>
                    <Ranked valueLabel="Count" rows={customEvents.map((e) => ({ key: `${e.site}${e.name}`, label: `${e.name}`, dot: colors[e.site], title: siteName(e.site), value: e.count }))} />
                  </div>
                )}
              </Card>
            </div>

            <TrackingHelp />
          </div>
        )}
      </main>
    </div>
  );
}

function TrackingHelp() {
  const snippet = `<Script src="https://admin.qupda.com/t.js" strategy="afterInteractive" />`;
  const [copied, setCopied] = useState(false);
  return (
    <details className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-700 sm:px-5">How to add tracking to a site</summary>
      <div className="space-y-3 border-t border-slate-100 px-4 py-4 text-sm text-slate-600 sm:px-5">
        <p>
          In the site&apos;s <code className="rounded bg-slate-100 px-1">app/layout.jsx</code>, add this inside <code className="rounded bg-slate-100 px-1">&lt;body&gt;</code> (with{" "}
          <code className="rounded bg-slate-100 px-1">import Script from &quot;next/script&quot;</code>):
        </p>
        <div className="flex items-start gap-2">
          <pre className="flex-1 overflow-x-auto rounded-md bg-slate-900 px-3 py-2 font-mono text-xs text-slate-100">{snippet}</pre>
          <Button
            variant="secondary"
            onClick={() => navigator.clipboard.writeText(snippet).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
          >
            {copied ? "Copied" : "Copy"}
          </Button>
        </div>
        <p>
          Page views (also Next.js navigation), live visitors and App Store / Google Play link clicks are counted automatically. For your own events, call{" "}
          <code className="rounded bg-slate-100 px-1">window.qupTrack(&quot;signup&quot;)</code>. No cookies are used, so no cookie banner is needed.
        </p>
      </div>
    </details>
  );
}
