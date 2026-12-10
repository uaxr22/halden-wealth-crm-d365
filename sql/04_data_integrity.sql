-- Data integrity rules. Each query returns the violating rows; an empty result = pass.
-- name: DI-01 duplicate NI numbers
SELECT hwm_ninumber, COUNT(*) AS n FROM hwm_client GROUP BY hwm_ninumber HAVING COUNT(*) > 1;
-- name: DI-02 active account on a non-active client
SELECT a.hwm_accountnumber FROM hwm_account a JOIN hwm_client c ON c.hwm_clientid = a.hwm_clientid
WHERE a.statuscode = 'Active' AND c.statuscode <> 'Active';
-- name: DI-03 ISA subscription above the 20,000 allowance
SELECT hwm_accountnumber, hwm_subscribedytd FROM hwm_account
WHERE hwm_product = 'Stocks & Shares ISA' AND hwm_subscribedytd > 20000;
-- name: DI-04 client without an adviser
SELECT hwm_clientref FROM hwm_client WHERE hwm_adviserid IS NULL OR hwm_adviserid = '';
-- name: DI-05 active client whose KYC is not cleared
SELECT hwm_clientref, hwm_kycstatus FROM hwm_client
WHERE statuscode = 'Active' AND hwm_kycstatus NOT LIKE 'Cleared%';
-- name: DI-06 account number does not match its product code
SELECT hwm_accountnumber, hwm_product FROM hwm_account
WHERE (hwm_product = 'Stocks & Shares ISA'        AND hwm_accountnumber NOT LIKE 'ISA-%')
   OR (hwm_product = 'SIPP'                       AND hwm_accountnumber NOT LIKE 'SIPP-%')
   OR (hwm_product = 'General Investment Account' AND hwm_accountnumber NOT LIKE 'GIA-%')
   OR (hwm_product = 'Discretionary Portfolio'    AND hwm_accountnumber NOT LIKE 'DPM-%')
   OR (hwm_product = 'Cash Account'               AND hwm_accountnumber NOT LIKE 'CASH-%');
-- name: DI-07 resolved complaint without root cause (FCA DISP record keeping)
SELECT hwm_caseid FROM hwm_case
WHERE hwm_category = 'Complaint' AND statuscode = 'Resolved' AND (hwm_rootcause IS NULL OR hwm_rootcause = '');
-- name: DI-08 risk profile does not match risk score band
SELECT hwm_clientref, hwm_riskscore, hwm_riskprofile FROM hwm_client
WHERE hwm_riskscore IS NOT NULL AND hwm_riskprofile <>
  CASE WHEN hwm_riskscore <= 20 THEN 1 WHEN hwm_riskscore <= 40 THEN 2
       WHEN hwm_riskscore <= 60 THEN 3 WHEN hwm_riskscore <= 80 THEN 4 ELSE 5 END;
