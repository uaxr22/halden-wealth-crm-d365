/*
 * Halden Wealth CRM – in-app reporting: system charts + "Wealth Overview" dashboard (Dynamics 365)
 * Mirrors the Power BI report spec (powerbi/report-spec.md) with native model-driven charts so the
 * figures are visible inside the app without a Power BI licence. Idempotent.
 */
(function (root) {
  'use strict';
  const OPT = 712400000;
  const SOL = { 'MSCRM.SolutionUniqueName': 'HaldenWealthCRM' };
  const COLORS = '0,120,90;185,139,46;11,92,173;161,92,0;180,35,24;90,102,95;30,160,120;120,80,160';

  const pres = type => '<Chart Palette="None" PaletteCustomColors="' + COLORS + '"><Series><Series ChartType="' + type + '" IsValueShownAsLabel="True" Font="{0}, 9.5px" LabelForeColor="59, 59, 59"' + (type === 'Pie' || type === 'Doughnut' || type === 'Funnel' ? '' : ' CustomProperties="PointWidth=0.75, MaxPixelPointWidth=40"') + '><SmartLabelStyle Enabled="True" /></Series></Series><ChartAreas><ChartArea BorderColor="White" BorderDashStyle="Solid"><AxisY LabelAutoFitMinFontSize="8" TitleForeColor="59, 59, 59" TitleFont="{0}, 10.5px" LineColor="165, 172, 181" IntervalAutoMode="VariableCount"><MajorGrid LineColor="239, 242, 246" /><MajorTickMark LineColor="165, 172, 181" /><LabelStyle Font="{0}, 10.5px" ForeColor="59, 59, 59" /></AxisY><AxisX LabelAutoFitMinFontSize="8" TitleForeColor="59, 59, 59" TitleFont="{0}, 10.5px" LineColor="165, 172, 181" IntervalAutoMode="VariableCount"><MajorTickMark LineColor="165, 172, 181" /><MajorGrid Enabled="False" /><LabelStyle Font="{0}, 10.5px" ForeColor="59, 59, 59" /></AxisX></ChartArea></ChartAreas><Titles><Title Alignment="TopLeft" DockingOffset="-3" Font="{0}, 13px" ForeColor="59, 59, 59"></Title></Titles>' + (type === 'Pie' || type === 'Doughnut' ? '<Legends><Legend Alignment="Center" LegendStyle="Table" Docking="right" IsEquallySpacedItems="True" Font="{0}, 11px" ShadowColor="0, 0, 0, 0" ForeColor="59, 59, 59" /></Legends>' : '') + '</Chart>';
  const data = (entity, groupby, measure, agg, filter) => '<datadefinition><fetchcollection><fetch mapping="logical" aggregate="true"><entity name="' + entity + '"><attribute groupby="true" alias="groupby_column" name="' + groupby + '" /><attribute alias="aggregate_column" name="' + measure + '" aggregate="' + agg + '" />' + (filter || '') + '</entity></fetch></fetchcollection><categorycollection><category><measurecollection><measure alias="aggregate_column" /></measurecollection></category></categorycollection></datadefinition>';
  const cond = (attr, op, vals) => '<filter type="and">' + vals.map(v => '<condition attribute="' + attr + '" operator="' + op + '" value="' + v + '" />').join('') + '</filter>';

  const CHARTS = [
    { key: 'aum', entity: 'hwm_wealthaccount', name: 'AUM by product', desc: 'Sum of value for active wealth accounts by product (Power BI: [Total AUM])', type: 'Bar', data: data('hwm_wealthaccount', 'hwm_product', 'hwm_value', 'sum', cond('hwm_accountstatus', 'eq', [OPT + 1])) },
    { key: 'risk', entity: 'hwm_client', name: 'Clients by risk profile', desc: 'Active clients by attitude-to-risk profile', type: 'Column', data: data('hwm_client', 'hwm_riskprofile', 'hwm_clientid', 'count', cond('hwm_clientstatus', 'eq', [OPT + 1])) },
    { key: 'pipeline', entity: 'hwm_client', name: 'Onboarding pipeline', desc: 'Clients still onboarding by stage', type: 'Funnel', data: data('hwm_client', 'hwm_onboardingstage', 'hwm_clientid', 'count', cond('hwm_clientstatus', 'eq', [OPT])) },
    { key: 'cases', entity: 'hwm_wealthcase', name: 'Open cases by category', desc: 'New, In Progress and On Hold cases by category (Power BI: [Open Cases])', type: 'Bar', data: data('hwm_wealthcase', 'hwm_category', 'hwm_wealthcaseid', 'count', cond('hwm_casestatus', 'ne', [OPT + 3, OPT + 4])) },
    { key: 'sla', entity: 'hwm_wealthcase', name: 'Open cases by SLA escalation', desc: 'Open cases flagged by the SLA escalation flow', type: 'Pie', data: data('hwm_wealthcase', 'hwm_escalated', 'hwm_wealthcaseid', 'count', cond('hwm_casestatus', 'ne', [OPT + 3, OPT + 4])) },
    { key: 'msgs', entity: 'hwm_integrationmessage', name: 'Interface messages by status', desc: 'Integration messages by processing status', type: 'Doughnut', data: data('hwm_integrationmessage', 'hwm_messagestatus', 'hwm_integrationmessageid', 'count') }
  ];

  async function deploy(api, opts) {
    const log = (opts && opts.log) || console.log;
    const appId = opts && opts.appId;
    const ids = {};
    for (const c of CHARTS) {
      const q = await api('GET', "savedqueryvisualizations?$select=savedqueryvisualizationid&$filter=name eq '" + c.name + "' and primaryentitytypecode eq '" + c.entity + "'");
      const body = { name: c.name, description: c.desc, primaryentitytypecode: c.entity, datadescription: c.data, presentationdescription: pres(c.type), isdefault: false };
      if (q.value.length) { ids[c.key] = q.value[0].savedqueryvisualizationid; await api('PATCH', 'savedqueryvisualizations(' + ids[c.key] + ')', body); log('~ chart ' + c.name); }
      else { await api('POST', 'savedqueryvisualizations', body, Object.assign({ Prefer: 'return=minimal' }, SOL)); ids[c.key] = (await api('GET', "savedqueryvisualizations?$select=savedqueryvisualizationid&$filter=name eq '" + c.name + "' and primaryentitytypecode eq '" + c.entity + "'")).value[0].savedqueryvisualizationid; log('+ chart ' + c.name); }
    }
    // a view for each chart's entity (the dashboard chart control needs one)
    const view = {};
    for (const e of [...new Set(CHARTS.map(c => c.entity))]) {
      view[e] = (await api('GET', "savedqueries?$select=savedqueryid,name&$filter=returnedtypecode eq '" + e + "' and querytype eq 0 and startswith(name,'Active')")).value[0].savedqueryid;
    }
    let n = 0;
    const g = () => '{' + ('00000000' + (++n).toString(16)).slice(-8) + '-d45b-4a5e-9c1e-' + ('000000000000' + (Date.now() % 1e12).toString(16)).slice(-12) + '}';
    const lab = t => '<labels><label description="' + t + '" languagecode="1033" /></labels>';
    const cell = c => '<cell id="' + g() + '" showlabel="true" rowspan="12" colspan="1" auto="false">' + lab(c.name) + '<control id="chart_' + c.key + '" classid="{E7A81278-8635-4d9e-8D4D-59480B391C5B}"><parameters><TargetEntityType>' + c.entity + '</TargetEntityType><ViewId>{' + view[c.entity] + '}</ViewId><IsUserView>false</IsUserView><RelationshipName /><AutoExpand>Fixed</AutoExpand><EnableQuickFind>false</EnableQuickFind><EnableViewPicker>false</EnableViewPicker><EnableJumpBar>false</EnableJumpBar><ChartGridMode>Chart</ChartGridMode><VisualizationId>{' + ids[c.key] + '}</VisualizationId><IsUserChart>false</IsUserChart><EnableChartPicker>false</EnableChartPicker><RecordsPerPage>10</RecordsPerPage></parameters></control></cell>';
    const section = (name, charts) => '<section name="' + name + '" showlabel="false" showbar="false" columns="111" id="' + g() + '" IsUserDefined="0">' + lab(name) + '<rows><row>' + charts.map(cell).join('') + '</row>' + '<row />'.repeat(11) + '</rows></section>';
    const formxml = '<form><tabs><tab name="overview" verticallayout="true" id="' + g() + '" IsUserDefined="1">' + lab('Wealth Overview') + '<columns><column width="100%"><sections>' + section('row1', CHARTS.slice(0, 3)) + section('row2', CHARTS.slice(3)) + '</sections></column></columns></tab></tabs></form>';
    let dash = (await api('GET', "systemforms?$select=formid&$filter=type eq 0 and name eq 'Wealth Overview'")).value[0];
    if (dash) { await api('PATCH', 'systemforms(' + dash.formid + ')', { formxml }); log('~ dashboard Wealth Overview'); }
    else {
      await api('POST', 'systemforms', { name: 'Wealth Overview', description: 'Halden Wealth CRM – AUM, clients, onboarding pipeline, cases, SLA and interfaces', type: 0, objecttypecode: 'none', formxml, isdefault: false }, Object.assign({ Prefer: 'return=minimal' }, SOL));
      dash = (await api('GET', "systemforms?$select=formid&$filter=type eq 0 and name eq 'Wealth Overview'")).value[0]; log('+ dashboard Wealth Overview');
    }
    if (appId) {
      await api('POST', 'AddAppComponents', { AppId: appId, Components: [{ '@odata.type': 'Microsoft.Dynamics.CRM.systemform', formid: dash.formid }] });
      const sm = (await api('GET', "sitemaps?$select=sitemapid,sitemapxml&$filter=sitemapnameunique eq 'hwm_HaldenWealthCRM'")).value[0];
      if (sm && sm.sitemapxml.indexOf('hwm_sa_dashboard') < 0) {
        const sub = '<Group Id="hwm_grp_overview" IsProfile="false"><Titles><Title LCID="1033" Title="Overview" /></Titles><SubArea Id="hwm_sa_dashboard" Url="/main.aspx?pagetype=dashboard&amp;id=%7b' + dash.formid + '%7d&amp;type=system&amp;_canOverride=true"><Titles><Title LCID="1033" Title="Wealth Overview" /></Titles></SubArea></Group>';
        const xml = sm.sitemapxml.replace(/(<Area Id="hwm_area_wealth"[^>]*>\s*<Titles>.*?<\/Titles>)/, '$1' + sub);
        await api('PATCH', 'sitemaps(' + sm.sitemapid + ')', { sitemapxml: xml });
        log('+ site map: Overview › Wealth Overview');
      }
      await api('POST', 'PublishXml', { ParameterXml: '<importexportxml><dashboards><dashboard>' + dash.formid + '</dashboard></dashboards>' + (sm ? '<sitemaps><sitemap>' + sm.sitemapid + '</sitemap></sitemaps>' : '') + '<appmodules><appmodule>' + appId + '</appmodule></appmodules></importexportxml>' });
      log('✔ published');
    }
    return { dashboardId: dash.formid, charts: ids };
  }

  const out = { deploy, CHARTS };
  if (typeof module === 'object' && module.exports) module.exports = out; else root.HWMReporting = out;
})(typeof self !== 'undefined' ? self : globalThis);
