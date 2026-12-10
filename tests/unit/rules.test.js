// Unit tests for the CRM business rules (mirrors Dataverse business rules / plug-ins).
const test = require('node:test');
const assert = require('node:assert/strict');
const R = require('../../app/assets/rules.js');
const seed = require('../../app/data/seed.json');
const T = '2026-12-09';
const base = seed.clients[0];
const c = o => Object.assign({}, base, o);

test('BR-01 seed clients are all valid', () => {
  seed.clients.forEach(x => assert.equal(R.validateClient(x, T).valid, true, x.clientRef));
});
test('BR-02 age boundary: 18 today passes, 18 tomorrow fails', () => {
  assert.equal(R.validateClient(c({ dateOfBirth: '2008-12-09' }), T).valid, true);
  assert.equal(R.validateClient(c({ dateOfBirth: '2008-12-10' }), T).errors.dateOfBirth, 'Client must be 18 or over');
});
test('BR-03 NI number rules', () => {
  for (const ok of ['AB123456C', 'ab 12 34 56 c', 'CE654321A']) assert.equal(R.validateClient(c({ niNumber: ok }), T).errors.niNumber, undefined, ok);
  for (const bad of ['GB123456A', 'BG123456A', 'AB123456E', 'DA123456A', 'AO123456A', 'AB1234567']) assert.ok(R.validateClient(c({ niNumber: bad }), T).errors.niNumber, bad);
});
test('BR-05 postcode only required in the UK', () => {
  assert.ok(R.validateClient(c({ postcode: '' }), T).errors.postcode);
  assert.equal(R.validateClient(c({ postcode: '', country: 'France' }), T).valid, true);
  assert.equal(R.normalisePostcode('ec2a4ny'), 'EC2A 4NY');
});
test('BR-06 every risk score maps to exactly one profile', () => {
  for (let s = 0; s <= 100; s++) assert.ok(R.riskProfileFromScore(s), 'score ' + s);
  assert.equal(R.riskProfileFromScore(100.5), null);
  assert.equal(R.riskProfileFromScore('abc'), null);
});
test('BR-06 blank risk score is not treated as 0 (BUG-4545 regression)', () => {
  for (const blank of [null, undefined, '', '  ']) assert.equal(R.riskProfileFromScore(blank), null, JSON.stringify(blank));
  assert.equal(R.stageGate('Suitability', { riskScore: null, objective: 'Growth', timeHorizon: '10+ years', capacityForLoss: 'Low' }).ok, false);
});
test('KYC-01 outcome matrix', () => {
  const cases = [
    [{}, 'Pending'], [{ idvResult: 'Pass' }, 'Cleared'], [{ idvResult: 'Refer' }, 'Manual Review'], [{ idvResult: 'Fail', pep: true }, 'Rejected'],
    [{ idvResult: 'Pass', pep: true }, 'EDD Required'], [{ idvResult: 'Pass', pep: true, eddApproved: true }, 'Cleared (EDD)'],
    [{ idvResult: 'Pass', highRiskCountry: true }, 'EDD Required'], [{ idvResult: 'Pass', sanctionsHit: true }, 'Referred – Sanctions']
  ];
  cases.forEach(([k, exp]) => assert.equal(R.kycOutcome(k), exp, JSON.stringify(k)));
});
test('BR-12 ISA allowance boundaries', () => {
  assert.equal(R.validateContribution('Stocks & Shares ISA', 0, 20000).ok, true);
  assert.equal(R.validateContribution('Stocks & Shares ISA', 0, 20000.01).ok, false);
  assert.equal(R.validateContribution('Stocks & Shares ISA', 20000, 1).ok, false);
  assert.equal(R.validateContribution('Stocks & Shares ISA', 0, 0).ok, false);
  assert.equal(R.validateContribution('General Investment Account', 0, 5e6).ok, true);
});
test('BR-13 case state machine', () => {
  assert.equal(R.canTransition({ status: 'New' }, 'In Progress').ok, true);
  assert.equal(R.canTransition({ status: 'On Hold' }, 'Resolved').ok, false);
  assert.equal(R.canTransition({ status: 'In Progress', resolution: 'Done' }, 'Resolved').ok, true);
  assert.equal(R.canTransition({ status: 'Resolved' }, 'In Progress').ok, true);
});
test('SLA status: on track, at risk, breached, met', () => {
  const cs = { createdOn: '2026-12-09T09:00:00Z', priority: 'Normal', status: 'In Progress' };
  assert.equal(R.caseSlaStatus(cs, '2026-12-09T10:00:00Z'), 'On track');
  assert.equal(R.caseSlaStatus(cs, '2026-12-11T00:00:00Z'), 'At risk');
  assert.equal(R.caseSlaStatus(cs, '2026-12-11T09:01:00Z'), 'Breached');
  assert.equal(R.caseSlaStatus(Object.assign({}, cs, { status: 'Resolved', resolvedOn: '2026-12-10T09:00:00Z' })), 'Met');
});
test('Client reference numbering', () => {
  assert.equal(R.nextClientRef([]), 'HPW-000001');
  assert.equal(R.nextClientRef(['HPW-000009', 'junk', 'HPW-000120']), 'HPW-000121');
});
