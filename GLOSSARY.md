# SheetReplay

SheetReplay lets people reuse the cleanup work they do on recurring spreadsheets.

## Language

**Recipe**:
A named, ordered sequence of **Steps** for cleaning files that share a common structure.
_Avoid_: Macro, pipeline

**Step**:
One cleanup rule in a **Recipe**, such as excluding orders whose status is Cancelled.
_Avoid_: Transformation, action

**Replay**:
A single application of a saved **Recipe** to another file.
_Avoid_: Playback

**Required column**:
A column that must be present in the incoming file for a **Recipe** to work. A column created by an earlier **Step** is available to later steps without being a required column.

**Warning**:
A value that a **Step** could not clean as intended. The original value is retained for review.

**Blocking error**:
A problem that prevents a **Replay** from producing a usable result, such as a missing **Required column**.
