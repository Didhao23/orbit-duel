# Orbit Duel

**Zcash Build Weekend 2026 · Category V · Games & Entertainment**

Can an entire strategy duel fit inside one Zcash memo? Orbit Duel packs three rounds, six commitments, six revealed fleets, their salts, the block inputs and the final score into **500 bytes**. The recipient can check it locally.

[Coach setup](COACH.md) · [Rules and wire format](PROTOCOL.md) · [Example replay](example.txt) · [License](LICENSE)

![Orbit Duel showing three planets and a mainnet block](preview.png)

## 1. Team

| Name | Role |
| --- | --- |
| chinusoid | Project lead and category selection |

The contributor is listed under their development alias.

## 2. Project Description

Friends playing a simultaneous strategy game over chat have a problem. Whoever moves last could adapt their fleet after seeing the opponent's choice. A final screenshot also gives spectators little evidence of how the score was calculated.

Orbit Duel gives both players a public map and a private planning phase. Each player divides 12 energy among three planets. A larger fleet captures that planet's stars. Tied fleets earn nothing there. Players receive fresh energy for each of three rounds. The higher total wins. The bot and two-browser modes use the same referee. English and Russian are available.

The replay lets a recipient inspect every planet and recompute the result without an account, a live room or a persistent match database.

### Ranked play and events

Open **Ranked → Find opponent** in two separate browser profiles on the same server. Each pilot begins at 1000 Elo. The queue starts within 100 points and widens by 50 every ten seconds, up to 1000. There is no bot fallback. Each round lasts up to 120 seconds. One inactive player forfeits, two idle players void the match. Elo uses K = 32. Bot and friend matches are unrated. The leaderboard displays the top 50 pseudonymous pilots on this server. A fresh browser profile creates a new identity.

Daily missions reward finishing a full duel (+5), capturing the featured planet three times (+10) and completing a ranked match (+15). Star sprint asks players to pick the highest scoring margin in three tactical puzzles within 30 seconds. At least two correct answers earn 10 Orbit once daily. Events reset at midnight UTC+5. Sound is synthesized in the browser and can be muted. Particle effects respect reduced motion.

## 3. Zcash Integration

### Earn cosmetic rewards for public data checks

Choose **Earn → Check a block**. The browser gets an ordered list of public transaction IDs for a recent block. It recomputes the transaction Merkle root using Web Crypto. The server independently computes the same tree using Node and compares it to the root reported by the explorer. Each newly verified block earns 10 Orbit coins. A pilot suit costs 10, 20 or 30 coins. Suits are cosmetic. Ranked opponents can see your suit.

The [JSON feed](http://127.0.0.1:3031/reports) publishes the height, block hash, transaction count, two roots, time and result. Wallet and explorer developers can reproduce a discrepancy with the [block dashboard](https://api.blockchair.com/zcash/dashboards/block/3692595) and [Zebra's transaction tree specification](https://github.com/ZcashFoundation/zebra/blob/main/zebra-chain/src/block/merkle.rs). This tests one explorer's internal consistency. It does not validate consensus, prove mining work or mint ZEC.

![Orbit coin reward and pilot suit collection](coins.png)

### Optional coaching

After a match, choose **AI coach**. The free local evaluator compares 91 possible allocations per round to the actual opponent fleet. It shows the largest possible improvement in score margin in hindsight. The separate [testnet service](COACH.md) can request personalized advice from Overpay after a test payment. No advantage is sold during play. The payment and model adapters have been tested with fixtures. A real testnet receipt and a live paid model response are still unverified.

### Map and portable replay

- **Map generation.** A read-only request to [Blockchair](https://api.blockchair.com/zcash/blocks?limit=1) retrieves Zcash mainnet data. The block hash, height and three eight-byte slices of its Equihash solution determine the three layouts. The game displays the height and lets a player check the inputs against a separate lookup by height. Requests are cached for 30 seconds. An explicitly labelled saved block keeps play possible if the service fails.
- **Portable replay.** The OD1 encoding is designed for a single [Zcash UTF-8 memo](https://zips.z.cash/zip-0302). Export, paste, decode and verification work locally. Replay export never sends transactions or accesses a wallet. Wallet delivery has not been tested.
- **Off-chain rules.** Node.js arbitrates orders and the clients check SHA-256 commitments, prices and scores using Web Crypto. Zcash supplies public data. It does not record or enforce moves. This is a verifiable map and replay game, separate from the suggested on-chain rock-paper-scissors starter.
- **Privacy.** Until both commitments exist, a human player's plan and random salt remain in their tab's session storage. The server sees the submitted hash, then receives each reveal. The opponent receives the two orders after both validate. A replay discloses all orders and salts, never invite tokens. Anyone receiving the text can read them. Share it deliberately.

See [PROTOCOL.md](PROTOCOL.md) for reproducible calculations, the byte layout and verification limits.

## 4. Installation

Use Node.js 22 or newer, npm for the convenience scripts and a modern browser with Web Crypto. Tested on Windows with Node.js 26 and Chrome. The free game has no package installation, build step or credentials. The optional paid coach runs separately. Clone or extract the project and open a terminal in the directory containing this file.

## 5. Running the Project

```sh
npm start
```

Open [http://127.0.0.1:3031](http://127.0.0.1:3031). Alternatively run `node server.js`. On Windows you can double-click `Play.cmd`. Stop the process with Ctrl+C. For a shared server use the optional HOST and PORT environment variables behind a trusted HTTPS reverse proxy preserving the Host header. Plain HTTP on a remote LAN address lacks the secure context required for Web Crypto.

## 6. Testing

```sh
npm test
node verify.js example.txt
node verify.js example.txt --network
npm run doctor
```

The 26 automated tests run offline, including queue, rating, daily reward, sprint and credit checks. `npm run doctor` separately checks a recent Zcash block and Overpay's public model listing. It makes no purchases. The tests use offline fixtures. They exercise map parsing and fallback, allocation limits, scoring, invitation reuse, room expiry, commitment binding, reveal ordering, concurrent actions, tamper detection, bot privacy and HTTP boundaries. The recorded example prints three rounds and verifies six commitments for block 3692623, with a final score of 13 to 14. The optional network command additionally checks the hash and Equihash prefix against Blockchair. A provider error fails that check.

### Reproduce a match in under three minutes

1. Open the game. Select the block below the board and click **Check block online**. Expect a match if Blockchair is reachable. Close the panel.
2. Open **Match proof**. The bot has committed first. Its move is hidden. Allocate 6, 5 and 1, then press **Lock in**. The two fleets and awarded stars appear. Check that tied planets earn zero.
3. Use **Next round**, **Auto-fill** and **Lock in** twice. **Match proof** shows three rows, six checked commitments and totals. Click **Copy memo** and save the 500 characters.
4. Open **Memo replay** in the export window. Paste the text and choose **Verify replay**. Expect the same totals. Change the final character and verify again. Expect a rejection. On a fresh game the same import is available in the footer.
5. For a human opponent select **Vs Friend** and open the copied invitation in another browser profile on the same machine. Lock one fleet. Only the hash is visible to the other player. Reload the waiting tab, then lock the second fleet. Keep both tabs open to allow automatic reveals. The scores should mirror each other, and after three rounds both memos should be identical.

6. Select **Earn**. Verify one block, equip Solar and refresh. Expect zero coins left and the Solar suit to persist. Open **AI coach** on the completed match to see the best alternative. In offline archive mode block rewards are disabled.

## 7. Project Limitations

- The server is trusted to serve honest code, hold reveals, choose the reported block and coordinate rooms. Network endpoints see connection metadata. Blockchair sees the server's requests for public block data. No ad trackers or analytics are included. The server stores a hash of a random local profile token, balances, leaderboard stats, daily progress, unlocked suits and up to 4,096 recent public reports in a local JSON ledger. The profile token in browser storage grants access to these cosmetics. Clearing it loses that access. The ledger is designed for one server process and has no Sybil protection. Rooms expire after one hour and are purged on new room creation or server restart. Session storage persists through reloads. Language and sound preferences persist locally.
- Invitations are single-use bearer links. The first browser to redeem a link claims the guest seat. Protect the URL. A lost tab, missing reveal or discarded salt can stall a match. Start a new one if necessary. No identity checks, forfeit enforcement or dispute service are provided.
- The browser verifies consistency. The memo is unsigned. A fabricated transcript can be internally consistent. The external block check relies on a third-party provider. Reorganizations, rate limits and stale blocks are possible. No full-node consensus validation, miner-resistant random draw or zero-knowledge proof is claimed.
- Energy, stars and Orbit coins have no monetary value. No wagers or payouts are supported. The separate coach accepts testnet TAZ only. Overpay inference uses actual merchant credits. See [configuration, privacy and limits](COACH.md).

## 8. Existing work, attribution and AI assistance

This prototype was created during Build Weekend in a new project directory. No pre-event game code was imported. The participant chose Games & Entertainment. OpenAI Codex proposed the specific mechanic and generated substantial parts of the game, code, procedural art, protocol, tests, documentation and demo workflow. The demo uses automated Chrome interactions and synthetic English narration.

Project source and original graphics use the [MIT license](LICENSE). The included [qrcode-generator 2.0.4](https://www.npmjs.com/package/qrcode-generator) module by Kazuhiko Arase is distributed under its [MIT license](public/qr-LICENSE.txt). Bundled font subsets from Fontsource use SIL Open Font License 1.1 with their respective notices for [Press Start 2P](public/fonts/press-start-2p-LICENSE.txt), [Russo One](public/fonts/russo-one-LICENSE.txt) and [IBM Plex Mono](public/fonts/ibm-plex-mono-LICENSE.txt). Block data comes from [Blockchair](https://blockchair.com/zcash). Playwright, FFmpeg and Windows speech synthesis were used externally for testing and recording.

## 9. Review version

- Repository URL pending publication to GitHub.
- Review the exact commit selected in the submission form. Run `git rev-parse HEAD` after finalizing this file.
- Demo message URL pending publication in the [Telegram submission topic](https://t.me/zcashkz/595).
- Application runs locally. No hosted instance is required.
