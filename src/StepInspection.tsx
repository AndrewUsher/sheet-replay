import { useEffect, useRef } from "react";
import type { Sheet } from "./csv";
import type { Result } from "./engine";
import { Grid } from "./Grid";

export function StepInspection({
  label,
  input,
  output,
  affected,
  close,
}: {
  label: string;
  input: Sheet & { error?: string };
  output: Result;
  affected?: number;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    return () => modal?.close();
  }, []);
  return (
    <dialog ref={dialog} onCancel={close} aria-label="Inspect step">
      <button type="button" onClick={close}>
        Close inspection
      </button>
      <h2>{label}</h2>
      <h3>Step input</h3>
      {input.error ? (
        <output>{input.error}</output>
      ) : (
        <Grid sheet={input} label="Step input rows" />
      )}
      <h3>Step output</h3>
      {output.error || affected === undefined ? (
        <output>{output.error ?? "This step did not run."}</output>
      ) : (
        <>
          <p>{affected} affected</p>
          <Grid sheet={output} label="Step output rows" />
        </>
      )}
    </dialog>
  );
}
