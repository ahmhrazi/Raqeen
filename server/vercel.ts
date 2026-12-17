import type { IncomingMessage, ServerResponse } from 'node:http';
import { app } from './app.js';

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    await new Promise<void>((resolve, reject) => {
      res.once('finish', resolve);
      res.once('close', resolve);
      try {
        (
          app as unknown as (
            request: IncomingMessage,
            response: ServerResponse,
            next: (err?: unknown) => void,
          ) => void
        )(req, res, (err?: unknown) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      } catch (err) {
        reject(err);
      }
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    console.error('Vercel API handler error:', err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: message }));
    }
  }
}
