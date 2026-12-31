import { readBody, redirect, sameOrigin } from "./http.js";
import { isOwner } from "./auth.js";
import { STATUSES, clean, readList, toTop } from "./list.js";
import { infoFrom, showInfo, tmdb } from "./tmdb.js";
import { airKey, canFinish, progress } from "./progress.js";
import { record } from "./diary.js";

export async function edit(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { allow: "POST" } });
  if (!sameOrigin(request) || !(await isOwner(request, env))) return new Response("Read only", { status: 403 });
  const body = await readBody(request, 4096);
  if (body === null) return new Response("Request too large", { status: 413 });
  const f = new URLSearchParams(body);
  const action = f.get("do") || f.get("changed");
  if (!["add", "remove", "next", "status", "s", "e"].includes(action)) return new Response("Bad request", { status: 400 });
  const value = f.get(action);
  if ((action === "add" || action === "status") && !STATUSES.includes(f.get("status"))) return new Response("Bad request", { status: 400 });
  if ((action === "s" || action === "e") && !/^[0-9]{1,4}$/.test(value || "")) return new Response("Bad request", { status: 400 });
  const wanted = f.get("back") || "";
  const back = /^(\?tab=[a-z-]{1,20}|show\/[0-9]{1,9}|search\?q=[A-Za-z0-9%._~+*!'()-]{1,900})?$/.test(wanted) ? wanted : "";
  const id = Number(f.get("id"));

  // Show details come from TMDB, never from the form.
  let added, info, change = null;
  if (action === "add") {
    const tmdbId = f.get("tmdb") || "";
    if (!/^[0-9]{1,9}$/.test(tmdbId)) return new Response("Bad request", { status: 400 });
    const r = await tmdb(env, "tv/" + tmdbId, {});
    if (!r.data || !r.data.name) return new Response("Could not reach TMDB. Go back and try again.", { status: 502 });
    const addedInfo = infoFrom(r.data);
    if (f.get("status") === "Finished" && !canFinish(addedInfo)) return new Response("This season is still airing, so it can't be finished.", { status: 400 });
    added = clean({ aired: airKey(addedInfo), id: Date.now(), tmdb: r.data.id, name: r.data.name, poster: r.data.poster_path, s: 1, e: 0, status: f.get("status") });
    if (added.status === "Finished" && addedInfo.last) { added.s = addedInfo.last.s; added.e = addedInfo.last.e; }
  }

  // Retry if the list changed between reading and writing.
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readList(env);
    const all = current.shows || [];
    const x = all.find(y => y.id === id);
    if (action === "add") {
      if (all.some(y => y.tmdb === added.tmdb)) return redirect("/" + back);
      if (all.length >= 500) return new Response("The list is full", { status: 400 });
      all.unshift(added);
    } else if (!x) {
      return redirect("/" + back);
    } else if (action === "remove") {
      all.splice(all.indexOf(x), 1);
    } else {
      if (info === undefined) info = x.tmdb ? await showInfo(env, x.tmdb) : null;
      if (!info && x.tmdb && action === "status" && value === "Finished") return new Response("Could not reach TMDB. Try again.", { status: 502 });
      if (info && !canFinish(info) && action === "status" && value === "Finished") return new Response("This season is still airing, so it can't be finished.", { status: 400 });
      if (info && !x.aired) x.aired = airKey(info);
      const old = JSON.stringify(clean(x));
      change = progress(x, action, value, info);
      if (JSON.stringify(clean(x)) !== old) toTop(all, x);
    }
    const done = await env.DB.prepare("UPDATE list SET data = ?1, version = version + 1 WHERE id = 1 AND version = ?2")
      .bind(JSON.stringify(all.map(clean)), current.version).run();
    if (done.meta.changes) {
      if (change) await record(request, env, x, change);
      return redirect("/" + back);
    }
  }
  return new Response("The list is busy. Go back and try again.", { status: 409 });
}
