import { useState } from "react";
import { required, type Recipe, type Step } from "./engine";
import { save } from "./storage";
export function Save({ steps, onSave }: { steps: Step[]; onSave: (recipe: Recipe) => void }) {
  const [name, setName] = useState("");
  const [error, fail] = useState("");
  const [pending, wait] = useState(false);
  async function submit() {
    wait(true);
    try {
      onSave(await save({ id: crypto.randomUUID(), version: 1, name, steps, updated: 0 }));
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
        <input required value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <p>Required columns · {required(steps).join(", ")}</p>
      <p>
        Names and filter values are stored in this browser. Clearing site data removes saved
        recipes.
      </p>
      {error && <p role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={!name.trim() || pending}>
        Save locally
      </button>
    </form>
  );
}
