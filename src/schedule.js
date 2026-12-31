import { readList, saveList, toTop } from "./list.js";
import { showInfo } from "./tmdb.js";
import { airKey, caughtUp, newer } from "./progress.js";

// Scheduled: shows with newly aired episodes go to the top. 40 per run, to stay within request limits.
export async function checkNewEpisodes(env, time) {
  const tracked = ((await readList(env)).shows || []).filter(x => x.tmdb);
  if (!tracked.length) return;
  const start = tracked.length > 40 ? (Math.floor(time / 21600000) * 40) % tracked.length : 0;
  const batch = tracked.slice(start).concat(tracked.slice(0, start)).slice(0, 40);
  const infos = new Map(await Promise.all(batch.map(async x => [x.id, await showInfo(env, x.tmdb)])));
  await saveList(env, all => {
    const moved = [];
    let changed = false;
    for (const x of all) {
      const info = infos.get(x.id), key = airKey(info);
      if (!key) continue;
      const isNew = !!x.aired && newer(key, x.aired);
      if (x.aired !== key) { x.aired = key; changed = true; }
      if (x.status === "Finished" && (!info.ended || !caughtUp(x, info))) { x.status = "Watching"; changed = true; }
      if (isNew) { x.fresh = true; moved.push(x); }
    }
    for (const x of moved.reverse()) toTop(all, x);
    return changed || moved.length > 0;
  });
}
