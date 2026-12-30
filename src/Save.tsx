import { describeStep } from "./describe";
import { useState } from "react";
import { required, type Recipe, type Step } from "./engine";
import { save } from "./storage";
export function Save({
  steps,
  sourceHeaders,
  excludeNewColumns,
  onSave,
  original,
}: {
  original?: Recipe;
  steps: Step[];
  sourceHeaders: string[];
  excludeNewColumns: boolean;
  onSave: (recipe: Recipe) => void;
}) {
  const [name, setName] = useState(original ? original.name + " copy" : "");
  const [overwrite, update] = useState(false);
  const [error, fail] = useState("");
  const [pending, wait] = useState(false);
  async function submit() {
    wait(true);
    try {
      onSave(
        await save(
          {
            id: overwrite && original ? original.id : crypto.randomUUID(),
            version: 1,
            sourceHeaders,
            excludeNewColumns: excludeNewColumns || undefined,
            name: overwrite && original ? original.name : name,
            steps,
            updated: 0,
          },
          overwrite ? original : undefined,
        ),
      );
    } catch (e) {
      fail("Could not save. " + String(e));
    } finally {
      wait(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label>
        Recipe name
        <input
          disabled={overwrite}
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {original && (
        <label>
          <input type="checkbox" checked={overwrite} onChange={(e) => update(e.target.checked)} />
          Update original · {original.name}
        </label>
      )}
      <h3>Review before saving</h3>
      <ol>
        {steps.map((s) => (
          <li key={s.id}>{describeStep(s)}</li>
        ))}
      </ol>
      <p>Required columns · {required(steps).join(", ")}</p>
      {excludeNewColumns && (
        <p>Replay excludes columns outside these source headers · {sourceHeaders.join(", ")}</p>
      )}
      <p>
        Source headers, step settings and filter values are stored in this browser. Clearing site
        data removes saved recipes.
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={(!name.trim() && !overwrite) || pending}>
        {original ? (overwrite ? "Update original" : "Save as copy") : "Save locally"}
      </button>
    </form>
  );
}
