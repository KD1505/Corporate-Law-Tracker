// Interview Season Pass. Every address under /pass arrives here and returns 404 until PASS_STAGE is set.
import { appFromEnv } from '../engine/uk/season-pass/app.mjs';

let app;
async function handle(request) {
  try {
    app ||= appFromEnv(process.env);
    const url = new URL(request.url), path = url.searchParams.get('__path') ?? url.pathname.replace(/^\/(api\/)?pass/, '');
    return await app(request, path);
  } catch (error) {
    console.error('season-pass', error.message); // never log emails, tokens or request bodies
    return new Response('The Season Pass is not available right now.', { status: 503, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
  }
}
export const GET = handle, HEAD = handle, POST = handle;
