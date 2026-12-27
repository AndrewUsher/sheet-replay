import { useEffect, useState } from "react";
import type { Step } from "./engine";

export function useDraft(initial: Step[]) {
  const [{ past, steps, future }, set] = useState({
    past: [] as Step[][],
    steps: initial,
    future: [] as Step[][],
  });
  const [saved, markSaved] = useState(initial);
  const dirty = steps !== saved;
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change(next: Step[]) {
    set({ past: [...past, steps], steps: next, future: [] });
  }
  function move(i: number, d: number) {
    const next = steps.slice();
    next.splice(i, 1);
    next.splice(i + d, 0, steps[i]);
    change(next);
  }
  return {
    steps,
    change,
    move,
    dirty,
    markSaved,
    undo: past.length
      ? () =>
          set({ past: past.slice(0, -1), steps: past[past.length - 1], future: [steps, ...future] })
      : undefined,
    redo: future.length
      ? () => set({ past: [...past, steps], steps: future[0], future: future.slice(1) })
      : undefined,
  };
}
