import { useState, useMemo, useRef, useEffect } from "react";
import { Grid } from "./Grid";
import { run, type Step } from "./engine";
import type { Sheet } from "./csv";

export function describe(s: Step) {
  switch (s.type) {
    case "Rename":
      return "Rename " + s.column + " → " + s.to;
    default:
      return s.type + " " + ("columns" in s ? s.columns.join(", ") : s.column);
  }
}
export function Editor({ sheet }: { sheet: Sheet }) {
  const [steps, change] = useState<Step[]>([]);
  const [draft, set] = useState<Step>();
  const output = useMemo(() => run(sheet, { version: 1, steps }), [sheet, steps]);
  function action(column: string) {
    set({ type: "Rename", column, to: column, id: crypto.randomUUID() });
  }
  return (
    <div className="workspace">
      <Grid sheet={output} action={action} />
      <aside className="panel">
        <h2>Recipe steps</h2>
        {!steps.length && <p>Choose a column heading to add your first step.</p>}
        <ol>
          {steps.map((s) => (
            <li key={s.id}>{describe(s)}</li>
          ))}
        </ol>
      </aside>
      {draft && (
        <Rule
          input={output}
          initial={draft}
          close={() => set(undefined)}
          apply={(step) => {
            change([...steps, step]);
            set(undefined);
          }}
        />
      )}
    </div>
  );
}
function Rule({
  input,
  initial,
  apply,
  close,
}: {
  input: Sheet;
  initial: Step;
  apply: (s: Step) => void;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  const [s, set] = useState(initial);
  const column = "column" in initial ? initial.column : initial.columns[0];
  const preview = useMemo(() => run(input, { version: 1, steps: [s] }), [input, s]);
  const base = { column, id: s.id };
  return (
    <dialog ref={dialog} onCancel={close} aria-label="Configure step">
      <h2>{column}</h2>
      <div className="choices">
        <button
          type="button"
          aria-pressed={s.type === "Rename"}
          onClick={() => set({ ...base, type: "Rename", to: column })}
        >
          Rename
        </button>
      </div>
      {s.type === "Rename" && (
        <label>
          New name
          <input value={s.to} onChange={(e) => set({ ...s, to: e.target.value })} />
        </label>
      )}
      {preview.error ? (
        <p role="alert">{preview.error}</p>
      ) : (
        <>
          <p>
            {preview.counts[0]} affected · {preview.warnings.length} warnings
          </p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Before</th>
                  <th>After</th>
                </tr>
              </thead>
              <tbody>
                {[input.headers, ...input.rows.slice(0, 3)].map((row, i) => {
                  const j = preview.records.indexOf(input.records[i - 1]);
                  return (
                    <tr key={i === 0 ? "headers" : input.records[i - 1]}>
                      <td>{row.join(" · ")}</td>
                      <td>
                        {i === 0
                          ? preview.headers.join(" · ")
                          : j < 0
                            ? "Excluded"
                            : preview.rows[j].join(" · ")}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="bar">
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!!preview.error}
          onClick={() => apply(s)}
        >
          Apply
        </button>
      </div>
    </dialog>
  );
}
