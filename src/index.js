import { checkNewEpisodes } from "./schedule.js";
import { secure } from "./security.js";
import { login, logout } from "./auth.js";
import { loginPage } from "./pages/login.js";
import { edit } from "./edit.js";
import { logEntry } from "./diary.js";
import { home, suggest } from "./pages/home.js";
import { redirect } from "./http.js";
import { searchPage } from "./pages/search.js";
import { detail } from "./pages/show.js";

export default {
  async scheduled(event, env) {
    await checkNewEpisodes(env, event.scheduledTime);
  },
  async fetch(request, env) {
    let res;
    try {
      res = await route(request, env);
    } catch (error) {
      console.error(error);
      res = new Response("Something went wrong. Try again.", { status: 500 });
    }
    return secure(res);
  },
};
async function route(request, env) {
  const url = new URL(request.url);
  if (url.pathname === "/login") {
    if (request.method === "POST") return login(request, env);
    return request.method === "GET" || request.method === "HEAD" ? loginPage("", 200) : new Response("Method not allowed", { status: 405 });
  }
  if (url.pathname === "/logout") return logout(request, env);
  if (url.pathname === "/edit") return edit(request, env);
  if (url.pathname === "/log") return logEntry(request, env);
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Method not allowed", { status: 405 });
  if (url.pathname === "/") return home(request, url, env);
  if (url.pathname === "/diary") return redirect("/?tab=diary");
  if (url.pathname === "/suggest") return suggest(request, url, env);
  const found = await searchPage(request, env) || await detail(request, url, env);
  return found || new Response("Not found", { status: 404 });
}
