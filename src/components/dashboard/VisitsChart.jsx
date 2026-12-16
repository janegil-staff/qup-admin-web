// src/components/dashboard/VisitsChart.jsx
"use client";

import { useEffect, useRef, useState } from "react";
import { formatCompact, formatDay, formatNumber } from "@/lib/format";
import { cx } from "../ui";

const H = 260;
const PAD = { top: 12, right: 8, bottom: 26, left: 40 };
const GAP = 2; // surface gap between stacked segments

/** Round, readable y-axis steps: 1, 2, 5 × 10ⁿ. */
function niceTicks(max, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

/** A bar whose top corners are rounded (radius clamped to the bar). */
function topRounded(x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, w / 2, h));
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/**
 * Daily (or hourly) visitors or page views, stacked by site.
 * series: [{ bucket, visitors, pageviews, bySite: { [site]: { visitors, pageviews } } }]
 * sites:  [{ id, name, color }] in stacking order (first at the bottom)
 */
export function VisitsChart({ series, sites, metric, granularity }) {
  const wrap = useRef(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const label = (b) => (granularity === "hour" ? `${b}:00` : formatDay(b));
  const longLabel = (b) => (granularity === "hour" ? `${b}:00–${String((Number(b) + 1) % 24).padStart(2, "0")}:00` : formatDay(b, { weekday: "short", day: "numeric", month: "short", year: "numeric" }));

  if (asTable) {
    return (
      <div>
        <div className="mb-2 text-right">
          <button type="button" onClick={() => setAsTable(false)} className="text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900">
            Show as chart
          </button>
        </div>
        <div className="max-h-80 overflow-auto rounded-lg ring-1 ring-slate-200">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-500">
              <tr>
                <th className="px-3 py-2 font-medium">{granularity === "hour" ? "Hour" : "Day"}</th>
                {sites.map((s) => <th key={s.id} className="px-3 py-2 text-right font-medium">{s.name}</th>)}
                {sites.length > 1 && <th className="px-3 py-2 text-right font-medium">Total</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {series.map((row) => (
                <tr key={row.bucket}>
                  <td className="px-3 py-1.5 text-slate-600">{longLabel(row.bucket)}</td>
                  {sites.map((s) => <td key={s.id} className="px-3 py-1.5 text-right">{formatNumber(row.bySite[s.id]?.[metric])}</td>)}
                  {sites.length > 1 && <td className="px-3 py-1.5 text-right font-medium">{formatNumber(row[metric])}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  const ticks = niceTicks(Math.max(...series.map((r) => r[metric]), 0));
  const top = ticks.at(-1);
  const innerW = width - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const slot = innerW / Math.max(series.length, 1);
  const barW = Math.max(2, Math.min(40, slot * 0.7));
  const y = (v) => PAD.top + innerH - (v / top) * innerH;
  const every = Math.ceil(series.length / Math.max(1, Math.floor(innerW / 64))); // x labels that fit
  const hovered = hover !== null ? series[hover] : null;

  return (
    <div>
      <div ref={wrap} className="relative w-full min-w-0 overflow-hidden" onMouseLeave={() => setHover(null)}>
        {width > 0 && <svg width={width} height={H} role="img" aria-label={`${metric === "visitors" ? "Visitors" : "Page views"} per ${granularity}, by site`} className="block">
          {/* recessive grid and y axis */}
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="#e2e8f0" strokeWidth="1" />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-slate-400 text-[11px] tabular-nums">
                {formatCompact(t)}
              </text>
            </g>
          ))}
          {series.map((row, i) => {
            const x = PAD.left + i * slot + (slot - barW) / 2;
            let base = 0;
            const parts = sites.map((s) => ({ site: s, v: row.bySite[s.id]?.[metric] ?? 0 })).filter((p) => p.v > 0);
            return (
              <g key={row.bucket} opacity={hover === null || hover === i ? 1 : 0.45}>
                {parts.map((p, j) => {
                  const y0 = y(base);
                  base += p.v;
                  const y1 = y(base);
                  const isTop = j === parts.length - 1;
                  const h = Math.max(0, y0 - y1 - (isTop ? 0 : GAP)); // gap above every segment but the last
                  const yy = isTop ? y1 : y1 + GAP;
                  return isTop ? (
                    <path key={p.site.id} d={topRounded(x, yy, barW, h, 4)} fill={p.site.color} />
                  ) : (
                    <rect key={p.site.id} x={x} y={yy} width={barW} height={h} fill={p.site.color} />
                  );
                })}
                {i % every === 0 && (
                  <text x={PAD.left + i * slot + slot / 2} y={H - 8} textAnchor="middle" className="fill-slate-500 text-[11px]">
                    {label(row.bucket)}
                  </text>
                )}
                {/* hover target: the whole column */}
                <rect x={PAD.left + i * slot} y={PAD.top} width={slot} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={-1} />
              </g>
            );
          })}
          <line x1={PAD.left} x2={width - PAD.right} y1={y(0)} y2={y(0)} stroke="#cbd5e1" strokeWidth="1" />
        </svg>}
        {width === 0 && <div style={{ height: H }} />}

        {hovered && (
          <div
            className="pointer-events-none absolute top-2 z-10 min-w-44 rounded-lg bg-white px-3 py-2 text-xs shadow-lg ring-1 ring-slate-200"
            style={{ left: Math.min(Math.max(PAD.left + hover * slot + slot / 2 - 88, 0), width - 184) }}
          >
            <div className="mb-1 font-medium text-slate-900">{longLabel(hovered.bucket)}</div>
            {[...sites].reverse().map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-4 py-0.5">
                <span className="flex items-center gap-1.5 text-slate-600">
                  <span className="size-2 rounded-sm" style={{ background: s.color }} />
                  {s.name}
                </span>
                <span className="tabular-nums text-slate-900">{formatNumber(hovered.bySite[s.id]?.[metric])}</span>
              </div>
            ))}
            {sites.length > 1 && (
              <div className="mt-1 flex justify-between border-t border-slate-100 pt-1 font-medium text-slate-900">
                <span>Total</span>
                <span className="tabular-nums">{formatNumber(hovered[metric])}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        {sites.length > 1 ? (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600" aria-label="Sites">
            {sites.map((s) => (
              <li key={s.id} className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
        ) : (
          <span />
        )}
        <button type="button" onClick={() => setAsTable(true)} className={cx("text-xs font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900")}>
          Show as table
        </button>
      </div>
    </div>
  );
}
