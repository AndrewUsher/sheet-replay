import { Review } from "./Review";
import { Editor } from "./Editor";
import { useMemo, useState } from "react";
import { type Recipe, run } from "./engine";
import type { Sheet } from "./csv";
import { Grid } from "./Grid";
export function Replay({
  recipe,
  sheet,
  retry,
}: {
  recipe: Recipe;
  sheet: Sheet;
  retry: () => void;
}) {
  const result = useMemo(() => run(sheet, recipe), [sheet, recipe]);
  const [editing, edit] = useState(false);
  if (editing) return <Editor sheet={sheet} original={recipe} />;
  return (
    <section>
      <div className="bar">
        <h2>{recipe.name}</h2>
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
          <p>
            {sheet.rows.length} rows in · {result.rows.length} rows out
          </p>
          {result.extra.length > 0 && <p>Additional columns · {result.extra.join(", ")}</p>}
          <Review recipe={recipe} result={result} />
          <Grid sheet={result} />
        </>
      )}
    </section>
  );
}
