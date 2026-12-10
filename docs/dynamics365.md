# Halden Wealth CRM in Dynamics 365

The CRM is built as a real Dynamics 365 / Dataverse solution in the **NorthstarDev** environment.

| | |
|---|---|
| App | **Halden Wealth CRM** (model-driven app) |
| Open | https://orgf2905a5a.crm17.dynamics.com/main.aspx?appid=8eb0ca04-8cf4-f111-a5eb-e4fade0d7484 |
| Solution | `HaldenWealthCRM` 1.4.0.0 (unmanaged), publisher **Halden Wealth**, prefix `hwm` |
| Built by | `dataverse/provision.js` through the Dataverse Web API v9.2 – idempotent, safe to re-run |

## What's in the solution

| Component | Details |
|-----------|---------|
| Tables | `hwm_client` (Client), `hwm_wealthaccount`, `hwm_wealthcase`, `hwm_kycscreening`, `hwm_integrationmessage`, `hwm_clientinteraction` – 50+ columns, auditing on |
| Relationships | Each child table → Client (N:1). Accounts, cases, KYC and interactions restrict delete; integration messages remove link |
| Autonumbers | Client ref `HPW-{SEQNUM:6}`, case ref `CAS-{SEQNUM:5}` |
| Forms | Client form with Summary / Accounts / Cases & KYC / Interactions tabs, header fields and 5 sub-grids; forms for every other table |
| Views | Active views, lookup and Quick Find layouts with wealth-specific columns |
| Web resources | `hwm_/rules.js` (the same rules engine the CI tests), `hwm_/clientform.js`, `hwm_/caseform.js` |
| Form logic | Client OnSave validation BR-01–BR-05 (blocks save, field + form notifications), risk score → risk profile BR-06, read-only derived fields; Case SLA due date (High 8h, Normal 48h, Low 120h, Complaint 56 days) and resolve rules BR-14/15 |
| App | Site map: Clients, KYC screenings, Wealth accounts, Wealth cases, Interactions, Interface monitor |
| Sample data | 12 clients, 12 KYC screenings, 18 accounts, 12 cases, 8 integration messages, 36 interactions |

## Verified in the environment (10 Dec 2026)
- Active Clients view lists 12 clients with custom columns.
- Client form: risk score 15 → risk profile *Cautious* automatically; NI number `GB123456A` → save blocked with "National Insurance number format is invalid".
- Accounts sub-grid on the client shows the client's wealth accounts.
- Wealth Case: setting status *Resolved* without notes → save blocked, "Resolution notes are required to resolve a case".
- Re-running the provisioning created no duplicates.

## Re-running
- **From GitHub Actions:** run *Dataverse – provision Halden Wealth CRM* (`dataverse-provision.yml`). Needs secrets `PP_APP_ID`, `PP_CLIENT_SECRET`, `PP_TENANT_ID` for an app registration added as an application user in the environment.
- **Locally:** `DATAVERSE_URL=… TENANT_ID=… CLIENT_ID=… CLIENT_SECRET=… node dataverse/run.js`

## Not yet built in Dataverse
The Client Onboarding business process flow, Power Automate flows (`solution/flows/`), SLA records and the Power BI report are specified in the repo but still need to be created. Gating rules are enforced by the form scripts in the meantime. Once an app registration exists, the `power-platform-alm.yml` workflow can export this solution into `solution/src` and promote it SIT → UAT → PROD.
