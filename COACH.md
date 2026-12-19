# Orbit Duel · optional Expedition pass

The launcher retains its original filename. The paid service is now the **Recon + AI pilot** pass in a solo expedition. Classic duel reviews run locally without inference. Ordinary games at [127.0.0.1:3031](http://127.0.0.1:3031/) never issue payment requests.

A buyer sends **0.00050000 TAZ** once to the seller on **Zcash testnet**. The seller separately authorizes up to **$0.05 in real Overpay credits** for a single inference order. Testnet TAZ has no cash value and does not replenish the seller's credits. zecOrbit pays for game entry only. Nothing in the game can send funds.

## What has been verified

The automated tests simulate a testnet invoice, approval, order, response and AI play. `npm run doctor` checks a public listing and a public Zcash block. These checks make no purchase. A real test transaction and the resulting live inference response must still be demonstrated for the [Overpay challenge](https://overpay.com/zcash-build#challenge-rules). No sale or profitability is claimed.

## Windows walkthrough

[Russian guide inside the running game](http://127.0.0.1:3031/guide.html) · [Zingo PC](https://github.com/zingolabs/zingo-pc/releases/latest) · [Overpay developer keys](https://overpay.com/account/api_keys)

1. Use separate **Buyer** and **Seller** testnet wallets. Keep recovery words and spending keys out of the game. Never use mainnet funds. If a previous transfer might have been sent, check both wallets first. Do not reuse an invoice from another run.
2. Double-click `Start-Coach.cmd` or execute `node start-coach.js` in this folder. Choose 1 for manual verification. Enter the public testnet Unified Address of Seller beginning with `utest1`. Paste a restricted, short-lived Overpay developer key only at the masked prompt. Never include credentials in a command, chat or screen recording. The launcher checks the minimum Core credit balance without ordering inference.
3. Leave that terminal open. Go to [the seller service](http://127.0.0.1:3032/). Start a fresh Expedition on **3032**. The balance is separate from 3031. Solve Flight school for 3 zecOrbit or check a block for 10. Choose ×3 and enter.
4. While the expedition is active, open **Recon + AI pilot** and select **Create invoice**. Each room lasts one hour. New invoices close 15 minutes before room expiry. Keep the tab open until delivery. Avoid restarting the match while the invoice is pending.
5. Verify the network, seller address, memo and amount in Buyer before approving any transfer. The QR encodes a [ZIP 321 payment request](https://zips.z.cash/zip-0321). If the wallet cannot parse it, copy the address and exact memo separately. Send one shielded testnet payment with the invoice amount plus any required wallet fee. The seller must receive the exact stated amount.

### Mode 1 · Manual verification

Use a dedicated testnet Unified Address beginning with `utest1`. It will appear on invoices. The app only checks format and prefix. Verify the full receiving address in the wallet. A fresh `OD-…` memo is required. The seller must see that memo on an incoming payment of the stated amount with at least three confirmations in the receiving wallet.

Only after checking the wallet, enter the following in the merchant terminal, replacing both placeholders.

```text
approve OD-<exact-invoice-code> <received-64-character-lowercase-transaction-id>
```

This is operator confirmation. The software checks the invoice code, transaction ID format and in-process uniqueness. It cannot verify a manual claim against the shielded ledger. Do not use a buyer's screenshot as proof. The browser has no approval route.

### Mode 2 · Automatic verification

Use a synchronized, isolated [zecd](https://zecd.org/) testnet instance with local RPC. A watch-only wallet is preferable where supported. The script asks for local RPC credentials and port, default 18234. The adapter checks `getblockchaininfo`, asks `z_getaddressforaccount 0` for a new address, then uses `listsinceblock` to match its diversifier index, shielded pool, amount, confirmations and transaction ID. It issues no spend calls. The server assumes the RPC service is trustworthy. The current polling strategy reads the full test wallet history, so use a small dedicated wallet.

## Retrieve the plan

In the same pass panel, choose **Check payment**. A verified receipt enables the [Overpay inference order](https://overpay.com/docs/services/inference). Select **Get flight plan** for a pending order. A stable idempotency key is used on order creation, then the saved order ID is polled. If there is a delay, check the existing order before trying again. Never repeat the payment to fix an API problem.

The request describes seven public sector events, energy budgets, rules and rewards. It contains no wallet address, invoice, memo, transaction ID, room token, profile, rival fleet or secret key. The model chooses a priority column for each sector. The local solver scores legal energy allocations against visible hints. **Engage AI pilot** runs the remaining sectors. Pause to take control. A malformed plan leaves manual scouting available.

The pass reveals exact past bids and enables one scan of a hidden world per sector in that expedition. It also grants two premium reactions and a gold theme to this profile on this server. The automated strategy gives no advantage in human duels. For the demo show the received test payment with sensitive details hidden, the order status, target columns and resulting automated move. Keep terminal history and wallet secrets off screen.

## Limits and data retention

Invoices, approvals and order IDs are in memory. Restarting the merchant, losing the tab or expiring the room can interrupt fulfillment. The prototype has no refunds, paid-order recovery or cross-restart receipt deduplication. Keep it on loopback and use testnet funds only. Browser profiles and coin ledgers are separate on ports 3031 and 3032. No keys or payment records are written to the coin ledger.

On other platforms launch `node merchant.js` from a protected environment with `ORBIT_TESTNET=1`, `OVERPAY_TOKEN`, and either `ORBIT_UTEST_ADDRESS` or both `ZECD_USER` and `ZECD_PASSWORD` (optional `ZECD_PORT`). The server does not load .env files automatically.
