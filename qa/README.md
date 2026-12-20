# Optional browser checks

The offline tests at the repository root need only Node.js 22 or newer. These extra scenarios use Google Chrome and playwright-core 1.66.1. Run from the qa folder in a scratch checkout. Screenshots are written to the current directory. Each script starts its own temporary server with an isolated ledger. The tests do not require credentials.

```sh
cd qa
npm install --no-save --no-package-lock playwright-core@1.66.1
node arcade.mjs
node score.mjs
node coins.mjs
node rank-play.mjs
node shop.mjs
node v4.mjs
```

- `arcade.mjs` plays both arcade modes, reloads a paid seat, checks score verification and rejects an invalid record. It uses a saved block.
- `score.mjs` checks both totals across seven sectors and the score details on mobile.
- `coins.mjs` matches two profiles, reviews the pot, tests a private rematch and checks Elo.
- `rank-play.mjs` checks ranked games, changes in rating, missions and the sprint.
- `shop.mjs` trains, buys a suit and drops an entry response before recovering the paid game.
- `v4.mjs` uses synthetic wallet and inference fixtures, plays an expedition, sends a premium reaction and checks the network monitor. The regional endpoint check uses public services. No transaction is sent.

Read [the payment guide](../COACH.md) for the separate testnet walkthrough.
