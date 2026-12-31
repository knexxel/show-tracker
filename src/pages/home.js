import { isOwner } from "../auth.js";
import { STATUSES, readList, slug } from "../list.js";
import { seasonsOf, shows, tmdb } from "../tmdb.js";
import { controls, esc, form, image } from "../ui.js";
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
  // Real season and episode counts for the first 30 shows, to stay within the Worker's request limit.
  const seasons = await Promise.all(visible.map((x, i) => (owner && x.tmdb && i < 30 ? seasonsOf(env, x.tmdb) : [])));
  const items = visible.map((x, i) => {
    const link = x.tmdb ? "/show/" + x.tmdb : "";
    const cover = link ? '<a class="cover" href="' + link + '" aria-label="' + esc("Details for " + x.name) + '">' + image(x.poster) + "</a>" : image(x.poster);
    const title = link ? '<a href="' + link + '">' + esc(x.name) + "</a>" : esc(x.name);
    return '<li id="s' + x.id + '">' + cover + '<div class="row"><span class="title">' + title + (x.fresh ? ' <small class="pos">New episodes</small>' : "") + "</span></div>"
      + (owner ? controls(x, seasons[i], back, false) : '<div class="row"><span class="pos">S' + x.s + " E" + x.e + "</span></div>")
      + "</li>";
  }).join("");
  const tabs = STATUSES.map(s => '<a href="/' + (s === "Watching" ? "" : "?tab=" + slug(s)) + '"' + (s === tab && !diaryTab ? ' aria-current="page"' : "") + ">" + s + "</a>").join("")
    + (owner ? '<a href="/?tab=diary"' + (diaryTab ? ' aria-current="page"' : "") + ">Diary</a>" : "");
  const account = owner ? '<form method="post" action="/logout" class="logout"><button>Log out</button></form>' : '<a href="/login">Log in</a>';
  const search = owner ? '<form id="add" method="get" action="/search"><input id="name" name="q" placeholder="Search shows" aria-label="Show name" required maxlength="100" autocomplete="off"><button>Search</button></form><div id="results"></div>' : "";
  return html('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Shows</title><style>' + CSS + DIARY_CSS + "</style></head><body>"
    + '<div class="top"><h1>Shows</h1>' + account + "</div>" + search
    + "<nav>" + tabs + "</nav>"
    + (diaryTab ? await diaryList(env, url) : "<ul>" + items + "</ul>" + (items ? "" : "<p>Nothing here yet.</p>"))
    + (owner ? EDIT_SCRIPT + "<script>(" + suggestScript.toString() + ")()</script>" : "")
    + "</body></html>");
}
export async function suggest(request, url, env) {
  if (!(await isOwner(request, env))) return new Response("Log in first", { status: 401 });
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return new Response("Bad request", { status: 400 });
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("TMDB is unavailable", { status: 502 });
  return html(shows(r.data).slice(0, 5).map(x => {
    const year = String(x.first_air_date || "").slice(0, 4);
    return form("", { tmdb: x.id, status: "Watching" }, '<button name="do" value="add">' + image(x.poster_path) + "<span>" + esc(x.name + (year ? " (" + year + ")" : "")) + "</span></button>");
  }).join(""));
}
