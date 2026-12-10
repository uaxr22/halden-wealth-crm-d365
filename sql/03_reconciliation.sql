-- CRM (Dataverse) vs CustodyHub valuation reconciliation – TC-1090 / TC-1091
-- Pending accounts are excluded: they are not opened at the custodian until activation.
-- FULL OUTER JOIN: SQL Server, Azure SQL, SQLite >= 3.39
SELECT COALESCE(a.hwm_accountnumber, s.account_id) AS account,
       a.hwm_value    AS crm_value,
       s.market_value AS custody_value,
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
ORDER BY recon_result, account;
