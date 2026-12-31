export function caughtUp(x, info) {
  const last = info && info.last;
  if (!last) return false;
  if (x.s !== last.s) return x.s > last.s;
  const season = info.seasons.find(y => y.n === x.s);
  return x.e >= (season ? Math.min(last.e, season.count) : last.e);
}
// A show can be marked Finished once it has ended or its latest season has fully aired.
export function canFinish(info) {
  if (info.ended) return true;
  const season = info.last && info.seasons.find(y => y.n === info.last.s);
  return !!season && info.last.e >= season.count;
}
// Applies one change to a show. Returns the episodes newly watched or un-watched.
export function progress(x, action, value, info) {
  const before = { s: x.s, e: x.e };
  if (action === "status") {
    x.status = value;
    if (value === "Finished" && info && info.last) { x.s = info.last.s; x.e = info.last.e; }
    x.fresh = false;
    return null;
  }
  if (action === "s") {
    x.s = Number(value);
    x.e = 0;
    if (x.status === "Finished") x.status = "Watching";
    x.fresh = false;
    return null;
  }
  if (action === "e") x.e = Number(value);
  else {
    const season = info && info.seasons.find(y => y.n === x.s);
    if (season && x.e >= season.count) {
      const aired = !info.last || info.last.s > x.s;
      if (!aired || !info.seasons.some(y => y.n === x.s + 1)) return null;
      x.s++; x.e = 1;
    } else x.e++;
  }
  x.fresh = false;
  if (x.s === before.s && x.e < before.e) {
    if (x.status === "Finished" && !caughtUp(x, info)) x.status = "Watching";
    return { undo: true, s: x.s, to: x.e };
  }
  if (x.s === before.s && x.e === before.e) return null;
  x.status = info && info.ended && caughtUp(x, info) ? "Finished" : "Watching";
  return { s: x.s, from: x.s === before.s ? before.e + 1 : 1, to: x.e };
}
// Latest aired episode, stored as "season.episode".
export function airKey(info) { return info && info.last ? info.last.s + "." + info.last.e : undefined; }
export function newer(a, b) {
  const [s, e] = a.split(".").map(Number), [bs, be] = b.split(".").map(Number);
  return s > bs || (s === bs && e > be);
}
