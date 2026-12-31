export const html = body => new Response(body, { headers: { "content-type": "text/html;charset=utf-8" } });
export const redirect = location => new Response(null, { status: 303, headers: { location } });
export const sameOrigin = request => request.headers.get("origin") === new URL(request.url).origin;
// Reads at most max bytes. Returns null if the body is larger.
export async function readBody(request, max) {
  if (Number(request.headers.get("content-length")) > max) return null;
  if (!request.body) return "";
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    size += value.byteLength;
    if (size > max) { await reader.cancel(); return null; }
    text += decoder.decode(value, { stream: true });
  }
}
