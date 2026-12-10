-- Back-end figures the Power BI report must match (TC-1100, TC-1101)
-- name: AUM total
SELECT ROUND(SUM(hwm_value), 2) AS total_aum FROM hwm_account WHERE statuscode = 'Active';
-- name: AUM by product
SELECT hwm_product, ROUND(SUM(hwm_value), 2) AS aum FROM hwm_account WHERE statuscode = 'Active' GROUP BY hwm_product ORDER BY aum DESC;
-- name: Open cases
SELECT COUNT(*) AS open_cases FROM hwm_case WHERE statuscode IN ('New', 'In Progress', 'On Hold');
