/*
 * Halden Private Wealth – CRM business rules engine
 * --------------------------------------------------
 * Mirrors the Dataverse business rules, Power Automate conditions and
 * plug-in validations defined in /solution. Shared by the web app (window.HWM)
 * and the automated test suites (require('./rules')).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HWM = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RISK_PROFILES = [
    { code: 1, name: 'Cautious', min: 0, max: 20 },
    { code: 2, name: 'Moderately Cautious', min: 21, max: 40 },
    { code: 3, name: 'Balanced', min: 41, max: 60 },
    { code: 4, name: 'Growth', min: 61, max: 80 },
    { code: 5, name: 'Adventurous', min: 81, max: 100 }
  ];

  const PRODUCTS = {
    'Stocks & Shares ISA': { code: 'ISA', annualAllowance: 20000, minRisk: 1 },
    'SIPP': { code: 'SIPP', annualAllowance: 60000, minRisk: 1, maxContributionAge: 75 },
    'General Investment Account': { code: 'GIA', minRisk: 1 },
    'Discretionary Portfolio': { code: 'DPM', minRisk: 3, minInvestment: 250000 },
    'Cash Account': { code: 'CASH', minRisk: 1 }
  };

  const ONBOARDING_STAGES = ['Identify', 'KYC & AML', 'Suitability', 'Account Opening', 'Activate'];

  const CASE_SLA_HOURS = { High: 8, Normal: 48, Low: 120 };
  const COMPLAINT_SLA_DAYS = 56; // FCA DISP 1.6 – final response within 8 weeks

  const CASE_TRANSITIONS = {
    'New': ['In Progress', 'Cancelled'],
    'In Progress': ['On Hold', 'Resolved', 'Cancelled'],
    'On Hold': ['In Progress', 'Cancelled'],
    'Resolved': ['In Progress'],
    'Cancelled': []
  };

  const RX = {
    email: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,
    mobile: /^(\+447\d{9}|07\d{9})$/,
    ni: /^(?!BG|GB|NK|KN|TN|NT|ZZ)[A-CEGHJ-PR-TW-Z][A-CEGHJ-NPR-TW-Z]\d{6}[A-D]$/,
    postcode: /^([A-Z]{1,2}\d[A-Z\d]?)\s?(\d[A-Z]{2})$/i,
    clientRef: /^HPW-\d{6}$/,
    accountNo: /^(ISA|SIPP|GIA|DPM|CASH)-\d{7}$/
  };

  function ageOn(dob, on) {
    const d = new Date(dob), n = on ? new Date(on) : new Date();
    if (isNaN(d)) return NaN;
    let a = n.getFullYear() - d.getFullYear();
    const m = n.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && n.getDate() < d.getDate())) a--;
    return a;
  }

  /** Field-level validation for the Client (contact) main form. */
  function validateClient(c, today) {
    const e = {};
    const s = v => (v == null ? '' : String(v).trim());
    if (!s(c.firstName)) e.firstName = 'First name is required';
    if (!s(c.lastName)) e.lastName = 'Last name is required';
    if (!s(c.dateOfBirth)) e.dateOfBirth = 'Date of birth is required';
    else {
      const a = ageOn(c.dateOfBirth, today);
      if (isNaN(a)) e.dateOfBirth = 'Date of birth is not a valid date';
      else if (a < 18) e.dateOfBirth = 'Client must be 18 or over';
      else if (a > 120) e.dateOfBirth = 'Date of birth is not plausible';
    }
    if (!s(c.email)) e.email = 'Email is required';
    else if (!RX.email.test(s(c.email))) e.email = 'Email format is invalid';
    if (s(c.mobile) && !RX.mobile.test(s(c.mobile).replace(/\s/g, ''))) e.mobile = 'Mobile must be a UK number (07… or +447…)';
    if (!s(c.niNumber)) e.niNumber = 'National Insurance number is required';
    else if (!RX.ni.test(s(c.niNumber).replace(/\s/g, '').toUpperCase())) e.niNumber = 'National Insurance number format is invalid';
    if (!s(c.addressLine1)) e.addressLine1 = 'Address line 1 is required';
    if (!s(c.city)) e.city = 'Town/city is required';
    if ((c.country || 'United Kingdom') === 'United Kingdom') {
      if (!s(c.postcode)) e.postcode = 'Postcode is required';
      else if (!RX.postcode.test(s(c.postcode))) e.postcode = 'UK postcode format is invalid';
    }
    return { valid: Object.keys(e).length === 0, errors: e };
  }

  function normalisePostcode(pc) {
    const m = RX.postcode.exec(String(pc || '').trim());
    return m ? (m[1] + ' ' + m[2]).toUpperCase() : String(pc || '').toUpperCase();
  }

  function riskProfileFromScore(score) {
    if (score === null || score === undefined || String(score).trim() === '') return null; // blank ≠ 0
    const n = Number(score);
    if (!Number.isFinite(n) || n < 0 || n > 100) return null;
    return RISK_PROFILES.find(r => n >= r.min && n <= r.max) || null;
  }

  /** KYC / AML screening outcome (Power Automate: "KYC – Screening result received"). */
  function kycOutcome(k) {
    if (!k || !k.idvResult) return 'Pending';
    if (k.idvResult === 'Fail') return 'Rejected';
    if (k.sanctionsHit) return k.eddApproved ? 'Cleared (EDD)' : 'Referred – Sanctions';
    if (k.pep || k.highRiskCountry) return k.eddApproved ? 'Cleared (EDD)' : 'EDD Required';
    if (k.idvResult === 'Refer') return 'Manual Review';
    return 'Cleared';
  }

  function kycCleared(k) { return /^Cleared/.test(kycOutcome(k)); }

  /** Can the client hold the product given their risk profile and investment? */
  function productEligibility(client, product, amount, today) {
    const p = PRODUCTS[product];
    const reasons = [];
    if (!p) return { eligible: false, reasons: ['Unknown product'] };
    const risk = client.riskProfileCode || 0;
    if (risk < p.minRisk) reasons.push(product + ' requires risk profile ' + RISK_PROFILES[p.minRisk - 1].name + ' or higher');
    if (p.minInvestment && Number(amount || 0) < p.minInvestment) reasons.push(product + ' minimum investment is £' + p.minInvestment.toLocaleString('en-GB'));
    if (p.code === 'SIPP' && ageOn(client.dateOfBirth, today) >= p.maxContributionAge) reasons.push('SIPP contributions not permitted at age 75 or over');
    if (p.code === 'ISA' && client.country && client.country !== 'United Kingdom') reasons.push('ISA is only available to UK residents');
    return { eligible: reasons.length === 0, reasons };
  }

  /** UK tax year label for a date, e.g. 2026/27 (starts 6 April). */
  function taxYear(date) {
    const d = new Date(date);
    const y = d.getFullYear();
    const start = new Date(y, 3, 6);
    const s = d >= start ? y : y - 1;
    return s + '/' + String((s + 1) % 100).padStart(2, '0');
  }

  function validateContribution(product, subscribedYtd, amount) {
    const p = PRODUCTS[product];
    const a = Number(amount);
    if (!Number.isFinite(a) || a <= 0) return { ok: false, message: 'Contribution must be greater than £0' };
    if (p && p.annualAllowance) {
      const remaining = p.annualAllowance - Number(subscribedYtd || 0);
      if (a > remaining) return { ok: false, message: 'Exceeds annual allowance. Remaining this tax year: £' + Math.max(0, remaining).toLocaleString('en-GB') };
    }
    return { ok: true, message: 'Contribution accepted' };
  }

  /** Business process flow gating: what is missing before the record can leave `stage`. */
  function stageGate(stage, rec, today) {
    const missing = [];
    if (stage === 'Identify') {
      const v = validateClient(rec, today);
      Object.values(v.errors).forEach(m => missing.push(m));
    } else if (stage === 'KYC & AML') {
      if (!kycCleared(rec.kyc)) missing.push('KYC outcome must be Cleared (currently ' + kycOutcome(rec.kyc) + ')');
      if (!rec.kyc || !rec.kyc.proofOfAddress) missing.push('Proof of address document required');
    } else if (stage === 'Suitability') {
      if (!riskProfileFromScore(rec.riskScore)) missing.push('Attitude-to-risk score (0–100) is required');
      if (!rec.objective) missing.push('Investment objective is required');
      if (!rec.timeHorizon) missing.push('Time horizon is required');
      if (!rec.capacityForLoss) missing.push('Capacity for loss is required');
    } else if (stage === 'Account Opening') {
      const accs = rec.accounts || [];
      if (!accs.length) missing.push('At least one account must be requested');
      accs.forEach(a => {
        const el = productEligibility(rec, a.product, a.amount, today);
        el.reasons.forEach(r => missing.push(r));
      });
    }
    return { ok: missing.length === 0, missing };
  }

  function addHours(d, h) { return new Date(new Date(d).getTime() + h * 3600e3); }

  function caseSlaDue(c) {
    if (c.category === 'Complaint') return addHours(c.createdOn, COMPLAINT_SLA_DAYS * 24);
    return addHours(c.createdOn, CASE_SLA_HOURS[c.priority] || CASE_SLA_HOURS.Normal);
  }

  function caseSlaStatus(c, now) {
    const due = caseSlaDue(c), n = now ? new Date(now) : new Date();
    const created = new Date(c.createdOn);
    if (c.status === 'Resolved' || c.status === 'Cancelled') {
      return c.resolvedOn && new Date(c.resolvedOn) > due ? 'Breached' : 'Met';
    }
    if (n > due) return 'Breached';
    const remaining = (due - n) / (due - created);
    return remaining < 0.2 ? 'At risk' : 'On track';
  }

  function canTransition(c, to) {
    const allowed = CASE_TRANSITIONS[c.status] || [];
    if (!allowed.includes(to)) return { ok: false, message: 'Cannot move a case from ' + c.status + ' to ' + to };
    if (to === 'Resolved' && !String(c.resolution || '').trim()) return { ok: false, message: 'Resolution notes are required to resolve a case' };
    if (to === 'Resolved' && c.category === 'Complaint' && !c.rootCause) return { ok: false, message: 'Root cause is required to resolve a complaint' };
    return { ok: true };
  }

  function nextClientRef(existing) {
    const max = (existing || []).reduce((m, r) => {
      const x = /^HPW-(\d{6})$/.exec(r); return x ? Math.max(m, +x[1]) : m;
    }, 0);
    return 'HPW-' + String(max + 1).padStart(6, '0');
  }

  function ymd(d) { return String(d || '').replace(/-/g, '').slice(0, 8); }

  /** CRM → CustodyHub party/account interface (outbound, JSON). */
  function toCustodyPayload(client, account) {
    return {
      messageType: 'PARTY_ACCOUNT_UPSERT',
      partyId: client.clientRef,
      party: {
        givenName: String(client.firstName || '').trim(),
        familyName: String(client.lastName || '').trim().toUpperCase(),
        birthDate: ymd(client.dateOfBirth),
        taxId: String(client.niNumber || '').replace(/\s/g, '').toUpperCase(),
        riskClass: client.riskProfileCode || null,
        address: {
          line1: client.addressLine1, city: client.city,
          postCode: normalisePostcode(client.postcode),
          countryIso2: client.country === 'United Kingdom' ? 'GB' : (client.countryIso2 || null)
        }
      },
      account: account ? {
        accountId: account.accountNumber,
        productCode: (PRODUCTS[account.product] || {}).code || null,
        currency: account.currency || 'GBP',
        status: account.status === 'Active' ? 'OPEN' : account.status === 'Closed' ? 'CLOSED' : 'PENDING'
      } : null
    };
  }

  /** Contract check used by SIT – returns a list of violations. */
  function validateCustodyPayload(p) {
    const v = [];
    if (p.messageType !== 'PARTY_ACCOUNT_UPSERT') v.push('messageType must be PARTY_ACCOUNT_UPSERT');
    if (!RX.clientRef.test(p.partyId || '')) v.push('partyId must match HPW-nnnnnn');
    const pt = p.party || {};
    if (!pt.givenName) v.push('party.givenName is mandatory');
    if (!pt.familyName) v.push('party.familyName is mandatory');
    if (!/^\d{8}$/.test(pt.birthDate || '')) v.push('party.birthDate must be YYYYMMDD');
    if (!RX.ni.test(pt.taxId || '')) v.push('party.taxId must be a valid NI number');
    if (pt.riskClass != null && !(pt.riskClass >= 1 && pt.riskClass <= 5)) v.push('party.riskClass must be 1–5');
    if (!pt.address || !/^[A-Z]{2}$/.test(pt.address.countryIso2 || '')) v.push('party.address.countryIso2 must be ISO 3166-1 alpha-2');
    if (p.account) {
      if (!RX.accountNo.test(p.account.accountId || '')) v.push('account.accountId format invalid');
      if (!['ISA', 'SIPP', 'GIA', 'DPM', 'CASH'].includes(p.account.productCode)) v.push('account.productCode not recognised');
      if (!/^[A-Z]{3}$/.test(p.account.currency || '')) v.push('account.currency must be ISO 4217');
    }
    return v;
  }

  /** CRM vs custody valuation reconciliation (tolerance in GBP). */
  function reconcile(crmAccounts, custody, tolerance) {
    const tol = tolerance == null ? 0.01 : tolerance;
    const byId = new Map(custody.map(c => [c.accountId, c]));
    const seen = new Set();
    const breaks = [];
    let matched = 0;
    crmAccounts.forEach(a => {
      const c = byId.get(a.accountNumber);
      if (!c) { breaks.push({ accountNumber: a.accountNumber, type: 'Missing in custody', crm: a.value, custody: null }); return; }
      seen.add(a.accountNumber);
      const diff = Math.round((a.value - c.marketValue) * 100) / 100;
      if (Math.abs(diff) > tol) breaks.push({ accountNumber: a.accountNumber, type: 'Value break', crm: a.value, custody: c.marketValue, diff });
      else if ((a.status === 'Active') !== (c.status === 'OPEN')) breaks.push({ accountNumber: a.accountNumber, type: 'Status break', crm: a.status, custody: c.status });
      else matched++;
    });
    custody.forEach(c => { if (!seen.has(c.accountId) && !crmAccounts.some(a => a.accountNumber === c.accountId)) breaks.push({ accountNumber: c.accountId, type: 'Missing in CRM', crm: null, custody: c.marketValue }); });
    return { matched, breaks, total: crmAccounts.length };
  }

  return {
    RISK_PROFILES, PRODUCTS, ONBOARDING_STAGES, CASE_SLA_HOURS, COMPLAINT_SLA_DAYS, CASE_TRANSITIONS, RX,
    ageOn, validateClient, normalisePostcode, riskProfileFromScore, kycOutcome, kycCleared,
    productEligibility, taxYear, validateContribution, stageGate, caseSlaDue, caseSlaStatus,
    canTransition, nextClientRef, toCustodyPayload, validateCustodyPayload, reconcile
  };
});
