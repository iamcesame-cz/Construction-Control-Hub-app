import { cn } from "@/lib/utils";

// Columns -> one cell value, honouring a column's own render function.
function cell(column, row) {
  return column.render ? column.render(row) : row[column.key];
}

// Records show as stacked cards on phones and as a table from tablet width up.
export default function DataTable({ columns, rows, empty, onOpen }) {
  if (!rows?.length || !columns?.length) return empty || null;
  const [lead, ...rest] = columns;

  return (
    <>
      <div className="space-y-2.5 sm:hidden">
        {rows.map((row, i) => (
          <div
            key={row.id || i}
            onClick={onOpen ? () => onOpen(row) : undefined}
            className={cn(
              "rounded-xl border border-slate-200 bg-white p-3.5 shadow-sm",
              onOpen && "cursor-pointer active:bg-slate-50",
            )}
          >
            <div className="text-[13px] font-semibold leading-snug text-slate-900">{cell(lead, row)}</div>
            {rest.length ? (
              <dl className="mt-2.5 space-y-1.5 border-t border-slate-100 pt-2.5">
                {rest.map((c) => (
                  <div key={c.key} className="flex items-baseline justify-between gap-3">
                    <dt className="shrink-0 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">
                      {c.label}
                    </dt>
                    <dd className="min-w-0 max-w-[62%] break-words text-right text-[12px] leading-relaxed text-slate-700">
                      {cell(c, row)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ))}
      </div>

      <div className="-mx-1 hidden overflow-x-auto px-1 sm:block">
        <table className="w-full min-w-[620px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              {columns.map((c) => (
                <th
                  key={c.key}
                  className={cn(
                    "whitespace-nowrap px-3 py-2.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400",
                    c.align === "right" && "text-right",
                  )}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={row.id || i}
                onClick={onOpen ? () => onOpen(row) : undefined}
                className={cn(
                  "border-b border-slate-100 transition-colors last:border-0",
                  onOpen && "cursor-pointer hover:bg-slate-50",
                )}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={cn(
                      "px-3 py-3 align-middle text-slate-700",
                      c.align === "right" && "text-right",
                      c.className,
                    )}
                  >
                    {cell(c, row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}