import { episodesOf, list, seasonList, tmdb } from "../tmdb.js";
import { isOwner } from "../auth.js";
import { readList } from "../list.js";
import { addForm, controls, esc, image } from "../ui.js";
import { BACK, page } from "../layout.js";
import { diarySection, today } from "../diary.js";
import { EDIT_SCRIPT } from "../client.js";

// "Next episode in N days". Empty if there is no date or it has passed.
export function nextIn(date, from) {
  const days = date ? Math.round((Date.parse(date) - Date.parse(from)) / 86400000) : -1;
  if (days < 0) return "";
  return "Next episode " + (days === 0 ? "today" : days === 1 ? "tomorrow" : "in " + days + " days");
}
export async function detail(request, url, env) {
  const m = url.pathname.match(/^\/show\/([0-9]{1,9})$/);
  if (!m) return null;
  const r = await tmdb(env, "tv/" + m[1], { append_to_response: "credits,images" });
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
  if (owner) progress = mine ? controls(mine, seasonList(d), back, true) : addForm(Number(m[1]), "Plan to Watch", back, "Add");
  else if (mine) progress = '<p class="muted">' + esc(mine.status + " · Season " + mine.s + " · Episode " + mine.e) + "</p>";
  const img = (size, path) => "https://image.tmdb.org/t/p/" + size + path;
  const year = String(d.first_air_date || "").slice(0, 4);
  const rating = Number(d.vote_average) ? "★ " + Number(d.vote_average).toFixed(1) : "";
  // The original broadcaster, as TMDB lists it first.
  const network = list(d.networks)[0];
  // Alternate posters and backdrops, shown collapsed below the seasons.
  const pick = items => list(items).filter(i => i.file_path).slice(0, 12);
  const tag = (i, size, cls) => '<img class="' + cls + '" loading="lazy" alt="" referrerpolicy="no-referrer" src="' + esc(img(size, i.file_path)) + '">';
  const posters = pick(d.images && d.images.posters), backdrops = pick(d.images && d.images.backdrops);
  const imageCount = posters.length + backdrops.length;
  const images = imageCount ? '<details><summary>Images <small>' + imageCount + '</small></summary><div class="gallery">'
    + posters.map(i => tag(i, "w342", "art")).join("") + backdrops.map(i => tag(i, "w780", "art wide")).join("") + "</div></details>" : "";
  const genres = list(d.genres).map(g => '<span class="chip">' + esc(g.name) + "</span>").join("");
  const seasons = await seasonsHtml(env, Number(m[1]), list(d.seasons), mine);
  const cast = list(d.credits && d.credits.cast).slice(0, 8).map(c => "<li><span>" + esc(c.name) + "</span><span>" + esc(c.character) + "</span></li>").join("");
  const next = nextIn(d.next_episode_to_air?.air_date, today(request));
  return page(d.name, BACK
    + '<div class="head">' + image(d.poster_path)
    + "<div><h1>" + esc(d.name) + "</h1>"
    + (year ? '<div class="year">' + esc(year) + "</div>" : "")
    + (rating ? '<div class="rating">' + rating + "</div>" : "")
    + (genres ? '<div class="chips">' + genres + "</div>" : "")
    + (network && network.name ? '<span class="badge">' + esc(network.name) + "</span>" : "") + "</div></div>"
    + (next ? '<p class="muted">' + next + "</p>" : "")
    + progress
    + "<p>" + esc(d.overview) + "</p>"
    + (owner ? await diarySection(request, env, Number(m[1]), mine) : "")
    + images
    + (seasons ? "<h2>Seasons</h2>" + seasons : "")
    + (cast ? "<h2>Cast</h2><ul>" + cast + "</ul>" : "")
    + EDIT_SCRIPT);
}
// One block per season, collapsed by default, with watched episodes ticked.
async function seasonsHtml(env, id, all, mine) {
  // Specials (season 0) go last.
  const seasons = all.filter(s => Number.isInteger(s.season_number) && s.episode_count)
    .sort((a, b) => (a.season_number || 1000) - (b.season_number || 1000));
  if (!seasons.length) return "";
  const episodes = await episodesOf(env, id, seasons.map(s => s.season_number));
  return seasons.map(s => {
    const n = s.season_number;
    const rows = (episodes.get(n) || []).map(ep => {
      const seen = mine && n > 0 && (n < mine.s || (n === mine.s && ep.episode_number <= mine.e));
      // TMDB leaves the runtime empty for some episodes.
      const meta = [ep.air_date, ep.runtime > 0 ? ep.runtime + " min" : ""].filter(Boolean).join(" · ");
      return "<li><span>" + (seen ? "✓ " : "") + esc(ep.episode_number) + ". " + esc(ep.name) + "</span><span>" + esc(meta) + "</span></li>";
    }).join("");
    return "<details><summary>" + esc(s.name) + " <small>" + esc(s.episode_count) + " episodes</small></summary>"
      + (rows ? "<ul>" + rows + "</ul>" : "<p>Episode titles are unavailable right now.</p>") + "</details>";
  }).join("");
}
