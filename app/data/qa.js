// Test management data – single source for the in-app Test Plans view and the
// Azure DevOps CSV export (scripts/export-ado-testcases.js).
// `auto` links a case to an executable check in app.js (runner) and the Node suites.
(function (root) {
  const requirements = [
    ['US-101', 'Client onboarding – capture personal details', 'Onboarding'],
    ['US-102', 'KYC / AML screening via VerifyID', 'Onboarding'],
    ['US-103', 'Suitability – attitude to risk assessment', 'Onboarding'],
    ['US-104', 'Account opening with product eligibility', 'Onboarding'],
    ['US-105', 'Client profile management and audit', 'Client Profile'],
    ['US-106', 'ISA and SIPP annual allowance enforcement', 'Account Servicing'],
    ['US-107', 'Case management with SLA timers', 'Case Management'],
    ['US-108', 'Complaints handling (FCA DISP)', 'Case Management'],
    ['US-109', 'CRM → CustodyHub party/account interface', 'Integration'],
    ['US-110', 'Daily CRM vs custody valuation reconciliation', 'Integration'],
    ['US-111', 'Wealth management Power BI dashboard', 'Reporting'],
    ['US-112', 'Client interaction timeline', 'Client Profile']
  ].map(([id, title, area]) => ({ id, title, area }));

  const T = (id, req, suite, type, priority, title, steps, auto) => ({ id, req, suite, type, priority, title, steps, auto: auto || null, lastOutcome: null });
  const testCases = [
    T('TC-1001', 'US-101', 'Onboarding', 'Functional', 1, 'Mandatory fields enforced on new client form', [['Open New Client form and save with blank fields', 'Save blocked; errors on First name, Last name, DOB, Email, NI number, Address, City, Postcode']], 'mandatory'),
    T('TC-1002', 'US-101', 'Onboarding', 'Functional', 1, 'Client under 18 is rejected', [['Enter DOB giving age 17 years 364 days', '"Client must be 18 or over" shown; save blocked']], 'under18'),
    T('TC-1003', 'US-101', 'Onboarding', 'Functional', 2, 'NI number format validation (boundary set)', [['Enter AB123456C', 'Accepted'], ['Enter GB123456A, AB12345C, AB123456E', 'Each rejected with format message']], 'ni'),
    T('TC-1004', 'US-101', 'Onboarding', 'Functional', 2, 'UK postcode validated and normalised', [['Enter "sw34hn"', 'Accepted and stored as SW3 4HN'], ['Enter "12345"', 'Rejected']], 'postcode'),
    T('TC-1005', 'US-101', 'Onboarding', 'Functional', 2, 'Email and UK mobile formats', [['Enter a.b@example', 'Rejected'], ['Enter mobile 07700 900123', 'Accepted'], ['Enter 0161 496 0000 as mobile', 'Rejected']], 'contact'),
    T('TC-1006', 'US-101', 'Onboarding', 'Functional', 2, 'Client reference auto-numbered HPW-nnnnnn', [['Create a client', 'Client ref = highest existing + 1, format HPW-nnnnnn']], 'clientref'),
    T('TC-1010', 'US-102', 'Onboarding', 'SIT', 1, 'PEP hit routes to Enhanced Due Diligence', [['Receive SCREENING_RESULT with pep=true', 'KYC status = EDD Required; BPF cannot leave KYC stage']], 'pep'),
    T('TC-1011', 'US-102', 'Onboarding', 'SIT', 1, 'Sanctions hit is referred, never auto-cleared', [['Receive SCREENING_RESULT with sanctionsHit=true', 'KYC status = Referred – Sanctions; compliance case created']], 'sanctions'),
    T('TC-1012', 'US-102', 'Onboarding', 'SIT', 1, 'IDV fail rejects the application', [['Receive idvResult=Fail', 'KYC status = Rejected']], 'idvfail'),
    T('TC-1013', 'US-102', 'Onboarding', 'Functional', 2, 'Proof of address required to pass KYC stage', [['KYC Cleared but no proof of address', 'Stage gate lists "Proof of address document required"']], 'poa'),
    T('TC-1020', 'US-103', 'Onboarding', 'Functional', 1, 'Risk score maps to the correct risk profile (boundaries)', [['Enter 0,20,21,40,41,60,61,80,81,100', 'Cautious…Adventurous at each band edge'], ['Enter 101 and -1', 'Rejected']], 'riskbands'),
    T('TC-1021', 'US-103', 'Onboarding', 'Functional', 2, 'Suitability stage requires objective, horizon and capacity for loss', [['Leave objective blank and advance', 'Gate blocks with objective message']], 'suitgate'),
    T('TC-1030', 'US-104', 'Onboarding', 'Functional', 1, 'Discretionary portfolio blocked for Cautious client', [['Request DPM for a risk 1 client', 'Eligibility error: requires Balanced or higher']], 'dpmrisk'),
    T('TC-1031', 'US-104', 'Onboarding', 'Functional', 2, 'Discretionary portfolio minimum £250,000', [['Request DPM with £249,999.99', 'Eligibility error shows minimum'], ['Request with £250,000', 'Accepted']], 'dpmmin'),
    T('TC-1032', 'US-104', 'Onboarding', 'Functional', 2, 'ISA only for UK residents', [['Set country France, request ISA', 'Eligibility error']], 'isares'),
    T('TC-1040', 'US-105', 'Client Profile', 'Regression', 2, 'Address change emits CustodyHub update', [['Change postcode on an active client and save', 'Outbound PARTY_ACCOUNT_UPSERT logged with new postcode']], 'addrsync'),
    T('TC-1050', 'US-106', 'Account Servicing', 'Functional', 1, 'ISA subscription cannot exceed £20,000 per tax year', [['ISA with £12,500 subscribed; add £7,500', 'Accepted'], ['Add £7,500.01', 'Rejected with remaining allowance']], 'isa'),
    T('TC-1051', 'US-106', 'Account Servicing', 'Functional', 2, 'Tax year boundary on 6 April', [['Contribution dated 5 April 2026', 'Tax year 2025/26'], ['Dated 6 April 2026', 'Tax year 2026/27']], 'taxyear'),
    T('TC-1052', 'US-106', 'Account Servicing', 'Functional', 2, 'SIPP contributions blocked at age 75+', [['Client aged 75 requests SIPP', 'Eligibility error']], 'sipp75'),
    T('TC-1060', 'US-107', 'Case Management', 'Functional', 1, 'SLA due date by priority', [['Create High case', 'Due = created + 8h'], ['Normal', '+48h'], ['Low', '+120h']], 'sla'),
    T('TC-1061', 'US-107', 'Case Management', 'Functional', 1, 'Case cannot be resolved without resolution notes', [['Resolve with empty resolution', 'Blocked with message']], 'resolve'),
    T('TC-1062', 'US-107', 'Case Management', 'Regression', 2, 'Invalid status transitions blocked', [['Move a New case directly to Resolved', 'Blocked'], ['Cancelled → In Progress', 'Blocked']], 'transitions'),
    T('TC-1070', 'US-108', 'Case Management', 'Functional', 1, 'Complaint SLA is 8 weeks and needs root cause', [['Create complaint', 'Due = created + 56 days'], ['Resolve without root cause', 'Blocked']], 'complaint'),
    T('TC-1080', 'US-109', 'Integration', 'SIT', 1, 'Outbound payload conforms to CustodyHub contract', [['Generate payload for every active client/account', 'Zero contract violations']], 'contract'),
    T('TC-1081', 'US-109', 'Integration', 'SIT', 1, 'Field mapping: name, DOB, NI, country', [['Map Eleanor Ashford', 'familyName ASHFORD, birthDate 19620314, taxId AB123456C, countryIso2 GB']], 'mapping'),
    T('TC-1082', 'US-109', 'Integration', 'SIT', 2, 'Failed message is visible and retryable', [['Force HTTP 422 from CustodyHub', 'Message status Failed with error text; Retry available']], 'failedmsg'),
    T('TC-1090', 'US-110', 'Integration', 'Integration', 1, 'Reconciliation detects value, status and orphan breaks', [['Run recon on 2026-12-09 custody file', '3 breaks: 1 value, 1 status, 1 missing in CRM']], 'recon'),
    T('TC-1091', 'US-110', 'Integration', 'Integration', 2, 'Pending accounts excluded from reconciliation', [['Run recon', 'Pending accounts are not reported missing in custody']], 'reconpending'),
    T('TC-1100', 'US-111', 'Reporting', 'Functional', 2, 'Total AUM on dashboard equals sum of active account values', [['Compare dashboard AUM with SQL SUM(hwm_value) WHERE statuscode=Active', 'Values equal to the penny']], 'aum'),
    T('TC-1101', 'US-111', 'Reporting', 'Functional', 3, 'Open cases KPI excludes Resolved and Cancelled', [['Compare KPI with count of New/In Progress/On Hold', 'Equal']], 'opencases'),
    T('TC-1110', 'US-112', 'Client Profile', 'UAT', 3, 'Adviser can see interaction history newest first', [['Open client, Timeline tab', 'Interactions sorted newest first']], 'timeline'),
    T('TC-1111', 'US-101', 'Onboarding', 'UAT', 1, 'End-to-end onboarding journey (business user)', [['Create prospect, complete each BPF stage, activate', 'Client Active, accounts Pending → Active, custody message Success']], null)
  ];

  const defects = [
    { id: 'BUG-4521', title: 'ISA allowance check uses calendar year instead of tax year', sev: 1, state: 'Closed', found: 'TC-1051', env: 'SIT', assigned: 'Dev – Kamal', root: 'Business rule used YEAR(createdon)' },
    { id: 'BUG-4527', title: 'CustodyHub rejects lower-case postcodes (HTTP 422)', sev: 2, state: 'Resolved', found: 'TC-1081', env: 'SIT', assigned: 'Dev – Ines', root: 'Mapping did not normalise postcode' },
    { id: 'BUG-4530', title: 'Complaint SLA timer pauses when case put On Hold', sev: 1, state: 'Active', found: 'TC-1070', env: 'SIT', assigned: 'Dev – Kamal', root: 'SLA KPI pause condition includes complaints' },
    { id: 'BUG-4533', title: 'Dashboard AUM includes Closed accounts', sev: 2, state: 'Active', found: 'TC-1100', env: 'UAT', assigned: 'BI – Hannah', root: 'DAX measure missing status filter' },
    { id: 'BUG-4536', title: 'Product code missing for ISA in outbound payload', sev: 2, state: 'New', found: 'TC-1082', env: 'SIT', assigned: 'Unassigned', root: '' },
    { id: 'BUG-4538', title: 'Timeline shows interactions oldest first on mobile', sev: 3, state: 'New', found: 'TC-1110', env: 'UAT', assigned: 'Unassigned', root: '' },
    { id: 'BUG-4540', title: 'NI number accepts lower-case without normalising', sev: 3, state: 'Resolved', found: 'TC-1003', env: 'SIT', assigned: 'Dev – Ines', root: 'Missing toUpperCase in plug-in' },
    { id: 'BUG-4545', title: 'Blank attitude-to-risk score treated as 0 (shows Cautious, passes Suitability gate)', sev: 1, state: 'Resolved', found: 'TC-1020', env: 'SIT', assigned: 'Dev – Kamal', root: 'Number(null) = 0 in risk banding rule' },
    { id: 'BUG-4542', title: 'DocuVault archive times out on files over 10 MB', sev: 2, state: 'Active', found: 'TC-1082', env: 'SIT', assigned: 'Integration – Olu', root: 'Gateway timeout 30s' }
  ];

  const qa = { requirements, testCases, defects };
  if (typeof module === 'object' && module.exports) module.exports = qa; else root.HWM_QA = qa;
})(typeof self !== 'undefined' ? self : this);
