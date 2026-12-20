import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { check, isHex } from './public/engine.js';
import { relay } from './relay.js';
import { coaching } from './coach.js';
import { league, identity } from './league.js';
import { expedition, view, fly, passReward, pilotPlan } from './voyage.js';
import { charge, eligible, workshop } from './economy.js';
import { beacon } from './beacon.js';
import { signals } from './signals.js';
import { arcade } from './arcade.js';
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
  const monitor = beacon();
  const store = relayService.accounts;
  const games = arcade(store, () => seed(get));
  const shop = workshop(relayService, () => seed(get));
  const rooms = new Map(),
    limits = new Map();
  // Keep pending starts and their receipts in memory for the lifetime of a room.
  // A dropped HTTP response can be recovered without authorizing a second debit.
  const receipts = new Map();
  async function reserve(args, kind, create) {
    const id = identity(args.profile);
    if (args.ticket === undefined) return create(id);
    check(isHex(args.ticket, 24));
    const key = id + args.ticket;
    const prior = receipts.get(key);
    if (prior) {
      check(prior.kind === kind && prior.fee === args.fee && prior.until > Date.now());
      return prior.job;
    }
    for (const [k, r] of receipts) if (r.until < Date.now()) receipts.delete(k);
    check(receipts.size < 1500);
    const job = Promise.resolve().then(() => create(id));
    receipts.set(key, { kind, fee: args.fee, job, until: Date.now() + 3600000 });
    try {
      return await job;
    } catch (e) {
      receipts.delete(key);
      throw e;
    }
  }
  const competition = league(
    relayService.accounts,
    async () => {
      for (const [id, room] of rooms) if (room.expires < Date.now()) rooms.delete(id);
      check(rooms.size < 500);
      const game = await new Match(await seed(get), false).init();
      rooms.set(game.id, game);
      return game;
    },
    Date.now,
    true,
  );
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
    if (req.method === 'GET' && path === '/observations') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(monitor.history));
    }
    if (req.method === 'GET' && path === '/reports') {
      res.setHeader('Content-Type', 'application/json');
      return res.end(JSON.stringify(relayService.reports()));
    }
    if (req.method === 'GET' && /^\/(?:[a-z0-9.]+|fonts\/[a-z0-9.-]+)?$/.test(path)) {
      const file = path === '/' ? '/expedition.html' : path;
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
        path === '/play' || path === '/signals'
          ? 1
          : path === '/league' || path === '/deck' || path === '/arcade'
            ? 3
            : path === '/relay' || path === '/voyage'
              ? 10
              : 30,
      );
      const args = await body(req);
      if (['/deck', '/create', '/voyage', '/relay'].includes(path)) competition.clean();
      if (path === '/arcade') {
        if (args.op === 'start') {
          return send(await reserve(args, 'arcade-' + args.mode, (id) => games.start(id, args)));
        }
        return send(games.run(identity(args.profile), args));
      }
      if (path === '/invite') {
        const g = rooms.get(args.id);
        check(
          g &&
            !g.bot &&
            !g.voyage &&
            !g.joined &&
            isHex(args.invite, 24) &&
            args.invite === g.invite &&
            g.expires > Date.now(),
        );
        return send(g.poolInvite ? { mode: 'coins', fee: g.hostFee } : { mode: 'friend' });
      }
      if (path === '/deck') return send(await shop(identity(args.profile), args));
      if (path === '/beacon') {
        if (args.profile) identity(args.profile);
        else {
          const g = rooms.get(args.id);
          check(g?.voyage && g.keys[0] === args.key && g.expires > Date.now());
        }
        return send(await monitor.sample());
      }
      if (path === '/league') return send(await competition.handle(args));
      if (path === '/block') {
        check(Number.isInteger(args.height));
        return send(await get(args.height));
      }
      if (path === '/entry') {
        check(isHex(args.ticket, 24));
        const receipt = receipts.get(identity(args.profile) + args.ticket);
        if (!receipt || receipt.until <= Date.now()) return send(null);
        const { key, state, invite } = await receipt.job;
        return send({ key, id: state.id, invite });
      }
      if (path === '/voyage' && args.op === 'start') {
        return send(
          await reserve(args, 'voyage', async (id) => {
            for (const [id, m] of rooms) if (m.expires < Date.now()) rooms.delete(id);
            check(rooms.size < 500);
            eligible(store, id, args.fee);
            const g = expedition(await seed(get), args.profile);
            charge(store, g, [id], [args.fee]);
            rooms.set(g.id, g);
            return { state: view(g), key: g.keys[0] };
          }),
        );
      }
      if (path === '/create') {
        return send(
          await reserve(
            args,
            args.bot ? 'bot' : args.mode === 'coins' ? 'coin-invite' : 'friend',
            async (id) => {
              check(args.mode === undefined || (!args.bot && args.mode === 'coins'));
              for (const [id, m] of rooms) if (m.expires < Date.now()) rooms.delete(id);
              check(rooms.size < 500 && typeof args.bot === 'boolean');
              eligible(store, id, args.fee);
              const match = await new Match(await seed(get), args.bot).init();
              match.pilots = [id];
              if (args.bot) charge(store, match, [id], [args.fee]);
              else {
                match.hostFee = args.fee;
                match.poolInvite = args.mode === 'coins';
              }
              rooms.set(match.id, match);
              return {
                state: await competition.play(match, { key: match.keys[0], action: 'state' }),
                key: match.keys[0],
                invite: match.invite,
              };
            },
          ),
        );
      }
      if (['/signals', '/relay', '/coach', '/voyage', '/pass'].includes(path)) {
        const game = rooms.get(args.id);
        check(game && typeof args.key === 'string' && game.expires > Date.now());
        const seat = game.keys.indexOf(args.key);
        check(seat >= 0);
        if (path === '/signals') return send(signals(game, seat, args, relayService.accounts));
        if (path === '/relay') return send(await relayService.run(game, seat, args));
        if (path === '/coach') {
          check(!game.voyage);
          const data = await coach(game, seat, args);
          return send(data);
        }
        check(game.voyage && identity(args.profile) === game.pilots[0]);
        if (path === '/voyage') return send(fly(game, args, relayService.accounts));
        if (args.op === 'invoice') check(game.current);
        const data = await coach(game, seat, args);
        if (data.paid) passReward(game, relayService.accounts);
        if (data.text && game.pass) game.plan = pilotPlan(data.text);
        const { rows, text, ...status } = data;
        return send({ ...status, game: view(game) });
      }
      check(path === '/play' && rooms.has(args.id) && !rooms.get(args.id).voyage, 'Room unavailable');
      if (args.action === 'join' && args.ticket) {
        const seat = await reserve(args, 'join-' + args.id, async () => ({
          state: await competition.play(rooms.get(args.id), args),
          key: args.key,
        }));
        check(seat.key === args.key);
        return send(seat.state);
      }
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
