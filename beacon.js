// A single, bounded, public GetLatestBlock call to each of three fixed regions.
// Schema: https://github.com/zcash/lightwallet-protocol/blob/main/walletrpc/service.proto
import { connect } from 'node:http2';
import { check } from './public/engine.js';
export const hosts = ['eu.zec.rocks', 'ap.zec.rocks', 'na.zec.rocks'];
export function height(frame) {
  check(
    frame.length >= 7 && frame[0] === 0 && frame.readUInt32BE(1) === frame.length - 5 && frame[5] === 8,
  );
  let value = 0;
  for (let i = 6; i < Math.min(frame.length, 11); i++) {
    const byte = frame[i];
    value += (byte & 127) * 128 ** (i - 6);
    if (byte < 128) {
      check(value > 0 && value <= 0xffffffff);
      return value;
    }
  }
  throw Error('Invalid height');
}
function latest(host) {
  check(hosts.includes(host));
  return new Promise((resolve, reject) => {
    const client = connect('https://' + host);
    let code,
      bytes = 0,
      done = false;
    const chunks = [];
    function finish(n) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      client.destroy();
      if (n) resolve(n);
      else reject(Error('Unavailable'));
    }
    const fail = () => finish(0);
    const timer = setTimeout(fail, 5200);
    client.on('error', fail);
    client.once('connect', () => {
      if (done) return;
      const req = client.request({
        ':method': 'POST',
        ':path': '/cash.z.wallet.sdk.rpc.CompactTxStreamer/GetLatestBlock',
        'content-type': 'application/grpc',
        te: 'trailers',
        'grpc-timeout': '4S',
        'user-agent': 'OrbitDuel/4',
      });
      req.on('error', fail);
      req.on('response', (h) => {
        if (h[':status'] !== 200) fail();
      });
      req.on('trailers', (h) => {
        code = h['grpc-status'];
      });
      req.on('data', (buf) => {
        bytes += buf.length;
        if (bytes > 512) fail();
        else chunks.push(buf);
      });
      req.on('end', () => {
        try {
          if (code !== '0') return fail();
          finish(height(Buffer.concat(chunks)));
        } catch {
          fail();
        }
      });
      req.end(Buffer.alloc(5));
    });
  });
}
export function beacon(read = latest, clock = Date.now) {
  const history = [];
  let pending;
  async function ping() {
    const results = await Promise.all(
      hosts.map(async (host) => {
        const start = clock();
        try {
          const h = await read(host);
          return { host, height: h, ms: clock() - start };
        } catch {
          return { host, height: null, ms: null };
        }
      }),
    );
    const top = Math.max(0, ...results.map((x) => x.height || 0));
    const sample = {
      at: new Date(clock()).toISOString(),
      scope: 'Regional zec.rocks observations from the game server, no consensus check',
      results: results.map((x) => ({ ...x, behind: x.height ? top - x.height : null })),
    };
    history.unshift(sample);
    if (history.length > 120) history.pop();
    return sample;
  }
  return {
    history,
    async sample() {
      if (history.length && clock() - Date.parse(history[0].at) < 120000) return history[0];
      if (!pending)
        pending = ping().finally(() => {
          pending = null;
        });
      return pending;
    },
  };
}
