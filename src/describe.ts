import { splitsOnWhitespace, type Step } from "./engine";
export function describeStep(s: Step) {
  switch (s.type) {
    case "Exclude":
      return "Exclude " + s.column + " = " + JSON.stringify(s.value);
    case "Split":
      return (
        "Split " +
        s.column +
        " at " +
        (splitsOnWhitespace(s) ? "first whitespace" : JSON.stringify(s.delimiter)) +
        " → " +
        s.left +
        ", " +
        s.right
      );
    case "Date":
      return "Convert " + s.column + " from " + s.format + " to ISO";
    case "Rename":
      return "Rename " + s.column + " → " + s.to;
    default:
      return s.type + " " + s.columns.join(", ");
  }
}
