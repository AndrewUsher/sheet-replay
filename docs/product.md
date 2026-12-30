# SheetReplay

**Clean it once. Replay it every Monday.**

An operations manager needs the same clean order export each week. The first session teaches SheetReplay the rules. On the second visit the manager picks a recipe, drops in a file, checks the result and downloads it without opening the editor.

## Sunday walkthrough

1. Open [Monday 1](demo/monday-1.csv). Confirm that 0001 still has its leading zeros.
2. From Status, exclude exactly `Cancelled`. Remove Internal ID, Agent and Notes together.
3. Trim Customer Name. Split at the first space into First name and Last name. Check the sample before applying.
4. Rename Order Date to Ordered on. Convert from DD/MM/YYYY to YYYY-MM-DD. Confirm that 03/04 means 3 April.
5. Move Status to the front, then use Undo. Choose **Save column order** with Order ID first. Save the seven steps as **Supplier orders**. Two orders remain.
6. Reload. Pick Supplier orders and drop in [Monday 2](demo/monday-2.csv). Its columns are shuffled, its cancelled order moved, and the new names include a multiword surname.
7. Expect **4 rows in · 3 rows out · 1 cancelled · 2 dates converted · 1 warning**. Inspect Ali Khan's TBC value, then download and compare with [the expected result](demo/expected.csv). The cancelled order's TBC never reaches the date step.

The demo passes when the second result matches cell for cell, including column order, with no repeated edits. A reload must restore the recipe and show no prior rows.

## What the user sees

**Home and library.** Show a CSV drop zone, a file picker and “Files stay in this browser.” Include a sample file for a first visit. List recipes by most recently updated, with name, step count, required headers and a prominent Replay button. Allow rename, duplicate and confirmed deletion. Replay opens a file picker with the selected recipe visible. Allow choosing a saved recipe after opening a file too.

**Editor.** Keep the table on the left and an ordered list of plain-language steps on the right. Header menus offer applicable rules. A cell shortcut can prefill an exclusion. Show original and proposed values before Apply. Only Apply records a step. Scrolling, selecting cells and inspecting rows never change output. No freehand cell edits. Paginate the preview at 50 rows and run every rule on the full file.

Select a step to inspect its input, output and affected count. Allow edit, delete, move up or down, undo and redo. Recompute from the untouched source. At a broken step, show the last valid preview, mark later steps pending and disable save and download until repaired. Keep undo history in memory. Confirm before discarding unsaved edits.

**Save.** Require a nonempty unique name and at least one valid step. Show the required headers and explain that saved rules include literal filter values. Save locally only on explicit request. Report storage failure and keep the draft usable for this session. Editing a saved recipe opens a draft with a supplied file. Offer Save as copy by default and explicit Update original.

**Results.** Show totals, per-step counts, warning count and a before/after toggle. Pair records by their original record number, even after filtering. Mark excluded records in Before. Show warnings with record number, column, original value and reason. Offer Edit steps and Download CSV. With warnings, label the button “Download with warnings”. For zero remaining rows, explain which step emptied the file and offer an explicit headers-only download. Never overwrite the source. Suggest `<original-name>-cleaned.csv`.

## Rule contract

| Step        | Behavior                                                                                                                                                                                                                                                           |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Remove      | Drop selected columns. Require all named inputs and at least one surviving column.                                                                                                                                                                                 |
| Rename      | Replace one header in place. Reject empty or conflicting names.                                                                                                                                                                                                    |
| Reorder     | Save the full visible header order explicitly, even if unchanged. Append unlisted incoming columns in their original relative order.                                                                                                                               |
| Trim        | Strip leading and trailing whitespace from selected columns. Preserve internal spacing.                                                                                                                                                                            |
| Split       | Replace one column in place with two named columns. Split once at the chosen separator. Preserve internal spacing on both sides. If either part is missing, keep the original in the first output, leave the second blank and warn. Blank input yields two blanks. |
| Exclude     | Remove records equal to a literal value, case and whitespace sensitive. Show the matched count before Apply.                                                                                                                                                       |
| Format date | Require an explicit input pattern from DD/MM/YYYY, MM/DD/YYYY or YYYY-MM-DD. Validate calendar dates strictly and output YYYY-MM-DD without time zone conversion. Leave empty cells empty. Preserve other invalid values and warn.                                 |

**Space** ignores surrounding whitespace and splits at the first run of whitespace. **Exact delimiter** matches the first occurrence of the characters entered, including a single space if specified.

Splitting a name is a text operation. Let users choose the output labels and preview the effect on their own names. Never infer family relationships or date conventions.

## Replay and implementation

Use the existing React, TypeScript and Vite scaffold with Papa Parse, TanStack Table and IndexedDB. Keep the transformation engine independent of React. Use the same engine for preview, replay and eventual JavaScript export.

- Accept one UTF-8 comma-separated CSV with a header row. Strip a leading BOM, trim header edges and match case exactly. Preserve cell strings, quoted commas and embedded newlines. Skip empty lines. Reject empty files, blank or duplicate headers, malformed quoting and uneven records with a useful location where available.
- Store recipe ID, name, version, updated time and ordered steps with stable step IDs. Store the step parameters above, including both split output names and the date input pattern. Derive required columns after each edit by tracking which names earlier steps produced. A later reference to Ordered on requires Order Date in the demo. An input used only by Remove is still required.
- Preflight headers before running any rows. Block missing inputs, output collisions, invalid steps and unsupported recipe versions. Identify the affected step and offer another file or an editable copy. Never silently remap. Retain unexpected columns and call them out before download.
- Keep source record numbers internal. Return output headers, rows, per-step counts and warnings separately. Serialize CSV with proper quoting. Do not include internal metadata. Test the engine against the walkthrough and the cases below.

## Checks beyond the happy path

| Change to Monday 2               | Expected outcome                                             |
| -------------------------------- | ------------------------------------------------------------ |
| Rename Order Date to Date        | Block at the rename step and identify Order Date as missing. |
| Add Region                       | Show the extra column and preserve it at the end.            |
| Add Last name                    | Block at Split before overwriting any values.                |
| Replace Ali Khan with Cher       | Keep Cher in First name and show a second warning.           |
| Change 04/05/2026 to 29/02/2025  | Preserve the invalid date and warn.                          |
| Change every status to Cancelled | Show four exclusions and offer a header-only CSV.            |

## Delivery order

1. Build the pure engine and verify both fixtures, including failures.
2. Connect file import, table preview and the step editor. Finish the first Monday.
3. Persist recipes, replay after reload, compare and download. Finish the second Monday.
4. Once the demo passes, add standalone JavaScript export. Generate a dependency-free ES module with an embedded recipe and a pure function accepting headers and string rows. Return the same results and diagnostics as the app. Verify parity on both fixtures. CSV file I/O stays with the caller.

Defer Excel workbooks, joins, formulas, aggregation, AI suggestions, accounts and scheduling.
