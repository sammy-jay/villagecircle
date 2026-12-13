"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/*
 * A4 Reports charts. Plain SVG and HTML, sized to the card in pixels so text never scales.
 * Rules (dataviz method): thin marks, 4px rounded data-ends, 2px surface gaps, hairline grid, one axis,
 * a legend for two or more series, selective direct labels, a hover/focus tooltip, and a table view for every chart.
 * Colours come from the .vc-viz variables in globals.css; text always uses the text tokens.
 */

const fmt = (n: number) => (Math.abs(n) >= 10_000 ? new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(n) : n.toLocaleString("en-US"));

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e!.contentRect.width)));
    ro.observe(el); setW(Math.floor(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** Clean axis ticks: 0 and steps of 1, 2 or 5 × 10ⁿ, about four of them. */
export function niceTicks(max: number, n = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = max / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((s) => s * mag).find((s) => raw <= s)!);
  const top = Math.ceil(max / step) * step;
  return Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
}

/** Header row inside a chart card: title, one line under it, and the chart/table switch. */
function Head({ title, sub, table, setTable, right }: { title: string; sub?: string; table: boolean; setTable: (v: boolean) => void; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-display text-[20px] font-extrabold leading-[1.15] tracking-[-.01em] lg:text-[21px]">{title}</h2>
        {sub && <p className="mt-1 text-[13.5px] leading-snug text-stone">{sub}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <button type="button" onClick={() => setTable(!table)} aria-pressed={table} className="rounded-full border border-line px-3 py-1.5 text-[12.5px] font-bold text-bark hover:bg-sand">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>
    </div>
  );
}

function DataTable({ head, rows, caption }: { head: string[]; rows: (string | number)[][]; caption: string }) {
  return (
    <table className="w-full text-left text-[14px]">
      <caption className="sr-only">{caption}</caption>
      <thead><tr className="border-b border-line">{head.map((h, i) => <th key={h} scope="col" className={cn("py-2 text-[12px] font-extrabold uppercase tracking-[.06em] text-bark", i > 0 && "text-right")}>{h}</th>)}</tr></thead>
      <tbody className="divide-y divide-line">{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className={cn("py-2", j > 0 && "text-right tabular-nums font-semibold")}>{typeof c === "number" ? fmt(c) : c}</td>)}</tr>)}</tbody>
    </table>
  );
}

function Tip({ x, y, children, flip }: { x: number; y: number; children: ReactNode; flip?: boolean }) {
  return (
    <div role="presentation" className="pointer-events-none absolute z-20 min-w-[132px] rounded-[12px] border border-line bg-card px-3 py-2 text-[13px] shadow-lg"
      style={{ left: x, top: y, transform: `translate(${flip ? "calc(-100% - 12px)" : "12px"}, -50%)` }}>
      {children}
    </div>
  );
}

/* ───────── Appointment outcomes: one whole split into parts (tall segmented bar) ───────── */

export interface Part { key: string; label: string; n: number; color: string; ink: string }

export function OutcomeBar({ title, sub, parts, total, totalLabel, footer }: { title: string; sub: string; parts: Part[]; total: number; totalLabel: string; footer?: ReactNode }) {
  const [table, setTable] = useState(false);
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<{ i: number; x: number } | null>(null);
  const shown = parts.filter((p) => p.n > 0);
  const share = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const usable = Math.max(0, w - 2 * Math.max(0, shown.length - 1));
  return (
    <div className="vc-viz">
      <Head title={title} sub={sub} table={table} setTable={setTable} />
      <p className="flex items-baseline gap-2"><span className="font-display text-[40px] font-extrabold leading-none">{fmt(total)}</span><span className="text-[14px] font-semibold text-bark">{totalLabel}</span></p>
      {table ? (
        <div className="mt-4"><DataTable caption={title} head={["Outcome", "Calls", "Share"]} rows={parts.map((p) => [p.label, p.n, `${share(p.n)}%`])} /></div>
      ) : total === 0 ? (
        <p className="mt-4 rounded-[14px] bg-sand px-4 py-3 text-[14px] text-bark">No booked calls reached an outcome in this period.</p>
      ) : (
        <>
          <div ref={ref} className="relative mt-4 flex h-[28px] gap-[2px]" role="img" aria-label={parts.map((p) => `${p.label}: ${p.n} (${share(p.n)}%)`).join(", ")} onPointerLeave={() => setHover(null)}>
            {shown.map((p, i) => {
              const px = (p.n / total) * usable;
              const text = `${share(p.n)}%`;
              const fits = px >= text.length * 8.5 + 16;
              return (
                <div key={p.key} tabIndex={0} aria-label={`${p.label}: ${p.n} calls, ${share(p.n)}%`}
                  onPointerMove={(e) => setHover({ i, x: e.clientX - e.currentTarget.parentElement!.getBoundingClientRect().left })}
                  onFocus={(e) => setHover({ i, x: e.currentTarget.offsetLeft + e.currentTarget.offsetWidth / 2 })} onBlur={() => setHover(null)}
                  className="flex h-full min-w-[3px] items-center rounded-[4px] px-2 text-[13px] font-bold outline-none transition-[filter] hover:brightness-110 focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
                  style={{ width: `${(p.n / total) * 100}%`, background: p.color, color: p.ink }}>
                  {fits ? text : null}
                </div>
              );
            })}
            {hover && shown[hover.i] && (
              <Tip x={hover.x} y={-26} flip={hover.x > w * 0.6}>
                <b className="block text-[15px]">{fmt(shown[hover.i]!.n)} <span className="font-semibold text-bark">· {share(shown[hover.i]!.n)}%</span></b>
                <span className="text-bark">{shown[hover.i]!.label}</span>
              </Tip>
            )}
          </div>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {parts.map((p) => (
              <li key={p.key} className="flex items-center gap-2.5 text-[14px]">
                <span className="h-3 w-3 shrink-0 rounded-[3px]" style={{ background: p.color }} aria-hidden="true" />
                <span className="text-bark">{p.label}</span><b className="ml-auto tabular-nums sm:ml-0">{fmt(p.n)}</b>
              </li>
            ))}
          </ul>
        </>
      )}
      {footer}
    </div>
  );
}

/* ───────── Active mentors by month: one series of columns ───────── */

export interface Col { label: string; long: string; n: number; note?: string }

export function ColumnChart({ title, sub, cols, unit, color = "var(--viz-1)", aside }: { title: string; sub: string; cols: Col[]; unit: [string, string]; color?: string; aside?: ReactNode }) {
  const [table, setTable] = useState(false);
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 200, top = 22, bottom = 26, left = 34;
  const ticks = niceTicks(Math.max(...cols.map((c) => c.n), 1));
  const max = ticks.at(-1)!;
  const plotW = Math.max(0, w - left - 4), plotH = H - top - bottom;
  const band = cols.length ? plotW / cols.length : 0;
  const bw = Math.min(24, band * 0.55);
  const y = (n: number) => top + plotH - (n / max) * plotH;
  const name = (n: number) => `${fmt(n)} ${n === 1 ? unit[0] : unit[1]}`;
  return (
    <div className="vc-viz">
      <Head title={title} sub={sub} table={table} setTable={setTable} />
      <div className="flex flex-col gap-4">
        <div className="min-w-0">
          {table ? <DataTable caption={title} head={["Month", "Active mentors"]} rows={cols.map((c) => [c.long, c.n])} /> : (
            <div ref={ref} className="relative" style={{ height: H }} onPointerLeave={() => setHover(null)}>
              {w > 0 && (
                <svg width={w} height={H} role="img" aria-label={`${title}: ${cols.map((c) => `${c.long} ${c.n}`).join(", ")}`}>
                  {ticks.map((t) => (
                    <g key={t}>
                      <line x1={left} x2={w} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--viz-axis)" : "var(--viz-grid)"} strokeWidth={1} shapeRendering="crispEdges" />
                      <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone text-[11.5px] tabular-nums">{fmt(t)}</text>
                    </g>
                  ))}
                  {cols.map((c, i) => {
                    const cx = left + band * i + band / 2, x = cx - bw / 2, h = Math.max(0, (c.n / max) * plotH), base = top + plotH;
                    const r = Math.min(4, bw / 2, h);
                    const d = h <= 0 ? "" : `M${x},${base} V${base - h + r} Q${x},${base - h} ${x + r},${base - h} H${x + bw - r} Q${x + bw},${base - h} ${x + bw},${base - h + r} V${base} Z`;
                    const last = i === cols.length - 1;
                    return (
                      <g key={c.long} tabIndex={0} role="img" aria-label={`${c.long}: ${name(c.n)}${c.note ? `, ${c.note}` : ""}`} className="outline-none"
                        onPointerMove={() => setHover(i)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}>
                        <rect x={cx - band / 2} y={top} width={band} height={plotH} fill="transparent" />
                        {d && <path d={d} fill={color} opacity={hover === null || hover === i ? 1 : 0.55} />}
                        {(last || hover === i) && <text x={cx} y={base - h - 7} textAnchor="middle" className="fill-ink text-[12.5px] font-bold tabular-nums">{fmt(c.n)}</text>}
                        <text x={cx} y={H - 8} textAnchor="middle" className={cn("text-[12px]", hover === i ? "fill-ink font-bold" : "fill-stone")}>{c.label}</text>
                      </g>
                    );
                  })}
                </svg>
              )}
              {hover !== null && cols[hover] && (
                <Tip x={left + band * hover + band / 2} y={y(cols[hover]!.n) - 6} flip={hover > cols.length / 2}>
                  <b className="block text-[15px]">{name(cols[hover]!.n)}</b>
                  <span className="text-bark">{cols[hover]!.long}{cols[hover]!.note ? ` · ${cols[hover]!.note}` : ""}</span>
                </Tip>
              )}
            </div>
          )}
        </div>
        {aside}
      </div>
    </div>
  );
}

/* ───────── Platform growth: two series, one axis ───────── */

export interface Series { key: string; label: string; color: string; values: number[] }

export function LineChart({ title, sub, labels, longLabels, series }: { title: string; sub: string; labels: string[]; longLabels: string[]; series: Series[] }) {
  const [table, setTable] = useState(false);
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 220, top = 14, bottom = 26, left = 40, right = 48;
  const ticks = niceTicks(Math.max(...series.flatMap((s) => s.values), 1));
  const max = ticks.at(-1)!;
  const plotW = Math.max(0, w - left - right), plotH = H - top - bottom;
  const n = labels.length;
  const x = (i: number) => left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => top + plotH - (v / max) * plotH;
  const ends = series.map((s) => y(s.values.at(-1) ?? 0));
  const collide = ends.length === 2 && Math.abs(ends[0]! - ends[1]!) < 16;
  const pick = useCallback((clientX: number, el: HTMLElement) => {
    const px = clientX - el.getBoundingClientRect().left;
    let best = 0; for (let i = 1; i < n; i++) if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i;
    setHover(best);
  }, [n, w]); // eslint-disable-line react-hooks/exhaustive-deps
  const key = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setHover((h) => Math.min(n - 1, (h ?? -1) + 1)); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setHover((h) => Math.max(0, (h ?? n) - 1)); }
  };
  return (
    <div className="vc-viz">
      <Head title={title} sub={sub} table={table} setTable={setTable} />
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1.5 text-[13.5px]" aria-label="Legend">
        {series.map((s) => <li key={s.key} className="flex items-center gap-2 text-bark"><span className="h-[3px] w-4 rounded-full" style={{ background: s.color }} aria-hidden="true" />{s.label}</li>)}
      </ul>
      {table ? <DataTable caption={title} head={["Month", ...series.map((s) => s.label)]} rows={longLabels.map((l, i) => [l, ...series.map((s) => s.values[i] ?? 0)])} /> : (
        <div ref={ref} className="relative outline-none focus-visible:ring-2 focus-visible:ring-ink" style={{ height: H }} tabIndex={0}
          aria-label={`${title}. Use the left and right arrow keys to read each month.`}
          onPointerMove={(e) => pick(e.clientX, e.currentTarget)} onPointerLeave={() => setHover(null)} onKeyDown={key} onBlur={() => setHover(null)}>
          {w > 0 && (
            <svg width={w} height={H} aria-hidden="true">
              {ticks.map((t) => (
                <g key={t}>
                  <line x1={left} x2={w - right + 8} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--viz-axis)" : "var(--viz-grid)"} strokeWidth={1} shapeRendering="crispEdges" />
                  <text x={left - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-stone text-[11.5px] tabular-nums">{fmt(t)}</text>
                </g>
              ))}
              {labels.map((l, i) => (n <= 7 || i % Math.ceil(n / 7) === (n - 1) % Math.ceil(n / 7)) && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className={cn("text-[12px]", hover === i ? "fill-ink font-bold" : "fill-stone")}>{l}</text>)}
              {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={top} y2={top + plotH} stroke="var(--viz-axis)" strokeWidth={1} shapeRendering="crispEdges" />}
              {series.map((s) => (
                <g key={s.key}>
                  <polyline points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                  {[hover ?? n - 1].map((i) => <circle key={i} cx={x(i)} cy={y(s.values[i] ?? 0)} r={4} fill={s.color} stroke="rgb(var(--card))" strokeWidth={2} />)}
                </g>
              ))}
              {!collide && hover === null && series.map((s, k) => <text key={s.key} x={x(n - 1) + 9} y={ends[k]} dy="0.32em" className="fill-ink text-[12.5px] font-bold tabular-nums">{fmt(s.values.at(-1) ?? 0)}</text>)}
            </svg>
          )}
          {hover !== null && (
            <Tip x={x(hover)} y={top + plotH / 2} flip={hover > n / 2}>
              <span className="mb-1 block font-semibold text-bark">{longLabels[hover]}</span>
              {series.map((s) => (
                <span key={s.key} className="flex items-center gap-2"><span className="h-[3px] w-3 rounded-full" style={{ background: s.color }} aria-hidden="true" /><b className="tabular-nums">{fmt(s.values[hover] ?? 0)}</b><span className="text-bark">{s.label}</span></span>
              ))}
            </Tip>
          )}
        </div>
      )}
    </div>
  );
}
