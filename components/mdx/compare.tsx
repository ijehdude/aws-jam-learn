interface CompareRow {
  label: string;
  values: string[];
}

/**
 * Side-by-side service comparison. `chooseWhen` is required by the type, not
 * optional documentation — a comparison table that does not end in a decision
 * is a summary, and the PRD is explicit that summaries are not the job (§F2).
 */
export function Compare({
  columns,
  rows,
  chooseWhen,
}: {
  columns: string[];
  rows: CompareRow[];
  chooseWhen: string[];
}) {
  return (
    <div
      tabIndex={0}
      role="group"
      aria-label={`Comparison: ${columns.join(' versus ')}`}
      className="my-7 cf-scroll-x rounded-[8px] border border-[var(--border)]"
    >
      <table className="w-full min-w-[34rem] border-collapse text-sm">
        <thead>
          <tr className="bg-[var(--surface-2)]">
            <th scope="col" className="w-[26%] px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              &nbsp;
            </th>
            {columns.map((col) => (
              <th key={col} scope="col" className="px-4 py-2.5 text-left text-[0.8rem] font-semibold">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-t border-[var(--border)]">
              <th scope="row" className="px-4 py-2.5 text-left align-top text-[0.8rem] font-medium text-[var(--text-muted)]">
                {row.label}
              </th>
              {row.values.map((value, i) => (
                <td key={`${row.label}-${i}`} className="px-4 py-2.5 align-top leading-relaxed">
                  {value}
                </td>
              ))}
            </tr>
          ))}
          <tr className="border-t-2 border-[var(--accent)] bg-[var(--accent-soft)]">
            <th scope="row" className="px-4 py-3 text-left align-top text-[0.8rem] font-semibold text-[var(--accent)]">
              Choose this when
            </th>
            {chooseWhen.map((text, i) => (
              <td key={`choose-${i}`} className="px-4 py-3 align-top text-[0.82rem] leading-relaxed">
                {text}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}
