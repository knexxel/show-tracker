
import { STATUSES } from "./list.js";

// Escape HTML characters.
export function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, c =>
    "&#" + c.charCodeAt(0) + ";"
  );
}

// Allow safe internal paths and HTTP(S) URLs only.
function safeLink(value) {
  if (!value) return "";

  const url = String(value).trim();

  if (
    url.startsWith("/") &&
    !url.startsWith("//") &&
    !url.includes("\\")
  ) {
    return url;
  }

  if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) {
    return url;
  }

  return "";
}

// Validate TMDB poster paths.
export const image = path => {
  const valid = typeof path === "string" &&
    /^\/[a-zA-Z0-9/_-]+(?:\.[a-zA-Z0-9]+)?$/.test(path);

  return valid
    ? '<img class="poster" alt="" referrerpolicy="no-referrer" src="https://image.tmdb.org/t/p/w185' + esc(path) + '">'
    : '<span class="poster"></span>';
};

// A poster beside details: used by the list, search, suggestions and diary.
export function row(link, poster, name, details, id) {
  const href = safeLink(link);
  const open = href ? '<a href="' + esc(href) + '">' : "";
  const close = href ? "</a>" : "";

  const cover = href
    ? '<a href="' + esc(href) + '" aria-label="' + esc("Details for " + name) + '">' + image(poster) + "</a>"
    : image(poster);

  return '<div class="entry"' +
    (id ? ' id="' + esc(id) + '"' : "") +
    ">" + cover +
    "<div>" + open +
    "<b>" + esc(name) + "</b>" +
    close + details +
    "</div></div>";
}

// Forms. Every change is a normal POST to /edit,
// so the page works from server HTML.
export function form(back, fields = {}, inner = "", cls, id) {
  return '<form method="post" action="/edit" autocomplete="off"' +
    (cls ? ' class="' + esc(cls) + '"' : "") +
    (id ? ' id="' + esc(id) + '"' : "") +
    '>' +
    Object.entries({ back, ...fields })
      .map(([k, v]) =>
        '<input type="hidden" name="' + esc(k) +
        '" value="' + esc(v) + '">'
      ).join("") +
    inner + "</form>";
}

export function addForm(tmdbId, status, back, label) {
  const inner =
    select("status", "Add as", STATUSES.map(v => [v, v]), status) +
    '<button name="do" value="add">' + esc(label) + "</button>";

  return form(back, { tmdb: tmdbId }, inner, "act");
}

function select(name, label, options, current) {
  return '<select name="' + esc(name) +
    '" aria-label="' + esc(label) + '">' +
    options.map(([text, value]) =>
      '<option value="' + esc(value) + '"' +
      (value === current ? " selected" : "") +
      ">" + esc(text) + "</option>"
    ).join("") +
    "</select>";
}

function numbers(prefix, values, current) {
  const valid = values.filter(n =>
    Number.isSafeInteger(Number(n)) && Number(n) >= 0
  );

  if (
    Number.isSafeInteger(Number(current)) &&
    Number(current) >= 0
  ) {
    valid.push(Number(current));
  }

  return [...new Set(valid)]
    .sort((a, b) => a - b)
    .map(n => [prefix + n, n]);
}

const upTo = last =>
  Array.from(
    { length: Math.max(0, Math.min(Number(last) || 0, 1000)) },
    (_, i) => i + 1
  );

// The list shows the short form; the show page shows every control.
export function controls(x, seasons = [], back, full) {
  seasons = Array.isArray(seasons) ? seasons : [];

  const next = '<button name="do" value="next">+ Ep</button>';

  const status = select(
    "status",
    "Status of " + x.name,
    STATUSES.map(v => [v, v]),
    x.status
  );

  let inner = next + status;

  if (full) {
    const now = seasons.find(y => y.n === x.s);

    const seasonNumbers = seasons.length
      ? seasons.map(y => y.n)
      : upTo(Math.max(Number(x.s) + 3 || 0, 10));

    const episodeCount = Number(now?.count);

    inner =
      select(
        "s",
        "Season of " + x.name,
        numbers("Season ", seasonNumbers, x.s),
        x.s
      ) +
      select(
        "e",
        "Episode of " + x.name,
        numbers(
          "Episode ",
          upTo(
            Number.isSafeInteger(episodeCount) && episodeCount > 0
              ? episodeCount
              : Math.max(Number(x.e) + 10 || 0, 30)
          ),
          x.e
        ),
        x.e
      ) +
      next +
      status +
      '<button name="do" value="remove" data-confirm="' +
      esc("Remove " + x.name + "?") +
      '" aria-label="' + esc("Remove " + x.name) +
      '">Remove</button>';
  }

  return form(back, { id: x.id, changed: "" }, inner, "act");
}

export const hex = bytes =>
  Array.from(bytes, b =>
    b.toString(16).padStart(2, "0")
  ).join("");

// A search result, the same in suggestions and on the search page.
export function result(x, have, back) {
  const year = String(x.first_air_date || "").slice(0, 4);
  const id = Number(x.id);

  const details =
    "<br><small>" + esc(year) + "</small>" +
    (have.has(x.id)
      ? '<br><small>In ' + esc(have.get(x.id)) + "</small>"
      : "<br>" + addForm(id, "Watching", back, "Add"));

  return row(
    "/show/" + (Number.isSafeInteger(id) && id > 0 ? id : ""),
    x.poster_path,
    x.name,
    details
  );
}
