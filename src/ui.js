import { STATUSES } from "./list.js";

export function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
}
export const image = path => (path ? '<img alt="" src="https://image.tmdb.org/t/p/w185' + esc(path) + '">' : '<img alt="">');
// Forms. Every change is a normal POST to /edit, so the page works from server HTML.
export function form(back, fields, inner, cls, id) {
  return '<form method="post" action="/edit" autocomplete="off"' + (cls ? ' class="' + cls + '"' : "") + (id ? ' id="' + id + '"' : "") + '>'
    + Object.entries({ back, ...fields }).map(([k, v]) => '<input type="hidden" name="' + k + '" value="' + esc(v) + '">').join("")
    + inner + "</form>";
}
export function addForm(tmdbId, status, back, label) {
  const inner = select("status", "Add as", STATUSES.map(v => [v, v]), status) + '<button name="do" value="add">' + label + "</button>";
  return form(back, { tmdb: tmdbId }, inner, "act");
}
function select(name, label, options, current) {
  return '<select name="' + name + '" aria-label="' + esc(label) + '">'
    + options.map(([text, value]) => '<option value="' + esc(value) + '"' + (value === current ? " selected" : "") + ">" + esc(text) + "</option>").join("")
    + "</select>";
}
function numbers(prefix, values, current) {
  return [...new Set(values.concat(current))].sort((a, b) => a - b).map(n => [prefix + n, n]);
}
const upTo = last => Array.from({ length: last }, (_, i) => i + 1);
// The list shows the short form; the show page shows every control.
export function controls(x, seasons, back, full) {
  const next = '<button name="do" value="next">+ Ep</button>';
  const status = select("status", "Status of " + x.name, STATUSES.map(v => [v, v]), x.status);
  let inner = next + status;
  if (full) {
    const now = seasons.find(y => y.n === x.s);
    const seasonNumbers = seasons.length ? seasons.map(y => y.n) : upTo(Math.max(x.s + 3, 10));
    inner = select("s", "Season of " + x.name, numbers("S", seasonNumbers, x.s), x.s)
      + select("e", "Episode of " + x.name, numbers("E", upTo(now ? now.count : Math.max(x.e + 10, 30)), x.e), x.e)
      + next + status
      + '<button name="do" value="remove" data-confirm="' + esc("Remove " + x.name + "?") + '" aria-label="' + esc("Remove " + x.name) + '">Remove</button>';
  }
  return form(back, { id: x.id, changed: "" }, inner, "act");
}
export const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
