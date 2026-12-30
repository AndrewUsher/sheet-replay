import { Download } from "./Download";
import { Review } from "./Review";
import { Editor } from "./Editor";
import { useRef, useEffect, useMemo, useState } from "react";
import { type Recipe, required, run } from "./engine";
import type { Sheet } from "./csv";
import { Grid } from "./Grid";
export function Replay({
  closeFile,
  recipe,
  sheet,
  retry,
  name,
}: {
  recipe: Recipe;
  closeFile: () => void;
  name: string;
  sheet: Sheet;
  retry: () => void;
}) {
  const result = useMemo(() => run(sheet, recipe), [sheet, recipe]);
  const missing = result.error
    ? required(recipe.steps).filter((header) => !sheet.headers.includes(header))
    : [];
  const [editing, edit] = useState(false);
  const [before, show] = useState(false);
  const kept = useMemo(() => new Set(result.records), [result]);
  const [jump, focusRecord] = useState<{ record: number; focus?: boolean }>();
  const [anchor, setAnchor] = useState<number>();
  const record = anchor ?? result.records[0] ?? sheet.records[0];
  const absent = record !== undefined && !kept.has(record);
  function switchView(next: boolean) {
    if (next === before) return;
    show(next);
    focusRecord(record === undefined ? undefined : { record, focus: false });
  }
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  if (editing) return <Editor closeFile={closeFile} name={name} sheet={sheet} original={recipe} />;
  return (
    <section>
      <div className="bar">
        <h2 tabIndex={-1} ref={heading}>
          {recipe.name} · {result.error ? "Replay blocked" : "Replay results"}
        </h2>
        <button type="button" onClick={closeFile}>
          Close file
        </button>
        <button type="button" onClick={() => edit(true)}>
          Edit steps
        </button>
        <button type="button" onClick={retry}>
          Choose another file
        </button>
      </div>
      {result.error ? (
        <div role="alert">
          <p>{result.error}</p>
          {missing.length > 0 && <p>Missing incoming columns · {missing.join(", ")}</p>}
        </div>
      ) : (
        <>
          <output aria-live="polite">
            {sheet.rows.length} rows in · {result.rows.length} rows out · {result.warnings.length}{" "}
            {result.warnings.length === 1 ? "warning" : "warnings"}
          </output>
          {result.extra.length > 0 && (
            <p>
              {recipe.excludeNewColumns
                ? "New columns excluded from download"
                : "New columns included in your download"}{" "}
              · {result.extra.join(", ")}. Choose Edit steps to change the recipe.
            </p>
          )}
          <Download name={name} result={result} />
          <Review
            inspect={(record) => {
              show(true);
              setAnchor(record);
              focusRecord({ record });
            }}
            steps={recipe.steps}
            result={result}
          />
          <button type="button" aria-pressed={before} onClick={() => switchView(true)}>
            Before
          </button>
          <button type="button" aria-pressed={!before} onClick={() => switchView(false)}>
            After
          </button>
          {!before && absent && (
            <output>Record {record} was excluded. Choose Before to see it.</output>
          )}
          <Grid
            onPageRecord={(record) => {
              setAnchor(record);
              focusRecord(undefined);
            }}
            key={before ? "before" : "after"}
            jump={jump}
            sheet={before ? sheet : result}
            kept={before ? kept : undefined}
          />
        </>
      )}
    </section>
  );
}
