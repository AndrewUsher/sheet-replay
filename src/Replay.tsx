import { Download } from "./Download";
import { Review } from "./Review";
import { Editor } from "./Editor";
import { useRef, useEffect, useMemo, useState } from "react";
import { type Recipe, run } from "./engine";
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
  const [editing, edit] = useState(false);
  const [before, show] = useState(false);
  const kept = useMemo(() => new Set(result.records), [result]);
  const [jump, focusRecord] = useState<{ record: number }>();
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
        <p role="alert">{result.error}</p>
      ) : (
        <>
          <output aria-live="polite">
            {sheet.rows.length} rows in · {result.rows.length} rows out · {result.warnings.length}{" "}
            {result.warnings.length === 1 ? "warning" : "warnings"}
          </output>
          {result.extra.length > 0 && (
            <p>
              New columns included in your download · {result.extra.join(", ")}. Choose Edit steps
              to remove them.
            </p>
          )}
          <Download name={name} result={result} />
          <Review
            inspect={(record) => {
              show(true);
              focusRecord({ record });
            }}
            steps={recipe.steps}
            result={result}
          />
          <button type="button" aria-pressed={before} onClick={() => show(true)}>
            Before
          </button>
          <button
            type="button"
            aria-pressed={!before}
            onClick={() => {
              show(false);
              focusRecord(undefined);
            }}
          >
            After
          </button>
          <Grid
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
