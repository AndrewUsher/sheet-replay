import { Review } from "./Review";
import { StepInspection } from "./StepInspection";
import { Download } from "./Download";
import { Library } from "./Library";
import type { Recipe } from "./engine";
import { Save } from "./Save";
import { useDraft } from "./useDraft";
import { useState, useMemo, useRef, useEffect } from "react";
import { Grid } from "./Grid";
import { required, run, splitsOnWhitespace, type Step } from "./engine";
import type { Sheet } from "./csv";

import { describeStep } from "./describe";
export function Editor({
  closeFile,
  name,
  sheet,
  replay,
  original,
}: {
  sheet: Sheet;
  name: string;
  original?: Recipe;
  closeFile: () => void;
  replay?: (recipe: Recipe) => void;
}) {
  const [savedOriginal, setSavedOriginal] = useState(original);
  const { steps, change, move, undo, redo, markSaved, dirty } = useDraft(original?.steps ?? []);
  const [excludeNewColumns, setExcludeNewColumns] = useState(original?.excludeNewColumns ?? false);
  const [savedColumnPolicy, markColumnPolicySaved] = useState(excludeNewColumns);
  const sourceHeaders = useMemo(() => {
    if (!excludeNewColumns || !original) return sheet.headers;
    return original.sourceHeaders ?? required(original.steps);
  }, [excludeNewColumns, original, sheet.headers]);
  const unsaved = dirty || excludeNewColumns !== savedColumnPolicy;
  const [warningRecord, showWarningRecord] = useState<{ record: number }>();
  const [inspecting, inspect] = useState<number>();
  const [draft, set] = useState<Step>();
  const [saving, toggle] = useState(false);
  const [saved, notice] = useState("");
  const index = steps.findIndex((s) => s.id === draft?.id);
  const evaluate = (list: Step[]) =>
    run(sheet, { version: 1, steps: list, sourceHeaders, excludeNewColumns });
  useEffect(() => {
    if (!unsaved || dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved, dirty]);
  const result = useMemo(
    () => run(sheet, { version: 1, steps, sourceHeaders, excludeNewColumns }),
    [sheet, steps, sourceHeaders, excludeNewColumns],
  );
  const output = result.broken === undefined ? result : evaluate(steps.slice(0, result.broken));
  function action(column: string, value?: string) {
    const id = crypto.randomUUID();
    set(
      value === undefined
        ? { type: "Rename", column, to: column, id }
        : { type: "Exclude", column, value, id },
    );
  }
  return (
    <div className="workspace">
      <div>
        {warningRecord && (
          <button type="button" onClick={() => showWarningRecord(undefined)}>
            Back to cleaned preview
          </button>
        )}
        <Grid
          key={warningRecord ? "source" : "preview"}
          sheet={warningRecord ? sheet : output}
          jump={warningRecord}
          action={result.error || warningRecord ? undefined : action}
        />
      </div>
      <aside className="panel">
        {!!steps.length && <Download name={name} result={result} />}
        {!result.error && result.warnings.length > 0 && (
          <Review
            steps={steps}
            result={result}
            inspect={(record) => showWarningRecord({ record })}
          />
        )}
        <button
          type="button"
          onClick={() => {
            if (!unsaved || confirm("Discard unsaved steps and close this file?")) closeFile();
          }}
        >
          Close file
        </button>
        <h2>Recipe steps</h2>
        <label>
          <input
            type="checkbox"
            checked={excludeNewColumns}
            onChange={(e) => setExcludeNewColumns(e.target.checked)}
          />
          Exclude new columns on Replay
        </label>
        {excludeNewColumns && result.extra.length > 0 && (
          <p>New columns excluded from download · {result.extra.join(", ")}</p>
        )}
        <button type="button" disabled={!undo} onClick={undo}>
          Undo
        </button>
        <button type="button" disabled={!redo} onClick={redo}>
          Redo
        </button>
        {result.error && <p role="alert">{result.error}. Showing last valid preview.</p>}
        <button
          type="button"
          disabled={!!result.error}
          onClick={() => set({ type: "Reorder", columns: output.headers, id: crypto.randomUUID() })}
        >
          Save column order
        </button>
        {!steps.length && <p>Choose a column heading to add your first step.</p>}
        <ol>
          {steps.map((s, i) => {
            const pending = result.broken !== undefined && i > result.broken;
            return (
              <li key={s.id}>
                <strong>{describeStep(s)}</strong>
                {[-1, 1].map((d) => (
                  <button
                    type="button"
                    key={d}
                    disabled={!steps[i + d]}
                    aria-label={(d < 0 ? "Move up step " : "Move down step ") + (i + 1)}
                    onClick={() => move(i, d)}
                  >
                    {d < 0 ? "↑" : "↓"}
                  </button>
                ))}
                <small>
                  {pending
                    ? "Pending"
                    : result.broken === i
                      ? "Needs repair"
                      : output.counts[i] + " affected"}
                </small>
                <button
                  type="button"
                  aria-label={"Inspect step " + (i + 1)}
                  onClick={() => inspect(i)}
                >
                  Inspect
                </button>
                <button type="button" disabled={pending} onClick={() => set(s)}>
                  Edit
                </button>
                <button type="button" onClick={() => change(steps.filter((t) => t.id !== s.id))}>
                  Delete
                </button>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          className="primary"
          disabled={!steps.length || !!result.error}
          onClick={() => toggle(!saving)}
        >
          {saving ? "Cancel save" : "Save recipe"}
        </button>
        {saving && !result.error && !!steps.length && (
          <Save
            sourceHeaders={sourceHeaders}
            excludeNewColumns={excludeNewColumns}
            original={savedOriginal}
            steps={steps}
            onSave={(r) => {
              if (r.id === savedOriginal?.id) setSavedOriginal(r);
              markSaved(steps);
              markColumnPolicySaved(excludeNewColumns);
              notice(r.name);
              toggle(false);
            }}
          />
        )}
        {saved && !unsaved && <output>Saved {saved}</output>}
        {replay && !steps.length && (
          <Library
            replayLabel="Apply to open CSV"
            replay={(recipe) => {
              if (!unsaved || confirm("Discard unsaved steps and apply this recipe?"))
                replay(recipe);
            }}
          />
        )}
      </aside>
      {inspecting !== undefined && (
        <StepInspection
          label={describeStep(steps[inspecting])}
          input={evaluate(steps.slice(0, inspecting))}
          output={evaluate(steps.slice(0, inspecting + 1))}
          affected={output.counts[inspecting]}
          close={() => inspect(undefined)}
        />
      )}
      {draft && (
        <Rule
          input={index < 0 ? output : evaluate(steps.slice(0, index))}
          initial={draft}
          close={() => set(undefined)}
          apply={(step) => {
            change(index < 0 ? [...steps, step] : steps.map((t) => (t.id === step.id ? step : t)));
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
    const trigger = document.activeElement;
    const modal = dialog.current;
    modal?.showModal();
    modal?.querySelector<HTMLButtonElement>("[aria-pressed=true]")?.focus();
    return () => {
      modal?.close();
      queueMicrotask(() => {
        if (document.activeElement !== document.body) return;
        if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
        else document.querySelector<HTMLButtonElement>("thead button,aside button")?.focus();
      });
    };
  }, []);
  const [s, set] = useState(initial);
  const column = "column" in initial ? initial.column : initial.columns[0];
  const preview = useMemo(() => run(input, { version: 1, steps: [s] }), [input, s]);
  const base = { column: "column" in s ? s.column : column, id: s.id };
  return (
    <dialog ref={dialog} onCancel={close} aria-label="Configure step">
      <h2>{column}</h2>
      {"column" in s && (
        <label>
          Source column
          <select value={s.column} onChange={(e) => set({ ...s, column: e.target.value })}>
            {!input.headers.includes(s.column) && <option disabled>{s.column}</option>}
            {input.headers.map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
      )}
      <div
        className="choices"
        role="toolbar"
        aria-label="Step type"
        onKeyDown={(event) => {
          if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
          const items = Array.from(event.currentTarget.querySelectorAll("button"));
          const i = items.findIndex((item) => item === event.target);
          const offset = event.key === "ArrowRight" ? 1 : -1;
          event.preventDefault();
          items[
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? items.length - 1
                : (i + offset + items.length) % items.length
          ].focus();
        }}
      >
        <button
          type="button"
          aria-pressed={s.type === "Reorder"}
          onClick={() => set({ id: s.id, type: "Reorder", columns: input.headers })}
        >
          Reorder
        </button>
        <button
          type="button"
          aria-pressed={s.type === "Date"}
          onClick={() => set({ ...base, type: "Date", format: "DD/MM/YYYY" })}
        >
          Format date
        </button>
        <button
          type="button"
          aria-pressed={s.type === "Split"}
          onClick={() =>
            set({ ...base, type: "Split", delimiter: " ", left: "First name", right: "Last name" })
          }
        >
          Split
        </button>
        <button
          type="button"
          aria-pressed={s.type === "Exclude"}
          onClick={() => set({ ...base, type: "Exclude", value: "" })}
        >
          Exclude
        </button>
        {(["Remove", "Trim"] as const).map((type) => (
          <button
            type="button"
            key={type}
            aria-pressed={s.type === type}
            onClick={() => set({ id: s.id, type, columns: [column] })}
          >
            {type}
          </button>
        ))}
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
      {(s.type === "Remove" || s.type === "Trim") && (
        <fieldset>
          <legend>Columns</legend>
          {input.headers.map((h) => (
            <label key={h}>
              <input
                type="checkbox"
                checked={s.columns.includes(h)}
                onChange={(e) =>
                  set({
                    ...s,
                    columns: e.target.checked
                      ? [...s.columns, h]
                      : s.columns.filter((c) => c !== h),
                  })
                }
              />
              {h}
            </label>
          ))}
        </fieldset>
      )}
      {s.type === "Exclude" && (
        <label>
          Exclude exact value
          <input value={s.value} onChange={(e) => set({ ...s, value: e.target.value })} />
        </label>
      )}
      {s.type === "Split" && (
        <>
          <label>
            Split on
            <select
              value={splitsOnWhitespace(s) ? "space" : "exact"}
              onChange={(e) =>
                set(
                  e.target.value === "space"
                    ? { ...s, delimiter: " ", literalDelimiter: undefined }
                    : { ...s, delimiter: "", literalDelimiter: true },
                )
              }
            >
              <option value="space">Space</option>
              <option value="exact">Exact delimiter</option>
            </select>
          </label>
          {splitsOnWhitespace(s) ? (
            <p>
              Ignores surrounding whitespace and splits at the first run of spaces or other
              whitespace.
            </p>
          ) : (
            <label>
              Delimiter
              <input
                value={s.delimiter}
                onChange={(e) => set({ ...s, delimiter: e.target.value })}
              />
            </label>
          )}
          <label>
            Left column
            <input value={s.left} onChange={(e) => set({ ...s, left: e.target.value })} />
          </label>
          <label>
            Right column
            <input value={s.right} onChange={(e) => set({ ...s, right: e.target.value })} />
          </label>
        </>
      )}
      {s.type === "Date" && (
        <label>
          Input format
          <select
            value={s.format}
            onChange={(e) => set({ ...s, format: e.target.value as typeof s.format })}
          >
            <option>DD/MM/YYYY</option>
            <option>MM/DD/YYYY</option>
            <option>YYYY-MM-DD</option>
          </select>{" "}
          → YYYY-MM-DD
        </label>
      )}
      {s.type === "Reorder" &&
        s.columns.map((h, i) => (
          <div className="bar" key={h}>
            {h}
            <span>
              {[-1, 1].map((d) => (
                <button
                  type="button"
                  key={d}
                  disabled={!s.columns[i + d]}
                  aria-label={(d < 0 ? "Move up " : "Move down ") + h}
                  onClick={() => {
                    const columns = s.columns.slice();
                    columns.splice(i, 1);
                    columns.splice(i + d, 0, h);
                    set({ ...s, columns });
                  }}
                >
                  {d < 0 ? "↑" : "↓"}
                </button>
              ))}
            </span>
          </div>
        ))}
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
