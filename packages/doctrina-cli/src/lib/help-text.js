// @ts-check
/**
 * One subcommand's entry in a command's help text (change 0380): the line
 * that starts with it at the subcommand indent, and its continuation lines.
 * @param {string} help
 * @param {string} sub
 * @returns {string | null}
 */
export function subcommandHelp(help, sub) {
  const lines = help.split("\n");
  const start = lines.findIndex((l) => new RegExp(`^ {2}${sub.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`).test(l));
  if (start < 0) return null;
  const out = [lines[start].replace(/^ {2}/, "")];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^ {2}\S/.test(lines[i]) || /^\S/.test(lines[i]) || lines[i].trim() === "") break;
    out.push(lines[i].replace(/^ {2}/, ""));
  }
  return out.join("\n");
}
