// Generates the fictitious Halden Private Wealth dataset used by the app, the
// SQL reconciliation suite and the integration tests. Deterministic: rerun any time.
//   node scripts/generate-seed.js
'use strict';
const fs = require('fs');
const path = require('path');
const R = require('../app/assets/rules.js');

const advisers = [
  { id: 'ADV01', name: 'Priya Raman', team: 'London Private Clients' },
  { id: 'ADV02', name: 'Tom Whitlock', team: 'London Private Clients' },
  { id: 'ADV03', name: 'Grace Oyelaran', team: 'Manchester Wealth' },
  { id: 'ADV04', name: 'Callum Fraser', team: 'Edinburgh Wealth' }
];

// [first, last, dob, ni, city, postcode, adviser, riskScore, stage, kyc flags]
const raw = [
  ['Eleanor', 'Ashford', '1962-03-14', 'AB123456C', 'London', 'SW3 4HN', 'ADV01', 55, 'Activate', {}],
  ['Marcus', 'Bellamy', '1975-07-02', 'CE654321A', 'London', 'NW3 2RT', 'ADV02', 78, 'Activate', {}],
  ['Aisha', 'Khan', '1988-11-21', 'JL908172B', 'Manchester', 'M20 2LS', 'ADV03', 64, 'Activate', {}],
  ['Robert', 'Drummond', '1951-01-30', 'KP220145D', 'Edinburgh', 'EH4 1AB', 'ADV04', 32, 'Activate', {}],
  ['Sophie', 'Lindqvist', '1983-05-09', 'MR773210C', 'London', 'W8 7AS', 'ADV01', 88, 'Activate', { pep: true, eddApproved: true }],
  ['James', 'Okafor', '1979-09-17', 'NH551098A', 'Manchester', 'M3 4EN', 'ADV03', 47, 'Activate', {}],
  ['Harriet', 'Penrose', '1958-12-01', 'PW118822B', 'Bath', 'BA1 2QH', 'ADV02', 18, 'Activate', {}],
  ['Daniel', 'Moreau', '1990-02-26', 'RS403311D', 'London', 'E14 5AB', 'ADV01', 72, 'Account Opening', {}],
  ['Fiona', 'MacLeod', '1969-06-12', 'SC774102A', 'Glasgow', 'G12 8QQ', 'ADV04', 51, 'Suitability', {}],
  ['Oliver', 'Hartley', '1994-10-05', 'TB902288C', 'Leeds', 'LS1 4DY', 'ADV03', null, 'KYC & AML', { pep: true }],
  ['Nadia', 'Petrova', '1986-04-18', 'WE310077B', 'London', 'SE1 9SG', 'ADV02', null, 'KYC & AML', { idvResult: 'Refer' }],
  ['George', 'Whitfield', '1948-08-08', 'YZ640019D', 'Cheltenham', 'GL50 1PJ', 'ADV04', 26, 'Activate', {}]
];

const clients = raw.map((r, i) => {
  const [firstName, lastName, dateOfBirth, niNumber, city, postcode, adviserId, riskScore, stage, k] = r;
  const rp = R.riskProfileFromScore(riskScore);
  const kyc = Object.assign({ idvResult: 'Pass', pep: false, sanctionsHit: false, highRiskCountry: false, eddApproved: false, proofOfAddress: true }, k);
  return {
    id: 'C' + String(i + 1).padStart(3, '0'),
    clientRef: 'HPW-' + String(100121 + i * 7).padStart(6, '0'),
    title: ['Mrs', 'Mr', 'Ms', 'Mr', 'Ms', 'Mr', 'Mrs', 'Mr', 'Ms', 'Mr', 'Ms', 'Mr'][i],
    firstName, lastName, dateOfBirth, niNumber,
    email: (firstName[0] + '.' + lastName).toLowerCase() + '@example.co.uk',
    mobile: '07700 9' + String(10000 + i * 731).slice(0, 5),
    addressLine1: (12 + i * 9) + ' ' + ['Cheyne Walk', 'Fitzjohns Ave', 'Palatine Rd', 'Queensferry Rd', 'Kensington Ct', 'Deansgate', 'Royal Cres', 'Canada Sq', 'Kelvin Way', 'Park Row', 'Southwark St', 'Promenade'][i],
    city, postcode, country: 'United Kingdom',
    adviserId,
    segment: i < 7 || i === 11 ? (i % 3 === 0 ? 'Ultra High Net Worth' : 'High Net Worth') : 'Mass Affluent',
    riskScore, riskProfileCode: rp ? rp.code : null, riskProfile: rp ? rp.name : null,
    objective: riskScore != null ? ['Growth', 'Income', 'Capital preservation', 'Balanced growth and income'][i % 4] : null,
    timeHorizon: riskScore != null ? ['5–10 years', '10+ years', '3–5 years'][i % 3] : null,
    capacityForLoss: riskScore != null ? ['Medium', 'High', 'Low'][i % 3] : null,
    onboardingStage: stage,
    status: stage === 'Activate' ? 'Active' : 'Onboarding',
    kyc,
    kycStatus: R.kycOutcome(kyc),
    vulnerable: i === 11,
    createdOn: new Date(Date.UTC(2024, i % 12, 3 + i)).toISOString()
  };
});

const productsByClient = {
  C001: [['Stocks & Shares ISA', 186420.55], ['Discretionary Portfolio', 1240300.1], ['Cash Account', 54000]],
  C002: [['SIPP', 642118.9], ['General Investment Account', 318900.45]],
  C003: [['Stocks & Shares ISA', 74210.12], ['General Investment Account', 96340]],
  C004: [['SIPP', 912004.33], ['Cash Account', 120500]],
  C005: [['Discretionary Portfolio', 3480120.75], ['Stocks & Shares ISA', 210004.6]],
  C006: [['Stocks & Shares ISA', 58004.2], ['SIPP', 140220.8]],
  C007: [['General Investment Account', 402118.0], ['Cash Account', 88000]],
  C008: [['Stocks & Shares ISA', 0]],
  C012: [['Discretionary Portfolio', 2104550.2], ['SIPP', 0]]
};
const accounts = [];
let seq = 4100231;
Object.entries(productsByClient).forEach(([cid, list]) => {
  list.forEach(([product, value], j) => {
    const code = R.PRODUCTS[product].code;
    const c = clients.find(x => x.id === cid);
    const pending = c.status !== 'Active';
    const closed = cid === 'C012' && product === 'SIPP';
    accounts.push({
      id: 'A' + String(accounts.length + 1).padStart(3, '0'),
      accountNumber: code + '-' + String(seq += 113),
      clientId: cid, product, currency: 'GBP',
      status: closed ? 'Closed' : pending ? 'Pending' : 'Active',
      value, subscribedYtd: code === 'ISA' ? [20000, 12500, 4000, 0][j % 4] : code === 'SIPP' ? 15000 : 0,
      openedOn: '2024-0' + (1 + (accounts.length % 9)) + '-15'
    });
  });
});

// Custody positions with deliberate breaks to be caught by reconciliation
const custody = accounts.filter(a => a.status !== 'Pending').map(a => ({
  accountId: a.accountNumber, marketValue: a.value, currency: 'GBP',
  status: a.status === 'Active' ? 'OPEN' : 'CLOSED', valuationDate: '2026-12-09'
}));
custody[3].marketValue = Math.round((custody[3].marketValue - 1250.4) * 100) / 100; // value break
custody[9].status = 'CLOSED';                                                       // status break
custody.push({ accountId: 'GIA-4199990', marketValue: 15230.0, currency: 'GBP', status: 'OPEN', valuationDate: '2026-12-09' }); // orphan

const base = Date.UTC(2026, 11, 9, 9, 0);
const h = n => new Date(base - n * 3600e3).toISOString();
const cases = [
  ['C001', 'Change of address', 'Account Servicing', 'Normal', 'Resolved', 70, 'Address updated and sent to custody'],
  ['C002', 'SIPP drawdown request', 'Account Servicing', 'High', 'In Progress', 5, ''],
  ['C003', 'ISA transfer in from another provider', 'Account Servicing', 'Normal', 'In Progress', 40, ''],
  ['C004', 'Complaint – delayed valuation statement', 'Complaint', 'High', 'In Progress', 600, ''],
  ['C005', 'Request for EDD annual review', 'KYC Review', 'Normal', 'On Hold', 30, ''],
  ['C006', 'Online portal password reset', 'Service Request', 'Low', 'Resolved', 20, 'Reset link issued'],
  ['C007', 'Update beneficiary nomination', 'Account Servicing', 'Normal', 'New', 50, ''],
  ['C012', 'Power of attorney registration', 'Vulnerable Client', 'High', 'In Progress', 9, ''],
  ['C008', 'ISA account opening query', 'Service Request', 'Normal', 'New', 2, ''],
  ['C001', 'Fee disclosure query', 'Service Request', 'Low', 'Resolved', 300, 'Costs & charges statement re-sent'],
  ['C002', 'Complaint – incorrect fee deduction', 'Complaint', 'Normal', 'Resolved', 900, 'Fee refunded £412.50'],
  ['C010', 'PEP declaration follow-up', 'KYC Review', 'High', 'New', 3, '']
].map((r, i) => {
  const [clientId, title, category, priority, status, ageH, resolution] = r;
  const c = {
    id: 'CAS-' + String(26001 + i), clientId, title, category, priority, status,
    owner: clients.find(x => x.id === clientId).adviserId,
    createdOn: h(ageH), resolution, rootCause: category === 'Complaint' && status === 'Resolved' ? 'Process – fee schedule mis-keyed' : '',
    resolvedOn: status === 'Resolved' ? h(Math.max(0, ageH - (i === 10 ? 200 : 6))) : null
  };
  return c;
});

const interactions = [];
clients.forEach((c, i) => {
  const kinds = ['Phone call', 'Meeting', 'Email', 'Annual review'];
  for (let k = 0; k < 2 + (i % 3); k++) {
    interactions.push({
      id: 'INT-' + String(interactions.length + 1).padStart(4, '0'), clientId: c.id,
      type: kinds[(i + k) % 4], subject: ['Portfolio performance discussion', 'Onboarding call', 'Tax-year-end planning', 'Annual suitability review', 'Document request'][(i + k) % 5],
      on: h(24 * (3 + i * 5 + k * 11)), by: c.adviserId
    });
  }
});

const integrationLog = [
  ['OUT', 'CustodyHub', 'PARTY_ACCOUNT_UPSERT', 'C001', 'Success', 2],
  ['OUT', 'CustodyHub', 'PARTY_ACCOUNT_UPSERT', 'C003', 'Success', 30],
  ['IN', 'VerifyID KYC', 'SCREENING_RESULT', 'C010', 'Success', 4],
  ['IN', 'VerifyID KYC', 'SCREENING_RESULT', 'C011', 'Success', 6],
  ['OUT', 'CustodyHub', 'PARTY_ACCOUNT_UPSERT', 'C008', 'Failed', 1, 'HTTP 422 – account.productCode not recognised'],
  ['IN', 'CustodyHub', 'DAILY_VALUATION', null, 'Success', 9],
  ['OUT', 'DocuVault', 'DOCUMENT_ARCHIVE', 'C005', 'Retrying', 0.5, 'Timeout after 30s (attempt 2 of 3)'],
  ['OUT', 'Finance GL', 'FEE_POSTING', 'C002', 'Success', 20]
].map((r, i) => ({ id: 'MSG-' + String(880100 + i), direction: r[0], system: r[1], messageType: r[2], clientId: r[3], status: r[4], on: h(r[5]), error: r[6] || '' }));

const data = { generatedFor: '2026-12-09', advisers, clients, accounts, custody, cases, interactions, integrationLog };
const out = path.join(__dirname, '..', 'app', 'data');
fs.writeFileSync(path.join(out, 'seed.json'), JSON.stringify(data, null, 2));
fs.writeFileSync(path.join(out, 'seed.js'), '// Generated by scripts/generate-seed.js – do not edit\nwindow.HWM_SEED = ' + JSON.stringify(data) + ';\n');
fs.writeFileSync(path.join(__dirname, '..', 'integration', 'samples', 'custody-valuations-2026-12-09.json'), JSON.stringify(custody, null, 2));

// SQL seed for the reconciliation suite (SQLite / SQL Server compatible INSERTs)
const q = v => v == null ? 'NULL' : typeof v === 'number' ? String(v) : typeof v === 'boolean' ? (v ? '1' : '0') : "'" + String(v).replace(/'/g, "''") + "'";
let sql = '-- Generated by scripts/generate-seed.js\n';
clients.forEach(c => { sql += `INSERT INTO hwm_client (hwm_clientid, hwm_clientref, firstname, lastname, birthdate, hwm_ninumber, emailaddress1, address1_postalcode, hwm_riskscore, hwm_riskprofile, hwm_kycstatus, statuscode, hwm_adviserid) VALUES (${[c.id, c.clientRef, c.firstName, c.lastName, c.dateOfBirth, c.niNumber, c.email, c.postcode, c.riskScore, c.riskProfileCode, c.kycStatus, c.status, c.adviserId].map(q).join(', ')});\n`; });
accounts.forEach(a => { sql += `INSERT INTO hwm_account (hwm_accountid, hwm_accountnumber, hwm_clientid, hwm_product, statuscode, hwm_value, hwm_subscribedytd) VALUES (${[a.id, a.accountNumber, a.clientId, a.product, a.status, a.value, a.subscribedYtd].map(q).join(', ')});\n`; });
custody.forEach(c => { sql += `INSERT INTO stg_custody_valuation (account_id, market_value, currency, status, valuation_date) VALUES (${[c.accountId, c.marketValue, c.currency, c.status, c.valuationDate].map(q).join(', ')});\n`; });
cases.forEach(c => { sql += `INSERT INTO hwm_case (hwm_caseid, hwm_clientid, title, hwm_category, prioritycode, statuscode, createdon, resolvedon, hwm_rootcause) VALUES (${[c.id, c.clientId, c.title, c.category, c.priority, c.status, c.createdOn, c.resolvedOn, c.rootCause].map(q).join(', ')});\n`; });
fs.writeFileSync(path.join(__dirname, '..', 'sql', '02_seed.sql'), sql);
console.log(`Seed written: ${clients.length} clients, ${accounts.length} accounts, ${cases.length} cases, ${custody.length} custody rows`);
