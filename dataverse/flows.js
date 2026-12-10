/*
 * Halden Wealth CRM – Power Automate cloud flows (solution-aware, Dataverse connector)
 *   1. HWM – KYC screening outcome        (KYC Screening added/modified → outcome, client KYC status, compliance case, message log)
 *   2. HWM – Client sync to CustodyHub     (active client address/status changed → PARTY_ACCOUNT_UPSERT integration message)
 *   3. HWM – Case SLA escalation           (hourly → open cases past their SLA are flagged escalated and raised to High)
 * build(connRef) returns workflow records (category 5) for the Dataverse Web API. Used by deployFlows().
 */
(function (root) {
  'use strict';
  const OPT = 712400000;
  const API = '/providers/Microsoft.PowerApps/apis/shared_commondataserviceforapps';
  const host = op => ({ connectionName: 'shared_commondataserviceforapps', operationId: op, apiId: API });
  const auth = "@parameters('$authentication')";
  const act = (op, params, runAfter) => Object.assign({ type: 'OpenApiConnection', inputs: { host: host(op), parameters: params, authentication: auth } }, runAfter ? { runAfter } : { runAfter: {} });
  const trig = (message, entity, attrs, filter) => ({ type: 'OpenApiConnectionWebhook', inputs: { host: host('SubscribeWebhookTrigger'), parameters: Object.assign({ 'subscriptionRequest/message': message, 'subscriptionRequest/entityname': entity, 'subscriptionRequest/scope': 4, 'subscriptionRequest/filteringattributes': attrs }, filter ? { 'subscriptionRequest/filterexpression': filter } : {}), authentication: auth } });
  const def = (triggers, actions) => ({ $schema: 'https://schema.management.azure.com/providers/Microsoft.Logic/schemas/2016-06-01/workflowdefinition.json#', contentVersion: '1.0.0.0', parameters: { $connections: { defaultValue: {}, type: 'Object' }, $authentication: { defaultValue: {}, type: 'SecureObject' } }, triggers, actions });
  const T = f => "triggerOutputs()?['body/" + f + "']";
  const msgName = "@{concat('MSG-', formatDateTime(utcNow(), 'yyMMddHHmmss'))}";

  // KYC outcome option values (see provision.js CH.kyc)
  const K = { Pending: OPT, Cleared: OPT + 1, ClearedEDD: OPT + 2, EDD: OPT + 3, Manual: OPT + 4, Sanctions: OPT + 5, Rejected: OPT + 6 };
  const kycExpr = '@if(equals(' + T('hwm_idvresult') + ', ' + (OPT + 2) + '), ' + K.Rejected +
    ', if(equals(' + T('hwm_sanctionshit') + ', true), if(equals(' + T('hwm_eddapproved') + ', true), ' + K.ClearedEDD + ', ' + K.Sanctions + ')' +
    ', if(or(equals(' + T('hwm_pep') + ', true), equals(' + T('hwm_highriskcountry') + ', true)), if(equals(' + T('hwm_eddapproved') + ', true), ' + K.ClearedEDD + ', ' + K.EDD + ')' +
    ', if(equals(' + T('hwm_idvresult') + ', ' + (OPT + 1) + '), ' + K.Manual + ', if(equals(' + T('hwm_idvresult') + ', ' + OPT + '), ' + K.Cleared + ', ' + K.Pending + ')))))';

  function build(connRefLogicalName) {
    const clientdata = d => JSON.stringify({ properties: { connectionReferences: { shared_commondataserviceforapps: { runtimeSource: 'embedded', connection: { connectionReferenceLogicalName: connRefLogicalName }, api: { name: 'shared_commondataserviceforapps' } } }, definition: d, templateName: null }, schemaVersion: '1.0.0.0' });

    const kyc = def(
      { When_a_KYC_screening_is_added_or_modified: trig(4, 'hwm_kycscreening', 'hwm_idvresult,hwm_pep,hwm_sanctionshit,hwm_highriskcountry,hwm_eddapproved') },
      {
        Compute_KYC_outcome: { type: 'Compose', inputs: kycExpr, runAfter: {} },
        Outcome_changed: {
          type: 'If', runAfter: { Compute_KYC_outcome: ['Succeeded'] },
          expression: { not: { equals: ["@outputs('Compute_KYC_outcome')", '@' + T('hwm_outcome')] } },
          actions: {
            Update_screening_outcome: act('UpdateRecord', { entityName: 'hwm_kycscreenings', recordId: '@' + T('hwm_kycscreeningid'), 'item/hwm_outcome': "@outputs('Compute_KYC_outcome')" }),
            Update_client_KYC_status: act('UpdateRecord', { entityName: 'hwm_clients', recordId: '@' + T('_hwm_clientid_value'), 'item/hwm_kycstatus': "@outputs('Compute_KYC_outcome')" }, { Update_screening_outcome: ['Succeeded'] }),
            Needs_compliance_review: {
              type: 'If', runAfter: { Update_client_KYC_status: ['Succeeded'] },
              expression: { or: [{ equals: ["@outputs('Compute_KYC_outcome')", K.EDD] }, { equals: ["@outputs('Compute_KYC_outcome')", K.Sanctions] }] },
              actions: {
                Create_compliance_case: act('CreateRecord', { entityName: 'hwm_wealthcases', 'item/hwm_name': "@{if(equals(outputs('Compute_KYC_outcome'), " + K.Sanctions + "), 'Sanctions referral – compliance review', 'Enhanced due diligence review')}", 'item/hwm_category': OPT + 3, 'item/hwm_priority': OPT, 'item/hwm_casestatus': OPT, 'item/hwm_sladue': "@{addHours(utcNow(), 8)}", 'item/hwm_ClientId@odata.bind': "/hwm_clients(@{" + T('_hwm_clientid_value') + "})" })
              },
              else: { actions: {} }
            },
            Log_screening_message: act('CreateRecord', { entityName: 'hwm_integrationmessages', 'item/hwm_name': msgName, 'item/hwm_direction': OPT, 'item/hwm_system': OPT + 1, 'item/hwm_messagetype': 'SCREENING_RESULT', 'item/hwm_messagestatus': OPT, 'item/hwm_processedon': '@utcNow()', 'item/hwm_payload': "@{string(triggerOutputs()?['body'])}", 'item/hwm_ClientId@odata.bind': "/hwm_clients(@{" + T('_hwm_clientid_value') + "})" }, { Needs_compliance_review: ['Succeeded', 'Failed', 'Skipped'] })
          },
          else: { actions: {} }
        }
      });

    const payload = { messageType: 'PARTY_ACCOUNT_UPSERT', partyId: '@' + T('hwm_clientref'), party: { givenName: '@' + T('hwm_firstname'), familyName: "@{toUpper(" + T('hwm_lastname') + ")}", birthDate: "@{formatDateTime(" + T('hwm_dateofbirth') + ", 'yyyyMMdd')}", taxId: "@{toUpper(replace(" + T('hwm_ninumber') + ", ' ', ''))}", riskClass: "@if(equals(" + T('hwm_riskprofile') + ", null), null, sub(" + T('hwm_riskprofile') + ", " + (OPT - 1) + "))", address: { line1: '@' + T('hwm_addressline1'), city: '@' + T('hwm_city'), postCode: "@{toUpper(" + T('hwm_postcode') + ")}", countryIso2: "@{if(equals(" + T('hwm_country') + ", 'United Kingdom'), 'GB', null)}" } } };
    const custody = def(
      { When_a_client_address_or_status_changes: trig(3, 'hwm_client', 'hwm_addressline1,hwm_city,hwm_postcode,hwm_country,hwm_clientstatus') },
      {
        Client_is_active: {
          type: 'If', runAfter: {},
          expression: { equals: ['@' + T('hwm_clientstatus'), OPT + 1] },
          actions: {
        Build_PARTY_ACCOUNT_UPSERT: { type: 'Compose', inputs: payload, runAfter: {} },
        Contract_check_postcode: {
          type: 'If', runAfter: { Build_PARTY_ACCOUNT_UPSERT: ['Succeeded'] },
          expression: { and: [{ not: { equals: ["@empty(" + T('hwm_postcode') + ")", true] } }, { not: { equals: ["@empty(" + T('hwm_ninumber') + ")", true] } }] },
          actions: { Log_sent_message: act('CreateRecord', { entityName: 'hwm_integrationmessages', 'item/hwm_name': msgName, 'item/hwm_direction': OPT + 1, 'item/hwm_system': OPT, 'item/hwm_messagetype': 'PARTY_ACCOUNT_UPSERT', 'item/hwm_messagestatus': OPT, 'item/hwm_processedon': '@utcNow()', 'item/hwm_payload': "@{string(outputs('Build_PARTY_ACCOUNT_UPSERT'))}", 'item/hwm_ClientId@odata.bind': "/hwm_clients(@{" + T('hwm_clientid') + "})" }) },
          else: { actions: { Log_failed_message: act('CreateRecord', { entityName: 'hwm_integrationmessages', 'item/hwm_name': msgName, 'item/hwm_direction': OPT + 1, 'item/hwm_system': OPT, 'item/hwm_messagetype': 'PARTY_ACCOUNT_UPSERT', 'item/hwm_messagestatus': OPT + 2, 'item/hwm_error': 'HTTP 422 – party.address.postCode and party.taxId are mandatory (contract v2.3)', 'item/hwm_processedon': '@utcNow()', 'item/hwm_payload': "@{string(outputs('Build_PARTY_ACCOUNT_UPSERT'))}", 'item/hwm_ClientId@odata.bind': "/hwm_clients(@{" + T('hwm_clientid') + "})" }) } }
        }
          },
          else: { actions: {} }
        }
      });

    const sla = def(
      { Every_hour: { type: 'Recurrence', recurrence: { frequency: 'Hour', interval: 1 } } },
      {
        List_open_cases_past_SLA: act('ListRecords', { entityName: 'hwm_wealthcases', $select: 'hwm_wealthcaseid,hwm_name,hwm_sladue', $filter: "hwm_casestatus ne " + (OPT + 3) + " and hwm_casestatus ne " + (OPT + 4) + " and hwm_sladue lt @{utcNow()} and (hwm_escalated eq false or hwm_escalated eq null)" }),
        Escalate_each_case: {
          type: 'Foreach', foreach: "@outputs('List_open_cases_past_SLA')?['body/value']", runAfter: { List_open_cases_past_SLA: ['Succeeded'] },
          actions: { Flag_escalated_and_raise_priority: act('UpdateRecord', { entityName: 'hwm_wealthcases', recordId: "@items('Escalate_each_case')?['hwm_wealthcaseid']", 'item/hwm_escalated': true, 'item/hwm_priority': OPT }) }
        }
      });

    return [
      { name: 'HWM – KYC screening outcome', uniquename: 'hwm_KYCScreeningOutcome', description: 'KYC-01: sets screening outcome and client KYC status from VerifyID result; raises a compliance case for EDD or sanctions.', clientdata: clientdata(kyc), definition: kyc },
      { name: 'HWM – Client sync to CustodyHub', uniquename: 'hwm_ClientSyncCustodyHub', description: 'INT-01: when an active client’s address or status changes, builds PARTY_ACCOUNT_UPSERT and logs it as an integration message (contract v2.3 mandatory-field check).', clientdata: clientdata(custody), definition: custody },
      { name: 'HWM – Case SLA escalation', uniquename: 'hwm_CaseSLAEscalation', description: 'SLA-01/02: hourly, flags open wealth cases past their SLA as escalated and raises them to High priority.', clientdata: clientdata(sla), definition: sla }
    ];
  }

  async function deploy(api, opts) {
    const log = opts.log || console.log;
    const ref = opts.connectionReference || 'hwm_DataverseConnection';
    const q = await api('GET', "connectionreferences?$select=connectionreferenceid,connectionid&$filter=connectionreferencelogicalname eq '" + ref + "'");
    if (!q.value.length) {
      await api('POST', 'connectionreferences', { connectionreferencelogicalname: ref, connectionreferencedisplayname: 'Halden Wealth – Dataverse', connectorid: API, connectionid: opts.connectionId || null, description: 'Dataverse connection used by the HWM cloud flows' }, { 'MSCRM.SolutionUniqueName': 'HaldenWealthCRM', Prefer: 'return=minimal' });
      log('+ connection reference ' + ref);
    } else if (opts.connectionId && q.value[0].connectionid !== opts.connectionId) {
      await api('PATCH', 'connectionreferences(' + q.value[0].connectionreferenceid + ')', { connectionid: opts.connectionId });
    }
    const ids = [];
    for (const f of build(ref)) {
      const ex = await api('GET', "workflows?$select=workflowid,statecode&$filter=category eq 5 and name eq '" + f.name.replace(/'/g, "''") + "'");
      let id;
      if (ex.value.length) {
        id = ex.value[0].workflowid;
        if (ex.value[0].statecode === 1) await api('PATCH', 'workflows(' + id + ')', { statecode: 0, statuscode: 1 });
        await api('PATCH', 'workflows(' + id + ')', { clientdata: f.clientdata, description: f.description });
        log('~ ' + f.name);
      } else {
        await api('POST', 'workflows', { category: 5, type: 1, primaryentity: 'none', name: f.name, description: f.description, clientdata: f.clientdata }, { 'MSCRM.SolutionUniqueName': 'HaldenWealthCRM', Prefer: 'return=minimal' });
        id = (await api('GET', "workflows?$select=workflowid&$filter=category eq 5 and name eq '" + f.name.replace(/'/g, "''") + "'")).value[0].workflowid;
        log('+ ' + f.name);
      }
      try { await api('PATCH', 'workflows(' + id + ')', { statecode: 1, statuscode: 2 }); log('  ✔ turned on'); }
      catch (e) { log('  ! could not turn on: ' + e.message); }
      ids.push({ name: f.name, id });
    }
    return ids;
  }

  const out = { build, deploy };
  if (typeof module === 'object' && module.exports) module.exports = out; else root.HWMFlows = out;
})(typeof self !== 'undefined' ? self : globalThis);
