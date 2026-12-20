# Orbit Duel

**Zcash Build Weekend 2026 · V · Games & Entertainment · Optional Overpay challenge**

A strategy game for two people who want to compare hidden moves and share a verifiable result. An entire three-round duel fits in one 500-byte Zcash text memo. A longer solo expedition turns uncertainty into a tactical choice. You can spend energy to capture a valuable world, take a penalty to save the next turn, or win by sending less.

[Watch the demo (MP4)](https://github.com/Didhao23/orbit-duel/releases/download/v5.0.0/Orbit-Duel.mp4) · [Review guide](REVIEW.md) · [Run the game](#4-installation) · [Testnet pass](COACH.md) · [Duel replay format](PROTOCOL.md) · [Example](example.txt) · [License](LICENSE)

![Four worlds with hidden orders in a seven-round expedition](preview.png)

## 1. Team

| Contributor | Role |
| --- | --- |
| [Shyngys](https://github.com/Didhao23) | Project lead, game direction, progression, world and reward design |

Project code and original artwork are available under [MIT](LICENSE). Commit history includes a development alias. AI assistance and third-party licenses are described below.

## 2. Project description

### Earn your entry

A new browser profile starts at zero. Earn **zecOrbit**, a game currency with no purchase, direct transfers or cash-out. No wallet is needed to play. The same balance works across Expedition, Duels, Shop and Arcade on a given server.

- **Flight school** is always available. Compare three fleets, choose the largest score margin and earn 3 for a correct answer. Wrong answers cost nothing.
- **Check a Zcash block** earns 10 for a new, successfully matched public report. Flight school remains available if the explorer is offline.
- **Star sprint** in Duels has three scenarios in 30 seconds. Two correct answers earn 10 once a day. Daily missions reward completing a duel, capturing the featured world three times and completing a ranked match. In Expedition the daily bonuses are 5 for finishing and 10 for winning. The daily reset follows Astana time, UTC+5.
- Pick a level based solely on the available balance. The multiplier scales both the entry and the base win reward. Solo, regular friend and Elo matches use personal entry levels. In **Play for zecOrbit**, the players put equal amounts of in-game currency into one pot.

| Level | Cost in zecOrbit | Win credit | Draw credit | Loss credit |
| --- | ---: | ---: | ---: | ---: |
| ×3 | 3 | 6 | 3 | 0 |
| ×5 | 5 | 10 | 5 | 0 |
| ×10 | 10 | 20 | 10 | 0 |
| ×20 | 20 | 40 | 20 | 0 |
| ×50 | 50 | 100 | 50 | 0 |

Solo games debit once at creation. An invitation or public queue only charges once both seats match and both balances pass a second check. A cancelled search costs nothing. Entries to unfinished solo games are lost. In ranked and pooled play, one inactive player can forfeit. A timeout with neither side ahead in the protocol cancels the match and refunds both entries. The server settles each game once. The browser uses a per-attempt receipt to recover a lost response during the lifetime of the room.

### Play for zecOrbit

Open [the coin duel lobby](http://127.0.0.1:3031/index.html?mode=coins) or choose **zecOrbit** in Duels. Pick a level. Both entries, the pot and the net result for each outcome are shown before you commit. Choose Find opponent to match a human at exactly the same entry, regardless of Elo. Invite a friend creates a private room with its entry fixed on the server. Open the link in a distinct browser profile and accept the displayed amount. No one pays for waiting. The match starts once both players can pay. The server never inserts a bot. Only the two matched profiles share the game pot.

Each turn lasts up to 120 seconds. A winner takes the sum of the two entries. At ×10, each contributes 10 and the winner receives 20 for a net gain of 10. A draw returns both entries. Leaving by resignation gives the opponent the pot. Daily bonuses are separate. Coin duels leave the leaderboard, Elo and ranked streaks unchanged. Only the Ranked button queues for an Elo match. The header shows the current server rating next to the wallet. Tap it for details.

### Expedition

Seven sectors present four worlds each. All 12 worlds appear during the run. Base energy changes from 12 to 9, 16, 12, 10, 15 and 14. Events include a blackout, double star rewards, a sweep bonus, and a finale with doubled base values. Choose untimed play or a 20-second local timer. Tap a planet to allocate energy and tap its rule for examples.

- Tap **Star details** after any sector, or choose a score in the flight log. You can see every star change, the score before and after the turn, each bonus and both Rift penalties. Final sector values already include the doubling. Mantis doubles the power of an odd bid, leaving the displayed star value unchanged. The final zecOrbit receipt lists the fee, payout, daily rewards and net balance change separately.
- On **Thorn** a one-unit lead wins. At a difference of two or more the smaller fleet wins. So 3 beats 2, 1 beats 3 and 4 beats 9. Equal fleets tie.
- Missing **Frost** costs two energy next turn, even on a tie. **Helios** gives its owner two extra energy for the next turn. Failing to take **Rift** costs two stars.
- **Vesper** rewards the fleet closest to four. **Echo** also counts half of the left neighbour's energy. Other worlds change the value of odd numbers, impose limits or give bonuses.
- Nova chooses an order before you deploy. Exact signals and ranges are visible. The server keeps the remaining numbers private. The optional testnet pass reveals past bid details and salts, offers one scan of a hidden bid per sector and enables an AI pilot for that run. The log verifies revealed orders against the recorded commitments. These benefits stay in solo play.

### Arcade

![Ring wrestling and orbital slalom](arcade.png)

A friend can reconstruct the same solo challenge from its Zcash block. Each run uses the existing game balance, pays twice the entry on victory and leaves Elo unchanged.

- **Ring wrestling.** Read Nova's stance. Sweep a high guard, throw against a rush or sprawl against a low shot. Wait for the final stance in exchanges three and five. First to three points wins. Tap an action or press 1–3.
- **Orbital slalom.** Choose the lane with the glowing gate using 1–3, arrow keys or the screen buttons. The course speeds up over twelve gates. A third collision ends the run. Press Space to pause or resume.
- **Replay.** At the result, open Replay and copy the OA1 text. Paste it into Check a replay in the Arcade lobby or save it and run `node verify.js arcade.txt`. The optional network check compares block inputs with the explorer. The record contains no seat key, player ID or payment data. [Format and trust limits](PROTOCOL.md#arcade-records).

### Duels and Shop

Three-round duels have exactly 12 energy per player per round. Allocate more than your rival to capture a planet's stars. A tie on a planet gives neither player its stars. Play Nova, invite another browser profile, or enter a human-only ranked queue. Players start at 1000 Elo. A ±100 search window grows by 50 every ten seconds up to ±1000. A round lasts up to 120 seconds in ranked play. The leaderboard lists up to 50 ranked pilots on that server. Ranked results use K = 32.

The shop has six pilot looks, six reactions with sound and particles, and four arena themes. Three reactions are free, Fire costs 15 zecOrbit, and Warp, Royal and Gold Rush come with the testnet pass. New block reports unlock two themes at one and three checks. Tap the smile button next to the pilot to send a short reaction, limited to one per 3.5 seconds. Opponents can mute reactions. No free-form messages are sent.

## 3. Zcash integration

1. **Maps.** A [Blockchair](https://blockchair.com/zcash) block hash and a 24-byte prefix of the Equihash solution determine classic star values and the expedition layout. They also set the sequence of stances, feints and gates for Arcade. A saved Zcash block keeps the game playable offline and is labelled Archive. No network rewards use the fallback. The server chooses the block, so this is reproducible game input with no guarantee of unbiased randomness.
2. **Public checks.** The browser computes a transaction Merkle root with Web Crypto. Node recomputes it and compares it with the explorer's published value. [Reports](http://127.0.0.1:3031/reports) contain heights, hashes, transaction counts, actual and expected roots, match status and timestamps. Both data sets come from one explorer. This checks data consistency and does not implement consensus validation or mining.
3. **Wallet infrastructure.** On request the server calls [GetLatestBlock](https://github.com/zcash/lightwallet-protocol/blob/main/walletrpc/service.proto) at three [regional zec.rocks endpoints](https://github.com/zecrocks/zecping). [Observations](http://127.0.0.1:3031/observations) show height, delay behind the highest responding endpoint and latency. This can highlight a slow or lagging region of one provider. It cannot establish the canonical tip. Results are cached for two minutes, with up to 120 samples in process memory. Reports stay on the game server and are available to download.
4. **Classic replay.** Both players commit before revealing. The server and clients verify the reveals. Exporting an OD1 memo packs the block inputs, salts, all six orders and commitments, and score into 500 ASCII bytes. Import it locally to verify the calculations. Copying a memo does not send it on chain. Sharing reveals both strategies. The replay proves internal consistency only. It is unsigned and can be fabricated by someone who controls both sides.
5. **Overpay.** An optional shielded Zcash **testnet** payment of 0.00050000 TAZ unlocks one solo expedition pass. The merchant pays for one [Overpay inference order](https://overpay.com/docs/services/inference) from separate credits with a $0.05 maximum authorization. The model prioritizes one planet per sector. A local algorithm allocates the legal fleet from visible information. It can run the remaining sectors automatically or pause. See [setup and evidence limits](COACH.md).

## 4. Installation

Use Node.js 22 or newer and a modern browser. No package installation, wallet, external fonts or account is needed for the ordinary game. From a downloaded copy on Windows, open `Play.cmd`. To start from a clean checkout, use the following commands.

```sh
git clone https://github.com/Didhao23/orbit-duel.git
cd orbit-duel
npm test
npm start
```

## 5. Running the project

Open [Expedition](http://127.0.0.1:3031/), [Duels](http://127.0.0.1:3031/index.html), [Arcade](http://127.0.0.1:3031/arcade.html) or [Shop](http://127.0.0.1:3031/shop.html). Switch English and Russian with the top-right language button. Use loopback or HTTPS for Web Crypto. For local two-player tests open a second browser profile on the same computer. Each pilot must earn an entry. Keep the host tab active and use the invitation link once. A loopback link cannot connect another device. A remote deployment would require a shared HTTPS origin.

The optional [merchant instructions](COACH.md) use port 3032 and a separate ledger. Keep that service on loopback.

## 6. Testing

```sh
npm test
node verify.js example.txt
node verify.js arcade.txt
node verify.js example.txt --network
node verify.js arcade.txt --network
npm run doctor
```

The first three commands run offline. The arcade example gives a 3–0 win on block 3692595. See [browser tests](qa/README.md) to reproduce the interactive checks. The suite covers rules, commitment order, forged or expired requests, queue and shop behavior, receipt recovery, simultaneous entries, rewards, privacy, and test doubles for the wallet and inference. The example verifies six orders for block 3692623 and yields 13 to 14. The last three commands contact public services. The doctor compares Merkle roots and checks the Overpay model listing without placing an order. Neither is proof of a paid sale.

### A short review path

1. Complete Flight school or check a fresh block. Select ×3 and enter a solo expedition. Open Thorn's rule, distribute your energy, deploy, and inspect the next event.
2. In Duels, earn a new entry if needed. Play three rounds against Nova using Auto-fill and Lock in. Open Match proof and save the replay. Import the same text and try changing one character. The altered transcript fails verification.
3. Try a second browser profile for an equal-entry coin duel, ranked matchmaking or a private invitation. Send a reaction. Check a leaderboard entry after completing a ranked match.
4. Play an Arcade run. Inspect the OA1 record and verify its score offline. Compare the block to the public explorer if connected.
5. Check the public JSON feeds and Shop. The optional seller demo requires its own verified test transaction. Do not send funds to a screenshot or fixture.

## 7. Limitations and privacy

- Arcade runs are public puzzles. The server checks every choice and settles once. The browser controls pacing, so the replay cannot attest to reaction speed or exclude automated play.
- Single-process prototype. Rooms, queues and orders live in memory for up to an hour. A restart loses in-progress matches and pending payment state. Balances and unlocked cosmetics persist in local ledger files excluded from Git. Clearing site storage loses the profile token. There is no account recovery, anti-bot system or real-money settlement.
- The browser stores a random profile token locally and seat credentials plus pending moves in session storage. The local server sees a profile hash in the ledger, source network metadata and all validated moves. A ranked nickname, rating and results are visible to other players. Protect invitations and bearer tokens. The server is trusted for matchmaking, economy, availability and hidden solo orders.
- Public chain and wallet service calls originate on the game server. Operators may observe its network address and requested data. The model receives game rules and rewards only. The merchant sees its own payment receipts. Use separate test wallets and keep the seller terminal private.
- External services may return stale or unavailable data. Public observations help diagnose availability. There is no automatic reporting to network operators or contribution to block production.

## 8. Existing work, attribution and AI assistance

This project started in a new project directory during Build Weekend. No pre-event game was imported. The participant proposed the world penalties, hidden information, progression, reactions, shop, AI automation, wrestling counterplay and pricing direction. OpenAI Codex assisted with implementation, original procedural graphics, tests, documentation and automated browser interaction for the English demo. The recording uses synthetic narration.

Project source and original graphics use the [MIT license](LICENSE). The included [qrcode-generator 2.0.4](https://www.npmjs.com/package/qrcode-generator) module by Kazuhiko Arase is distributed under its [MIT license](public/qr-LICENSE.txt). Bundled font subsets from Fontsource use SIL Open Font License 1.1 with their respective notices for [Press Start 2P](public/fonts/press-start-2p-LICENSE.txt), [Russo One](public/fonts/russo-one-LICENSE.txt) and [IBM Plex Mono](public/fonts/ibm-plex-mono-LICENSE.txt). Block data comes from [Blockchair](https://blockchair.com/zcash). Playwright, FFmpeg and Windows speech synthesis were used externally for testing and recording.

## 9. Review version

- [GitHub repository](https://github.com/Didhao23/orbit-duel) · [v5.0.0 release and video](https://github.com/Didhao23/orbit-duel/releases/tag/v5.0.0)
- Review the exact commit selected in the submission form. Run `git rev-parse HEAD` after finalizing this file.
- The release video demonstrates Games & Entertainment. Posting to the [Telegram submission topic](https://t.me/zcashkz/595) and completing the official form are separate steps.
- Application runs locally. No hosted instance is required.
