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
| App | Site map: Overview (Wealth Overview dashboard), Clients, KYC screenings, Wealth accounts, Wealth cases, Interactions, Interface monitor |
| Business process flow | **Client Onboarding** (`hwm_clientonboarding`): Identify (first name, last name, DOB, NI number, email) → KYC & AML (KYC status) → Suitability (risk score, objective, horizon, capacity for loss) → Account Opening (adviser, segment) → Activate (client status). Built in the process designer, activated, and each sample client's instance set to their current stage (active clients finished). The client form script adds stage gates: *Next* is blocked until the stage's rules pass (e.g. KYC must be Cleared), and moving stage updates the Onboarding stage column |
| Cloud flows (Power Automate) | Defined as code in `dataverse/flows.js`, bound to connection reference `hwm_DataverseConnection`: **HWM – KYC screening outcome** (screening added/modified → outcome + client KYC status; EDD/sanctions → High-priority compliance case; logs SCREENING_RESULT), **HWM – Client sync to CustodyHub** (active client address/status change → PARTY_ACCOUNT_UPSERT integration message with payload, mandatory-field check), **HWM – Case SLA escalation** (hourly → open cases past SLA flagged escalated, priority High) |
| Charts & dashboard | `dataverse/reporting.js`: 6 system charts (AUM by product, clients by risk profile, onboarding pipeline funnel, open cases by category, SLA escalation, interface messages by status) on the **Wealth Overview** dashboard |
| Sample data | 12 clients, 12 KYC screenings, 18 accounts, 12 cases, 8 integration messages, 36 interactions |

## Verified in the environment (10 Dec 2026)
- Active Clients view lists 12 clients with custom columns.
- Client form: risk score 15 → risk profile *Cautious* automatically; NI number `GB123456A` → save blocked with "National Insurance number format is invalid".
- Accounts sub-grid on the client shows the client's wealth accounts.
- Wealth Case: setting status *Resolved* without notes → save blocked, "Resolution notes are required to resolve a case".
- Re-running the provisioning created no duplicates.

### Business process flow, flows and dashboard (verified 10 Dec 2026)
- Oliver Hartley (PEP, KYC *EDD Required*) sits at KYC & AML; clicking *Next Stage* is blocked: "KYC outcome must be Cleared before suitability".
- KYC flow: setting Nadia Petrova's screening to PEP + IDV Pass → within seconds outcome and client KYC status = EDD Required, case "Enhanced due diligence review" created (High), SCREENING_RESULT logged. Reverting re-ran the flow back to Manual Review; the test case was cancelled.
- CustodyHub flow: changing Marcus Bellamy's postcode logged PARTY_ACCOUNT_UPSERT with payload `{"partyId":"HPW-100128","familyName":"BELLAMY","birthDate":"19750702","taxId":"CE654321A","riskClass":4,…,"countryIso2":"GB"}` – 0 violations against the contract validator. Postcode restored afterwards. (First run failed on `empty()` applied to a number – found in run history, fixed.)
- SLA flow: first run escalated the 6 open cases past their SLA (complaint due January and resolved cases untouched).
- Dashboard figures match the data: Discretionary £6,824,971.05, SIPP £1,694,344.03 (closed SIPP excluded), Cash £262,500.00.

## Re-running
- **From GitHub Actions:** run *Dataverse – provision Halden Wealth CRM* (`dataverse-provision.yml`). Needs secrets `PP_APP_ID`, `PP_CLIENT_SECRET`, `PP_TENANT_ID` for an app registration added as an application user in the environment.
- **Locally:** `DATAVERSE_URL=… TENANT_ID=… CLIENT_ID=… CLIENT_SECRET=… node dataverse/run.js`

## Power BI report
| | |
|---|---|
| Report | **Halden Wealth Overview** – Power BI service, My workspace (artrosiji@ron412.onmicrosoft.com, Fabric trial) |
| Semantic model | **Halden Wealth CRM** – Dataverse connector, Import mode, 5 `hwm_` tables; relationships from Dataverse |
| Measures | 8, in `powerbi/measures-deployed.dax` (Total AUM, Average AUM per Client, ISA Allowance Used %, Active Clients, Clients In Onboarding, Open Cases, SLA Escalated Cases, Interface Failures) |
| Page | KPI card row (6 measures) · AUM by product (bar) · Open cases by category (bar) · AUM by risk profile (column, via Client relationship) · Onboarding pipeline (funnel) |
| Tested | DAX query: AUM 10,127,813 · 8 active · 4 onboarding · 8 open · 6 escalated · 2 failures · avg 1,265,976.63 · ISA 91% – all equal to source data |
| Refresh | Import model: set a scheduled refresh (semantic model › Settings › Refreshed) to pick up new CRM data |

## Still to do
- Friendlier field names in the Power BI model (e.g. `hwm_productname` → Product) and a £ format string on Total AUM.
- **App registration:** needed for the GitHub Actions workflows that re-provision (`dataverse-provision.yml`) and export/promote the solution (`power-platform-alm.yml`).
