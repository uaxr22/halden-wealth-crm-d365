# Defect log (Azure DevOps export)

| ID | Title | Sev | State | Env | Found by | Assigned | Root cause |
|---|---|---|---|---|---|---|---|
| BUG-4521 | ISA allowance check uses calendar year instead of tax year | 1 | Closed | SIT | TC-1051 | Dev – Kamal | Business rule used YEAR(createdon) |
| BUG-4527 | CustodyHub rejects lower-case postcodes (HTTP 422) | 2 | Resolved | SIT | TC-1081 | Dev – Ines | Mapping did not normalise postcode |
| BUG-4530 | Complaint SLA timer pauses when case put On Hold | 1 | Active | SIT | TC-1070 | Dev – Kamal | SLA KPI pause condition includes complaints |
| BUG-4533 | Dashboard AUM includes Closed accounts | 2 | Active | UAT | TC-1100 | BI – Hannah | DAX measure missing status filter |
| BUG-4536 | Product code missing for ISA in outbound payload | 2 | New | SIT | TC-1082 | Unassigned | – |
| BUG-4538 | Timeline shows interactions oldest first on mobile | 3 | New | UAT | TC-1110 | Unassigned | – |
| BUG-4540 | NI number accepts lower-case without normalising | 3 | Resolved | SIT | TC-1003 | Dev – Ines | Missing toUpperCase in plug-in |
| BUG-4545 | Blank attitude-to-risk score treated as 0 (shows Cautious, passes Suitability gate) | 1 | Resolved | SIT | TC-1020 | Dev – Kamal | Number(null) = 0 in risk banding rule |
| BUG-4542 | DocuVault archive times out on files over 10 MB | 2 | Active | SIT | TC-1082 | Integration – Olu | Gateway timeout 30s |
