import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { check } from './public/engine.js';
import { relay } from './relay.js';
import { coaching } from './coach.js';
import { league, identity } from './league.js';
import { Match } from './referee.js';
import { fetchBlock, seed } from './chain.js';

const types = {
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.html': 'text/html',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
};
async function body(req) {
  check(req.headers['content-type'] === 'application/json');
  let data = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    data += chunk;
    check(data.length <= 2048);
  }
  return JSON.parse(data);
}

export function makeServer(get = fetchBlock, relayService = relay(), coach = coaching()) {
  const rooms = new Map(),
    limits = new Map();
  const competition = league(relayService.accounts, async () => {
    for (const [id, room] of rooms) if (room.expires < Date.now()) rooms.delete(id);
    check(rooms.size < 500);
    const game = await new Match(await seed(get), false).init();
    rooms.set(game.id, game);
    return game;
  });
  function throttle(ip, cost) {
    const now = Date.now();
    if (limits.size > 10000) limits.clear();
    let quota = limits.get(ip);
    if (!quota || quota.end < now) {
      quota = { left: 600, end: now + 60000 };
      limits.set(ip, quota);
    }
    quota.left -= cost;
    check(quota.left >= 0, 'Too many requests');
  }
  return createServer(async (req, res) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    const path = req.url.split('?')[0];
    if (req.method === 'GET' && path === '/reports') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(relayService.reports()));
    }
    if (req.method === 'GET' && /^\/(?:[a-z0-9.]+|fonts\/[a-z0-9.-]+)?$/.test(path)) {
      const file = path === '/' ? '/index.html' : path;
      try {
        check(Object.hasOwn(types, extname(file)));
        const source = await readFile(new URL('./public' + file, import.meta.url));
        res.setHeader('Content-Type', types[extname(file)]);
        return res.end(source);
      } catch {
        res.writeHead(404);
        return res.end();
      }
    }
    res.setHeader('Content-Type', 'application/json');
    const send = (data) => res.end(JSON.stringify(data));
    try {
      check(
        req.method === 'POST' &&
          (!req.headers.origin || new URL(req.headers.origin).host === req.headers.host),
      );
      throttle(
        req.socket.remoteAddress,
        path === '/play' ? 1 : path === '/league' ? 3 : path === '/relay' ? 10 : 30,
      );
      const args = await body(req);
      if (path === '/league') return send(await competition.handle(args));
      if (path === '/block') {
        check(Number.isInteger(args.height));
        return send(await get(args.height));
      }
      if (path === '/create') {
        for (const [id, m] of rooms) if (m.expires < Date.now()) rooms.delete(id);
        check(rooms.size < 500 && typeof args.bot === 'boolean');
        const match = await new Match(await seed(get), args.bot).init();
        if (args.profile) match.pilots = [identity(args.profile)];
        rooms.set(match.id, match);
        return send({
          state: await match.handle({ key: match.keys[0], action: 'state' }),
          key: match.keys[0],
          invite: match.invite,
        });
      }
      if (path === '/relay' || path === '/coach') {
        const game = rooms.get(args.id);
        check(game && typeof args.key === 'string' && game.expires > Date.now());
        const seat = game.keys.indexOf(args.key);
        check(seat >= 0);
        if (path === '/relay') return send(await relayService.run(game, seat, args));
        return send(await coach(game, seat, args));
      }
      check(path === '/play' && rooms.has(args.id), 'Room unavailable');
      return send(await competition.play(rooms.get(args.id), args));
    } catch (e) {
      res.statusCode = 400;
      send({
        error: ['Too many requests', 'Room unavailable', 'Round closed', 'Commitment mismatch'].includes(
          e.message,
        )
          ? e.message
          : 'Request failed',
      });
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 3031),
    host = process.env.HOST || '127.0.0.1';
  makeServer(fetchBlock, relay({ file: 'orbit-ledger.local' })).listen(port, host, () =>
    console.log('Orbit Duel running at http://' + host + ':' + port),
  );
}
