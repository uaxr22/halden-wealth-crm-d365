// SIT contract tests: CRM outbound payloads and inbound files against the interface JSON Schemas.
const test = require('node:test');
const assert = require('node:assert/strict');
const Ajv = require('ajv/dist/2020');
const addFormats = require('ajv-formats');
const R = require('../../app/assets/rules.js');
const seed = require('../../app/data/seed.json');
const ajv = addFormats(new Ajv({ allErrors: true, strict: false }));
const load = f => require('../../integration/' + f);
const party = ajv.compile(load('contracts/custodyhub-party-account.schema.json'));
const kyc = ajv.compile(load('contracts/verifyid-screening-result.schema.json'));
const valuation = ajv.compile(load('contracts/custody-valuation-file.schema.json'));
const client = id => seed.clients.find(c => c.id === id);

test('every active account produces a schema-valid CustodyHub payload', () => {
  const active = seed.accounts.filter(a => a.status === 'Active');
  assert.ok(active.length > 10);
  for (const a of active) {
    const p = R.toCustodyPayload(client(a.clientId), a);
    assert.equal(party(p), true, a.accountNumber + ' ' + ajv.errorsText(party.errors));
  }
});
test('schema and in-app contract validator agree on a broken payload', () => {
  const p = R.toCustodyPayload(client('C001'), seed.accounts[0]);
  p.party.taxId = 'GB000000A'; p.account.productCode = 'XYZ'; p.party.birthDate = '1962-03-14';
  assert.equal(party(p), false);
  const v = R.validateCustodyPayload(p);
  assert.equal(v.length, 3, v.join('; '));
});
test('lower-case postcode is normalised before sending (BUG-4527 regression)', () => {
  const p = R.toCustodyPayload(Object.assign({}, client('C001'), { postcode: 'sw3 4hn' }), seed.accounts[0]);
  assert.equal(p.party.address.postCode, 'SW3 4HN');
  assert.equal(party(p), true);
});
test('VerifyID callback sample conforms and produces EDD outcome', () => {
  const s = load('samples/verifyid-callback-pep.json');
  assert.equal(kyc(s), true, ajv.errorsText(kyc.errors));
  assert.equal(R.kycOutcome(s), 'EDD Required');
});
test('custody valuation file conforms to its schema', () => {
  const f = load('samples/custody-valuations-2026-12-09.json');
  assert.equal(valuation(f), true, ajv.errorsText(valuation.errors));
  f.forEach(r => assert.ok(Math.abs(r.marketValue * 100 - Math.round(r.marketValue * 100)) < 1e-6, r.accountId + ' has more than 2 decimals'));
});
test('reconciliation of the sample custody file finds the 3 planted breaks', () => {
  const r = R.reconcile(seed.accounts.filter(a => a.status !== 'Pending'), load('samples/custody-valuations-2026-12-09.json'));
  assert.deepEqual(r.breaks.map(b => b.type).sort(), ['Missing in CRM', 'Status break', 'Value break']);
});
