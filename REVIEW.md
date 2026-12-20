# Orbit Duel · Review guide

**Shyngys · Games & Entertainment · v5.0.0**

Two players can settle a disputed score by exchanging a compact text replay. A judge can check an existing replay offline, play a new match or compare the map with public Zcash data. Use the [setup instructions](README.md#4-installation) and the [official judging rubric](https://buildz.cash/#faqs).

| Criterion | What to try | Evidence and limits |
| --- | --- | --- |
| Functionality · 30% | Start at zero, solve Flight school, enter a game at ×3, finish and check the balance. Run `npm test`. | 53 offline tests cover both arcade modes, expedition, classic duels, Elo, fixed-fee invites, penalties, entry retries, withdrawals and reward settlement. Active rooms are in memory. |
| Use of Zcash · 25% | Select Check a Zcash block. Inspect `/reports`, Wallet network and `/observations`. Finish a classic duel and export a 500-byte OD1. Run `node verify.js example.txt --network`. | Two implementations compare transaction roots with the explorer. Mainnet block data determines match layouts. The replay fits in a text memo and the player chooses whether to send it. A single explorer and one regional service provider limit independent corroboration. |
| Usefulness and creativity · 20% | Import a replay on another profile. Try the same record with a changed final character. Compare the score with the original. Play a counter on the ring or a gate on the same public course. | Friends can check the result without sharing profiles or installing a wallet. Published reports can flag a service discrepancy. No automatic notification to operators, mining or cash rewards. |
| Privacy and security · 15% | Check that Nova seals before revealing in the duel. Run the tests for early reveal, stale turns, insufficient funds, profile isolation, same-origin requests and payment replay. | Classic records reveal both strategies when shared. They carry no signature. Private order data relies on the server and the player retaining their local profile. Solo arcade records expose the actions. The optional seller handles testnet payments separately. |
| Code and documentation · 10% | Clone the repository, run `npm test`, `node verify.js example.txt` and `node verify.js arcade.txt`. Follow the [browser scenarios](qa/README.md). | No runtime dependencies beyond Node.js 22+. [Formats](PROTOCOL.md), [payment setup](COACH.md), license notices and AI attribution are included. The browser scenarios use optional Chrome and Playwright. |

## Results from the release check

- The two bundled recordings reconstruct 13–14 and a 3–0 wrestling win. Their hash and Equihash prefix matched the explorer at heights 3692623 and 3692595. These comparisons are point-in-time observations.
- Browser checks used isolated pilot profiles. The two-player runs covered ranked matchmaking, a shared zecOrbit pot, a private invitation, resignation and a cross-browser reaction. Mobile checks used simulated viewports down to 320 pixels.
- A live data check recomputed the transaction root for Zcash block 3696482. The JSON report measures consistency within the explorer. It does not verify consensus or contribute hash power.
- The [optional Overpay challenge](https://overpay.com/zcash-build#challenge-rules) is separate. A public listing check confirmed model availability and the five-cent authorization limit. Test fixtures cover payment recognition and an AI response. A real testnet payment and live inference result remain unverified. The Games demo does not claim a sale.

## Demo route

Check the public data, enter Arcade, counter Nova, inspect the short replay, steer through gates, inspect the hidden fleet and finish a classic duel. Change one character in the classic replay, compare the rejection with the original and verify the block. All balances shown are simulated game credits.
