/* Halden Wealth CRM – Wealth Case main form script (web resource hwm_/caseform.js)
 * OnLoad / priority / category change: calculates the SLA due date (High 8h, Normal 48h, Low 120h, Complaint 56 days)
 * OnSave: BR-13..BR-15 – resolution notes required to resolve; complaints need a root cause.
 */
var HWMCaseForm = (function () {
  'use strict';
  var OPT = 712400000;
  var PRIORITY = ['High', 'Normal', 'Low'];
  var STATUS = ['New', 'In Progress', 'On Hold', 'Resolved', 'Cancelled'];
  var CATEGORY = ['Account Servicing', 'Service Request', 'Complaint', 'KYC Review', 'Vulnerable Client'];
  function a(fc, n) { return fc.getAttribute(n); }
  function opt(fc, n, list) { var v = a(fc, n).getValue(); return v == null ? null : list[v - OPT]; }

  function setSla(ec) {
    var fc = ec.getFormContext();
    var created = a(fc, 'createdon') && a(fc, 'createdon').getValue() || new Date();
    var due = HWM.caseSlaDue({ createdOn: created, priority: opt(fc, 'hwm_priority', PRIORITY) || 'Normal', category: opt(fc, 'hwm_category', CATEGORY) });
    a(fc, 'hwm_sladue').setValue(due);
    a(fc, 'hwm_sladue').setSubmitMode('always');
  }
  function onLoad(ec) {
    var fc = ec.getFormContext();
    var c = fc.getControl('hwm_sladue'); if (c) c.setDisabled(true);
    if (!a(fc, 'hwm_sladue').getValue()) setSla(ec);
    ['hwm_casestatus', 'hwm_resolution', 'hwm_rootcause'].forEach(function (n) { a(fc, n).addOnChange(function () { fc.ui.clearFormNotification('hwm_case'); }); });
  }
  function onSave(ec) {
    var fc = ec.getFormContext();
    fc.ui.clearFormNotification('hwm_case');
    var status = opt(fc, 'hwm_casestatus', STATUS);
    if (status !== 'Resolved') return;
    var r = HWM.canTransition({ status: 'In Progress', category: opt(fc, 'hwm_category', CATEGORY), resolution: a(fc, 'hwm_resolution').getValue(), rootCause: a(fc, 'hwm_rootcause').getValue() }, 'Resolved');
    if (!r.ok) { fc.ui.setFormNotification(r.message, 'ERROR', 'hwm_case'); ec.getEventArgs().preventDefault(); }
  }
  return { onLoad: onLoad, onChange: setSla, onSave: onSave };
})();
