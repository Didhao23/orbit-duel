# Orbit Duel · OD1 classic duel format

This document describes the three-round replay format. Seven-sector expeditions keep a separate in-game log. zecOrbit entries, bonuses and reactions are excluded from OD1.

A single, portable match can be checked in an ordinary browser or Node.js. All three prices are public before a move. No promise of unpredictable randomness is required.

## The map

1. Read the first returned row of [Blockchair's Zcash blocks feed](https://api.blockchair.com/zcash/blocks?limit=1). If unavailable, use the explicitly labelled [archived block 3692595](https://api.blockchair.com/zcash/dashboards/block/3692595). The same block remains in use for the entire duel.
2. Keep the positive height, the 32-byte block hash and the first 24 bytes of the 1,344-byte Equihash solution, in the API's displayed order. Hex is lowercase and contains no prefix. The Zcash [getblock reference](https://zcash.github.io/rpc/getblock.html) describes the block fields.
3. For each zero-based round r, select bytes 8r through 8r+7 of that prefix. Hash the UTF-8 encoding of the following JSON array, with no optional whitespace, using SHA-256.

```js
["orbit/map/1",height,hash,r,sliceHex]
```

Read the first four digest bytes as one unsigned big-endian integer and take its remainder modulo six. Index these triples in order, starting at zero. They give the stars awarded on Terra, Ignis and Vesper.

```
234  243  324  342  423  432
```

For the saved block the maps are 324, 432 and 243. This is deterministic level generation. Layouts can repeat. Modulo six has a tiny bias. Players can restart for a different block. Neither the provider nor the referee is a trusted randomness beacon.

## Sealing and revealing

Each player picks three nonnegative integers totalling 12. The browser generates a fresh random 16-byte salt with Web Crypto. Each commitment is the SHA-256 digest of the UTF-8 JSON below, again without optional whitespace. The match ID is 16 random bytes in hex, and the seat is 0 or 1.

```js
["orbit/order/1",height,hash,equihashPrefixHex,matchId,r,seat,[a,b,c],saltHex]
```

The server stores each commitment once. Browsers remember observed hashes and reject substitutions for the current round. The reveal endpoint opens after both hashes arrive. Only then does a client send the move and salt. Only after both reveals validate does the server return the pair. Each browser recomputes the commitments, awards the listed stars to the larger fleet at each planet, awards zero for a tie, and checks the running totals. A tied final score stays tied.

A first revealer depends on the server to hold the order until the second reveal. A player can abandon a match. The bot lives on the referee and locks its fleet before the human commits. Its choices use Node's randomInt, weighted by the public prices.

## OD1 text memo

[ZIP 302](https://zips.z.cash/zip-0302) describes the 512-byte memo field and ordinary UTF-8 text. The exported message starts with the four ASCII bytes `OD1.`, followed by the unpadded base64url representation of the following 372 bytes. The entire text is 500 bytes. The UI exports plain text. The wallet layer, if used separately, handles memo padding and encryption.

| Offset | Bytes | Field |
| --- | ---: | --- |
| 0 | 4 | Block height, unsigned big-endian |
| 4 | 32 | Block hash |
| 36 | 24 | Equihash solution prefix |
| 60 | 16 | Random match ID |
| 76 | 294 | Six 49-byte records, round order, seat A then B |
| 370 | 2 | Final stars A and B, one unsigned byte each |

In each record the first byte holds Terra in its high nibble and Ignis in its low nibble. Vesper is 12 minus their sum. The next 16 bytes are the salt and the final 32 are the commitment. The decoder rejects bad length, bad alphabet, invalid fleets, commitment mismatches and score mismatches. It runs entirely locally until you explicitly ask for the network check.

## What the check establishes

A consistent memo shows which fleets yield the supplied score under the included map. To check the block source separately, fetch its height from Blockchair or use your own Zcash node and compare the hash and first 48 solution hex characters. The app's second lookup uses the same provider. It does not validate chain consensus. No participant identities, player signatures, timing evidence, bets or on-chain commitments are present. A person able to rewrite *all* data could create another internally consistent replay. Keep the originally observed commitments to compare a disputed replay.

## Arcade records

A public record is an ASCII line of up to 160 bytes. Example in [arcade.txt](arcade.txt).

```
OA1.mode.height.hash.equihash.actions.hits.misses
```

The mode is `ring` or `race`. The block height is decimal, the hash is 64 lowercase hex characters, and the solution prefix is 48 lowercase hex characters. Each action is a digit from 0 to 2. In wrestling this selects sweep, hip throw or sprawl. In slalom it selects left, middle or right.

The UTF-8 string `orbit/arcade/1/{mode}/{height}/{hash}/{equihash}` determines the course via SHA-256. [course.js](public/course.js) maps bytes to challenges and adjusts repeated targets. A feint is a visual cue. Only the final target scores. The third miss ends either mode. Wrestling also ends on the third hit. Slalom ends after twelve choices. The verifier reconstructs the course, requires an exact terminal sequence and compares both counts and the canonical encoding.

OA1 has no signatures, player identity, clock or proof of payment. It lets a viewer recompute the score. A different history with a matching score can also be valid. The public puzzle can be solved in advance. The server never credits a profile for importing a record. Use `node verify.js arcade.txt --network` for a separate comparison with the block explorer.
