// Runs dataverse/provision.js against an environment with a service principal (client credentials).
//   DATAVERSE_URL=https://orgxxxx.crm17.dynamics.com TENANT_ID=… CLIENT_ID=… CLIENT_SECRET=… node dataverse/run.js
'use strict';
const fs = require('fs'), path = require('path');
const P = require('./provision.js');
global.HWM = require('../app/assets/rules.js');
const { DATAVERSE_URL, TENANT_ID, CLIENT_ID, CLIENT_SECRET } = process.env;
if (!DATAVERSE_URL || !TENANT_ID || !CLIENT_ID || !CLIENT_SECRET) { console.error('Set DATAVERSE_URL, TENANT_ID, CLIENT_ID, CLIENT_SECRET'); process.exit(1); }
(async () => {
  const tok = await fetch(`https://login.microsoftonline.com/${TENANT_ID}/oauth2/v2.0/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'client_credentials', client_id: CLIENT_ID, client_secret: CLIENT_SECRET, scope: DATAVERSE_URL.replace(/\/$/, '') + '/.default' }) }).then(r => r.json());
  if (!tok.access_token) throw new Error('Token request failed: ' + (tok.error_description || JSON.stringify(tok)));
  const root = DATAVERSE_URL.replace(/\/$/, '') + '/api/data/v9.2/';
  const api = async (method, p, body, headers) => {
    const r = await fetch(root + p, { method, headers: Object.assign({ Authorization: 'Bearer ' + tok.access_token, 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json', 'OData-Version': '4.0', 'OData-MaxVersion': '4.0', Prefer: 'return=representation' }, /^(EntityDefinitions|RelationshipDefinitions|webresourceset|sitemaps|appmodules)/.test(p) && method === 'POST' ? { 'MSCRM.SolutionUniqueName': P.SOLUTION } : {}, headers || {}), body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
    if (!r.ok) { const e = new Error(`${method} ${p} → ${r.status} ${((j && j.error && j.error.message) || t).slice(0, 400)}`); e.status = r.status; throw e; }
    return j;
  };
  const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  await P.run({ api, seed: JSON.parse(read('app/data/seed.json')), files: { rules: read('app/assets/rules.js'), clientform: read('dataverse/webresources/hwm_clientform.js'), caseform: read('dataverse/webresources/hwm_caseform.js') } });
})().catch(e => { console.error(e.message); process.exit(1); });
