import {
  createPaginatedRowModel,
  rowPaginationFeature,
  tableFeatures,
  useTable,
} from "@tanstack/react-table";
import { useEffect, useMemo } from "react";
import type { Sheet } from "./csv";

const features = tableFeatures({
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export function Grid({
  sheet,
  label = "CSV preview",
  action,
  kept,
  jump,
  onPageRecord,
}: {
  sheet: Sheet;
  label?: string;
  jump?: { record: number; focus?: boolean };
  onPageRecord?: (record: number) => void;
  kept?: Set<number>;
  action?: (column: string, value?: string) => void;
}) {
  const columns = useMemo(
    () =>
      sheet.headers.map((header, i) => ({
        header,
        id: String(i),
        accessorFn: (row: string[]) => row[i],
      })),
    [sheet.headers],
  );
  const table = useTable({
    features,
    data: sheet.rows,
    columns,
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
  });
  useEffect(() => {
    if (!jump) return;
    const index = sheet.records.indexOf(jump.record);
    if (index < 0) return;
    table.setPageIndex(Math.floor(index / table.state.pagination.pageSize));
  }, [jump, sheet, table]);
  function pageBy(delta: number) {
    const { pageIndex, pageSize } = table.state.pagination;
    const next = pageIndex + delta;
    table.setPageIndex(next);
    const record = sheet.records[next * pageSize];
    if (record !== undefined) onPageRecord?.(record);
  }
  return (
    <section className="panel">
      <div className="bar">
        <strong>
          {sheet.rows.length} {sheet.rows.length === 1 ? "row" : "rows"} · {columns.length}{" "}
          {columns.length === 1 ? "column" : "columns"}
        </strong>
        {table.getPageCount() > 1 && (
          <div>
            <button type="button" disabled={!table.getCanPreviousPage()} onClick={() => pageBy(-1)}>
              Previous
            </button>{" "}
            {table.state.pagination.pageIndex + 1} / {table.getPageCount()}{" "}
            <button type="button" disabled={!table.getCanNextPage()} onClick={() => pageBy(1)}>
              Next
            </button>
          </div>
        )}
      </div>
      <div className="scroll">
        <table aria-label={label}>
          <thead>
            <tr>
              <th>#</th>
              {sheet.headers.map((h) => (
                <th key={h}>
                  {action ? (
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      aria-label={h}
                      onClick={() => action(h)}
                    >
                      {h} ▾
                    </button>
                  ) : (
                    h
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.getRowModel().rows.map((r) => (
              <tr
                ref={(el) => {
                  if (jump?.focus !== false && jump?.record === sheet.records[r.index]) el?.focus();
                }}
                tabIndex={-1}
                key={r.id}
              >
                <th scope="row">
                  {sheet.records[r.index]}
                  {kept && !kept.has(sheet.records[r.index]) ? " · Excluded" : ""}
                </th>
                {r.getAllCells().map((c) => (
                  <td key={c.id}>
                    {action ? (
                      <button
                        type="button"
                        className="cell"
                        aria-haspopup="dialog"
                        title={
                          "Exclude rows matching this " +
                          sheet.headers[Number(c.column.id)] +
                          " value"
                        }
                        onClick={() =>
                          action(sheet.headers[Number(c.column.id)], c.getValue<string>())
                        }
                      >
                        {c.getValue<string>() || "∅"}
                      </button>
                    ) : (
                      c.getValue<string>()
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
