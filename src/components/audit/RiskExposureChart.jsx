import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

const BANDS = [
  { key: "high", label: "High", range: "score 15-25", bar: "bg-rose-500" },
  { key: "medium", label: "Medium", range: "score 8-14", bar: "bg-amber-500" },
  { key: "low", label: "Low", range: "score 1-7", bar: "bg-emerald-500" },
];

const scoreOf = (r) => Number(r.score) || (Number(r.likelihood) || 0) * (Number(r.impact) || 0);

const inBand = (riskScore, key) =>
  key === "high" ? riskScore >= 15 : key === "medium" ? riskScore >= 8 : riskScore < 8;

export default function RiskExposureChart({ risks = [] }) {
  const total = risks.length;

  return (
    <div>
      <ul className="space-y-4">
        {BANDS.map((band) => {
          const count = risks.filter((r) => inBand(scoreOf(r), band.key)).length;
          const pct = total ? (count / total) * 100 : 0;
          return (
            <li key={band.key}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-[12px] font-semibold text-slate-700">
                  {band.label}
                  <span className="ml-1.5 text-[10px] font-normal text-slate-400">{band.range}</span>
                </span>
                <span className="num text-[12px] font-semibold text-slate-800">
                  {count}
                  <span className="font-normal text-slate-400"> of {total}</span>
                </span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div className={`h-full rounded-full ${band.bar}`} style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
      <Link to="/audit/risks" className="mt-4 inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue">
        Risk register <ArrowUpRight className="h-3 w-3" />
      </Link>
    </div>
  );
}