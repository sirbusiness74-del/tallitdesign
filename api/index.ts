import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServerApp } from '../server.ts';

let appPromise: ReturnType<typeof createServerApp> | null = null;

function getApp() {
  if (!appPromise) {
    appPromise = createServerApp({ serveFrontend: false });
  }
  return appPromise;
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    if (req.url) {
      const parsed = new URL(req.url, 'http://localhost');
      const rewrittenPath = parsed.searchParams.get('__path');
      if (rewrittenPath !== null) {
        parsed.searchParams.delete('__path');
        const cleaned = rewrittenPath.replace(/^\/+/, '');
        const qs = parsed.searchParams.toString();
        req.url = `/api/${cleaned}${qs ? `?${qs}` : ''}`;
      }
    }
    const app = await getApp();
    app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(
      JSON.stringify({
        error:
          err instanceof Error ? err.message : 'Erreur interne du serveur API.',
      }),
    );
  }
}
