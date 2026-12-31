// Returns null on timeout, network error, bad status or unreadable JSON.
export async function tmdb(env, path, params) {
  const target = new URL("https://api.themoviedb.org/3/" + path);
  target.search = new URLSearchParams({ ...params, api_key: env.TMDB_KEY }).toString();
  try {
    const r = await fetch(target, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return { status: r.status };
    const data = await r.json();
    return data && typeof data === "object" ? { status: 200, data } : { status: 502 };
  } catch {
    return { status: 504 };
  }
}
export const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === "object") : []);
export const shows = data => list(data.results).filter(x => Number.isInteger(x.id) && x.name);
export const seasonList = d => list(d.seasons).filter(x => x.season_number > 0 && x.episode_count).map(x => ({ n: x.season_number, count: x.episode_count }));
export async function seasonsOf(env, id) {
  const r = await tmdb(env, "tv/" + id, {});
  return r.data ? seasonList(r.data) : [];
}
// Status rules. s and e are the last season and episode watched.
export async function showInfo(env, id) {
  const r = await tmdb(env, "tv/" + id, {});
  return r.data ? infoFrom(r.data) : null;
}
export function infoFrom(data) {
  const last = data.last_episode_to_air;
  return { seasons: seasonList(data), ended: ["Ended", "Canceled"].includes(data.status), last: last && last.season_number > 0 ? { s: last.season_number, e: last.episode_number } : null };
}
