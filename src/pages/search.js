import { isOwner } from "../auth.js";
import { html, redirect } from "../http.js";
import { shows, tmdb } from "../tmdb.js";
import { readList } from "../list.js";
import { addForm, esc } from "../ui.js";
import { CONTROLS } from "../styles.js";
import { EDIT_SCRIPT } from "../client.js";

export async function searchPage(request, env) {
  const url = new URL(request.url);
  if (url.pathname !== "/search") return null;
  if (!(await isOwner(request, env))) return redirect("/login");
  const q = (url.searchParams.get("q") || "").trim().slice(0, 100);
  if (!q) return redirect("/");
  const r = await tmdb(env, "search/tv", { query: q });
  if (!r.data) return new Response("Search failed. Go back and try again.", { status: 502 });
  const found = shows(r.data);
  const have = new Map(((await readList(env)).shows || []).map(x => [x.tmdb, x.status]));
  const back = "search?q=" + encodeURIComponent(q);
  const items = found.map(x => '<li><a href="/show/' + Number(x.id) + '">' + (x.poster_path ? '<img alt="" src="https://image.tmdb.org/t/p/w185' + esc(x.poster_path) + '">' : '<span class="blank"></span>') + '</a><div><a href="/show/' + Number(x.id) + '"><b>' + esc(x.name) + '</b></a><div class="muted">' + esc(String(x.first_air_date || "").slice(0, 4)) + "</div>"
    + (have.has(x.id) ? '<div class="act"><button disabled>In ' + esc(have.get(x.id)) + '</button></div>' : addForm(x.id, "Watching", back, "Add")) + "</div></li>").join("");
  const page = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Search</title><style>'
    + ':root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4}@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#ededec;--muted:#8f8c87;--line:#2a2927}}'
    + 'body{margin:0 auto;max-width:34rem;padding:1.5rem 1rem;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}a{color:inherit;text-decoration:none}h1{font-size:1.25rem}.muted{color:var(--muted);font-size:.9rem}'
    + 'ul{list-style:none;margin:0;padding:0}li{display:flex;gap:.8rem;border-top:1px solid var(--line);padding:.8rem 0}img,.blank{display:block;width:80px;height:120px;object-fit:cover;border-radius:4px;background:var(--line)}' + CONTROLS + '</style></head><body>'
    + '<a href="/" data-back>← Back</a><h1>Results for ' + esc(q) + '</h1>' + (items ? "<ul>" + items + "</ul>" : "<p>No shows found.</p>")
    + EDIT_SCRIPT + '</body></html>';
  return html(page);
}
