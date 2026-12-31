import { episodesOf, list, seasonList, tmdb } from "../tmdb.js";
import { isOwner } from "../auth.js";
import { readList } from "../list.js";
import { addForm, controls, esc } from "../ui.js";
import { CONTROLS, DIARY_CSS } from "../styles.js";
import { diarySection } from "../diary.js";
import { EDIT_SCRIPT } from "../client.js";

export async function detail(request, url, env) {
  const m = url.pathname.match(/^\/show\/([0-9]{1,9})$/);
  if (!m) return null;
  const r = await tmdb(env, "tv/" + m[1], { append_to_response: "credits" });
  if (!r.data || !r.data.name) return new Response("Could not load this show", { status: r.status === 404 ? 404 : 502 });
  const d = r.data;
  let mine, owner = false;
  try {
    owner = await isOwner(request, env);
    mine = ((await readList(env)).shows || []).find(x => x.tmdb === Number(m[1]));
  } catch (error) {
    console.error(error);
  }
  const back = "show/" + Number(m[1]);
  let progress = "";
  if (owner) progress = mine ? controls(mine, seasonList(d), back, true) : addForm(Number(m[1]), "Plan to Watch", back, "+ Add to list");
  else if (mine) progress = "<p>" + esc(mine.status + " · S" + mine.s + " E" + mine.e) + "</p>";
  const img = (size, path) => "https://image.tmdb.org/t/p/" + size + path;
  const facts = [(d.first_air_date || "").slice(0, 4), d.status, Number(d.vote_average) ? "★ " + Number(d.vote_average).toFixed(1) : ""].filter(Boolean).join(" · ");
  const seasons = await seasonsHtml(env, Number(m[1]), list(d.seasons), mine);
  const cast = list(d.credits && d.credits.cast).slice(0, 8).map(c => "<li><span>" + esc(c.name) + "</span><span>" + esc(c.character) + "</span></li>").join("");
  const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(d.name) + '</title><style>'
    + ':root{--bg:#fafaf9;--fg:#1c1917;--muted:#78716c;--line:#e7e5e4}@media (prefers-color-scheme:dark){:root{--bg:#111110;--fg:#ededec;--muted:#8f8c87;--line:#2a2927}}'
    + 'body{margin:0 auto;max-width:34rem;padding:1.5rem 1rem;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}a{color:var(--muted)}h1{font-size:1.25rem;margin:0}h2{font-size:1rem;margin:1.5rem 0 .5rem}'
    + '.head{display:flex;gap:1rem;margin-top:1rem}.head img{width:120px;height:180px;object-fit:cover;border-radius:8px;flex:none}.muted{color:var(--muted);font-size:.9rem}.back{width:100%;border-radius:8px;margin-top:1rem;display:block}'
    + 'ul{list-style:none;margin:0;padding:0}li{display:flex;justify-content:space-between;gap:1rem;border-top:1px solid var(--line);padding:.5rem 0}li span+span{color:var(--muted);text-align:right;white-space:nowrap}details{border-top:1px solid var(--line)}summary{cursor:pointer;padding:.6rem 0;font-weight:600}summary small{color:var(--muted);font-weight:400}' + CONTROLS + DIARY_CSS + '</style></head><body>'
    + '<a href="/" data-back>← Back</a>'
    + (d.backdrop_path ? '<img class="back" alt="" src="' + esc(img("w780", d.backdrop_path)) + '">' : "")
    + '<div class="head">' + (d.poster_path ? '<img alt="" src="' + esc(img("w342", d.poster_path)) + '">' : "")
    + '<div><h1>' + esc(d.name) + '</h1><div class="muted">' + esc(facts) + '</div><div class="muted">' + esc(list(d.genres).map(g => g.name).join(", ")) + '</div><div id="edit">' + progress + '</div></div></div>'
    + '<p>' + esc(d.overview) + '</p>'
    + (seasons ? "<h2>Seasons</h2>" + seasons : "")
    + (owner ? await diarySection(request, env, Number(m[1]), mine) : "")
        + (cast ? "<h2>Cast</h2><ul>" + cast + "</ul>" : "")
    + EDIT_SCRIPT + '</body></html>';
  return new Response(html, { headers: { "content-type": "text/html;charset=utf-8" } });
}
// One collapsible block per season, with the current one open and watched episodes ticked.
async function seasonsHtml(env, id, all, mine) {
  // Specials (season 0) go last.
  const seasons = all.filter(s => Number.isInteger(s.season_number) && s.episode_count)
    .sort((a, b) => (a.season_number || 1000) - (b.season_number || 1000));
  if (!seasons.length) return "";
  const episodes = await episodesOf(env, id, seasons.map(s => s.season_number));
  const open = mine ? mine.s : seasons[0].season_number;
  return seasons.map(s => {
    const n = s.season_number;
    const rows = (episodes.get(n) || []).map(ep => {
      const seen = mine && n > 0 && (n < mine.s || (n === mine.s && ep.episode_number <= mine.e));
      return "<li><span>" + (seen ? "✓ " : "") + esc(ep.episode_number) + ". " + esc(ep.name) + "</span><span>" + esc(ep.air_date) + "</span></li>";
    }).join("");
    return "<details" + (n === open ? " open" : "") + "><summary>" + esc(s.name) + " <small>" + esc(s.episode_count) + " episodes</small></summary>"
      + (rows ? "<ul>" + rows + "</ul>" : "<p>Episode titles are unavailable right now.</p>") + "</details>";
  }).join("");
}
