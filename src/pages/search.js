import { isOwner } from "../auth.js";
import { redirect } from "../http.js";
import { shows, tmdb } from "../tmdb.js";
import { readList } from "../list.js";
import { esc, result } from "../ui.js";
import { BACK, page } from "../layout.js";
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
  const items = found.map(x => result(x, have, back)).join("");
  return page("Search", BACK + "<h1>Results for " + esc(q) + "</h1>" + (items || '<p class="muted">No shows found.</p>') + EDIT_SCRIPT);
}
