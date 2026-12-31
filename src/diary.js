import { esc, row } from "./ui.js";
import { DIARY_SCRIPT } from "./client.js";
import { readBody, redirect, sameOrigin } from "./http.js";
import { isOwner } from "./auth.js";
import { infoFrom, tmdb } from "./tmdb.js";
import { saveList, toTop } from "./list.js";
import { caughtUp } from "./progress.js";

export function today(request) {
  const format = zone => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  try { return format((request.cf && request.cf.timezone) || "Asia/Kolkata"); } catch { return format("Asia/Kolkata"); }
}
function validDate(v) {
  if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= "1900-01-01" && v <= "2100-12-31";
}
function entryHtml(x, back, full) {
  const range = x.first_e && x.first_e < x.e;
  const episode = x.e === null ? "" : (range ? "Episodes " + x.first_e + "–" : "Episode ") + x.e;
  const pos = [x.s === null ? "" : "Season " + x.s, episode].filter(Boolean).join(" · ");
  const date = [x.watched, x.rewatch ? "↻ Rewatch" : ""].filter(Boolean).join(" · ");
  const details = "<br><small>" + esc(date) + (pos ? "<br>" + esc(pos) : "") + "</small>" + (x.note ? '<p class="note">' + esc(x.note) + "</p>" : "")
    + '<form method="post" action="/log" class="act"><input type="hidden" name="back" value="' + back + '"><input type="hidden" name="id" value="' + Number(x.id) + '"><button name="do" value="delete">Delete</button></form>';
  return full ? row("/show/" + Number(x.tmdb), x.poster, x.name, details) : '<div class="entry"><div>' + details.slice(4) + "</div></div>";
}
export async function diarySection(request, env, tmdbId, mine) {
  const rows = (await env.DB.prepare("SELECT * FROM diary WHERE tmdb = ?1 ORDER BY watched DESC, id DESC LIMIT 100").bind(tmdbId).all()).results;
  return "<h2>Diary</h2>"
    + '<form method="post" action="/log" class="log" autocomplete="off"><input type="hidden" name="tmdb" value="' + tmdbId + '">'
    + '<input type="date" name="watched" aria-label="Date watched" value="' + today(request) + '" required>'
    + '<div class="se"><label>Season <input type="number" name="s" min="0" max="999" value="' + (mine ? mine.s : "") + '"></label>'
    + '<label>Episode <input type="number" name="e" min="0" max="9999" value="' + (mine ? mine.e : "") + '"></label></div>'
    + '<textarea name="note" rows="3" maxlength="1000" placeholder="Note (optional)" aria-label="Note"></textarea>'
    + '<label><input type="checkbox" name="rewatch" value="1"> Rewatch</label>'
    + '<button name="do" value="add">Log</button></form>'
    + (rows.length ? "<details><summary>Logs <small>" + rows.length + "</small></summary>" + rows.map(x => entryHtml(x, "show", false)).join("") + "</details>" : "") + DIARY_SCRIPT;
}
export async function logEntry(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request) || !(await isOwner(request, env))) return new Response("Read only", { status: 403 });
  const body = await readBody(request, 16384);
  if (body === null) return new Response("Request too large", { status: 413 });
  const f = new URLSearchParams(body);
  const bad = () => new Response("Bad request", { status: 400 });

  if (f.get("do") === "delete") {
    const id = f.get("id") || "";
    if (!/^[0-9]{1,12}$/.test(id)) return bad();
    const row = await env.DB.prepare("DELETE FROM diary WHERE id = ?1 RETURNING tmdb").bind(Number(id)).first();
    return redirect(row && f.get("back") === "show" ? "/show/" + Number(row.tmdb) : "/?tab=diary");
  }
  if (f.get("do") !== "add") return bad();
  const tmdbId = f.get("tmdb") || "";
  const watched = f.get("watched") || "";
  const s = f.get("s") || "", e = f.get("e") || "";
  if (!/^[0-9]{1,9}$/.test(tmdbId) || !validDate(watched) || !/^[0-9]{0,3}$/.test(s) || !/^[0-9]{0,4}$/.test(e)) return bad();
  const note = (f.get("note") || "").replace(/\r\n/g, "\n").trim().slice(0, 1000);
  // Name and poster come from TMDB, never from the form.
  const r = await tmdb(env, "tv/" + tmdbId, {});
  if (!r.data || !r.data.name) return new Response("Could not reach TMDB. Go back and try again.", { status: 502 });
  const poster = /^\/[A-Za-z0-9._-]{1,100}$/.test(r.data.poster_path || "") ? r.data.poster_path : null;
  if (s !== "" && e !== "") await env.DB.prepare("DELETE FROM diary WHERE tmdb = ?1 AND watched = ?2 AND s = ?3 AND e = ?4 AND first_e = ?4 AND auto = 1").bind(Number(tmdbId), watched, Number(s), Number(e)).run();
  await env.DB.prepare("INSERT INTO diary (tmdb, name, poster, watched, s, e, note, rewatch) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)")
    .bind(Number(tmdbId), String(r.data.name).slice(0, 100), poster, watched, s === "" ? null : Number(s), e === "" ? null : Number(e), note, f.get("rewatch") ? 1 : 0).run();
  const info = infoFrom(r.data);
  await saveList(env, all => {
    const x = all.find(y => y.tmdb === Number(tmdbId));
    if (!x) return false;
    const ns = Number(s), ne = Number(e);
    if (!f.get("rewatch") && s !== "" && e !== "" && (ns > x.s || (ns === x.s && ne > x.e))) {
      x.s = ns; x.e = ne; x.fresh = false;
      x.status = info.ended && caughtUp(x, info) ? "Finished" : "Watching";
    }
    toTop(all, x);
  });
  return redirect("/?tab=diary");
}
// One automatic diary entry per show, season and day.
export async function record(request, env, x, change) {
  if (!change || !x.tmdb) return;
  const day = today(request);
  const row = await env.DB.prepare("SELECT id, first_e, e FROM diary WHERE tmdb = ?1 AND watched = ?2 AND s = ?3 AND auto = 1").bind(x.tmdb, day, change.s).first();
  if (change.undo) {
    if (!row) return;
    if (row.first_e > change.to) await env.DB.prepare("DELETE FROM diary WHERE id = ?1").bind(row.id).run();
    else await env.DB.prepare("UPDATE diary SET e = ?2 WHERE id = ?1").bind(row.id, Math.min(row.e, change.to)).run();
  } else if (row) {
    await env.DB.prepare("UPDATE diary SET first_e = ?2, e = ?3 WHERE id = ?1").bind(row.id, Math.min(row.first_e, change.from), Math.max(row.e, change.to)).run();
  } else {
    await env.DB.prepare("INSERT INTO diary (tmdb, name, poster, watched, s, e, note, rewatch, first_e, auto) VALUES (?1, ?2, ?3, ?4, ?5, ?6, '', 0, ?7, 1)")
      .bind(x.tmdb, x.name, x.poster, day, change.s, change.to, change.from).run();
  }
}
export async function diaryList(env, url) {
  const page = Math.min(9999, Math.max(1, Math.floor(Number(url.searchParams.get("page"))) || 1));
  const rows = (await env.DB.prepare("SELECT * FROM diary ORDER BY watched DESC, id DESC LIMIT 51 OFFSET ?1").bind((page - 1) * 50).all()).results;
  let month = "", items = "";
  for (const x of rows.slice(0, 50)) {
    const m = new Date(x.watched + "T00:00:00Z").toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    if (m !== month) { month = m; items += "<h2>" + esc(m) + "</h2>"; }
    items += entryHtml(x, "diary", true);
  }
  const pager = (page > 1 ? '<a href="/?tab=diary&page=' + (page - 1) + '">← Newer</a> ' : "") + (rows.length > 50 ? '<a href="/?tab=diary&page=' + (page + 1) + '">Older →</a>' : "");
  return (items || '<p class="muted">No entries yet.</p>') + "<p>" + pager + "</p>" + DIARY_SCRIPT;
}
