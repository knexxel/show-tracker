import { CSS } from "./styles.js";
import { esc } from "./ui.js";

// The frame shared by every page.
export function page(title, body, status = 200) {
  return new Response('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(title) + "</title><style>" + CSS + "</style></head><body>" + body + "</body></html>",
    { status, headers: { "content-type": "text/html;charset=utf-8" } });
}
export const BACK = '<a class="back" href="/" data-back>← Back</a>';
