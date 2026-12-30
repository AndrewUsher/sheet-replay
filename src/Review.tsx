import { useState } from "react";
import { describeStep } from "./describe";
import type { Result, Step } from "./engine";

export function Review({
  steps,
  result,
  inspect,
}: {
  inspect: (record: number) => void;
  steps: Step[];
  result: Result;
}) {
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(0);
  const warningSteps = [...new Set(result.warnings.map((warning) => warning.step))];
  const active = warningSteps.some((step) => String(step) === filter) ? filter : "";
  const warnings = active
    ? result.warnings.filter((warning) => String(warning.step) === active)
    : result.warnings;
  const pageSize = 25;
  const pages = Math.ceil(warnings.length / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  const emptied = result.counts.findIndex(
    (n, i) =>
      steps[i].type === "Exclude" && n > 0 && result.counts.slice(i + 1).every((v) => v === 0),
  );
  return (
    <>
      <details>
        <summary>Step counts</summary>
        <ol>
          {steps.map((s, i) => (
            <li key={s.id}>
              {describeStep(s)} · {result.counts[i]} affected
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
          {warningSteps.length > 1 && (
            <label>
              Filter warnings by step
              <select
                value={active}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">All steps</option>
                {warningSteps.map((step) => (
                  <option key={step} value={step}>
                    Step {step}
                  </option>
                ))}
              </select>
            </label>
          )}
          {pages > 1 && (
            <div>
              <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
                Previous warnings
              </button>
              <output>
                Page {current + 1} of {pages}
              </output>
              <button
                type="button"
                disabled={current + 1 === pages}
                onClick={() => setPage(current + 1)}
              >
                Next warnings
              </button>
            </div>
          )}
          <ul>
            {warnings.slice(current * pageSize, (current + 1) * pageSize).map((w) => (
              <li key={w.record + "-" + w.step}>
                <span>
                  Step {w.step} · {describeStep(steps[w.step - 1])}
                </span>
                <br />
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
