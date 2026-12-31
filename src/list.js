export const STATUSES = ["Watching", "On Hold", "Finished", "Plan to Watch"];
export const slug = status => status.toLowerCase().replaceAll(" ", "-");
export async function readList(env) {
  const row = await env.DB.prepare("SELECT data, version FROM list WHERE id = 1").first();
  if (!row) throw new Error("list row missing");
  // Damaged data is an error, never an empty list that could be saved over it.
  const saved = row.data === null ? null : JSON.parse(row.data);
  if (saved !== null && !Array.isArray(saved)) throw new Error("list data damaged");
  return { shows: saved && saved.filter(valid).map(clean), version: row.version };
}
function valid(x) {
  return !!x && typeof x === "object" && typeof x.name === "string" && x.name.trim() !== "";
}
export function clean(x) {
  const int = (v, min, max) => Math.min(max, Math.max(min, Math.floor(Number(v)) || min));
  return {
    id: Number(x.id) || 0,
    fresh: x.fresh ? true : undefined,
    aired: /^[0-9]{1,3}\.[0-9]{1,4}$/.test(x.aired) ? x.aired : undefined,
    tmdb: Number.isInteger(x.tmdb) && x.tmdb > 0 ? x.tmdb : undefined,
    poster: typeof x.poster === "string" && /^\/[A-Za-z0-9._-]{1,100}$/.test(x.poster) ? x.poster : null,
    name: String(x.name).slice(0, 100),
    s: int(x.s, 1, 999),
    e: int(x.e, 0, 9999),
    status: STATUSES.includes(x.status) ? x.status : "Watching",
  };
}
// Read, change and save the list, retrying if it changed in between. change() returns false to skip saving.
export async function saveList(env, change) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const current = await readList(env);
    const all = current.shows || [];
    if (change(all) === false) return true;
    const done = await env.DB.prepare("UPDATE list SET data = ?1, version = version + 1 WHERE id = 1 AND version = ?2")
      .bind(JSON.stringify(all.map(clean)), current.version).run();
    if (done.meta.changes) return true;
  }
  return false;
}
export function toTop(all, x) { all.splice(all.indexOf(x), 1); all.unshift(x); }
