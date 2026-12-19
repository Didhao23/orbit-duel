// Read-only preflight. It never loads a wallet, sends credentials or creates orders.
import { fetchBlock } from './chain.js';
import { computeRoot, getDataset } from './relay.js';
import { merkleRoot } from './public/merkle.js';
import { LISTING, MODEL, MAX_CENTS } from './coach.js';
import { check } from './public/engine.js';

const probes = {
  async Zcash() {
    const tip = await fetchBlock();
    const { ids, expected, height } = await getDataset(tip.height - 8);
    check(
      computeRoot(ids) === expected && (await merkleRoot(ids)) === expected,
      'Explorer data mismatch',
    );
    return 'Block ' + height + ', ' + ids.length + ' tx, both Merkle calculations agree with Blockchair.';
  },
  async Overpay() {
    const response = await fetch('https://overpay.com/api/v1/listings/' + LISTING, {
      redirect: 'error',
      signal: AbortSignal.timeout(7000),
    });
    check(response.ok, 'Public listing returned HTTP ' + response.status);
    const { data } = await response.json();
    check(
      data?.buyer_note_schema?.properties?.model?.enum?.includes(MODEL),
      'Model missing from listing',
    );
    check(
      data.min_authorization_cents <= MAX_CENTS && data.max_authorization_cents >= MAX_CENTS,
      'Authorization cap unsupported',
    );
    return (
      MODEL +
      ' listed, ' +
      MAX_CENTS +
      '-cent authorization supported. Credentials and inference not tested.'
    );
  },
};
for (const [label, fn] of Object.entries(probes)) {
  try {
    console.log('PASS', label, await fn());
  } catch (error) {
    console.error('FAIL', label, error.message);
    process.exitCode = 1;
  }
}
