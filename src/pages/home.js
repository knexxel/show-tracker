import { isOwner } from "../auth.js";
import { STATUSES, readList, slug } from "../list.js";
import { shows, tmdb } from "../tmdb.js";
import { addForm, controls, esc, image } from "../ui.js";
import { html } from "../http.js";
import { CSS, DIARY_CSS } from "../styles.js";
import { diaryList } from "../diary.js";
import { EDIT_SCRIPT, suggestScript } from "../client.js";

export async function home(request, url, env) {
  const owner = await isOwner(request, env);
  const saved = (await readList(env)).shows || [];
  const tab = STATUSES.find(s => slug(s) === url.searchParams.get("tab")) || "Watching";
  const diaryTab = owner && url.searchParams.get("tab") === "diary";
  const back = diaryTab ? "?tab=diary" : tab === "Watching" ? "" : "?tab=" + slug(tab);
  const visible = diaryTab ? [] : saved.filter(x => x.status === tab);
  const items = visible.map(x => {
    const link = x.tmdb ? "/show/" + x.tmdb : "";
    const cover = link ? '<a href="' + link + '" aria-label="' + esc("Details for " + x.name) + '">' + image(x.poster) + "</a>" : image(x.poster);
    const title = link ? '<a href="' + link + '"><b>' + esc(x.name) + "</b></a>" : "<b>" + esc(x.name) + "</b>";
    const at = x.e ? "S" + x.s + " E" + x.e : "Not started";
    return '<div class="entry" id="s' + x.id + '">' + cover + "<div>" + title + "<br><small>" + at + (x.fresh ? " · New episodes" : "") + "</small>"
      // Shows without a show page keep every control here.
      + (owner ? controls(x, [], back, !x.tmdb) : "") + "</div></div>";
  }).join("");
  const tabs = STATUSES.map(s => '<a href="/' + (s === "Watching" ? "" : "?tab=" + slug(s)) + '"' + (s === tab && !diaryTab ? ' aria-current="page"' : "") + ">" + s + "</a>").join("")
    + (owner ? '<a href="/?tab=diary"' + (diaryTab ? ' aria-current="page"' : "") + ">Diary</a>" : "");
  const account = owner ? '<form method="post" action="/logout" class="logout"><button>Log out</button></form>' : '<a href="/login">Log in</a>';
  const search = owner ? '<form id="add" method="get" action="/search"><input id="name" name="q" placeholder="Search shows" aria-label="Show name" required maxlength="100" autocomplete="off"><button>Search</button></form><div id="results"></div>' : "";
  return html('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shows</title><style>' + CSS + DIARY_CSS + "</style></head><body>"
    + '<div class="top"><h1>Shows</h1>' + account + "</div>" + search
    + "<nav>" + tabs + "</nav>"
    + (diaryTab ? await diaryList(env, url) : items || "<p>Nothing here yet.</p>")
    + (owner ? EDIT_SCRIPT + "<script>(" + suggestScript.toString() + ")()</script>" : "")
    + "</body></html>");
}
export async function suggest(request, url, env) {
  if (!(await isOwner(request, env))) return new Response("Log in first", { status: 401 });
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return new Response("Bad request", { status: 400 });
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("TMDB is unavailable", { status: 502 });
  const have = new Map(((await readList(env)).shows || []).map(x => [x.tmdb, x.status]));
  return html(shows(r.data).slice(0, 5).map(x => {
    const year = String(x.first_air_date || "").slice(0, 4);
    return '<div class="entry">' + image(x.poster_path) + '<div><a href="/show/' + Number(x.id) + '"><b>' + esc(x.name) + "</b></a><br><small>" + esc(year) + "</small>"
      + (have.has(x.id) ? "<br><small>In " + esc(have.get(x.id)) + "</small>" : addForm(x.id, "Watching", "", "Add")) + "</div></div>";
  }).join(""));
}
