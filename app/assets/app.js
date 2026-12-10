/* Halden Private Wealth – Wealth CRM (prototype of a Dynamics 365 CE model-driven app) */
{
const R = window.HWM, Q = window.HWM_QA, CHECKS = window.HWM_CHECKS;
const KEY = 'hwm-crm-state-v1';
const REPO = 'https://github.com/uaxr22/halden-wealth-crm-d365';
const $ = s => document.querySelector(s);
const main = $('#main');
let S, ui = { tab: 'Summary', view: 'Active clients', q: '', sort: null, caseView: 'Open cases', suite: 'All', draft: null, errors: {}, gateStage: null };

/* ---------- state ---------- */
function fresh() {
  const d = JSON.parse(JSON.stringify(window.HWM_SEED));
  d.audit = []; d.runs = {}; d.defects = JSON.parse(JSON.stringify(Q.defects)); d.lastRecon = null;
  return d;
}
function load() { try { const x = localStorage.getItem(KEY); if (x) { S = JSON.parse(x); return; } } catch (e) {} S = fresh(); }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} counts(); }

/* ---------- helpers ---------- */
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const gbp = (v, dp) => v == null ? '' : '£' + Number(v).toLocaleString('en-GB', { minimumFractionDigits: dp == null ? 2 : dp, maximumFractionDigits: dp == null ? 2 : dp });
const gbpShort = v => v >= 1e6 ? '£' + (v / 1e6).toFixed(2) + 'm' : v >= 1e3 ? '£' + (v / 1e3).toFixed(0) + 'k' : gbp(v, 0);
const dt = (v, time) => { if (!v) return ''; const d = new Date(v); return isNaN(d) ? esc(v) : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) + (time ? ' ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : ''); };
const todayLocal = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const client = id => S.clients.find(c => c.id === id);
const fullName = c => c ? (c.firstName + ' ' + c.lastName) : '';
const adviser = id => (S.advisers.find(a => a.id === id) || {}).name || '';
const clientAum = id => S.accounts.filter(a => a.clientId === id && a.status === 'Active').reduce((s, a) => s + a.value, 0);
const TONE = { Active: 'ok', Cleared: 'ok', 'Cleared (EDD)': 'ok', Success: 'ok', Met: 'ok', 'On track': 'ok', Passed: 'ok', Resolved: 'ok', Closed: 'neutral', Matched: 'ok',
  Onboarding: 'info', Pending: 'info', New: 'info', 'In Progress': 'info', Retrying: 'warn', 'At risk': 'warn', 'On Hold': 'warn', 'Manual Review': 'warn', 'EDD Required': 'warn', 'Not run': 'neutral',
  Failed: 'bad', Breached: 'bad', Rejected: 'bad', 'Referred – Sanctions': 'bad', Cancelled: 'neutral', 'Value break': 'bad', 'Status break': 'warn', 'Missing in CRM': 'bad', 'Missing in custody': 'bad' };
const pill = s => '<span class="pill ' + (TONE[s] || 'neutral') + '">' + esc(s) + '</span>';
function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' e' : ''); t.textContent = msg; $('#toasts').append(t); setTimeout(() => t.remove(), 4200); }
function audit(entity, id, field, from, to) { S.audit.unshift({ on: new Date().toISOString(), by: 'QA Analyst', entity, id, field, from: from == null ? '' : String(from), to: to == null ? '' : String(to) }); }
function logMsg(direction, system, messageType, clientId, status, error) {
  const n = S.integrationLog.reduce((m, x) => Math.max(m, +x.id.slice(4)), 880000) + 1;
  S.integrationLog.unshift({ id: 'MSG-' + n, direction, system, messageType, clientId, status, on: new Date().toISOString(), error: error || '' });
}
function counts() {
  $('#ct-clients').textContent = S.clients.filter(c => c.status === 'Active').length;
  $('#ct-onb').textContent = S.clients.filter(c => c.status === 'Onboarding').length;
  $('#ct-cases').textContent = S.cases.filter(c => !['Resolved', 'Cancelled'].includes(c.status)).length;
  const f = S.integrationLog.filter(m => m.status !== 'Success').length; $('#ct-int').textContent = f || '';
  $('#ct-def').textContent = S.defects.filter(d => d.state !== 'Closed').length;
}

/* ---------- command bar, grid, dialog ---------- */
let cmdHandlers = [];
function cmdbar(btns) {
  cmdHandlers = btns;
  return '<div class="cmd" role="toolbar">' + btns.map((b, i) => b === '|' ? '<span class="sep"></span>' : '<button type="button" data-cmd="' + i + '"' + (b.disabled ? ' disabled' : '') + ' id="cmd-' + esc(b.id || i) + '">' + esc(b.label) + '</button>').join('') + '</div>';
}
function grid(cols, rows, opts) {
  opts = opts || {};
  if (ui.sort && opts.sortable !== false) {
    const c = cols.find(x => x.k === ui.sort.k);
    if (c) rows = rows.slice().sort((a, b) => { const va = c.sv ? c.sv(a) : a[c.k], vb = c.sv ? c.sv(b) : b[c.k]; return (va > vb ? 1 : va < vb ? -1 : 0) * ui.sort.dir; });
  }
  if (!rows.length) return '<div class="card empty">' + esc(opts.empty || 'No records found.') + '</div>';
  return '<div class="card grid-wrap"><table class="g' + (opts.stack ? ' stack' : '') + '" data-testid="' + esc(opts.id || 'grid') + '"><thead><tr>' + cols.map(c => '<th data-sort="' + esc(c.k) + '"' + (c.n ? ' class="n"' : '') + '>' + esc(c.h) + (ui.sort && ui.sort.k === c.k ? (ui.sort.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>').join('') + '</tr></thead><tbody>' +
    rows.map(r => '<tr>' + cols.map(c => '<td' + (c.n ? ' class="n"' : '') + '>' + (c.f ? c.f(r) : esc(r[c.k])) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
let dlgBtns = [];
function dialog(title, body, buttons) {
  $('#dlg-h').textContent = title; $('#dlg-b').innerHTML = body;
  dlgBtns = buttons;
  $('#dlg-f').innerHTML = buttons.map((b, i) => '<button type="button" class="btn' + (b.primary ? '' : ' sec2') + '" data-dlg="' + i + '">' + esc(b.label) + '</button>').join('');
  $('#dlg').showModal();
}
const val = id => { const e = document.getElementById(id); return e ? (e.type === 'checkbox' ? e.checked : e.value) : null; };
const selectHtml = (id, opts, cur) => '<select id="' + id + '">' + opts.map(o => '<option' + (o === cur ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';

/* ---------- views ---------- */
const V = {};

V.dashboard = () => {
  const act = S.accounts.filter(a => a.status === 'Active');
  const aum = act.reduce((s, a) => s + a.value, 0);
  const open = S.cases.filter(c => !['Resolved', 'Cancelled'].includes(c.status));
  const breached = open.filter(c => R.caseSlaStatus(c) === 'Breached').length;
  const rc = R.reconcile(S.accounts.filter(a => a.status !== 'Pending'), S.custody);
  const group = (arr, key, v) => { const m = {}; arr.forEach(x => { const k = key(x) || 'Not assessed'; m[k] = (m[k] || 0) + v(x); }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const bars = (title, rows, fmt) => { const mx = Math.max.apply(null, rows.map(r => r[1]).concat(1)); return '<div class="card chart"><h3>' + esc(title) + '</h3>' + rows.map(r => '<div class="bar"><span>' + esc(r[0]) + '</span><span class="t"><i style="width:' + (r[1] / mx * 100).toFixed(1) + '%"></i></span><span class="v">' + esc(fmt(r[1])) + '</span></div>').join('') + '</div>'; };
  const kpi = (l, v, s, id) => '<div class="card kpi" data-testid="kpi-' + id + '"><span>' + esc(l) + '</span><b>' + esc(v) + '</b><small>' + esc(s) + '</small></div>';
  return cmdbar([{ label: 'Refresh', fn: render }, { label: 'Open reconciliation', fn: () => go('recon') }]) +
    '<div class="page"><div class="vh"><h1>Wealth overview</h1><span class="sub">Power BI report · embedded in the model-driven app</span></div>' +
    '<p class="pbi">Measures match powerbi/measures.dax. Data refreshed from Dataverse on load.</p>' +
    '<div class="kpis">' + kpi('Assets under management', gbpShort(aum), act.length + ' active accounts', 'aum') + kpi('Active clients', S.clients.filter(c => c.status === 'Active').length, 'Onboarding: ' + S.clients.filter(c => c.status === 'Onboarding').length, 'clients') +
    kpi('Open cases', open.length, breached + ' SLA breached', 'cases') + kpi('Reconciliation breaks', rc.breaks.length, rc.matched + ' of ' + rc.total + ' matched', 'recon') + kpi('Interface failures', S.integrationLog.filter(m => m.status !== 'Success').length, 'last 24 hours', 'int') + '</div>' +
    '<div class="charts">' + bars('AUM by product', group(act, a => a.product, a => a.value), gbpShort) +
    bars('AUM by risk profile', group(act, a => client(a.clientId).riskProfile, a => a.value), gbpShort) +
    bars('AUM by adviser', group(act, a => adviser(client(a.clientId).adviserId), a => a.value), gbpShort) +
    bars('Open cases by category', group(open, c => c.category, () => 1), String) +
    bars('Onboarding pipeline', R.ONBOARDING_STAGES.slice(0, 4).map(s => [s, S.clients.filter(c => c.onboardingStage === s).length]), String) + '</div>' +
    '<p class="notice">Fictitious firm and sample data for demonstration and testing only.</p></div>';
};

V.clients = () => {
  const views = { 'Active clients': c => c.status === 'Active', 'Clients in onboarding': c => c.status === 'Onboarding', 'All clients': () => true, 'Vulnerable clients': c => c.vulnerable };
  const q = ui.q.toLowerCase();
  const rows = S.clients.filter(views[ui.view] || views['All clients']).filter(c => !q || [fullName(c), c.clientRef, c.email, c.postcode, c.niNumber].join(' ').toLowerCase().includes(q))
    .map(c => Object.assign({}, c, { name: fullName(c), aum: clientAum(c.id), adv: adviser(c.adviserId) }));
  return cmdbar([{ label: '+ New client', id: 'new-client', fn: () => go('client-new') }, { label: 'Refresh', fn: render }, '|', { label: 'Run contract check', fn: () => go('integration') }]) +
    '<div class="page"><div class="vh"><h1>' + esc(ui.view) + '</h1><span class="sub">' + rows.length + ' records</span></div>' +
    '<div class="filters">' + selectHtml('viewsel', Object.keys(views), ui.view) + '<input id="filt" type="search" placeholder="Filter by keyword" value="' + esc(ui.q) + '" aria-label="Filter"></div>' +
    grid([{ k: 'name', h: 'Full name', f: c => '<a href="#client-' + esc(c.id) + '">' + esc(c.name) + '</a>' }, { k: 'clientRef', h: 'Client ref' }, { k: 'segment', h: 'Segment' },
      { k: 'riskProfile', h: 'Risk profile', f: c => esc(c.riskProfile || '—') }, { k: 'kycStatus', h: 'KYC status', f: c => pill(c.kycStatus) }, { k: 'status', h: 'Status', f: c => pill(c.status) },
      { k: 'adv', h: 'Adviser' }, { k: 'aum', h: 'AUM', n: 1, f: c => gbp(c.aum, 0) }], rows, { id: 'clients-grid', stack: 1 }) + '</div>';
};

V.onboarding = () => {
  const cols = R.ONBOARDING_STAGES.slice(0, 4);
  return cmdbar([{ label: '+ New client', fn: () => go('client-new') }]) + '<div class="page"><div class="vh"><h1>Onboarding pipeline</h1><span class="sub">Business process flow: Client Onboarding</span></div><div class="board">' +
    cols.map(s => { const cs = S.clients.filter(c => c.status === 'Onboarding' && c.onboardingStage === s); return '<div class="col"><h4>' + esc(s) + '<span>' + cs.length + '</span></h4>' + cs.map(c => { const g = R.stageGate(s, c, todayLocal()); return '<div class="tile ' + (g.ok ? '' : 's2') + '"><b><a href="#client-' + esc(c.id) + '">' + esc(fullName(c)) + '</a></b><div class="m">' + esc(c.clientRef) + ' · ' + esc(adviser(c.adviserId)) + '</div><div class="m">' + (g.ok ? 'Ready to advance' : esc(g.missing[0])) + '</div></div>'; }).join('') + '</div>'; }).join('') +
    '<div class="col"><h4>Activated (30 days)<span>' + S.clients.filter(c => c.status === 'Active').length + '</span></h4><div class="m" style="padding:4px">Active clients appear in the Clients view.</div></div></div></div>';
};

const FIELD_LABELS = { title: 'Title', firstName: 'First name', lastName: 'Last name', dateOfBirth: 'Date of birth', niNumber: 'NI number', email: 'Email', mobile: 'Mobile', addressLine1: 'Address line 1', city: 'Town/city', postcode: 'Postcode', country: 'Country', adviserId: 'Adviser', segment: 'Segment', riskScore: 'Risk score', objective: 'Objective', timeHorizon: 'Time horizon', capacityForLoss: 'Capacity for loss', vulnerable: 'Vulnerable client' };
function fld(k, o) {
  o = o || {}; const d = ui.draft, e = ui.errors[k], v = d[k] == null ? '' : d[k];
  let input;
  if (o.options) input = '<select id="f-' + k + '" data-f="' + k + '"><option value="">--Select--</option>' + o.options.map(x => { const [vv, lab] = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(vv) + '"' + (String(vv) === String(v) ? ' selected' : '') + '>' + esc(lab) + '</option>'; }).join('') + '</select>';
  else if (o.type === 'checkbox') input = '<input type="checkbox" id="f-' + k + '" data-f="' + k + '"' + (v ? ' checked' : '') + ' style="width:auto;min-height:20px;margin-top:8px">';
  else input = '<input id="f-' + k + '" data-f="' + k + '" type="' + (o.type || 'text') + '" value="' + esc(v) + '"' + (o.ro ? ' readonly' : '') + '>';
  return '<div class="f' + (e ? ' invalid' : '') + '"><label for="f-' + k + '">' + esc(o.label || FIELD_LABELS[k] || k) + (o.req ? ' <span class="req">*</span>' : '') + '</label>' + input + (e ? '<div class="err" role="alert" data-err="' + k + '">' + esc(e) + '</div>' : '') + '</div>';
}

V.client = id => {
  const isNew = id === 'new';
  const c = isNew ? null : client(id);
  if (!isNew && !c) return '<div class="page"><div class="card empty">Client not found.</div></div>';
  if (!ui.draft || ui.draft._for !== id) {
    ui.draft = isNew ? { _for: id, title: '', country: 'United Kingdom', adviserId: 'ADV01', segment: 'Mass Affluent', onboardingStage: 'Identify', status: 'Onboarding', kyc: { idvResult: '', proofOfAddress: false }, accounts: [] } : Object.assign(JSON.parse(JSON.stringify(c)), { _for: id });
    ui.errors = {}; ui.tab = 'Summary'; ui.gateStage = null;
  }
  const d = ui.draft;
  const stages = R.ONBOARDING_STAGES, cur = stages.indexOf(d.onboardingStage);
  const gs = ui.gateStage || d.onboardingStage;
  const gate = d.status === 'Onboarding' ? R.stageGate(gs, Object.assign({}, d, { accounts: S.accounts.filter(a => a.clientId === id) }), todayLocal()) : null;
  const tabs = isNew ? ['Summary'] : ['Summary', 'KYC & AML', 'Accounts', 'Cases', 'Timeline', 'Audit history'];
  const name = isNew ? 'New Client' : fullName(c);
  const initials = isNew ? '+' : (c.firstName[0] + c.lastName[0]);
  let body = '';
  if (ui.tab === 'Summary') {
    const rp = R.riskProfileFromScore(d.riskScore);
    body = '<div class="sections">' +
      '<section class="sec"><h3>Personal details</h3>' + fld('title', { options: ['Mr', 'Mrs', 'Ms', 'Miss', 'Dr', 'Mx'] }) + fld('firstName', { req: 1 }) + fld('lastName', { req: 1 }) + fld('dateOfBirth', { type: 'date', req: 1 }) + fld('niNumber', { req: 1 }) + '</section>' +
      '<section class="sec"><h3>Contact &amp; address</h3>' + fld('email', { type: 'email', req: 1 }) + fld('mobile', { type: 'tel' }) + fld('addressLine1', { req: 1 }) + fld('city', { req: 1 }) + fld('postcode', { req: d.country === 'United Kingdom' }) + fld('country', { options: ['United Kingdom', 'Ireland', 'France', 'Germany', 'United States', 'United Arab Emirates'] }) + '</section>' +
      '<section class="sec"><h3>Suitability</h3>' + fld('riskScore', { type: 'number', label: 'Attitude-to-risk score' }) + '<div class="f"><label>Risk profile</label><input readonly value="' + esc(rp ? rp.code + ' – ' + rp.name : '') + '" id="f-riskProfile"></div>' +
      fld('objective', { options: ['Growth', 'Income', 'Capital preservation', 'Balanced growth and income'] }) + fld('timeHorizon', { options: ['Under 3 years', '3–5 years', '5–10 years', '10+ years'] }) + fld('capacityForLoss', { options: ['Low', 'Medium', 'High'] }) + '</section>' +
      '<section class="sec"><h3>Relationship</h3>' + fld('adviserId', { options: S.advisers.map(a => [a.id, a.name]) }) + fld('segment', { options: ['Mass Affluent', 'High Net Worth', 'Ultra High Net Worth'] }) + fld('vulnerable', { type: 'checkbox' }) +
      '<div class="f"><label>Client ref</label><input readonly value="' + esc(d.clientRef || 'Assigned on save') + '"></div><div class="f"><label>KYC status</label><div style="padding-top:7px">' + pill(d.kycStatus || 'Pending') + '</div></div></section></div>';
  } else if (ui.tab === 'KYC & AML') {
    const k = d.kyc || {};
    const chk = (key, l) => '<div class="f"><label for="k-' + key + '">' + l + '</label><input type="checkbox" id="k-' + key + '" data-k="' + key + '"' + (k[key] ? ' checked' : '') + ' style="width:auto;min-height:20px;margin-top:8px"></div>';
    body = '<div class="sections"><section class="sec"><h3>Screening (VerifyID)</h3><div class="f"><label for="k-idvResult">Identity verification</label><select id="k-idvResult" data-k="idvResult">' + ['', 'Pass', 'Refer', 'Fail'].map(o => '<option value="' + o + '"' + (k.idvResult === o ? ' selected' : '') + '>' + (o || 'Pending') + '</option>').join('') + '</select></div>' +
      chk('pep', 'Politically exposed person') + chk('sanctionsHit', 'Sanctions match') + chk('highRiskCountry', 'High-risk country link') + chk('eddApproved', 'EDD approved by Compliance') + chk('proofOfAddress', 'Proof of address received') +
      '<div class="f"><label>Outcome</label><div style="padding-top:7px" data-testid="kyc-outcome">' + pill(R.kycOutcome(k)) + '</div></div></section>' +
      '<section class="sec"><h3>How this is decided</h3><p>Power Automate flow <b>KYC – Screening result received</b> sets the outcome from the VerifyID callback: fail → Rejected; sanctions → Referred; PEP or high-risk country → EDD Required until Compliance approves; Refer → Manual Review; otherwise Cleared.</p><button type="button" class="btn sec2" id="sim-kyc">Simulate VerifyID callback</button></section></div>';
  } else if (ui.tab === 'Accounts') {
    const accs = S.accounts.filter(a => a.clientId === id);
    body = '<div class="page" style="padding-top:12px"><div class="filters"><button type="button" class="btn" id="req-acc">Request account</button></div>' +
      grid([{ k: 'accountNumber', h: 'Account' }, { k: 'product', h: 'Product' }, { k: 'status', h: 'Status', f: a => pill(a.status) }, { k: 'value', h: 'Value', n: 1, f: a => gbp(a.value) },
        { k: 'subscribedYtd', h: 'Subscribed ' + R.taxYear(new Date()), n: 1, f: a => (R.PRODUCTS[a.product] || {}).annualAllowance ? gbp(a.subscribedYtd, 0) + ' / ' + gbp(R.PRODUCTS[a.product].annualAllowance, 0) : '—' },
        { k: 'x', h: '', f: a => a.status === 'Active' ? '<button type="button" class="btn sec2" data-contrib="' + esc(a.id) + '">Add contribution</button>' : '' }], accs, { id: 'client-accounts', sortable: false, empty: 'No accounts yet. Use Request account.' }) + '</div>';
  } else if (ui.tab === 'Cases') {
    body = '<div class="page" style="padding-top:12px"><div class="filters"><button type="button" class="btn" id="new-case">New case</button></div>' + caseGrid(S.cases.filter(x => x.clientId === id)) + '</div>';
  } else if (ui.tab === 'Timeline') {
    const it = S.interactions.filter(x => x.clientId === id).sort((a, b) => b.on.localeCompare(a.on));
    body = '<div class="page" style="padding-top:12px"><div class="filters"><button type="button" class="btn" id="log-int">Log interaction</button></div><div class="card" style="padding:4px 14px"><ul class="timeline" data-testid="timeline">' + (it.map(x => '<li><time>' + dt(x.on) + '</time><div><b>' + esc(x.type) + '</b> – ' + esc(x.subject) + '<div class="m" style="color:var(--mute);font-size:12px">' + esc(adviser(x.by) || x.by) + '</div></div></li>').join('') || '<li>No interactions.</li>') + '</ul></div></div>';
  } else {
    body = '<div class="page" style="padding-top:12px">' + grid([{ k: 'on', h: 'Changed on', f: a => dt(a.on, 1) }, { k: 'by', h: 'Changed by' }, { k: 'field', h: 'Field' }, { k: 'from', h: 'Old value' }, { k: 'to', h: 'New value' }], S.audit.filter(a => a.id === id), { sortable: false, empty: 'No changes recorded yet. Edit a field and save.' }) + '</div>';
  }
  return cmdbar([{ label: 'Save', id: 'save', fn: saveClient }, { label: 'Save & close', fn: () => { if (saveClient()) go('clients'); } }, '|',
    { label: 'Next stage', id: 'next-stage', fn: nextStage, disabled: isNew || d.status !== 'Onboarding' }, { label: 'Send to CustodyHub', fn: () => sendToCustody(id), disabled: isNew || d.status !== 'Active' }, '|', { label: 'Back to clients', fn: () => go('clients') }]) +
    '<div class="card" style="margin:12px 16px 0"><div class="rec-head"><div class="avatar">' + esc(initials) + '</div><div><h1 data-testid="record-title">' + esc(name) + '</h1><div class="ent">Client · Main form</div></div>' +
    '<div class="kv"><div><b>' + esc(d.clientRef || '—') + '</b><span>Client ref</span></div><div><b>' + pill(d.status) + '</b><span>Status</span></div><div><b>' + gbp(isNew ? 0 : clientAum(id), 0) + '</b><span>Total AUM</span></div><div><b>' + esc(adviser(d.adviserId)) + '</b><span>Adviser</span></div></div></div>' +
    '<div class="bpf" aria-label="Client Onboarding process">' + stages.map((s, i) => '<button type="button" data-stage="' + esc(s) + '" class="' + (d.status === 'Active' || i < cur ? 'done' : i === cur ? 'cur' : '') + '">' + esc(s) + '<small>' + (d.status === 'Active' || i < cur ? 'Completed' : i === cur ? 'Active stage' : '') + '</small></button>').join('') + '</div>' +
    (gate ? '<div class="gate ' + (gate.ok ? 'ok' : 'warn') + '" data-testid="gate"><b>' + esc(gs) + ':</b> ' + (gate.ok ? 'all required steps complete.' : 'complete these steps before moving on.') + (gate.ok ? '' : '<ul>' + gate.missing.map(m => '<li>' + esc(m) + '</li>').join('') + '</ul>') + '</div>' : '') +
    '<div class="tabs" role="tablist">' + tabs.map(t => '<button type="button" role="tab" data-tab="' + esc(t) + '" class="' + (t === ui.tab ? 'on' : '') + '">' + esc(t) + '</button>').join('') + '</div>' + body + '</div>';
};

function readForm() {
  document.querySelectorAll('[data-f]').forEach(e => { ui.draft[e.dataset.f] = e.type === 'checkbox' ? e.checked : e.value; });
  document.querySelectorAll('[data-k]').forEach(e => { ui.draft.kyc = ui.draft.kyc || {}; ui.draft.kyc[e.dataset.k] = e.type === 'checkbox' ? e.checked : e.value; });
}
function saveClient() {
  readForm();
  const d = ui.draft;
  d.niNumber = String(d.niNumber || '').replace(/\s/g, '').toUpperCase();
  if (d.postcode && R.RX.postcode.test(d.postcode)) d.postcode = R.normalisePostcode(d.postcode);
  const v = R.validateClient(d, todayLocal());
  ui.errors = v.errors;
  if (d.riskScore !== '' && d.riskScore != null && !R.riskProfileFromScore(d.riskScore)) { ui.errors.riskScore = 'Score must be between 0 and 100'; }
  if (S.clients.some(c => c.niNumber === d.niNumber && c.id !== d._for)) ui.errors.niNumber = 'A client with this NI number already exists (duplicate detection rule)';
  if (Object.keys(ui.errors).length) { ui.tab = 'Summary'; render(); toast('Fix ' + Object.keys(ui.errors).length + ' field error(s) before saving', 1); return false; }
  const rp = R.riskProfileFromScore(d.riskScore);
  d.riskScore = d.riskScore === '' || d.riskScore == null ? null : Number(d.riskScore);
  d.riskProfileCode = rp ? rp.code : null; d.riskProfile = rp ? rp.name : null;
  d.kycStatus = R.kycOutcome(d.kyc);
  if (d._for === 'new') {
    const n = Object.assign({}, d); delete n._for; delete n.accounts;
    n.id = 'C' + String(S.clients.reduce((m, c) => Math.max(m, +c.id.slice(1)), 0) + 1).padStart(3, '0');
    n.clientRef = R.nextClientRef(S.clients.map(c => c.clientRef)); n.createdOn = new Date().toISOString();
    S.clients.push(n); audit('Client', n.id, 'Record', '', 'Created ' + n.clientRef); save(); ui.draft = null;
    toast('Client ' + n.clientRef + ' created'); go('client-' + n.id); return true;
  }
  const c = client(d._for);
  let addrChanged = false;
  Object.keys(FIELD_LABELS).forEach(k => { if (String(c[k] ?? '') !== String(d[k] ?? '')) { audit('Client', c.id, FIELD_LABELS[k], c[k], d[k]); if (['addressLine1', 'city', 'postcode', 'country'].includes(k)) addrChanged = true; } });
  if (JSON.stringify(c.kyc) !== JSON.stringify(d.kyc)) audit('Client', c.id, 'KYC screening', c.kycStatus, d.kycStatus);
  const keep = d._for; Object.assign(c, d); delete c._for; ui.draft._for = keep;
  if (addrChanged && c.status === 'Active') sendToCustody(c.id, true);
  save(); render(); toast('Saved'); return true;
}
function nextStage() {
  readForm();
  const d = ui.draft, c = client(d._for);
  const g = R.stageGate(d.onboardingStage, Object.assign({}, d, { accounts: S.accounts.filter(a => a.clientId === c.id) }), todayLocal());
  ui.gateStage = null;
  if (!g.ok) { render(); toast('Stage gate: ' + g.missing.length + ' step(s) outstanding', 1); return; }
  if (!saveClient()) return;
  const i = R.ONBOARDING_STAGES.indexOf(c.onboardingStage);
  const to = R.ONBOARDING_STAGES[i + 1];
  audit('Client', c.id, 'Onboarding stage', c.onboardingStage, to);
  c.onboardingStage = to;
  if (to === 'Activate') {
    c.status = 'Active'; audit('Client', c.id, 'Status', 'Onboarding', 'Active');
    S.accounts.filter(a => a.clientId === c.id && a.status === 'Pending').forEach(a => { a.status = 'Active'; S.custody.push({ accountId: a.accountNumber, marketValue: a.value, currency: 'GBP', status: 'OPEN', valuationDate: todayLocal() }); });
    sendToCustody(c.id, true);
    toast(fullName(c) + ' activated; accounts opened at CustodyHub');
  } else toast('Moved to ' + to);
  ui.draft = null; save(); render();
}
function sendToCustody(id, quiet) {
  const c = client(id); const accs = S.accounts.filter(a => a.clientId === id && a.status === 'Active');
  (accs.length ? accs : [null]).forEach(a => { const p = R.toCustodyPayload(c, a); const v = R.validateCustodyPayload(p); logMsg('OUT', 'CustodyHub', 'PARTY_ACCOUNT_UPSERT', id, v.length ? 'Failed' : 'Success', v.length ? 'HTTP 422 – ' + v[0] : ''); });
  save(); if (!quiet) { toast('Sent ' + Math.max(1, accs.length) + ' message(s) to CustodyHub'); render(); }
}

function caseGrid(rows) {
  return grid([{ k: 'id', h: 'Case', f: c => '<a href="#case-' + esc(c.id) + '">' + esc(c.id) + '</a>' }, { k: 'title', h: 'Title' }, { k: 'cl', h: 'Client', sv: c => fullName(client(c.clientId)), f: c => '<a href="#client-' + esc(c.clientId) + '">' + esc(fullName(client(c.clientId))) + '</a>' },
    { k: 'category', h: 'Category' }, { k: 'priority', h: 'Priority' }, { k: 'status', h: 'Status', f: c => pill(c.status) }, { k: 'due', h: 'SLA due', sv: c => R.caseSlaDue(c).getTime(), f: c => dt(R.caseSlaDue(c), 1) }, { k: 'sla', h: 'SLA', sv: c => R.caseSlaStatus(c), f: c => pill(R.caseSlaStatus(c)) }], rows, { id: 'cases-grid', stack: 1, empty: 'No cases.' });
}
V.cases = () => {
  const views = { 'Open cases': c => !['Resolved', 'Cancelled'].includes(c.status), 'SLA breached': c => R.caseSlaStatus(c) === 'Breached', 'Complaints': c => c.category === 'Complaint', 'All cases': () => true };
  const rows = S.cases.filter(views[ui.caseView]);
  return cmdbar([{ label: '+ New case', fn: () => newCase() }, { label: 'Refresh', fn: render }]) + '<div class="page"><div class="vh"><h1>' + esc(ui.caseView) + '</h1><span class="sub">' + rows.length + ' records</span></div><div class="filters">' + selectHtml('caseview', Object.keys(views), ui.caseView) + '</div>' + caseGrid(rows) + '</div>';
};
function newCase(clientId) {
  dialog('New case', '<div class="f"><label for="nc-client">Client</label>' + '<select id="nc-client">' + S.clients.map(c => '<option value="' + esc(c.id) + '"' + (c.id === clientId ? ' selected' : '') + '>' + esc(fullName(c)) + '</option>').join('') + '</select></div>' +
    '<div class="f"><label for="nc-title">Title <span class="req">*</span></label><input id="nc-title"></div><div class="f"><label for="nc-cat">Category</label>' + selectHtml('nc-cat', ['Account Servicing', 'Service Request', 'Complaint', 'KYC Review', 'Vulnerable Client']) + '</div><div class="f"><label for="nc-pri">Priority</label>' + selectHtml('nc-pri', ['Normal', 'High', 'Low'], 'Normal') + '</div>',
    [{ label: 'Cancel' }, { label: 'Create', primary: 1, fn: () => {
      if (!String(val('nc-title')).trim()) { toast('Title is required', 1); return false; }
      const id = 'CAS-' + (S.cases.reduce((m, c) => Math.max(m, +c.id.slice(4)), 26000) + 1);
      const cs = { id, clientId: val('nc-client'), title: val('nc-title').trim(), category: val('nc-cat'), priority: val('nc-pri'), status: 'New', owner: client(val('nc-client')).adviserId, createdOn: new Date().toISOString(), resolution: '', rootCause: '', resolvedOn: null };
      S.cases.unshift(cs); audit('Case', id, 'Record', '', 'Created'); save(); toast(id + ' created. SLA due ' + dt(R.caseSlaDue(cs), 1)); go('case-' + id);
    } }]);
}
V.case = id => {
  const c = S.cases.find(x => x.id === id);
  if (!c) return '<div class="page"><div class="card empty">Case not found.</div></div>';
  const next = R.CASE_TRANSITIONS[c.status] || [];
  return cmdbar(next.map(t => ({ label: t === 'Resolved' ? 'Resolve case' : t === 'Cancelled' ? 'Cancel case' : t === 'In Progress' && c.status !== 'New' ? 'Reactivate' : 'Move to ' + t, id: 'to-' + t.replace(/\s/g, ''), fn: () => moveCase(c, t) })).concat(['|', { label: 'Save', fn: () => { saveCase(c); toast('Saved'); render(); } }, { label: 'Back to cases', fn: () => go('cases') }])) +
    '<div class="card" style="margin:12px 16px"><div class="rec-head"><div class="avatar">CS</div><div><h1 data-testid="record-title">' + esc(c.title) + '</h1><div class="ent">Case · ' + esc(c.id) + '</div></div><div class="kv"><div><b>' + pill(c.status) + '</b><span>Status</span></div><div><b>' + pill(R.caseSlaStatus(c)) + '</b><span>SLA</span></div><div><b>' + dt(R.caseSlaDue(c), 1) + '</b><span>Resolve by</span></div><div><b>' + esc(adviser(c.owner)) + '</b><span>Owner</span></div></div></div>' +
    '<div class="sections"><section class="sec"><h3>Case details</h3><div class="f"><label>Client</label><div style="padding-top:7px"><a href="#client-' + esc(c.clientId) + '">' + esc(fullName(client(c.clientId))) + '</a></div></div><div class="f"><label>Category</label><input readonly value="' + esc(c.category) + '"></div><div class="f"><label>Priority</label><input readonly value="' + esc(c.priority) + '"></div><div class="f"><label>Created</label><input readonly value="' + esc(dt(c.createdOn, 1)) + '"></div></section>' +
    '<section class="sec"><h3>Resolution</h3><div class="f"><label for="cs-res">Resolution notes</label><textarea id="cs-res" rows="3">' + esc(c.resolution) + '</textarea></div>' + (c.category === 'Complaint' ? '<div class="f"><label for="cs-root">Root cause</label>' + '<select id="cs-root"><option value="">--Select--</option>' + ['Process – fee schedule mis-keyed', 'People – adviser error', 'System – statement generation', 'Third party – custodian delay'].map(o => '<option' + (o === c.rootCause ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select></div>' : '') +
    '<p style="color:var(--mute);font-size:13px">' + (c.category === 'Complaint' ? 'FCA DISP: final response due within 8 weeks of receipt.' : 'SLA: High 8h · Normal 48h · Low 120h from creation.') + '</p></section></div></div>';
};
function saveCase(c) { const r = val('cs-res'), rc = val('cs-root'); if (r != null && r !== c.resolution) { audit('Case', c.id, 'Resolution', c.resolution, r); c.resolution = r; } if (rc != null && rc !== c.rootCause) { audit('Case', c.id, 'Root cause', c.rootCause, rc); c.rootCause = rc; } save(); }
function moveCase(c, to) {
  saveCase(c);
  const r = R.canTransition(c, to);
  if (!r.ok) { toast(r.message, 1); return; }
  audit('Case', c.id, 'Status', c.status, to); c.status = to;
  c.resolvedOn = to === 'Resolved' ? new Date().toISOString() : (to === 'In Progress' ? null : c.resolvedOn);
  save(); render(); toast('Case ' + to.toLowerCase());
}

V.accounts = () => {
  const rows = S.accounts.map(a => Object.assign({}, a, { cl: fullName(client(a.clientId)) }));
  return cmdbar([{ label: 'Refresh', fn: render }]) + '<div class="page"><div class="vh"><h1>Wealth accounts</h1><span class="sub">' + rows.length + ' records · tax year ' + R.taxYear(new Date()) + '</span></div>' +
    grid([{ k: 'accountNumber', h: 'Account' }, { k: 'cl', h: 'Client', f: a => '<a href="#client-' + esc(a.clientId) + '">' + esc(a.cl) + '</a>' }, { k: 'product', h: 'Product' }, { k: 'status', h: 'Status', f: a => pill(a.status) }, { k: 'value', h: 'Value', n: 1, f: a => gbp(a.value) },
      { k: 'rem', h: 'Allowance left', n: 1, sv: a => { const p = R.PRODUCTS[a.product]; return p.annualAllowance ? p.annualAllowance - a.subscribedYtd : -1; }, f: a => { const p = R.PRODUCTS[a.product]; return p.annualAllowance ? gbp(p.annualAllowance - a.subscribedYtd, 0) : '—'; } }, { k: 'openedOn', h: 'Opened', f: a => dt(a.openedOn) }], rows, { id: 'accounts-grid', stack: 1 }) + '</div>';
};
V.interactions = () => cmdbar([{ label: 'Refresh', fn: render }]) + '<div class="page"><div class="vh"><h1>Client interactions</h1><span class="sub">Phone calls, meetings, emails and reviews</span></div>' +
  grid([{ k: 'on', h: 'Date', f: x => dt(x.on) }, { k: 'type', h: 'Activity type' }, { k: 'subject', h: 'Subject' }, { k: 'cl', h: 'Regarding', sv: x => fullName(client(x.clientId)), f: x => '<a href="#client-' + esc(x.clientId) + '">' + esc(fullName(client(x.clientId))) + '</a>' }, { k: 'by', h: 'Owner', f: x => esc(adviser(x.by)) }], S.interactions.slice().sort((a, b) => b.on.localeCompare(a.on)), { stack: 1 }) + '</div>';

V.integration = () => {
  const by = s => S.integrationLog.filter(m => m.status === s).length;
  const act = S.accounts.filter(a => a.status === 'Active');
  const viol = []; act.forEach(a => R.validateCustodyPayload(R.toCustodyPayload(client(a.clientId), a)).forEach(v => viol.push(a.accountNumber + ': ' + v)));
  return cmdbar([{ label: 'Retry failed', id: 'retry', fn: () => { let n = 0; S.integrationLog.forEach(m => { if (m.status !== 'Success') { m.status = 'Success'; m.error = 'Resolved on retry ' + new Date().toLocaleTimeString('en-GB'); n++; } }); save(); render(); toast(n + ' message(s) reprocessed'); } }, { label: 'Refresh', fn: render }]) +
    '<div class="page"><div class="vh"><h1>Interface monitor</h1><span class="sub">Azure Service Bus · CustodyHub, VerifyID KYC, DocuVault, Finance GL</span></div>' +
    '<div class="kpis"><div class="card kpi"><span>Success</span><b>' + by('Success') + '</b></div><div class="card kpi"><span>Retrying</span><b>' + by('Retrying') + '</b></div><div class="card kpi"><span>Failed</span><b>' + by('Failed') + '</b></div><div class="card kpi" data-testid="contract-kpi"><span>Contract violations (active accounts)</span><b>' + viol.length + '</b><small>' + act.length + ' payloads checked</small></div></div>' +
    grid([{ k: 'id', h: 'Message' }, { k: 'direction', h: 'Dir' }, { k: 'system', h: 'System' }, { k: 'messageType', h: 'Type' }, { k: 'cl', h: 'Client', sv: m => fullName(client(m.clientId)), f: m => m.clientId ? '<a href="#client-' + esc(m.clientId) + '">' + esc(fullName(client(m.clientId))) + '</a>' : '—' },
      { k: 'status', h: 'Status', f: m => pill(m.status) }, { k: 'on', h: 'Processed', f: m => dt(m.on, 1) }, { k: 'error', h: 'Detail', f: m => esc(m.error) + (m.clientId && m.direction === 'OUT' && m.system === 'CustodyHub' ? ' <a href="#" data-payload="' + esc(m.clientId) + '">Payload</a>' : '') }], S.integrationLog, { id: 'int-grid', stack: 1 }) +
    '<p class="notice">Mapping and contract: integration/contracts/custodyhub-party-account.schema.json</p></div>';
};

const RECON_SQL = `-- sql/03_reconciliation.sql  (CRM Dataverse TDS endpoint vs custody staging)
SELECT COALESCE(a.hwm_accountnumber, s.account_id) AS account,
       a.hwm_value      AS crm_value,
       s.market_value   AS custody_value,
       CASE
         WHEN s.account_id IS NULL        THEN 'Missing in custody'
         WHEN a.hwm_accountnumber IS NULL THEN 'Missing in CRM'
         WHEN ABS(a.hwm_value - s.market_value) > 0.01 THEN 'Value break'
         WHEN CASE WHEN a.statuscode = 'Active' THEN 1 ELSE 0 END
           <> CASE WHEN s.status = 'OPEN' THEN 1 ELSE 0 END THEN 'Status break'
         ELSE 'Matched' END AS recon_result
FROM (SELECT * FROM hwm_account WHERE statuscode <> 'Pending') a
FULL OUTER JOIN stg_custody_valuation s
  ON s.account_id = a.hwm_accountnumber
ORDER BY recon_result, account;`;
V.recon = () => {
  const r = S.lastRecon;
  const dq = [];
  const ni = {}; S.clients.forEach(c => { ni[c.niNumber] = (ni[c.niNumber] || 0) + 1; }); Object.keys(ni).filter(k => ni[k] > 1).forEach(k => dq.push(['Duplicate NI number', k]));
  S.accounts.filter(a => a.status === 'Active' && client(a.clientId).status !== 'Active').forEach(a => dq.push(['Active account on non-active client', a.accountNumber]));
  S.accounts.filter(a => (R.PRODUCTS[a.product] || {}).annualAllowance && a.subscribedYtd > R.PRODUCTS[a.product].annualAllowance).forEach(a => dq.push(['Subscription above allowance', a.accountNumber]));
  S.clients.filter(c => !c.adviserId).forEach(c => dq.push(['Client without adviser', c.clientRef]));
  S.clients.filter(c => c.status === 'Active' && !R.kycCleared(c.kyc)).forEach(c => dq.push(['Active client without cleared KYC', c.clientRef]));
  return cmdbar([{ label: 'Run reconciliation', id: 'run-recon', fn: () => { const x = R.reconcile(S.accounts.filter(a => a.status !== 'Pending'), S.custody); S.lastRecon = Object.assign(x, { on: new Date().toISOString() }); save(); render(); toast('Reconciliation complete: ' + x.breaks.length + ' break(s)'); } }]) +
    '<div class="page"><div class="vh"><h1>Data reconciliation &amp; integrity</h1><span class="sub">CRM (Dataverse) vs CustodyHub daily valuation file</span></div><div class="split">' +
    '<div class="card" style="padding:14px"><h3 style="margin:0 0 10px;font-size:14px">Reconciliation query</h3><pre class="code">' + esc(RECON_SQL) + '</pre></div>' +
    '<div class="card" style="padding:14px"><h3 style="margin:0 0 10px;font-size:14px">Result ' + (r ? '· run ' + dt(r.on, 1) : '') + '</h3>' + (r ? '<p data-testid="recon-summary"><b>' + r.matched + '</b> of ' + r.total + ' CRM accounts matched · <b>' + r.breaks.length + '</b> break(s)</p>' +
      grid([{ k: 'accountNumber', h: 'Account' }, { k: 'type', h: 'Result', f: b => pill(b.type) }, { k: 'crm', h: 'CRM', n: 1, f: b => typeof b.crm === 'number' ? gbp(b.crm) : esc(b.crm == null ? '—' : b.crm) }, { k: 'custody', h: 'Custody', n: 1, f: b => typeof b.custody === 'number' ? gbp(b.custody) : esc(b.custody == null ? '—' : b.custody) }], r.breaks, { id: 'recon-grid', sortable: false, empty: 'No breaks – fully reconciled.' }) : '<div class="empty">Select <b>Run reconciliation</b> to compare CRM with custody.</div>') + '</div></div>' +
    '<h2 style="font-size:16px;margin:22px 0 10px">Data integrity checks</h2>' + grid([{ k: 0, h: 'Rule', f: x => esc(x[0]) }, { k: 1, h: 'Record', f: x => esc(x[1]) }], dq, { sortable: false, empty: 'All 5 integrity rules passed: no duplicate NI numbers, orphan active accounts, over-allowance subscriptions, unassigned clients or uncleared active clients.' }) + '</div>';
};

/* ---------- QA: Azure DevOps test plans & defects ---------- */
function runOne(tc) {
  const fn = CHECKS(R, Object.assign({}, S, { clients: S.clients.length ? S.clients : window.HWM_SEED.clients }), todayLocal())[tc.auto];
  let r; try { r = fn ? fn() : { pass: false, detail: 'No automation' }; } catch (e) { r = { pass: false, detail: 'Error: ' + e.message }; }
  S.runs[tc.id] = { outcome: r.pass ? 'Passed' : 'Failed', detail: r.detail, on: new Date().toISOString(), by: 'Automated (regression pack)' };
}
V.tests = () => {
  const suites = ['All'].concat([...new Set(Q.testCases.map(t => t.suite))]);
  const tcs = Q.testCases.filter(t => ui.suite === 'All' || t.suite === ui.suite);
  const out = t => (S.runs[t.id] || {}).outcome || 'Not run';
  const all = Q.testCases, p = all.filter(t => out(t) === 'Passed').length, f = all.filter(t => out(t) === 'Failed').length;
  const rtm = Q.requirements.map(rq => { const ts = all.filter(t => t.req === rq.id); return { id: rq.id, title: rq.title, n: ts.length, p: ts.filter(t => out(t) === 'Passed').length, f: ts.filter(t => out(t) === 'Failed').length, d: S.defects.filter(d => d.state !== 'Closed' && ts.some(t => t.id === d.found)).length }; });
  return cmdbar([{ label: 'Run regression pack', id: 'run-pack', fn: () => { all.filter(t => t.auto).forEach(runOne); save(); render(); const fl = all.filter(t => out(t) === 'Failed').length; toast('Regression pack: ' + all.filter(t => t.auto).length + ' run, ' + fl + ' failed', fl > 0); } },
    { label: 'Copy ADO import CSV', fn: copyCsv }, { label: 'Clear results', fn: () => { S.runs = {}; save(); render(); } }]) +
    '<div class="page"><div class="vh"><h1>Test plan: Wealth CRM Release 2026.12</h1><span class="sub">Azure DevOps · Area Halden\\WealthCRM</span></div>' +
    '<div class="kpis"><div class="card kpi"><span>Test cases</span><b>' + all.length + '</b><small>' + all.filter(t => t.auto).length + ' automated</small></div><div class="card kpi" data-testid="kpi-passed"><span>Passed</span><b>' + p + '</b></div><div class="card kpi" data-testid="kpi-failed"><span>Failed</span><b>' + f + '</b></div><div class="card kpi"><span>Not run</span><b>' + (all.length - p - f) + '</b></div><div class="card kpi"><span>Requirements covered</span><b>' + rtm.filter(r => r.n).length + '/' + rtm.length + '</b></div></div>' +
    '<div class="filters">' + selectHtml('suitesel', suites, ui.suite) + '</div>' +
    grid([{ k: 'id', h: 'ID' }, { k: 'title', h: 'Title', f: t => '<b>' + esc(t.title) + '</b><div style="color:var(--mute);font-size:12px">' + t.steps.map((s, i) => (i + 1) + '. ' + esc(s[0]) + ' → ' + esc(s[1])).join('<br>') + '</div>' }, { k: 'req', h: 'Requirement' }, { k: 'type', h: 'Type' }, { k: 'priority', h: 'Pri' },
      { k: 'o', h: 'Outcome', sv: out, f: t => pill(out(t)) + (S.runs[t.id] ? '<div style="font-size:12px;color:var(--mute);margin-top:4px">' + esc(S.runs[t.id].detail) + '</div>' : '') },
      { k: 'x', h: 'Run', f: t => t.auto ? '<button type="button" class="btn sec2" data-run="' + esc(t.id) + '">Run</button>' : '<button type="button" class="btn sec2" data-pass="' + esc(t.id) + '">Pass</button> <button type="button" class="btn sec2" data-fail="' + esc(t.id) + '">Fail</button>' }], tcs, { id: 'tests-grid', stack: 1 }) +
    '<h2 style="font-size:16px;margin:22px 0 10px">Requirements traceability matrix</h2>' + grid([{ k: 'id', h: 'User story' }, { k: 'title', h: 'Title' }, { k: 'n', h: 'Tests', n: 1 }, { k: 'p', h: 'Passed', n: 1 }, { k: 'f', h: 'Failed', n: 1 }, { k: 'd', h: 'Open defects', n: 1 }], rtm, { id: 'rtm', stack: 1 }) + '</div>';
};
function copyCsv() {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  let csv = 'ID,Work Item Type,Title,Test Step,Step Action,Step Expected,Area Path,Priority,Tags\n';
  Q.testCases.forEach(t => { csv += ',Test Case,' + q(t.title) + ',,,,' + q('Halden\\WealthCRM\\' + t.suite) + ',' + t.priority + ',' + q([t.type, t.req, t.auto ? 'Automated' : 'Manual'].join('; ')) + '\n'; t.steps.forEach((s, i) => { csv += ',,,' + (i + 1) + ',' + q(s[0]) + ',' + q(s[1]) + ',,,\n'; }); });
  navigator.clipboard.writeText(csv).then(() => toast('CSV copied – paste into Azure DevOps Test Plans › Import')).catch(() => toast('Clipboard not available here; use test-management/ado-test-cases.csv in the repo', 1));
}
const DEFECT_FLOW = { New: ['Active', 'Closed'], Active: ['Resolved'], Resolved: ['Closed', 'Active'], Closed: ['Active'] };
V.defects = () => {
  const states = ['New', 'Active', 'Resolved', 'Closed'];
  return cmdbar([{ label: '+ New defect', fn: () => newDefect() }]) + '<div class="page"><div class="vh"><h1>Defects</h1><span class="sub">Board · lifecycle New → Active → Resolved (retest) → Closed</span></div><div class="board" style="grid-template-columns:repeat(4,minmax(220px,1fr))" data-testid="defect-board">' +
    states.map(s => { const ds = S.defects.filter(d => d.state === s); return '<div class="col"><h4>' + s + '<span>' + ds.length + '</span></h4>' + ds.map(d => '<div class="tile s' + d.sev + '"><b>' + esc(d.id) + ' · ' + esc(d.title) + '</b><div class="m">Sev ' + d.sev + ' · ' + esc(d.env) + ' · found by ' + esc(d.found) + '</div><div class="m">' + esc(d.assigned) + (d.root ? ' · RCA: ' + esc(d.root) : '') + '</div><select data-def="' + esc(d.id) + '" aria-label="Move ' + esc(d.id) + '"><option value="">Move to…</option>' + (DEFECT_FLOW[s] || []).map(x => '<option>' + x + '</option>').join('') + '</select></div>').join('') + '</div>'; }).join('') + '</div></div>';
};
function newDefect(tcId) {
  const tc = Q.testCases.find(t => t.id === tcId);
  dialog('New bug', '<div class="f"><label for="nd-title">Title <span class="req">*</span></label><input id="nd-title" value="' + esc(tc ? tc.title + ' – failed' : '') + '"></div><div class="f"><label for="nd-sev">Severity</label>' + selectHtml('nd-sev', ['1 – Critical', '2 – High', '3 – Medium', '4 – Low'], '2 – High') + '</div><div class="f"><label for="nd-env">Found in</label>' + selectHtml('nd-env', ['SIT', 'UAT', 'Regression']) + '</div><div class="f"><label for="nd-tc">Test case</label><input id="nd-tc" value="' + esc(tcId || '') + '"></div><div class="f"><label for="nd-repro">Repro steps</label><textarea id="nd-repro" rows="3">' + esc(tc ? tc.steps.map((s, i) => (i + 1) + '. ' + s[0]).join('\n') : '') + '</textarea></div>',
    [{ label: 'Cancel' }, { label: 'Save bug', primary: 1, fn: () => {
      if (!String(val('nd-title')).trim()) { toast('Title is required', 1); return false; }
      const id = 'BUG-' + (S.defects.reduce((m, d) => Math.max(m, +d.id.slice(4)), 4500) + 1);
      S.defects.unshift({ id, title: val('nd-title').trim(), sev: +val('nd-sev')[0], state: 'New', found: val('nd-tc') || '—', env: val('nd-env'), assigned: 'Unassigned', root: '' });
      save(); toast(id + ' logged'); go('defects');
    } }]);
}
V.about = () => '<div class="page" style="max-width:820px"><div class="vh"><h1>About this build</h1></div><div class="card" style="padding:16px 20px">' +
  '<p><b>Halden Private Wealth</b> is a fictitious firm. This app is a working prototype of its Wealth CRM on Microsoft Dynamics 365 Customer Engagement: Dataverse tables, business rules, a Client Onboarding business process flow, Power Automate flows and integrations to custody (CustodyHub), KYC (VerifyID), document storage (DocuVault) and the general ledger.</p>' +
  '<p>Everything here runs in the browser against the same rules engine the CI pipeline tests. Changes you make are kept in this browser only.</p>' +
  '<p>Source, Dataverse solution, SQL, Power BI measures, test packs and the GitHub Actions pipelines: <a href="' + REPO + '">' + REPO.replace('https://', '') + '</a></p>' +
  '<p><button type="button" class="btn sec2" id="reset">Reset demo data</button></p><p class="notice">Sample data only. Names, NI numbers and accounts are invented.</p></div></div>';

/* ---------- router & events ---------- */
function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
function render() {
  const h = (location.hash || '#dashboard').slice(1);
  let html, nav = h;
  if (h.startsWith('client-')) { html = V.client(h.slice(7)); nav = 'clients'; }
  else if (h.startsWith('case-')) { html = V.case(h.slice(5)); nav = 'cases'; }
  else html = (V[h] || V.dashboard)();
  if (!h.startsWith('client-')) ui.draft = null;
  main.innerHTML = html;
  document.querySelectorAll('nav.site a').forEach(a => a.classList.toggle('on', a.dataset.v === nav));
  $('#nav').classList.remove('open');
  document.title = (main.querySelector('h1') || {}).textContent + ' – Halden Wealth CRM';
}
let lastHash = location.hash;
window.addEventListener('hashchange', () => { if (lastHash.split('-')[0] !== location.hash.split('-')[0]) ui.sort = null; lastHash = location.hash; main.scrollTop = 0; render(); });
main.addEventListener('click', e => {
  const t = e.target.closest('button,a,th'); if (!t) return;
  if (t.dataset.cmd != null) return cmdHandlers[+t.dataset.cmd].fn();
  if (t.dataset.sort != null) { ui.sort = ui.sort && ui.sort.k === t.dataset.sort ? { k: t.dataset.sort, dir: -ui.sort.dir } : { k: t.dataset.sort, dir: 1 }; return render(); }
  if (t.dataset.tab) { readForm(); ui.tab = t.dataset.tab; return render(); }
  if (t.dataset.stage) { readForm(); ui.gateStage = t.dataset.stage; return render(); }
  if (t.dataset.run) { runOne(Q.testCases.find(x => x.id === t.dataset.run)); save(); return render(); }
  if (t.dataset.pass) { S.runs[t.dataset.pass] = { outcome: 'Passed', detail: 'Manual – QA Analyst', on: new Date().toISOString() }; save(); return render(); }
  if (t.dataset.fail) { S.runs[t.dataset.fail] = { outcome: 'Failed', detail: 'Manual – QA Analyst', on: new Date().toISOString() }; save(); render(); return newDefect(t.dataset.fail); }
  if (t.dataset.contrib) return contribution(S.accounts.find(a => a.id === t.dataset.contrib));
  if (t.dataset.payload) { e.preventDefault(); const c = client(t.dataset.payload); const a = S.accounts.find(x => x.clientId === c.id && x.status === 'Active'); const p = R.toCustodyPayload(c, a); const v = R.validateCustodyPayload(p); return dialog('Payload · ' + fullName(c), '<pre class="code">' + esc(JSON.stringify(p, null, 2)) + '</pre><p>' + (v.length ? pill('Failed') + ' ' + esc(v.join('; ')) : pill('Success') + ' Conforms to CustodyHub contract v2.3') + '</p>', [{ label: 'Close', primary: 1 }]); }
  const id = t.id;
  if (id === 'req-acc') return requestAccount();
  if (id === 'new-case') return newCase(ui.draft._for);
  if (id === 'log-int') return logInteraction();
  if (id === 'sim-kyc') { readForm(); const c = client(ui.draft._for); ui.draft.kyc.idvResult = ui.draft.kyc.idvResult || 'Pass'; logMsg('IN', 'VerifyID KYC', 'SCREENING_RESULT', c.id, 'Success'); ui.draft.kycStatus = R.kycOutcome(ui.draft.kyc); saveClient(); return toast('VerifyID callback processed: ' + ui.draft.kycStatus); }
  if (id === 'reset') { S = fresh(); save(); toast('Demo data reset'); return go('dashboard'); }
});
main.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'viewsel') { ui.view = t.value; render(); }
  else if (t.id === 'caseview') { ui.caseView = t.value; render(); }
  else if (t.id === 'suitesel') { ui.suite = t.value; render(); }
  else if (t.dataset.def && t.value) { const d = S.defects.find(x => x.id === t.dataset.def); if (t.value === 'Closed' && d.state === 'Resolved' && !confirmRetest(d)) return; d.state = t.value; save(); render(); toast(d.id + ' → ' + d.state); }
  else if (t.dataset.f === 'riskScore' || t.dataset.f === 'country') { readForm(); render(); }
  else if (t.dataset.k) { readForm(); ui.draft.kycStatus = R.kycOutcome(ui.draft.kyc); render(); }
});
function confirmRetest(d) { const tc = Q.testCases.find(t => t.id === d.found); if (tc && tc.auto) { runOne(tc); if (S.runs[tc.id].outcome !== 'Passed') { toast('Retest of ' + tc.id + ' failed – ' + d.id + ' cannot close', 1); return false; } } return true; }
main.addEventListener('input', e => { if (e.target.id === 'filt') { ui.q = e.target.value; const pos = e.target.selectionStart; render(); const f = $('#filt'); f.focus(); f.setSelectionRange(pos, pos); } });
$('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { ui.q = e.target.value; ui.view = 'All clients'; go('clients'); } });
$('#burger').addEventListener('click', () => $('#nav').classList.toggle('open'));
$('#dlg-f').addEventListener('click', e => { const b = e.target.closest('[data-dlg]'); if (!b) return; const x = dlgBtns[+b.dataset.dlg]; if (x.fn && x.fn() === false) return; $('#dlg').close(); });

function requestAccount() {
  readForm();
  const c = client(ui.draft._for);
  dialog('Request account', '<div class="f"><label for="ra-prod">Product</label>' + selectHtml('ra-prod', Object.keys(R.PRODUCTS)) + '</div><div class="f"><label for="ra-amt">Initial investment (£)</label><input id="ra-amt" type="number" min="0" step="0.01" value="10000"></div><div id="ra-msg"></div>',
    [{ label: 'Cancel' }, { label: 'Request', primary: 1, fn: () => {
      const el = R.productEligibility(c, val('ra-prod'), val('ra-amt'), todayLocal());
      if (!el.eligible) { $('#ra-msg').innerHTML = '<div class="gate bad" style="margin:0">' + el.reasons.map(esc).join('<br>') + '</div>'; return false; }
      const code = R.PRODUCTS[val('ra-prod')].code;
      const n = S.accounts.reduce((m, a) => Math.max(m, +a.accountNumber.split('-')[1]), 4100000) + 113;
      const a = { id: 'A' + String(S.accounts.length + 1).padStart(3, '0'), accountNumber: code + '-' + n, clientId: c.id, product: val('ra-prod'), currency: 'GBP', status: c.status === 'Active' ? 'Active' : 'Pending', value: Number(val('ra-amt')), subscribedYtd: R.PRODUCTS[val('ra-prod')].annualAllowance ? Number(val('ra-amt')) : 0, openedOn: todayLocal() };
      if (a.subscribedYtd && a.subscribedYtd > R.PRODUCTS[a.product].annualAllowance) { $('#ra-msg').innerHTML = '<div class="gate bad" style="margin:0">Initial subscription exceeds the annual allowance</div>'; return false; }
      S.accounts.push(a); audit('Account', c.id, 'Account requested', '', a.accountNumber);
      if (a.status === 'Active') { S.custody.push({ accountId: a.accountNumber, marketValue: a.value, currency: 'GBP', status: 'OPEN', valuationDate: todayLocal() }); sendToCustody(c.id, true); }
      save(); render(); toast(a.accountNumber + ' ' + (a.status === 'Pending' ? 'requested (opens on activation)' : 'opened'));
    } }]);
}
function contribution(a) {
  const p = R.PRODUCTS[a.product];
  dialog('Add contribution · ' + a.accountNumber, '<p>' + (p.annualAllowance ? 'Annual allowance ' + gbp(p.annualAllowance, 0) + ' · subscribed ' + gbp(a.subscribedYtd, 0) + ' in ' + R.taxYear(new Date()) : 'No annual allowance applies.') + '</p><div class="f"><label for="ct-amt">Amount (£)</label><input id="ct-amt" type="number" min="0" step="0.01"></div><div id="ct-msg"></div>',
    [{ label: 'Cancel' }, { label: 'Submit', primary: 1, fn: () => {
      const r = R.validateContribution(a.product, a.subscribedYtd, val('ct-amt'));
      if (!r.ok) { $('#ct-msg').innerHTML = '<div class="gate bad" style="margin:0" role="alert">' + esc(r.message) + '</div>'; return false; }
      const amt = Number(val('ct-amt'));
      audit('Account', a.clientId, 'Contribution ' + a.accountNumber, gbp(a.value), gbp(a.value + amt));
      a.value = Math.round((a.value + amt) * 100) / 100; if (p.annualAllowance) a.subscribedYtd += amt;
      const cu = S.custody.find(x => x.accountId === a.accountNumber); if (cu) cu.marketValue = a.value;
      logMsg('OUT', 'Finance GL', 'CASH_IN', a.clientId, 'Success'); save(); render(); toast(r.message + ': ' + gbp(amt));
    } }]);
}
function logInteraction() {
  dialog('Log interaction', '<div class="f"><label for="li-type">Type</label>' + selectHtml('li-type', ['Phone call', 'Meeting', 'Email', 'Annual review']) + '</div><div class="f"><label for="li-sub">Subject <span class="req">*</span></label><input id="li-sub"></div>',
    [{ label: 'Cancel' }, { label: 'Save', primary: 1, fn: () => { if (!String(val('li-sub')).trim()) { toast('Subject is required', 1); return false; } const c = client(ui.draft._for); S.interactions.push({ id: 'INT-' + String(S.interactions.length + 1).padStart(4, '0'), clientId: c.id, type: val('li-type'), subject: val('li-sub').trim(), on: new Date().toISOString(), by: c.adviserId }); save(); render(); toast('Interaction logged'); } }]);
}

load(); counts(); render();
}
