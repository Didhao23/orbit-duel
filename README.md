# Orbit Duel

**Zcash Build Weekend 2026 · Category V · Games & Entertainment**

Can an entire strategy duel fit inside one Zcash memo? Orbit Duel packs three rounds, six commitments, six revealed fleets, their salts, the block inputs and the final score into **500 bytes**. The recipient can check it locally.

[Rules and wire format](PROTOCOL.md) · [Example replay](example.txt) · [License](LICENSE)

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

## 3. Zcash Integration

- **Map generation.** A read-only request to [Blockchair](https://api.blockchair.com/zcash/blocks?limit=1) retrieves Zcash mainnet data. The block hash, height and three eight-byte slices of its Equihash solution determine the three layouts. The game displays the height and lets a player check the inputs against a separate lookup by height. Requests are cached for 30 seconds. An explicitly labelled saved block keeps play possible if the service fails.
- **Portable replay.** The OD1 encoding is designed for a single [Zcash UTF-8 memo](https://zips.z.cash/zip-0302). Export, paste, decode and verification work locally. The prototype does not send transactions, read wallets or require money. No actual wallet delivery is claimed.
- **Off-chain rules.** Node.js arbitrates orders and the clients check SHA-256 commitments, prices and scores using Web Crypto. Zcash supplies public data. It does not record or enforce moves. This is a verifiable map and replay game, separate from the suggested on-chain rock-paper-scissors starter.
- **Privacy.** Until both commitments exist, a human player's plan and random salt remain in their tab's session storage. The server sees the submitted hash, then receives each reveal. The opponent receives the two orders after both validate. A replay discloses all orders and salts, never invite tokens. Anyone receiving the text can read them. Share it deliberately.

See [PROTOCOL.md](PROTOCOL.md) for reproducible calculations, the byte layout and verification limits.

## 4. Installation

Use Node.js 22 or newer, npm for the convenience scripts and a modern browser with Web Crypto. Tested on Windows with Node.js 26 and Chrome. The game has no external runtime packages, build step, credentials or install command. Clone or extract the project and open a terminal in the directory containing this file.

## 5. Running the Project

```sh
npm start
```

Open [http://127.0.0.1:3030](http://127.0.0.1:3030). Alternatively run `node server.js`. On Windows you can double-click `Play.cmd`. Stop the process with Ctrl+C. For a shared server use the optional HOST and PORT environment variables behind a trusted HTTPS reverse proxy preserving the Host header. Plain HTTP on a remote LAN address lacks the secure context required for Web Crypto.

## 6. Testing

```sh
npm test
node verify.js example.txt
node verify.js example.txt --network
```

The tests use an offline fixture. They exercise map parsing and fallback, allocation limits, scoring, invitation reuse, room expiry, commitment binding, reveal ordering, concurrent actions, tamper detection, bot privacy and HTTP boundaries. The recorded example prints three rounds and verifies six commitments for block 3692623, with a final score of 13 to 14. The optional network command additionally checks the hash and Equihash prefix against Blockchair. A provider error fails that check.

### Reproduce a match in under three minutes

1. Open the game. Select the block below the board and click **Check block online**. Expect a match if Blockchair is reachable. Close the panel.
2. Open **Match proof**. The bot has committed first. Its move is hidden. Allocate 6, 5 and 1, then press **Lock in**. The two fleets and awarded stars appear. Check that tied planets earn zero.
3. Use **Next round**, **Auto-fill** and **Lock in** twice. **Match proof** shows three rows, six checked commitments and totals. Click **Copy memo** and save the 500 characters.
4. Open **Memo replay** in the export window. Paste the text and choose **Verify replay**. Expect the same totals. Change the final character and verify again. Expect a rejection. On a fresh game the same import is available in the footer.
5. For a human opponent select **Vs Friend** and open the copied invitation in another browser profile on the same machine. Lock one fleet. Only the hash is visible to the other player. Reload the waiting tab, then lock the second fleet. Keep both tabs open to allow automatic reveals. The scores should mirror each other, and after three rounds both memos should be identical.

## 7. Project Limitations

- The server is trusted to serve honest code, hold reveals, choose the reported block and coordinate rooms. Network endpoints see connection metadata. Blockchair sees the server's requests for public block data. No ad trackers or analytics are included. The app uses no database. Rooms expire after one hour and are purged on new room creation or server restart. Session storage persists through reloads. Language and sound preferences persist locally.
- Invitations are single-use bearer links. The first browser to redeem a link claims the guest seat. Protect the URL. A lost tab, missing reveal or discarded salt can stall a match. Start a new one if necessary. No identity checks, forfeit enforcement or dispute service are provided.
- The browser verifies consistency. The memo is unsigned. A fabricated transcript can be internally consistent. The external block check relies on a third-party provider. Reorganizations, rate limits and stale blocks are possible. No full-node consensus validation, miner-resistant random draw or zero-knowledge proof is claimed.
- Energy and stars are fictional. No wagers, prizes, real-money transfers, wallet integration or key material are involved.

## 8. Existing work, attribution and AI assistance

This prototype was created during Build Weekend in a new project directory. No pre-event game code was imported. The participant chose Games & Entertainment. OpenAI Codex proposed the specific mechanic and generated substantial parts of the game, code, procedural art, protocol, tests, documentation and demo workflow. The demo uses automated Chrome interactions and synthetic English narration.

Project source and original graphics use the [MIT license](LICENSE). Bundled font subsets from Fontsource use SIL Open Font License 1.1 with their respective notices for [Press Start 2P](public/fonts/press-start-2p-LICENSE.txt), [Russo One](public/fonts/russo-one-LICENSE.txt) and [IBM Plex Mono](public/fonts/ibm-plex-mono-LICENSE.txt). Block data comes from [Blockchair](https://blockchair.com/zcash). Playwright, FFmpeg and Windows speech synthesis were used externally for testing and recording.

## 9. Review version

- Repository URL pending publication to GitHub.
- Review the exact commit selected in the submission form. Run `git rev-parse HEAD` after finalizing this file.
- Demo message URL pending publication in the [Telegram submission topic](https://t.me/zcashkz/595).
- Application runs locally. No hosted instance is required.
