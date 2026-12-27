import { describe } from "./describe";
import type { Recipe, Result } from "./engine";

export function Review({
  recipe,
  result,
  inspect,
}: {
  inspect: (record: number) => void;
  recipe: Recipe;
  result: Result;
}) {
  const emptied = result.counts.findIndex(
    (n, i) =>
      recipe.steps[i].type === "Exclude" &&
      n > 0 &&
      result.counts.slice(i + 1).every((v) => v === 0),
  );
  return (
    <>
      <details>
        <summary>Step counts</summary>
        <ol>
          {recipe.steps.map((s, i) => (
            <li key={s.id}>
              {describe(s)} · {result.counts[i]} affected
            </li>
          ))}
        </ol>
      </details>
      {!result.rows.length && (
        <p>
          {emptied < 0
            ? "The file has no data rows."
            : "Step " + (emptied + 1) + " excluded the last rows."}{" "}
          Only headers remain.
        </p>
      )}
      {result.warnings.length > 0 && (
        <details open>
          <summary>
            Review {result.warnings.length} {result.warnings.length === 1 ? "warning" : "warnings"}
          </summary>
          <ul>
            {result.warnings.map((w) => (
              <li key={w.record + "-" + w.step}>
                Record {w.record} · {w.column} · {w.value} — {w.reason}
                <button type="button" onClick={() => inspect(w.record)}>
                  Show record {w.record}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
