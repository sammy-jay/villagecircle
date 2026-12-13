import { NextResponse } from "next/server";
import { adminActor } from "@/lib/admin-ctx";
import { buildInsights, insightsCsvRows } from "@/lib/admin-insights";
import { buildReport, reportCsv } from "@/lib/admin-reports";
import { audit } from "@/lib/audit";
import { toRange } from "@/lib/domain/reports";

/** A4 "Export report": counts only, never names. Program lead and read-only roles; every export is logged. */
export async function GET(req: Request) {
  const a = await adminActor("reports.export");
  if (!a.ok) return NextResponse.json({ error: a.error }, { status: 403 });
  const p = new URL(req.url).searchParams;
  const range = toRange(p.get("range"));
  const [ins, rep] = await Promise.all([buildInsights(range), buildReport(range, p.get("cohort") ?? "")]);
  await audit(a.actor.id, "report.export", "Report", undefined, null, { range, cohort: rep.cohort || "all" });
  const q = (s: string | number) => `"${String(s).replace(/"/g, '""')}"`;
  const insights = insightsCsvRows(ins).map((r) => r.map(q).join(",")).join("\n");
  // reportCsv starts with its own header row; the insights rows slot in under it.
  const [head, ...rest] = reportCsv(rep).split("\n");
  const body = [head, insights, ...rest].join("\n");
  return new NextResponse(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="village-circle-report-${new Date().toISOString().slice(0, 10)}.csv"` } });
}
