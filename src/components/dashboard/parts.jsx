// src/components/dashboard/parts.jsx
"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { countryName, flag, formatChange, formatNumber } from "@/lib/format";
import { Card, cx } from "../ui";

/** Headline number with the change against the previous period of the same length. */
export function Stat({ label, value, change, hint }) {
  const text = formatChange(change);
  return (
    <div className="rounded-xl bg-white px-4 py-4 shadow-sm ring-1 ring-slate-200 sm:px-5">
      <div className="text-xs font-medium text-slate-500">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums sm:text-3xl">{value}</span>
        {text && (
          <span className={cx("text-xs font-medium tabular-nums", change > 0 ? "text-emerald-700" : change < 0 ? "text-red-700" : "text-slate-500")}>
            {change > 0 ? "▲" : change < 0 ? "▼" : ""} {text}
          </span>
        )}
      </div>
      {hint && <div className="mt-0.5 text-xs text-slate-400">{hint}</div>}
    </div>
  );
}

/** A ranked list with a light bar behind each row showing its share of the top value. */
export function Ranked({ rows, empty = "Nothing yet", valueLabel = "Visitors" }) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <div>
      <div className="mb-1 flex justify-between px-2 text-[11px] font-medium tracking-wide text-slate-400 uppercase">
        <span />
        <span>{valueLabel}</span>
      </div>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.key} className="relative overflow-hidden rounded-md">
            <div className="absolute inset-y-0 left-0 rounded-md bg-slate-100" style={{ width: `${(r.value / max) * 100}%` }} aria-hidden="true" />
            <div className="relative flex items-center justify-between gap-3 px-2 py-1.5 text-sm">
              <span className="flex min-w-0 items-center gap-2 text-slate-700">
                {r.dot && <span className="size-2 shrink-0 rounded-sm" style={{ background: r.dot }} />}
                <span className="truncate" title={r.title ?? r.label}>{r.label}</span>
              </span>
              <span className="shrink-0 font-medium text-slate-900 tabular-nums">{formatNumber(r.value)}</span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Card with tabs: each tab is { key, label, rows, valueLabel }. */
export function TabbedList({ title, tabs }) {
  const [active, setActive] = useState(tabs[0].key);
  const tab = tabs.find((t) => t.key === active) ?? tabs[0];
  return (
    <Card
      title={title}
      actions={
        tabs.length > 1 && (
          <div role="tablist" className="flex gap-1 rounded-md bg-slate-100 p-0.5 text-xs">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active === t.key}
                onClick={() => setActive(t.key)}
                className={cx("rounded px-2 py-1 font-medium", active === t.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}
              >
                {t.label}
              </button>
            ))}
          </div>
        )
      }
    >
      <Ranked rows={tab.rows} valueLabel={tab.valueLabel} />
    </Card>
  );
}

export const countryRows = (countries) =>
  countries.map((c) => ({ key: c.key, label: `${flag(c.key)}  ${countryName(c.key)}`, value: c.visitors }));

const DEVICE = { desktop: "Desktop", mobile: "Mobile", tablet: "Tablet" };
export const deviceRows = (devices) => devices.map((d) => ({ key: d.key, label: DEVICE[d.key] ?? d.key, value: d.visitors }));

/** Who's on the sites right now; refreshes every 15 seconds. */
export function LiveCard({ colors }) {
  const [live, setLive] = useState(null);

  useEffect(() => {
    let stop = false;
    const load = () =>
      api("/api/stats/live")
        .then((d) => !stop && setLive(d))
        .catch(() => {});
    load();
    const t = setInterval(load, 15_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, []);

  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-emerald-500" />
          </span>
          Live now
        </span>
      }
      description="Visitors in the last 5 minutes"
    >
      {!live ? (
        <div className="h-32 animate-pulse rounded-md bg-slate-100" />
      ) : (
        <div>
          <div className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">{formatNumber(live.total)}</div>
          <ul className="mt-3 divide-y divide-slate-100">
            {live.bySite.map((s) => (
              <li key={s.site} className="py-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2 text-slate-700">
                    <span className="size-2 rounded-sm" style={{ background: colors[s.site] }} />
                    {s.name}
                  </span>
                  <span className={cx("font-medium tabular-nums", s.visitors ? "text-slate-900" : "text-slate-300")}>{s.visitors}</span>
                </div>
                {s.pages.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1 pl-4">
                    {s.pages.map((p) => (
                      <span key={p.path} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {p.path} · {p.visitors}
                      </span>
                    ))}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}
