/*
 * Halden Wealth CRM – Dataverse / Dynamics 365 provisioning
 * ----------------------------------------------------------
 * Builds the whole solution through the Dataverse Web API (v9.2). Idempotent: safe to re-run.
 *   publisher (hwm) → solution HaldenWealthCRM → tables, columns, relationships →
 *   JS web resources → main forms & views → model-driven app + site map → sample data
 *
 * Runs in two places:
 *   • Browser, on the environment's own domain (uses the signed-in session):
 *       const P = await (await fetch(RAW + 'dataverse/provision.js')).text(); new Function(P)();
 *       await HWMProvision.run({ api: HWMProvision.browserApi(), seed, files })
 *   • Node / GitHub Actions with a service principal: dataverse/run.js
 */
(function (root) {
  'use strict';
  const SOLUTION = 'HaldenWealthCRM';
  const PREFIX = 'hwm';
  const OPT = 712400000; // publisher option value prefix 71240
  const LANG = 1033;
  const APP_ICON = '953b9fac-1e5e-e611-80d6-00155ded156f'; // default model-driven app icon web resource

  /* ---------- metadata helpers ---------- */
  const L = t => ({ '@odata.type': 'Microsoft.Dynamics.CRM.Label', LocalizedLabels: [{ '@odata.type': 'Microsoft.Dynamics.CRM.LocalizedLabel', Label: t, LanguageCode: LANG }] });
  const REQ = r => ({ Value: r ? 'ApplicationRequired' : 'None', CanBeChanged: true, ManagedPropertyLogicalName: 'canmodifyrequirementlevelsettings' });
  const base = (type, name, label, o) => Object.assign({ '@odata.type': 'Microsoft.Dynamics.CRM.' + type, SchemaName: PREFIX + '_' + name, DisplayName: L(label), Description: L((o && o.desc) || label), RequiredLevel: REQ(o && o.req) }, o && o.extra);
  const A = {
    text: (n, l, o) => base('StringAttributeMetadata', n, l, Object.assign({}, o, { extra: Object.assign({ MaxLength: (o && o.max) || 100, FormatName: { Value: (o && o.format) || 'Text' } }, o && o.auto ? { AutoNumberFormat: o.auto } : {}) })),
    memo: (n, l, o) => base('MemoAttributeMetadata', n, l, Object.assign({}, o, { extra: { MaxLength: 4000, Format: 'TextArea' } })),
    int: (n, l, min, max, o) => base('IntegerAttributeMetadata', n, l, Object.assign({}, o, { extra: { Format: 'None', MinValue: min, MaxValue: max } })),
    money: (n, l, o) => base('MoneyAttributeMetadata', n, l, Object.assign({}, o, { extra: { Precision: 2, PrecisionSource: 2, MinValue: 0, MaxValue: 100000000000 } })),
    date: (n, l, o) => base('DateTimeAttributeMetadata', n, l, Object.assign({}, o, { extra: { Format: 'DateOnly', DateTimeBehavior: { Value: 'DateOnly' } } })),
    datetime: (n, l, o) => base('DateTimeAttributeMetadata', n, l, Object.assign({}, o, { extra: { Format: 'DateAndTime', DateTimeBehavior: { Value: 'UserLocal' } } })),
    bool: (n, l, o) => base('BooleanAttributeMetadata', n, l, Object.assign({}, o, { extra: { DefaultValue: false, OptionSet: { '@odata.type': 'Microsoft.Dynamics.CRM.BooleanOptionSetMetadata', TrueOption: { Value: 1, Label: L('Yes') }, FalseOption: { Value: 0, Label: L('No') } } } })),
    pick: (n, l, options, o) => base('PicklistAttributeMetadata', n, l, Object.assign({}, o, { extra: { OptionSet: { '@odata.type': 'Microsoft.Dynamics.CRM.OptionSetMetadata', IsGlobal: false, OptionSetType: 'Picklist', Options: options.map((t, i) => ({ Value: OPT + i, Label: L(t) })) } } }))
  };

  const CH = {
    risk: ['Cautious', 'Moderately Cautious', 'Balanced', 'Growth', 'Adventurous'],
    objective: ['Growth', 'Income', 'Capital preservation', 'Balanced growth and income'],
    horizon: ['Under 3 years', '3–5 years', '5–10 years', '10+ years'],
    capacity: ['Low', 'Medium', 'High'],
    kyc: ['Pending', 'Cleared', 'Cleared (EDD)', 'EDD Required', 'Manual Review', 'Referred – Sanctions', 'Rejected'],
    segment: ['Mass Affluent', 'High Net Worth', 'Ultra High Net Worth'],
    stage: ['Identify', 'KYC & AML', 'Suitability', 'Account Opening', 'Activate'],
    clientStatus: ['Onboarding', 'Active', 'Closed'],
    product: ['Stocks & Shares ISA', 'SIPP', 'General Investment Account', 'Discretionary Portfolio', 'Cash Account'],
    accStatus: ['Pending', 'Active', 'Closed'],
    category: ['Account Servicing', 'Service Request', 'Complaint', 'KYC Review', 'Vulnerable Client'],
    priority: ['High', 'Normal', 'Low'],
    caseStatus: ['New', 'In Progress', 'On Hold', 'Resolved', 'Cancelled'],
    idv: ['Pass', 'Refer', 'Fail'],
    direction: ['IN', 'OUT'],
    system: ['CustodyHub', 'VerifyID KYC', 'DocuVault', 'Finance GL'],
    msgStatus: ['Success', 'Retrying', 'Failed'],
    interaction: ['Phone call', 'Meeting', 'Email', 'Annual review']
  };
  const ov = (list, text) => { const i = list.indexOf(text); return i < 0 ? null : OPT + i; };

  /* ---------- table definitions ---------- */
  const TABLES = [
    { name: 'client', label: 'Client', plural: 'Clients', desc: 'Wealth management client (private individual)', primary: ['Full name', 200], cols: [
      A.text('clientref', 'Client ref', { max: 10, auto: 'HPW-{SEQNUM:6}', desc: 'BR-07 autonumber HPW-nnnnnn' }),
      A.text('firstname', 'First name', { req: 1, max: 50 }), A.text('lastname', 'Last name', { req: 1, max: 50 }),
      A.date('dateofbirth', 'Date of birth', { req: 1, desc: 'BR-02 client must be 18 or over' }),
      A.text('ninumber', 'NI number', { req: 1, max: 9, desc: 'BR-03 HMRC National Insurance format' }),
      A.text('email', 'Email', { req: 1, max: 200, format: 'Email' }), A.text('mobile', 'Mobile', { max: 20, format: 'Phone' }),
      A.text('addressline1', 'Address line 1', { req: 1, max: 250 }), A.text('city', 'Town/city', { req: 1, max: 80 }),
      A.text('postcode', 'Postcode', { max: 10 }), A.text('country', 'Country', { max: 80 }),
      A.int('riskscore', 'Attitude-to-risk score', 0, 100), A.pick('riskprofile', 'Risk profile', CH.risk, { desc: 'BR-06 derived from score' }),
      A.pick('objective', 'Investment objective', CH.objective), A.pick('timehorizon', 'Time horizon', CH.horizon), A.pick('capacityforloss', 'Capacity for loss', CH.capacity),
      A.pick('kycstatus', 'KYC status', CH.kyc), A.pick('segment', 'Segment', CH.segment), A.pick('onboardingstage', 'Onboarding stage', CH.stage),
      A.pick('clientstatus', 'Client status', CH.clientStatus), A.bool('vulnerable', 'Vulnerable client'), A.text('adviser', 'Adviser', { max: 100 })
    ] },
    { name: 'wealthaccount', label: 'Wealth Account', plural: 'Wealth Accounts', desc: 'ISA, SIPP, GIA, discretionary or cash account', primary: ['Account number', 20], cols: [
      A.pick('product', 'Product', CH.product, { req: 1 }), A.pick('accountstatus', 'Account status', CH.accStatus),
      A.money('value', 'Value'), A.money('subscribedytd', 'Subscribed this tax year', { desc: 'BR-12 ISA £20,000 / SIPP £60,000 allowance' }),
      A.date('openedon', 'Opened on')
    ] },
    { name: 'wealthcase', label: 'Wealth Case', plural: 'Wealth Cases', desc: 'Client service request or complaint with SLA', primary: ['Title', 200], cols: [
      A.text('caseref', 'Case ref', { max: 12, auto: 'CAS-{SEQNUM:5}' }),
      A.pick('category', 'Category', CH.category, { req: 1 }), A.pick('priority', 'Priority', CH.priority, { req: 1 }), A.pick('casestatus', 'Case status', CH.caseStatus),
      A.datetime('sladue', 'Resolve by (SLA)'), A.bool('escalated', 'SLA escalated', { desc: 'Set by flow HWM – Case SLA escalation' }), A.memo('resolution', 'Resolution notes'), A.text('rootcause', 'Root cause', { max: 100 }), A.datetime('resolvedon', 'Resolved on')
    ] },
    { name: 'kycscreening', label: 'KYC Screening', plural: 'KYC Screenings', desc: 'VerifyID identity and AML screening result', primary: ['Provider reference', 40], cols: [
      A.pick('idvresult', 'Identity verification', CH.idv), A.bool('pep', 'Politically exposed person'), A.bool('sanctionshit', 'Sanctions match'),
      A.bool('highriskcountry', 'High-risk country link'), A.bool('eddapproved', 'EDD approved by Compliance'), A.bool('proofofaddress', 'Proof of address received'),
      A.pick('outcome', 'Outcome', CH.kyc)
    ] },
    { name: 'integrationmessage', label: 'Integration Message', plural: 'Integration Messages', desc: 'Interface message log (CustodyHub, VerifyID, DocuVault, Finance GL)', primary: ['Message ID', 20], cols: [
      A.pick('direction', 'Direction', CH.direction), A.pick('system', 'System', CH.system), A.text('messagetype', 'Message type', { max: 50 }),
      A.pick('messagestatus', 'Status', CH.msgStatus), A.memo('error', 'Error detail'), A.memo('payload', 'Payload'), A.datetime('processedon', 'Processed on')
    ] },
    { name: 'clientinteraction', label: 'Client Interaction', plural: 'Client Interactions', desc: 'Calls, meetings, emails and reviews with a client', primary: ['Subject', 200], cols: [
      A.pick('interactiontype', 'Interaction type', CH.interaction), A.datetime('interactionon', 'Date')
    ] }
  ];
  const LOOKUPS = [ // child table → client (N:1)
    ['wealthaccount', 'Client', true], ['wealthcase', 'Client', true], ['kycscreening', 'Client', true],
    ['integrationmessage', 'Client', false], ['clientinteraction', 'Client', true]
  ];

  /* ---------- API ---------- */
  function browserApi(base) {
    const root = (base || '') + '/api/data/v9.2/';
    return async function api(method, path, body, headers) {
      const r = await fetch(root + path, { method, credentials: 'include', headers: Object.assign({ 'Content-Type': 'application/json; charset=utf-8', Accept: 'application/json', 'OData-Version': '4.0', 'OData-MaxVersion': '4.0', Prefer: 'return=representation' }, /^(EntityDefinitions|RelationshipDefinitions|webresourceset|sitemaps|appmodules)/.test(path) && method === 'POST' ? { 'MSCRM.SolutionUniqueName': SOLUTION } : {}, headers || {}), body: body ? JSON.stringify(body) : undefined });
      const t = await r.text();
      let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { j = t; }
      if (!r.ok) { const err = new Error(method + ' ' + path + ' → ' + r.status + ' ' + ((j && j.error && j.error.message) || t).slice(0, 400)); err.status = r.status; throw err; }
      return j;
    };
  }

  async function run(opts) {
    const api = opts.api, seed = opts.seed, files = opts.files || {}, log = opts.log || (m => console.log('[hwm] ' + m));
    const st = opts.state || {};
    const exists = async p => { try { return await api('GET', p); } catch (e) { if (e.status === 404) return null; throw e; } };
    const step = async (name, fn) => { st.step = name; log('▶ ' + name); const r = await fn(); log('✔ ' + name); return r; };

    /* 1. publisher + solution */
    const pubId = await step('Publisher "Halden Wealth" (prefix hwm)', async () => {
      const q = await api('GET', "publishers?$select=publisherid&$filter=uniquename eq 'haldenwealth'");
      if (q.value.length) return q.value[0].publisherid;
      const p = await api('POST', 'publishers', { uniquename: 'haldenwealth', friendlyname: 'Halden Wealth', customizationprefix: PREFIX, customizationoptionvalueprefix: 71240, description: 'Halden Private Wealth (fictitious)' });
      return p.publisherid;
    });
    await step('Solution ' + SOLUTION, async () => {
      const q = await api('GET', "solutions?$select=solutionid&$filter=uniquename eq '" + SOLUTION + "'");
      if (!q.value.length) await api('POST', 'solutions', { uniquename: SOLUTION, friendlyname: 'Halden Wealth CRM', version: '1.4.0.0', description: 'Wealth management CRM – clients, onboarding, accounts, cases, KYC, integrations', 'publisherid@odata.bind': '/publishers(' + pubId + ')' });
    });

    /* 2. tables + columns */
    const meta = {};
    for (const t of TABLES) {
      const ln = PREFIX + '_' + t.name;
      await step('Table ' + t.label, async () => {
        if (!(await exists("EntityDefinitions(LogicalName='" + ln + "')?$select=LogicalName"))) {
          await api('POST', 'EntityDefinitions', {
            '@odata.type': 'Microsoft.Dynamics.CRM.EntityMetadata', SchemaName: ln, DisplayName: L(t.label), DisplayCollectionName: L(t.plural), Description: L(t.desc),
            OwnershipType: 'UserOwned', IsActivity: false, HasActivities: false, HasNotes: true, IsAuditEnabled: { Value: true, CanBeChanged: true, ManagedPropertyLogicalName: 'canmodifyauditsettings' },
            Attributes: [Object.assign(A.text('name', t.primary[0], { req: 1, max: t.primary[1] }), { IsPrimaryName: true })]
          });
        }
        for (const c of t.cols) {
          const cl = c.SchemaName.toLowerCase();
          if (!(await exists("EntityDefinitions(LogicalName='" + ln + "')/Attributes(LogicalName='" + cl + "')?$select=LogicalName"))) {
            await api('POST', "EntityDefinitions(LogicalName='" + ln + "')/Attributes", c);
            log('   + ' + cl);
          }
        }
      });
    }
    await step('Relationships to Client', async () => {
      for (const [child, label, req] of LOOKUPS) {
        const rel = PREFIX + '_client_' + child;
        if (await exists("RelationshipDefinitions(SchemaName='" + rel + "')?$select=SchemaName")) continue;
        await api('POST', 'RelationshipDefinitions', {
          '@odata.type': 'Microsoft.Dynamics.CRM.OneToManyRelationshipMetadata', SchemaName: rel,
          ReferencedEntity: PREFIX + '_client', ReferencedAttribute: PREFIX + '_clientid', ReferencingEntity: PREFIX + '_' + child,
          CascadeConfiguration: { Assign: 'NoCascade', Delete: req ? 'Restrict' : 'RemoveLink', Merge: 'NoCascade', Reparent: 'NoCascade', Share: 'NoCascade', Unshare: 'NoCascade' },
          AssociatedMenuConfiguration: { Behavior: 'UseCollectionName', Group: 'Details', Order: 10000 },
          Lookup: { '@odata.type': 'Microsoft.Dynamics.CRM.LookupAttributeMetadata', SchemaName: PREFIX + '_ClientId', DisplayName: L(label), Description: L('Client this record belongs to'), RequiredLevel: REQ(req) }
        });
        log('   + ' + rel);
      }
    });
    for (const t of TABLES) {
      const ln = PREFIX + '_' + t.name;
      meta[t.name] = await api('GET', "EntityDefinitions(LogicalName='" + ln + "')?$select=LogicalName,EntitySetName,ObjectTypeCode,MetadataId");
    }

    /* 3. web resources (rules engine + form scripts) */
    const wr = {};
    await step('Web resources', async () => {
      const b64 = s => typeof btoa === 'function' ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, 'utf8').toString('base64');
      for (const [name, display, src] of [['hwm_/rules.js', 'HWM rules engine', files.rules], ['hwm_/clientform.js', 'Client form script', files.clientform], ['hwm_/caseform.js', 'Wealth Case form script', files.caseform]]) {
        if (!src) { log('   ! missing source for ' + name); continue; }
        const q = await api('GET', "webresourceset?$select=webresourceid&$filter=name eq '" + name + "'");
        if (q.value.length) { await api('PATCH', 'webresourceset(' + q.value[0].webresourceid + ')', { content: b64(src) }); wr[name] = q.value[0].webresourceid; }
        else { const r = await api('POST', 'webresourceset', { name, displayname: display, webresourcetype: 3, content: b64(src) }); wr[name] = r.webresourceid; }
      }
    });

    /* 4. views */
    const viewIds = {};
    const VIEWS = {
      client: [['hwm_name', 200], ['hwm_clientref', 110], ['hwm_segment', 150], ['hwm_riskprofile', 140], ['hwm_kycstatus', 130], ['hwm_clientstatus', 110], ['hwm_onboardingstage', 140], ['hwm_adviser', 140]],
      wealthaccount: [['hwm_name', 140], ['hwm_clientid', 180], ['hwm_product', 190], ['hwm_accountstatus', 120], ['hwm_value', 130], ['hwm_subscribedytd', 150]],
      wealthcase: [['hwm_caseref', 100], ['hwm_name', 260], ['hwm_clientid', 160], ['hwm_category', 140], ['hwm_priority', 90], ['hwm_casestatus', 110], ['hwm_sladue', 150], ['hwm_escalated', 90]],
      kycscreening: [['hwm_name', 160], ['hwm_clientid', 180], ['hwm_idvresult', 120], ['hwm_pep', 80], ['hwm_sanctionshit', 90], ['hwm_outcome', 150]],
      integrationmessage: [['hwm_name', 120], ['hwm_direction', 70], ['hwm_system', 120], ['hwm_messagetype', 180], ['hwm_clientid', 160], ['hwm_messagestatus', 90], ['hwm_processedon', 150], ['hwm_error', 260]],
      clientinteraction: [['hwm_interactionon', 140], ['hwm_interactiontype', 120], ['hwm_name', 260], ['hwm_clientid', 180]]
    };
    const QF = { client: ['hwm_name', 'hwm_clientref', 'hwm_ninumber', 'hwm_email'], wealthaccount: ['hwm_name'], wealthcase: ['hwm_name', 'hwm_caseref'], integrationmessage: ['hwm_name', 'hwm_messagetype'] };
    await step('Views', async () => {
      for (const t of TABLES) {
        const m = meta[t.name], ln = m.LogicalName, cols = VIEWS[t.name];
        const q = await api('GET', "savedqueries?$select=savedqueryid,name,querytype&$filter=returnedtypecode eq '" + ln + "' and (querytype eq 0 or querytype eq 64 or querytype eq 4)");
        const pk = ln + 'id';
        const sortCol = t.name === 'clientinteraction' || t.name === 'integrationmessage' ? cols[0][0] : 'hwm_name';
        const desc = t.name === 'clientinteraction' || t.name === 'integrationmessage';
        for (const v of q.value) {
          const show = v.querytype === 4 ? cols.slice(0, 3) : cols;
          const layout = '<grid name="resultset" object="' + m.ObjectTypeCode + '" jump="hwm_name" select="1" icon="1" preview="1"><row name="result" id="' + pk + '">' + show.map(c => '<cell name="' + c[0] + '" width="' + c[1] + '" />').join('') + '</row></grid>';
          const fetch = '<fetch version="1.0" mapping="logical"><entity name="' + ln + '">' + show.map(c => '<attribute name="' + c[0] + '" />').join('') + '<attribute name="' + pk + '" /><order attribute="' + sortCol + '" descending="' + desc + '" />' + (v.querytype === 4 ? '<filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter><filter type="or" isquickfindfields="1">' + (QF[t.name] || ['hwm_name']).map(f => '<condition attribute="' + f + '" operator="like" value="{0}" />').join('') + '</filter>' : v.querytype === 0 && /^Active/.test(v.name) ? '<filter type="and"><condition attribute="statecode" operator="eq" value="0" /></filter>' : '') + '</entity></fetch>';
          try { await api('PATCH', 'savedqueries(' + v.savedqueryid + ')', { layoutxml: layout, fetchxml: fetch }); }
          catch (e) { // Dataverse rejects fetchxml updates on Quick Find views via the Web API – keep its query, update columns only
            if (e.status !== 400) throw e;
            await api('PATCH', 'savedqueries(' + v.savedqueryid + ')', { layoutxml: layout });
            log('   ~ ' + v.name + ': columns updated, default search kept');
          }
          if (v.querytype === 0 && /^Active/.test(v.name)) viewIds[t.name] = v.savedqueryid;
        }
      }
    });

    /* 5. main forms */
    const CLS = { text: '{4273EDBD-AC1D-40d3-9FB2-095C621B552D}', memo: '{E0DECE4B-6FC8-4a8f-A065-082708572369}', int: '{C6D124CA-7EDA-4a60-AEA9-7FB8D318B68F}', money: '{533B9E00-756B-4312-95A0-DC888637AC78}', date: '{5B773807-9FB2-42db-97C3-7A91EFF8ADFF}', pick: '{3EF39988-22BB-4f0b-BBBE-64B5A3748AEE}', bool: '{67FAC785-CD58-4f9f-ABB3-4B7DDC6ED5ED}', lookup: '{270BD3DB-D9AF-4782-9025-509E298DEC0A}', email: '{ADA2203E-B4CD-49be-9DDF-234642B43B52}', phone: '{8C10015A-B339-4982-9474-A95FE05631A5}', grid: '{E7A81278-8635-4d9e-8D4D-59480B391C5B}' };
    const typeOf = {};
    TABLES.forEach(t => { typeOf[PREFIX + '_name'] = 'text'; t.cols.forEach(c => { const n = c.SchemaName.toLowerCase(); const ty = c['@odata.type'].replace('Microsoft.Dynamics.CRM.', ''); typeOf[n] = ty === 'StringAttributeMetadata' ? (c.FormatName.Value === 'Email' ? 'email' : c.FormatName.Value === 'Phone' ? 'phone' : 'text') : ty === 'MemoAttributeMetadata' ? 'memo' : ty === 'IntegerAttributeMetadata' ? 'int' : ty === 'MoneyAttributeMetadata' ? 'money' : ty === 'DateTimeAttributeMetadata' ? 'date' : ty === 'BooleanAttributeMetadata' ? 'bool' : 'pick'; }); });
    typeOf.hwm_clientid = 'lookup';
    let gid = 0;
    const g = () => { gid++; const h = ('00000000' + gid.toString(16)).slice(-8); return '{' + h + '-' + 'a11e-4c0e-9a5b-' + ('000000000000' + (Date.now() % 1e12).toString(16)).slice(-12) + '}'; };
    const lab = t => '<labels><label description="' + t.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '" languagecode="' + LANG + '" /></labels>';
    const cell = (f, label) => '<row><cell id="' + g() + '" showlabel="true">' + lab(label) + '<control id="' + f + '" classid="' + CLS[typeOf[f]] + '" datafieldname="' + f + '" disabled="false" /></cell></row>';
    const sub = (id, label, child) => '<row><cell id="' + g() + '" showlabel="true" rowspan="8" colspan="1" auto="false">' + lab(label) + '<control id="' + id + '" classid="' + CLS.grid + '" indicationOfSubgrid="true"><parameters><ViewId>{' + viewIds[child] + '}</ViewId><IsUserView>false</IsUserView><RelationshipName>' + PREFIX + '_client_' + child + '</RelationshipName><TargetEntityType>' + PREFIX + '_' + child + '</TargetEntityType><AutoExpand>Fixed</AutoExpand><EnableQuickFind>false</EnableQuickFind><EnableViewPicker>false</EnableViewPicker><EnableJumpBar>false</EnableJumpBar><ChartGridMode>Grid</ChartGridMode><VisualizationId /><IsUserChart>false</IsUserChart><EnableChartPicker>false</EnableChartPicker><RecordsPerPage>5</RecordsPerPage></parameters></control></cell></row>' + '<row />'.repeat(7);
    const section = (label, rows) => '<section name="' + label.replace(/\W/g, '_').toLowerCase() + '" id="' + g() + '" showlabel="true" showbar="false" columns="1" labelwidth="130" celllabelposition="Left">' + lab(label) + '<rows>' + rows + '</rows></section>';
    const tab = (name, label, columns) => '<tab name="' + name + '" id="' + g() + '" IsUserDefined="0" expanded="true" showlabel="true" verticallayout="true">' + lab(label) + '<columns>' + columns.map(c => '<column width="' + Math.floor(100 / columns.length) + '%"><sections>' + c.join('') + '</sections></column>').join('') + '</columns></tab>';
    const fl = (pairs) => pairs.map(p => cell(p[0], p[1])).join('');
    const lib = names => '<formLibraries>' + names.map(n => '<Library name="' + n + '" libraryUniqueId="' + g() + '" />').join('') + '</formLibraries>';
    const handler = (fn, libName) => '<Handler functionName="' + fn + '" libraryName="' + libName + '" handlerUniqueId="' + g() + '" enabled="true" parameters="" passExecutionContext="true" />';
    const ev = (name, fn, libName, attribute) => '<event name="' + name + '" application="false" active="true"' + (attribute ? ' attribute="' + attribute + '"' : '') + '><Handlers>' + handler(fn, libName) + '</Handlers></event>';
    const header = fields => '<header id="' + g() + '" celllabelposition="Top" columns="' + '1'.repeat(fields.length) + '" labelwidth="115" celllabelalignment="Left"><rows><row>' + fields.map(f => '<cell id="' + g() + '" showlabel="true">' + lab(f[1]) + '<control id="header_' + f[0] + '" classid="' + CLS[typeOf[f[0]]] + '" datafieldname="' + f[0] + '" disabled="true" /></cell>').join('') + '</row></rows></header>';

    const FORMS = {
      client: () => '<form>' + '<tabs>' +
        tab('summary', 'Summary', [
          [section('Personal details', fl([['hwm_name', 'Full name'], ['hwm_firstname', 'First name'], ['hwm_lastname', 'Last name'], ['hwm_dateofbirth', 'Date of birth'], ['hwm_ninumber', 'NI number']])),
            section('Contact', fl([['hwm_email', 'Email'], ['hwm_mobile', 'Mobile']]))],
          [section('Address', fl([['hwm_addressline1', 'Address line 1'], ['hwm_city', 'Town/city'], ['hwm_postcode', 'Postcode'], ['hwm_country', 'Country']])),
            section('Relationship', fl([['hwm_adviser', 'Adviser'], ['hwm_segment', 'Segment'], ['hwm_vulnerable', 'Vulnerable client']]))],
          [section('Suitability', fl([['hwm_riskscore', 'Attitude-to-risk score'], ['hwm_riskprofile', 'Risk profile'], ['hwm_objective', 'Investment objective'], ['hwm_timehorizon', 'Time horizon'], ['hwm_capacityforloss', 'Capacity for loss']])),
            section('Onboarding', fl([['hwm_onboardingstage', 'Onboarding stage'], ['hwm_kycstatus', 'KYC status'], ['hwm_clientstatus', 'Client status']]))]
        ]) +
        tab('accounts', 'Accounts', [[section('Wealth accounts', sub('accounts', 'Wealth accounts', 'wealthaccount'))]]) +
        tab('service', 'Cases & KYC', [[section('Cases', sub('cases', 'Wealth cases', 'wealthcase'))], [section('KYC screenings', sub('kyc', 'KYC screenings', 'kycscreening'))]]) +
        tab('timeline', 'Interactions', [[section('Interactions', sub('interactions', 'Client interactions', 'clientinteraction'))], [section('Integration messages', sub('messages', 'Integration messages', 'integrationmessage'))]]) +
        '</tabs>' + header([['hwm_clientref', 'Client ref'], ['hwm_clientstatus', 'Status'], ['hwm_kycstatus', 'KYC'], ['hwm_adviser', 'Adviser']]) +
        lib(['hwm_/rules.js', 'hwm_/clientform.js']) +
        '<events>' + ev('onload', 'HWMClientForm.onLoad', 'hwm_/clientform.js') + ev('onsave', 'HWMClientForm.onSave', 'hwm_/clientform.js') + ev('onchange', 'HWMClientForm.onRiskScore', 'hwm_/clientform.js', 'hwm_riskscore') + '</events></form>',
      wealthaccount: () => '<form><tabs>' + tab('general', 'General', [[section('Account', fl([['hwm_name', 'Account number'], ['hwm_clientid', 'Client'], ['hwm_product', 'Product'], ['hwm_accountstatus', 'Account status'], ['hwm_openedon', 'Opened on']]))], [section('Values', fl([['hwm_value', 'Value'], ['hwm_subscribedytd', 'Subscribed this tax year']]))]]) + '</tabs></form>',
      wealthcase: () => '<form><tabs>' + tab('general', 'General', [
          [section('Case', fl([['hwm_name', 'Title'], ['hwm_clientid', 'Client'], ['hwm_category', 'Category'], ['hwm_priority', 'Priority'], ['hwm_casestatus', 'Case status']]))],
          [section('SLA & resolution', fl([['hwm_sladue', 'Resolve by (SLA)'], ['hwm_escalated', 'SLA escalated'], ['hwm_resolution', 'Resolution notes'], ['hwm_rootcause', 'Root cause'], ['hwm_resolvedon', 'Resolved on']]))]]) + '</tabs>' +
        header([['hwm_caseref', 'Case ref'], ['hwm_casestatus', 'Status'], ['hwm_priority', 'Priority'], ['hwm_sladue', 'Resolve by']]) +
        lib(['hwm_/rules.js', 'hwm_/caseform.js']) + '<events>' + ev('onload', 'HWMCaseForm.onLoad', 'hwm_/caseform.js') + ev('onsave', 'HWMCaseForm.onSave', 'hwm_/caseform.js') + ev('onchange', 'HWMCaseForm.onChange', 'hwm_/caseform.js', 'hwm_priority') + ev('onchange', 'HWMCaseForm.onChange', 'hwm_/caseform.js', 'hwm_category') + '</events></form>',
      kycscreening: () => '<form><tabs>' + tab('general', 'General', [[section('Screening', fl([['hwm_name', 'Provider reference'], ['hwm_clientid', 'Client'], ['hwm_idvresult', 'Identity verification'], ['hwm_outcome', 'Outcome']]))], [section('Flags', fl([['hwm_pep', 'Politically exposed person'], ['hwm_sanctionshit', 'Sanctions match'], ['hwm_highriskcountry', 'High-risk country link'], ['hwm_eddapproved', 'EDD approved by Compliance'], ['hwm_proofofaddress', 'Proof of address received']]))]]) + '</tabs></form>',
      integrationmessage: () => '<form><tabs>' + tab('general', 'General', [[section('Message', fl([['hwm_name', 'Message ID'], ['hwm_direction', 'Direction'], ['hwm_system', 'System'], ['hwm_messagetype', 'Message type'], ['hwm_clientid', 'Client']]))], [section('Processing', fl([['hwm_messagestatus', 'Status'], ['hwm_processedon', 'Processed on'], ['hwm_error', 'Error detail'], ['hwm_payload', 'Payload']]))]]) + '</tabs></form>',
      clientinteraction: () => '<form><tabs>' + tab('general', 'General', [[section('Interaction', fl([['hwm_name', 'Subject'], ['hwm_clientid', 'Client'], ['hwm_interactiontype', 'Interaction type'], ['hwm_interactionon', 'Date']]))]]) + '</tabs></form>'
    };
    await step('Main forms', async () => {
      for (const t of TABLES) {
        const q = await api('GET', "systemforms?$select=formid,name&$filter=objecttypecode eq '" + meta[t.name].LogicalName + "' and type eq 2");
        if (!q.value.length) { log('   ! no main form for ' + t.name); continue; }
        await api('PATCH', 'systemforms(' + q.value[0].formid + ')', { formxml: FORMS[t.name](), name: 'Information' });
        log('   ~ ' + t.label + ' form');
      }
    });

    /* 6. publish customisations */
    await step('Publish', async () => {
      const ents = TABLES.map(t => '<entity>' + PREFIX + '_' + t.name + '</entity>').join('');
      const wrs = Object.values(wr).map(id => '<webresource>{' + id + '}</webresource>').join('');
      await api('POST', 'PublishXml', { ParameterXml: '<importexportxml><entities>' + ents + '</entities><webresources>' + wrs + '</webresources></importexportxml>' });
    });

    /* 7. model-driven app + site map */
    const appId = await step('Model-driven app "Halden Wealth CRM"', async () => {
      const sub = (id, ent, title) => '<SubArea Id="' + id + '" Entity="' + ent + '"><Titles><Title LCID="' + LANG + '" Title="' + title + '" /></Titles></SubArea>';
      const grp = (id, title, subs) => '<Group Id="' + id + '" IsProfile="false"><Titles><Title LCID="' + LANG + '" Title="' + title + '" /></Titles>' + subs + '</Group>';
      const xml = '<SiteMap IntroducedVersion="7.0.0.0"><Area Id="hwm_area_wealth" ShowGroups="true"><Titles><Title LCID="' + LANG + '" Title="Wealth" /></Titles>' +
        grp('hwm_grp_clients', 'Clients', sub('hwm_sa_clients', 'hwm_client', 'Clients') + sub('hwm_sa_kyc', 'hwm_kycscreening', 'KYC screenings')) +
        grp('hwm_grp_accounts', 'Accounts', sub('hwm_sa_accounts', 'hwm_wealthaccount', 'Wealth accounts')) +
        grp('hwm_grp_service', 'Service', sub('hwm_sa_cases', 'hwm_wealthcase', 'Wealth cases') + sub('hwm_sa_interactions', 'hwm_clientinteraction', 'Interactions')) +
        grp('hwm_grp_integration', 'Integration', sub('hwm_sa_messages', 'hwm_integrationmessage', 'Interface monitor')) + '</Area></SiteMap>';
      let sm = (await api('GET', "sitemaps?$select=sitemapid&$filter=sitemapnameunique eq 'hwm_HaldenWealthCRM'")).value[0];
      if (sm) await api('PATCH', 'sitemaps(' + sm.sitemapid + ')', { sitemapxml: xml });
      else sm = await api('POST', 'sitemaps', { sitemapname: 'Halden Wealth CRM', sitemapnameunique: 'hwm_HaldenWealthCRM', sitemapxml: xml, isappaware: true });
      // unpublished apps are only visible through RetrieveUnpublishedMultiple
      const findApp = async () => {
        const f = "?$select=appmoduleid&$filter=uniquename eq 'hwm_HaldenWealthCRM'";
        let q = { value: [] };
        try { q = await api('GET', 'appmodules/Microsoft.Dynamics.CRM.RetrieveUnpublishedMultiple()' + f); } catch (e) { if (e.status !== 404 && e.status !== 400) throw e; }
        if (!q.value.length) q = await api('GET', 'appmodules' + f);
        return q.value[0];
      };
      let app = await findApp();
      if (!app) {
        await api('POST', 'appmodules', { name: 'Halden Wealth CRM', uniquename: 'hwm_HaldenWealthCRM', description: 'Wealth management CRM for Halden Private Wealth (fictitious)', webresourceid: APP_ICON, clienttype: 4, navigationtype: 0, formfactor: 1 }, { Prefer: 'return=minimal' });
        app = await findApp();
      }
      const comps = [{ '@odata.type': 'Microsoft.Dynamics.CRM.sitemap', sitemapid: sm.sitemapid }].concat(TABLES.map(t => ({ '@odata.type': 'Microsoft.Dynamics.CRM.entity', entityid: meta[t.name].MetadataId })));
      await api('POST', 'AddAppComponents', { AppId: app.appmoduleid, Components: comps });
      try { const v = await api('GET', 'ValidateApp(AppModuleId=' + app.appmoduleid + ')'); log('   validation: ' + JSON.stringify(v.AppValidationResponse && v.AppValidationResponse.ValidationSuccess)); } catch (e) { log('   validation call: ' + e.message); }
      await api('POST', 'PublishXml', { ParameterXml: '<importexportxml><appmodules><appmodule>' + app.appmoduleid + '</appmodule></appmodules><sitemaps><sitemap>' + sm.sitemapid + '</sitemap></sitemaps></importexportxml>' });
      return app.appmoduleid;
    });

    /* 8. sample data */
    if (seed) await step('Sample data', async () => {
      const set = n => meta[n].EntitySetName;
      const existing = await api('GET', set('client') + '?$select=hwm_clientref,hwm_clientid');
      const idByRef = {}; existing.value.forEach(r => { idByRef[r.hwm_clientref] = r.hwm_clientid; });
      const advisers = {}; seed.advisers.forEach(a => { advisers[a.id] = a.name; });
      const idByClient = {};
      for (const c of seed.clients) {
        if (idByRef[c.clientRef]) { idByClient[c.id] = idByRef[c.clientRef]; continue; }
        const r = await api('POST', set('client') + '?$select=hwm_clientid', {
          hwm_name: c.firstName + ' ' + c.lastName, hwm_clientref: c.clientRef, hwm_firstname: c.firstName, hwm_lastname: c.lastName, hwm_dateofbirth: c.dateOfBirth,
          hwm_ninumber: c.niNumber, hwm_email: c.email, hwm_mobile: c.mobile, hwm_addressline1: c.addressLine1, hwm_city: c.city, hwm_postcode: c.postcode, hwm_country: c.country,
          hwm_riskscore: c.riskScore, hwm_riskprofile: c.riskProfile ? ov(CH.risk, c.riskProfile) : null, hwm_objective: ov(CH.objective, c.objective),
          hwm_timehorizon: c.timeHorizon ? ov(CH.horizon, c.timeHorizon) : null, hwm_capacityforloss: ov(CH.capacity, c.capacityForLoss), hwm_kycstatus: ov(CH.kyc, c.kycStatus),
          hwm_segment: ov(CH.segment, c.segment), hwm_onboardingstage: ov(CH.stage, c.onboardingStage), hwm_clientstatus: ov(CH.clientStatus, c.status), hwm_vulnerable: !!c.vulnerable, hwm_adviser: advisers[c.adviserId]
        });
        idByClient[c.id] = r.hwm_clientid;
        const k = c.kyc;
        await api('POST', set('kycscreening'), { hwm_name: 'VID-' + c.clientRef.slice(4), 'hwm_ClientId@odata.bind': '/' + set('client') + '(' + r.hwm_clientid + ')', hwm_idvresult: ov(CH.idv, k.idvResult), hwm_pep: !!k.pep, hwm_sanctionshit: !!k.sanctionsHit, hwm_highriskcountry: !!k.highRiskCountry, hwm_eddapproved: !!k.eddApproved, hwm_proofofaddress: !!k.proofOfAddress, hwm_outcome: ov(CH.kyc, c.kycStatus) });
      }
      log('   clients + KYC: ' + seed.clients.length);
      const bind = cid => ({ 'hwm_ClientId@odata.bind': '/' + set('client') + '(' + idByClient[cid] + ')' });
      const have = async (n, f) => (await api('GET', set(n) + '?$select=hwm_name&$top=1&$filter=' + encodeURIComponent(f))).value.length > 0;
      for (const a of seed.accounts) if (!(await have('wealthaccount', "hwm_name eq '" + a.accountNumber + "'"))) await api('POST', set('wealthaccount'), Object.assign({ hwm_name: a.accountNumber, hwm_product: ov(CH.product, a.product), hwm_accountstatus: ov(CH.accStatus, a.status), hwm_value: a.value, hwm_subscribedytd: a.subscribedYtd, hwm_openedon: a.openedOn }, bind(a.clientId)));
      log('   accounts: ' + seed.accounts.length);
      const HWM = root.HWM;
      for (const c of seed.cases) if (!(await have('wealthcase', "hwm_caseref eq '" + c.id + "'"))) await api('POST', set('wealthcase'), Object.assign({ hwm_name: c.title, hwm_caseref: c.id, hwm_category: ov(CH.category, c.category), hwm_priority: ov(CH.priority, c.priority), hwm_casestatus: ov(CH.caseStatus, c.status), hwm_sladue: HWM ? HWM.caseSlaDue(c).toISOString() : null, hwm_resolution: c.resolution || null, hwm_rootcause: c.rootCause || null, hwm_resolvedon: c.resolvedOn }, bind(c.clientId)));
      log('   cases: ' + seed.cases.length);
      for (const m of seed.integrationLog) if (!(await have('integrationmessage', "hwm_name eq '" + m.id + "'"))) await api('POST', set('integrationmessage'), Object.assign({ hwm_name: m.id, hwm_direction: ov(CH.direction, m.direction), hwm_system: ov(CH.system, m.system), hwm_messagetype: m.messageType, hwm_messagestatus: ov(CH.msgStatus, m.status), hwm_error: m.error || null, hwm_processedon: m.on }, m.clientId ? bind(m.clientId) : {}));
      log('   integration messages: ' + seed.integrationLog.length);
      const anyInt = await have('clientinteraction', "hwm_name ne null");
      if (!anyInt) for (const i of seed.interactions) await api('POST', set('clientinteraction'), Object.assign({ hwm_name: i.subject, hwm_interactiontype: ov(CH.interaction, i.type), hwm_interactionon: i.on }, bind(i.clientId)));
      log('   interactions: ' + seed.interactions.length);
    });
    st.step = 'done'; st.appId = appId;
    log('★ Finished. App id ' + appId);
    return { appId, meta };
  }

  const api = { run, browserApi, TABLES, CH, SOLUTION };
  if (typeof module === 'object' && module.exports) module.exports = api; else root.HWMProvision = api;
})(typeof self !== 'undefined' ? self : globalThis);
