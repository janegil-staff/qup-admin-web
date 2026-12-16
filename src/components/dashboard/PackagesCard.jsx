// src/components/dashboard/PackagesCard.jsx
"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { formatChange, formatNumber, timeAgo } from "@/lib/format";
import { Button, Card, cx } from "../ui";

/** Tiny line of daily downloads. */
function Sparkline({ values, className }) {
  const w = 96;
  const h = 24;
  if (values.length < 2) return null;
  const max = Math.max(1, ...values);
  const step = w / (values.length - 1);
  const pts = values.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`);
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className={cx("overflow-visible", className)} aria-hidden="true">
      <polygon points={`0,${h} ${pts.join(" ")} ${w},${h}`} className="fill-slate-100" />
      <polyline points={pts.join(" ")} fill="none" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" className="stroke-slate-700" />
    </svg>
  );
}

function Change({ value }) {
  const text = formatChange(value);
  if (!text) return <span className="text-slate-300">—</span>;
  return <span className={cx("tabular-nums", value > 0 ? "text-emerald-700" : value < 0 ? "text-red-700" : "text-slate-500")}>{text}</span>;
}

const BADGE = { npm: "bg-red-50 text-red-700 ring-red-200", crates: "bg-amber-50 text-amber-800 ring-amber-200" };

/** Downloads of the npm packages and Rust crates in the dashboard's period. */
export function PackagesCard({ from, to }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [syncing, setSyncing] = useState(false);

  const load = useCallback(async () => {
    try {
      setData(await api(`/api/packages/stats?${new URLSearchParams({ from, to })}`));
      setError("");
    } catch (err) {
      setError(err.message);
    }
  }, [from, to]);

  useEffect(() => {
    load();
  }, [load]);

  async function syncNow() {
    setSyncing(true);
    setError("");
    try {
      const res = await api("/api/packages/sync", { method: "POST", body: {} });
      if (!res.ok) setError(`Some packages couldn't be updated: ${res.results.filter((r) => !r.ok).map((r) => r.id).join(", ")}`);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSyncing(false);
    }
  }

  const days = data?.period.days ?? 0;

  return (
    <Card
      title="Packages"
      description="Downloads from npm and crates.io in the period"
      bodyClassName="px-0 sm:px-0 pb-2"
      actions={
        <div className="flex items-center gap-3">
          {data?.syncedAt && <span className="text-xs text-slate-400">Updated {timeAgo(data.syncedAt)}</span>}
          <Button variant="secondary" onClick={syncNow} loading={syncing} className="px-3 py-1.5 text-xs sm:py-1.5">
            Update now
          </Button>
        </div>
      }
    >
      {error && <p className="mx-4 mb-2 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800 ring-1 ring-red-200 sm:mx-5">{error}</p>}

      {!data ? (
        !error && <div className="mx-4 h-40 animate-pulse rounded-md bg-slate-100 sm:mx-5" />
      ) : (
        <>
          <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 px-4 pb-3 sm:px-5">
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{formatNumber(data.totals.downloads)}</span>
              <span className="text-xs text-slate-500">downloads</span>
              <span className="text-xs font-medium">
                <Change value={data.totals.change} />
              </span>
            </div>
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-700 tabular-nums">{formatNumber(data.totals.allTime)}</span> all time
            </div>
            {days >= 2 && <Sparkline values={data.series.map((d) => d.downloads)} className="ml-auto hidden sm:block" />}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr className="border-y border-slate-100">
                  <th className="px-4 py-2 font-medium sm:px-5">Package</th>
                  {days >= 2 && <th className="hidden px-3 py-2 font-medium md:table-cell">Per day</th>}
                  <th className="px-3 py-2 text-right font-medium">Downloads</th>
                  <th className="hidden px-3 py-2 text-right font-medium sm:table-cell">Change</th>
                  <th className="px-4 py-2 text-right font-medium whitespace-nowrap sm:px-5">All time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {data.packages.map((p) => (
                  <tr key={p.id} className="align-middle">
                    <td className="px-4 py-2.5 sm:px-5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <a href={p.url} target="_blank" rel="noreferrer" className="font-medium text-slate-800 hover:underline" title={p.description ?? undefined}>
                          {p.name}
                        </a>
                        <span className={cx("rounded px-1.5 py-0.5 text-[10px] font-medium ring-1", BADGE[p.registry])}>{p.registryName}</span>
                        {p.version && <span className="font-mono text-[11px] text-slate-400">{p.version}</span>}
                        {p.repository && (
                          <a href={p.repository} target="_blank" rel="noreferrer" className="hidden text-[11px] text-slate-400 hover:text-slate-700 sm:inline">
                            repo ↗
                          </a>
                        )}
                        {p.error && (
                          <span className="text-[11px] text-red-700" title={p.error}>
                            ⚠ <span className="hidden sm:inline">last update </span>failed
                          </span>
                        )}
                      </div>
                    </td>
                    {days >= 2 && (
                      <td className="hidden px-3 py-2.5 md:table-cell">
                        <Sparkline values={p.series} />
                      </td>
                    )}
                    <td className="px-3 py-2.5 text-right font-medium text-slate-900">{formatNumber(p.downloads)}</td>
                    <td className="hidden px-3 py-2.5 text-right text-xs sm:table-cell">
                      <Change value={p.change} />
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-600 sm:px-5">{formatNumber(p.allTime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="px-4 pt-3 text-xs text-slate-400 sm:px-5">
            Registries count by UTC day and are about a day behind, so today is usually still 0. npm counts include CI runs, mirrors and bots — read them as a trend, not as users.
          </p>
        </>
      )}
    </Card>
  );
}
