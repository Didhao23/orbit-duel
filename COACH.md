# Orbit Duel · optional Zcash testnet coach

**Default game** runs on [port 3031](http://127.0.0.1:3031) with `npm start`. It compares all 91 possible moves per round locally. The ordinary game process has no paid inference path.

**Testnet service** runs a separate game on [port 3032](http://127.0.0.1:3032) and accepts a single **0.00050000 TAZ** payment per review. It never sends funds. A confirmed order may spend up to **$0.05 of actual Overpay merchant credits**. Testnet TAZ has no monetary value and does not replenish these credits. This setup is for demonstrating the idea. No profitability or completed sale is claimed.

## Current evidence

- Automated tests cover simulated receipts, duplicate prevention, order creation, polling, response handling and privacy. A browser run used a mock merchant and mock AI result.
- `npm run doctor` checks only public data. It confirms the model is listed, the cost cap is allowed and an explorer block can be checked.
- Still needed for the [Overpay challenge](https://overpay.com/zcash-build) are a working test payment and real use of inference. Live inference and wallet payments were **not** executed by the project authoring agent. Do not present a simulated order as a sale.

## Run on Windows

[Russian step-by-step wallet guide](http://127.0.0.1:3031/guide.html) · [Zingo PC releases](https://github.com/zingolabs/zingo-pc/releases/latest) · [Developer keys](https://overpay.com/account/api_keys)

The merchant performs a read-only Core credit check at startup and before issuing each new invoice. At least five cents must be available. This does not reserve a balance or guarantee model availability.

1. Obtain a restricted [Overpay developer key](https://overpay.com/docs) with a small spending limit. Keep the token off camera. Never put it in chat, source files, command history, a browser form or a screenshot. No wallet seed or private spending key belongs in this project.
2. Confirm that **both** the buyer and receiver support Zcash **testnet**. Use distinct test accounts. [Zillions Keychain](https://github.com/anoma/zillions/blob/main/apps/keychain/src/background/crypto/network.ts) selects the network at build time. The game only checks for a compatible provider method. It cannot confirm the installed network. If the test network is unavailable, use a dedicated testnet wallet from the [event toolkit](https://buildz.cash/#toolkit) and a [TAZ faucet](https://faucet.testnet.valargroup.dev/). Never send real ZEC to a test invoice.
3. Double-click `Start-Coach.cmd` or run `node start-coach.js` in an interactive terminal. This launcher works even when Windows blocks PowerShell scripts. Select manual mode or local zecd. The script prompts for credentials without echoing secrets. The Node launcher keeps settings in process memory until exit. Keep this terminal open. The user controls whether to proceed with any paid order.
4. Open [http://127.0.0.1:3032](http://127.0.0.1:3032), finish three rounds, click **AI coach → Request invoice**. The previous room on port 3031 cannot migrate. Finish payment and review within the same one-hour room. New invoices close 15 minutes before room expiry.
5. Check the wallet's network, amount and destination before sending a single test payment. The QR encodes a [ZIP 321 URI](https://zips.z.cash/zip-0321). The plain address, amount and memo are also available. If the wallet does not support ZIP 321, enter the fields explicitly.

### Mode 1 · Manual verification

Use a dedicated testnet Unified Address beginning with `utest1`. It will appear on invoices. The app only checks format and prefix. Verify the full receiving address in the wallet. A fresh `OD-…` memo is required. The seller must see that memo on an incoming payment of the stated amount with at least three confirmations in the receiving wallet.

Only after checking the wallet, enter the following in the merchant terminal, replacing both placeholders.

```text
approve OD-<exact-invoice-code> <received-64-character-lowercase-transaction-id>
```

This is operator confirmation. The software checks the invoice code, transaction ID format and in-process uniqueness. It cannot verify a manual claim against the shielded ledger. Do not use a buyer's screenshot as proof. The browser has no approval route.

### Mode 2 · Automatic verification

Use a synchronized, isolated [zecd](https://zecd.org/) testnet instance with local RPC. A watch-only wallet is preferable where supported. The script asks for local RPC credentials and port, default 18234. The adapter checks `getblockchaininfo`, asks `z_getaddressforaccount 0` for a new address, then uses `listsinceblock` to match its diversifier index, shielded pool, amount, confirmations and transaction ID. It issues no spend calls. The server assumes the RPC service is trustworthy. The current polling strategy reads the full test wallet history, so use a small dedicated wallet.

## Request and verify the report

Select **Check payment**. After three confirmations and any required operator approval, this action creates the [Overpay inference order](https://overpay.com/docs/services/inference). If still processing, select **Get report**. Order retries use an idempotency key, and subsequent reads poll the saved order ID. If an error occurs, check the existing order and merchant balance before retrying. Do not pay twice.

The model receives only the game rules, chosen language, three rounds of revealed allocations, planet values, points and calculated alternatives. It receives no wallet address, invoice, transaction ID, player name, room identifier, salt or key. Generated advice can be wrong. Verify it against the displayed calculation.

## Limits and data retention

Invoices, approvals and order IDs are in memory. Restarting the merchant, losing the tab or expiring the room can interrupt fulfillment. The prototype has no refunds, paid-order recovery or cross-restart receipt deduplication. Keep it on loopback and use testnet funds only. Browser profiles and coin ledgers are separate on ports 3031 and 3032. No keys or payment records are written to the coin ledger.

On other platforms launch `node merchant.js` from a protected environment with `ORBIT_TESTNET=1`, `OVERPAY_TOKEN`, and either `ORBIT_UTEST_ADDRESS` or both `ZECD_USER` and `ZECD_PASSWORD` (optional `ZECD_PORT`). The server does not load .env files automatically.
