import { useEffect, useId, useRef, useState } from "react";

export type RecipeActionName = "Rename" | "Duplicate" | "Delete";

export function RecipeAction({
  action,
  name,
  submit,
  close,
}: {
  action: RecipeActionName;
  name: string;
  submit: (name: string) => Promise<void>;
  close: () => void;
}) {
  const title = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [value, setValue] = useState(action === "Duplicate" ? name + " copy" : name);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const deleting = action === "Delete";
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    input.current?.select();
    return () => modal?.close();
  }, []);
  async function confirm() {
    if (busy) return;
    if (!deleting && !value.trim()) {
      fail("Enter a recipe name.");
      input.current?.focus();
      return;
    }
    wait(true);
    fail("");
    try {
      await submit(value.trim());
      close();
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
      input.current?.focus();
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <h2 id={title}>
        {action} {name}
      </h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          confirm();
        }}
      >
        {deleting ? (
          <p>This removes the recipe from this browser’s library.</p>
        ) : (
          <label>
            Recipe name
            <input
              ref={input}
              value={value}
              readOnly={busy}
              onChange={(e) => setValue(e.target.value)}
            />
          </label>
        )}
        {error && <p role="alert">{error}</p>}
        <button type="button" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button type="submit" className="primary" disabled={busy}>
          {action}
        </button>
      </form>
    </dialog>
  );
}
