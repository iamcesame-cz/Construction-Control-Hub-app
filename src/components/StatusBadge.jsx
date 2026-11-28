import { cn } from "@/lib/utils";

const TONES = {
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-700 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  slate: "bg-slate-100 text-slate-600 ring-slate-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
};

const STATUS_TONE = {
  approved: "green",
  verified: "green",
  completed: "green",
  resolved: "green",
  closed: "green",
  paid: "green",
  received: "green",
  active: "green",
  available: "green",
  mitigated: "green",
  low: "green",
  submitted: "amber",
  pending: "amber",
  in_progress: "amber",
  fieldwork: "blue",
  planning: "blue",
  reporting: "violet",
  sent: "blue",
  monitored: "blue",
  in_use: "blue",
  draft: "slate",
  on_hold: "slate",
  inactive: "slate",
  returned: "amber",
  rejected: "red",
  critical: "red",
  high: "red",
  broken: "red",
  blacklisted: "red",
  overdue: "red",
  cancelled: "slate",
  maintenance: "amber",
  open: "red",
  partially_received: "amber",
  accepted: "slate",
  medium: "amber",
  normal: "slate",
  urgent: "red",
  restricted: "violet",
  confidential: "red",
  internal: "slate",
};

export default function StatusBadge({ value, className }) {
  if (!value) return null;
  const tone = STATUS_TONE[String(value).toLowerCase()] || "slate";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {String(value).replace(/_/g, " ")}
    </span>
  );
}