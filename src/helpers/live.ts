import type { Request, Response } from 'express';

/**
 * Lets a request report its progress. Clients that accept NDJSON receive one
 * JSON event per line, the others only get the final JSON response.
 */
export const openLive = (req: Request, res: Response) => {
  const isLive = req.get('accept')?.includes('application/x-ndjson') ?? false;
  const gone = new AbortController();
  res.on('close', () => {
    if (!res.writableEnded) gone.abort();
  });

  return {
    /** Aborts when the user presses stop, or leaves. */
    signal: gone.signal,
    send(event: { type: string } & Record<string, unknown>) {
      if (!isLive || res.destroyed) return;
      if (!res.headersSent) {
        res.locals.isLive = true; // the error handler needs to know
        res.set({
          'Content-Type': 'application/x-ndjson; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform', // no buffering by proxies
          'X-Accel-Buffering': 'no',
        });
      }
      res.write(`${JSON.stringify(event)}\n`);
    },
    /** `event` replaces the body for live clients. */
    finish(status: number, body: object, event: object = body) {
      if (res.destroyed) return;
      if (!isLive) return void res.status(status).json(body);
      this.send({ ...event, type: 'done' });
      res.end();
    },
  };
};
