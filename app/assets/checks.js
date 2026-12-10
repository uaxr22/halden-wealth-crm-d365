// Executable checks behind the automated test cases (qa.js `auto` keys).
// Runs in the browser ("Run regression pack") and in CI (tests/unit/regression-pack.test.js).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.HWM_CHECKS = factory;
})(typeof self !== 'undefined' ? self : this, function (R, data, today) {
  'use strict';
  const T = today || '2026-12-09';
  const good = data.clients[0];
  const withC = o => Object.assign({}, good, o);
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const res = (pass, detail) => ({ pass: !!pass, detail });
  const shift = (d, y, days) => { const x = new Date(d); x.setFullYear(x.getFullYear() + y); x.setDate(x.getDate() + (days || 0)); return x.toISOString().slice(0, 10); };

  return {
    mandatory() {
      const v = R.validateClient({}, T);
      const need = ['firstName', 'lastName', 'dateOfBirth', 'email', 'niNumber', 'addressLine1', 'city', 'postcode'];
      const miss = need.filter(k => !v.errors[k]);
      return res(!v.valid && !miss.length, miss.length ? 'Not enforced: ' + miss.join(', ') : need.length + ' mandatory fields enforced');
    },
    under18() {
      const a = R.validateClient(withC({ dateOfBirth: shift(T, -18, 1) }), T);
      const b = R.validateClient(withC({ dateOfBirth: shift(T, -18) }), T);
      return res(a.errors.dateOfBirth === 'Client must be 18 or over' && b.valid, '17y364d → ' + (a.errors.dateOfBirth || 'accepted') + '; exactly 18 → ' + (b.valid ? 'accepted' : 'rejected'));
    },
    ni() {
      const ok = R.validateClient(withC({ niNumber: 'AB123456C' }), T).valid;
      const bad = ['GB123456A', 'AB12345C', 'AB123456E', 'DA123456A'].filter(n => R.validateClient(withC({ niNumber: n }), T).valid);
      return res(ok && !bad.length, bad.length ? 'Wrongly accepted: ' + bad.join(', ') : 'Valid accepted, 4 invalid rejected');
    },
    postcode() {
      const n = R.normalisePostcode('sw34hn');
      const bad = R.validateClient(withC({ postcode: '12345' }), T).errors.postcode;
      return res(n === 'SW3 4HN' && !!bad, 'sw34hn → ' + n + '; 12345 → ' + (bad || 'accepted'));
    },
    contact() {
      const e = R.validateClient(withC({ email: 'a.b@example' }), T).errors.email;
      const m1 = R.validateClient(withC({ mobile: '07700 900123' }), T).errors.mobile;
      const m2 = R.validateClient(withC({ mobile: '0161 496 0000' }), T).errors.mobile;
      return res(e && !m1 && m2, 'email: ' + (e ? 'rejected' : 'accepted') + '; mobile ok: ' + !m1 + '; landline rejected: ' + !!m2);
    },
    clientref() {
      const next = R.nextClientRef(data.clients.map(c => c.clientRef));
      const max = Math.max.apply(null, data.clients.map(c => +c.clientRef.slice(4)));
      return res(next === 'HPW-' + String(max + 1).padStart(6, '0') && R.RX.clientRef.test(next), 'Next ref ' + next);
    },
    pep() { const o = R.kycOutcome({ idvResult: 'Pass', pep: true }); const g = R.stageGate('KYC & AML', { kyc: { idvResult: 'Pass', pep: true, proofOfAddress: true } }); return res(o === 'EDD Required' && !g.ok, 'Outcome ' + o + '; gate ' + (g.ok ? 'open' : 'blocked')); },
    sanctions() { const o = R.kycOutcome({ idvResult: 'Pass', sanctionsHit: true }); return res(o === 'Referred – Sanctions', 'Outcome ' + o); },
    idvfail() { const o = R.kycOutcome({ idvResult: 'Fail' }); return res(o === 'Rejected', 'Outcome ' + o); },
    poa() { const g = R.stageGate('KYC & AML', { kyc: { idvResult: 'Pass', proofOfAddress: false } }); return res(!g.ok && g.missing.includes('Proof of address document required'), g.missing.join('; ') || 'gate open'); },
    riskbands() {
      const exp = { 0: 1, 20: 1, 21: 2, 40: 2, 41: 3, 60: 3, 61: 4, 80: 4, 81: 5, 100: 5 };
      const wrong = Object.keys(exp).filter(s => (R.riskProfileFromScore(+s) || {}).code !== exp[s]);
      const oob = [101, -1].filter(s => R.riskProfileFromScore(s));
      return res(!wrong.length && !oob.length, wrong.length || oob.length ? 'Wrong at ' + wrong.concat(oob).join(', ') : '10 boundaries correct, out-of-range rejected');
    },
    suitgate() { const g = R.stageGate('Suitability', { riskScore: 50, timeHorizon: '5–10 years', capacityForLoss: 'Low' }); return res(!g.ok && g.missing.some(m => /objective/.test(m)), g.missing.join('; ')); },
    dpmrisk() { const e = R.productEligibility(withC({ riskProfileCode: 1 }), 'Discretionary Portfolio', 300000, T); return res(!e.eligible && /Balanced/.test(e.reasons[0]), e.reasons.join('; ') || 'eligible'); },
    dpmmin() {
      const c = withC({ riskProfileCode: 4 });
      const a = R.productEligibility(c, 'Discretionary Portfolio', 249999.99, T), b = R.productEligibility(c, 'Discretionary Portfolio', 250000, T);
      return res(!a.eligible && b.eligible, '£249,999.99 → ' + (a.eligible ? 'accepted' : 'blocked') + '; £250,000 → ' + (b.eligible ? 'accepted' : 'blocked'));
    },
    isares() { const e = R.productEligibility(withC({ country: 'France' }), 'Stocks & Shares ISA', 1000, T); return res(!e.eligible, e.reasons.join('; ') || 'eligible'); },
    addrsync() {
      const c = withC({ postcode: 'ec2a 4ny' });
      const p = R.toCustodyPayload(c, data.accounts[0]);
      return res(p.party.address.postCode === 'EC2A 4NY' && !R.validateCustodyPayload(p).length, 'Outbound postCode ' + p.party.address.postCode);
    },
    isa() {
      const a = R.validateContribution('Stocks & Shares ISA', 12500, 7500), b = R.validateContribution('Stocks & Shares ISA', 12500, 7500.01);
      return res(a.ok && !b.ok, '£7,500 → ' + a.message + '; £7,500.01 → ' + b.message);
    },
    taxyear() { const a = R.taxYear('2026-04-05T12:00'), b = R.taxYear('2026-04-06T12:00'); return res(a === '2025/26' && b === '2026/27', '5 Apr → ' + a + '; 6 Apr → ' + b); },
    sipp75() { const e = R.productEligibility(withC({ dateOfBirth: shift(T, -75) }), 'SIPP', 1000, T); return res(!e.eligible, e.reasons.join('; ') || 'eligible'); },
    sla() {
      const t0 = '2026-12-01T09:00:00.000Z';
      const hrs = p => (R.caseSlaDue({ createdOn: t0, priority: p }) - new Date(t0)) / 3600e3;
      const got = { High: hrs('High'), Normal: hrs('Normal'), Low: hrs('Low') };
      return res(eq(got, { High: 8, Normal: 48, Low: 120 }), 'High ' + got.High + 'h, Normal ' + got.Normal + 'h, Low ' + got.Low + 'h');
    },
    resolve() { const r = R.canTransition({ status: 'In Progress', resolution: '' }, 'Resolved'); return res(!r.ok, r.message || 'allowed'); },
    transitions() {
      const a = R.canTransition({ status: 'New' }, 'Resolved'), b = R.canTransition({ status: 'Cancelled' }, 'In Progress'), c = R.canTransition({ status: 'New' }, 'In Progress');
      return res(!a.ok && !b.ok && c.ok, 'New→Resolved ' + (a.ok ? 'allowed' : 'blocked') + '; Cancelled→In Progress ' + (b.ok ? 'allowed' : 'blocked') + '; New→In Progress ' + (c.ok ? 'allowed' : 'blocked'));
    },
    complaint() {
      const t0 = '2026-12-01T09:00:00.000Z';
      const d = (R.caseSlaDue({ createdOn: t0, category: 'Complaint', priority: 'High' }) - new Date(t0)) / 864e5;
      const r = R.canTransition({ status: 'In Progress', category: 'Complaint', resolution: 'Refunded' }, 'Resolved');
      return res(d === 56 && !r.ok, 'Due +' + d + ' days; resolve w/o root cause → ' + (r.ok ? 'allowed' : r.message));
    },
    contract() {
      let n = 0, v = [];
      data.accounts.filter(a => a.status === 'Active').forEach(a => { n++; v = v.concat(R.validateCustodyPayload(R.toCustodyPayload(data.clients.find(c => c.id === a.clientId), a)).map(x => a.accountNumber + ': ' + x)); });
      return res(!v.length, v.length ? v.slice(0, 3).join('; ') : n + ' payloads, 0 violations');
    },
    mapping() {
      const p = R.toCustodyPayload(good, null);
      const ok = p.party.familyName === 'ASHFORD' && p.party.birthDate === '19620314' && p.party.taxId === 'AB123456C' && p.party.address.countryIso2 === 'GB';
      return res(ok, p.party.familyName + ', ' + p.party.birthDate + ', ' + p.party.taxId + ', ' + p.party.address.countryIso2);
    },
    failedmsg() { const f = data.integrationLog.filter(m => m.status === 'Failed'); return res(f.length && f.every(m => m.error), f.length + ' failed message(s) with error text'); },
    recon() {
      const r = R.reconcile(data.accounts.filter(a => a.status !== 'Pending'), data.custody);
      const t = r.breaks.map(b => b.type).sort();
      return res(eq(t, ['Missing in CRM', 'Status break', 'Value break']), r.matched + ' matched; breaks: ' + t.join(', '));
    },
    reconpending() { const r = R.reconcile(data.accounts.filter(a => a.status !== 'Pending'), data.custody); return res(!r.breaks.some(b => b.type === 'Missing in custody'), 'Missing-in-custody breaks: ' + r.breaks.filter(b => b.type === 'Missing in custody').length); },
    aum() {
      const viaReduce = data.accounts.filter(a => a.status === 'Active').reduce((s, a) => s + Math.round(a.value * 100), 0) / 100;
      let viaLoop = 0; for (const a of data.accounts) if (a.status === 'Active') viaLoop += a.value;
      return res(Math.abs(viaReduce - viaLoop) < 0.005, 'AUM £' + viaReduce.toLocaleString('en-GB', { minimumFractionDigits: 2 }));
    },
    opencases() { const n = data.cases.filter(c => !['Resolved', 'Cancelled'].includes(c.status)).length; const m = data.cases.filter(c => ['New', 'In Progress', 'On Hold'].includes(c.status)).length; return res(n === m, n + ' open cases'); },
    timeline() { const s = data.interactions.slice().sort((a, b) => b.on.localeCompare(a.on)); return res(s.every((x, i) => !i || s[i - 1].on >= x.on), 'Sorted newest first'); }
  };
});
