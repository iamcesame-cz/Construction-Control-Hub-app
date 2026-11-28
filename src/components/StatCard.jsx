import { cn } from "@/lib/utils";

export default function StatCard({ label, value, hint, icon: Icon, tone = "slate", className }) {
  const tones = {
    slate: "bg-brand text-white",
    amber: "bg-amber-500 text-white",
    rose: "bg-rose-600 text-white",
    emerald: "bg-emerald-600 text-white",
    sky: "bg-sky-600 text-white",
    white: "bg-white text-slate-900 ring-1 ring-slate-200",
  };
  return (
    <div className={cn("min-w-0 rounded-2xl p-4 shadow-sm sm:p-5", tones[tone], className)}>
      <div className="flex items-start justify-between">
        <p className={cn("text-[11px] font-semibold uppercase tracking-[0.14em]", tone === "white" ? "text-slate-400" : "text-white/70")}>
          {label}
        </p>
        {Icon ? <Icon className={cn("h-4 w-4", tone === "white" ? "text-slate-300" : "text-white/60")} /> : null}
      </div>
      <p className="num mt-3 text-2xl font-bold tracking-tight sm:text-[26px]">{value}</p>
      {hint ? (
        <p className={cn("mt-1 text-xs", tone === "white" ? "text-slate-500" : "text-white/60")}>{hint}</p>
      ) : null}
    </div>
  );
}