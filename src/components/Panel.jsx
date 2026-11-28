import { cn } from "@/lib/utils";

export default function Panel({ title, description, action, children, className, bodyClassName }) {
  return (
    <section className={cn("min-w-0 rounded-2xl border border-slate-200/80 bg-white shadow-sm", className)}>
      {title ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="text-[12px] font-bold uppercase tracking-[0.14em] text-slate-500">{title}</h2>
            {description ? <p className="mt-0.5 text-xs text-slate-400">{description}</p> : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={cn("p-4 sm:p-5", bodyClassName)}>{children}</div>
    </section>
  );
}