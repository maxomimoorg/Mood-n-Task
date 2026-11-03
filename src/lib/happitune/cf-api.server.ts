/**
 * Ponte verso i gestori in functions/api/*.js quando Cloudflare Pages usa il worker
 * dell'app (_worker.js): in quel caso la cartella functions/ viene ignorata.
 */
type Handler = (ctx: { request: Request; env: Record<string, unknown> }) => Promise<Response>;

async function cloudflareEnv(): Promise<Record<string, unknown>> {
  try {
    const mod = (await import(/* @vite-ignore */ "cloudflare:workers" as string)) as {
      env?: Record<string, unknown>;
    };
    return mod.env ?? {};
  } catch {
    return {};
  }
}

export async function runCfHandler(load: () => Promise<{ onRequest: Handler }>, request: Request) {
  const [{ onRequest }, env] = await Promise.all([load(), cloudflareEnv()]);
  return onRequest({ request, env });
}
