import { isOwner } from "../auth.js";
import { STATUSES, readList, slug } from "../list.js";
import { shows, tmdb } from "../tmdb.js";
import { controls, result, row } from "../ui.js";
import { page } from "../layout.js";
import { html } from "../http.js";
import { diaryList } from "../diary.js";
import { EDIT_SCRIPT, suggestScript } from "../client.js";

export async function home(request, url, env) {
  const owner = await isOwner(request, env);
  // The list is private: visitors only get the login link.
  if (!owner) return page("Shows", '<div class="top"><h1>Shows</h1><a href="/login">Log in</a></div><p class="muted">Log in to see your shows.</p>');
  const saved = (await readList(env)).shows || [];
  const tab = STATUSES.find(s => slug(s) === url.searchParams.get("tab")) || "Watching";
  const diaryTab = url.searchParams.get("tab") === "diary";
  const back = diaryTab ? "?tab=diary" : tab === "Watching" ? "" : "?tab=" + slug(tab);
  const visible = diaryTab ? [] : saved.filter(x => x.status === tab);
  const items = visible.map(x => {
    const at = x.e ? "Season " + x.s + " · Episode " + x.e : "Not started";
    // Shows without a show page keep every control here.
    return row(x.tmdb ? "/show/" + x.tmdb : "", x.poster, x.name,
      "<br><small>" + at + (x.fresh ? " · New episodes" : "") + "</small>" + controls(x, [], back, !x.tmdb), "s" + x.id);
  }).join("");
  const tabs = STATUSES.map(s => '<a href="/' + (s === "Watching" ? "" : "?tab=" + slug(s)) + '"' + (s === tab && !diaryTab ? ' aria-current="page"' : "") + ">" + s + "</a>").join("")
    + '<a href="/?tab=diary"' + (diaryTab ? ' aria-current="page"' : "") + ">Diary</a>";
  const account = '<form method="post" action="/logout"><button class="plain">Log out</button></form>';
  const search = '<form id="add" class="bar" method="get" action="/search"><input id="name" name="q" placeholder="Search shows" aria-label="Show name" required maxlength="100" autocomplete="off"><button>Search</button></form><div id="results"></div>';
  return page("Shows", '<div class="top"><h1>Shows</h1>' + account + "</div>" + search
    + "<nav>" + tabs + "</nav>"
    + (diaryTab ? await diaryList(env, url) : items || '<p class="muted">Nothing here yet.</p>')
    + EDIT_SCRIPT + "<script>(" + suggestScript.toString() + ")()</script>");
}
export async function suggest(request, url, env) {
  if (!(await isOwner(request, env))) return new Response("Log in first", { status: 401 });
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return new Response("Bad request", { status: 400 });
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("TMDB is unavailable", { status: 502 });
  const have = new Map(((await readList(env)).shows || []).map(x => [x.tmdb, x.status]));
  return html(shows(r.data).slice(0, 5).map(x => result(x, have, "")).join(""));
}
