/* Halden Wealth CRM – Client main form script (web resource hwm_/clientform.js)
 * Depends on hwm_/rules.js (the same rules engine the CI pipeline tests).
 * Events (wired in the form XML):
 *   OnLoad            HWMClientForm.onLoad
 *   OnSave            HWMClientForm.onSave          – BR-01..BR-05 field validation, blocks save
 *   hwm_riskscore     HWMClientForm.onRiskScore     – BR-06 sets risk profile
 */
var HWMClientForm = (function () {
  'use strict';
  var OPT = 712400000;
  var FIELDS = {
    firstName: 'hwm_firstname', lastName: 'hwm_lastname', dateOfBirth: 'hwm_dateofbirth', email: 'hwm_email',
    mobile: 'hwm_mobile', niNumber: 'hwm_ninumber', addressLine1: 'hwm_addressline1', city: 'hwm_city',
    postcode: 'hwm_postcode', country: 'hwm_country'
  };
  function attr(fc, n) { return fc.getAttribute(n); }
  function val(fc, n) { var a = attr(fc, n); return a ? a.getValue() : null; }
  function ymd(d) { return d ? d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) : ''; }

  function onLoad(ec) {
    var fc = ec.getFormContext();
    if (!val(fc, 'hwm_country')) attr(fc, 'hwm_country').setValue('United Kingdom');
    // clear a field's validation message as soon as the user edits it
    Object.keys(FIELDS).forEach(function (k) {
      var a = attr(fc, FIELDS[k]);
      if (a) a.addOnChange(function () { var c = fc.getControl(FIELDS[k]); if (c) c.clearNotification('hwm_' + k); fc.ui.clearFormNotification('hwm_validation'); });
    });
    var lock = ['hwm_riskprofile', 'hwm_clientref'];
    lock.forEach(function (n) { var c = fc.getControl(n); if (c) c.setDisabled(true); });
  }

  function onRiskScore(ec) {
    var fc = ec.getFormContext();
    var s = val(fc, 'hwm_riskscore');
    var rp = HWM.riskProfileFromScore(s);
    attr(fc, 'hwm_riskprofile').setValue(rp ? OPT + rp.code - 1 : null);
    attr(fc, 'hwm_riskprofile').setSubmitMode('always');
  }

  function onSave(ec) {
    var fc = ec.getFormContext();
    var rec = {};
    Object.keys(FIELDS).forEach(function (k) { rec[k] = val(fc, FIELDS[k]); });
    rec.dateOfBirth = ymd(rec.dateOfBirth);
    if (rec.niNumber) { rec.niNumber = String(rec.niNumber).replace(/\s/g, '').toUpperCase(); attr(fc, 'hwm_ninumber').setValue(rec.niNumber); }
    if (rec.postcode && HWM.RX.postcode.test(rec.postcode)) { rec.postcode = HWM.normalisePostcode(rec.postcode); attr(fc, 'hwm_postcode').setValue(rec.postcode); }
    rec.country = rec.country || 'United Kingdom';
    var r = HWM.validateClient(rec);
    Object.keys(FIELDS).forEach(function (k) { var c = fc.getControl(FIELDS[k]); if (c) c.clearNotification('hwm_' + k); });
    fc.ui.clearFormNotification('hwm_validation');
    if (!r.valid) {
      Object.keys(r.errors).forEach(function (k) { var c = fc.getControl(FIELDS[k]); if (c) c.setNotification(r.errors[k], 'hwm_' + k); });
      fc.ui.setFormNotification('Fix ' + Object.keys(r.errors).length + ' field error(s) before saving.', 'ERROR', 'hwm_validation');
      ec.getEventArgs().preventDefault();
    }
  }
  return { onLoad: onLoad, onRiskScore: onRiskScore, onSave: onSave };
})();
