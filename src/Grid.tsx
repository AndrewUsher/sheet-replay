import { getCoreRowModel, getPaginationRowModel, useReactTable } from "@tanstack/react-table";
import { useEffect, useMemo } from "react";
import type { Sheet } from "./csv";

export function Grid({
  sheet,
  action,
  kept,
  jump,
}: {
  sheet: Sheet;
  jump?: { record: number };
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
  const table = useReactTable({
    data: sheet.rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageIndex: 0, pageSize: 50 } },
  });
  useEffect(() => {
    if (!jump) return;
    const index = sheet.records.indexOf(jump.record);
    if (index < 0) return;
    table.setPageIndex(Math.floor(index / table.getState().pagination.pageSize));
  }, [jump, sheet, table]);
  return (
    <section className="panel">
      <div className="bar">
        <strong>
          {sheet.rows.length} {sheet.rows.length === 1 ? "row" : "rows"} · {columns.length}{" "}
          {columns.length === 1 ? "column" : "columns"}
        </strong>
        {table.getPageCount() > 1 && (
          <div>
            <button
              type="button"
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
            >
              Previous
            </button>{" "}
            {table.getState().pagination.pageIndex + 1} / {table.getPageCount()}{" "}
            <button
              type="button"
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
            >
              Next
            </button>
          </div>
        )}
      </div>
      <div className="scroll">
        <table aria-label="CSV preview">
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
                  if (jump?.record === sheet.records[r.index]) el?.focus();
                }}
                tabIndex={-1}
                id={"record-" + sheet.records[r.index]}
                key={r.id}
              >
                <th scope="row">
                  {sheet.records[r.index]}
                  {kept && !kept.has(sheet.records[r.index]) ? " · Excluded" : ""}
                </th>
                {r.getVisibleCells().map((c) => (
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
