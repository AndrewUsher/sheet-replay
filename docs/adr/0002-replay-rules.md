# Store explicit rules and resolve columns by name

Row positions and column order can change every week. Store ordered, versioned rules with the column names visible at each step, and validate the entire sequence against incoming headers before processing rows. This lets users read the rules and lets standalone JavaScript reproduce them without the editor.

A rename or split can supply a later step's input. Editing an earlier step can invalidate later ones, so show the first broken dependency and require repair instead of guessing a replacement.
