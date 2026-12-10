# Halden Private Wealth – Wealth Management CRM (Dynamics 365 CE)

[![CI – regression pack](https://github.com/uaxr22/halden-wealth-crm-d365/actions/workflows/ci.yml/badge.svg)](https://github.com/uaxr22/halden-wealth-crm-d365/actions/workflows/ci.yml)
[![CD – deploy to GitHub Pages](https://github.com/uaxr22/halden-wealth-crm-d365/actions/workflows/deploy.yml/badge.svg)](https://github.com/uaxr22/halden-wealth-crm-d365/actions/workflows/deploy.yml)

**Live demo (web prototype):** https://uaxr22.github.io/halden-wealth-crm-d365/

**Dynamics 365 app:** *Halden Wealth CRM* model-driven app in the NorthstarDev environment – built by `dataverse/provision.js`. See [`docs/dynamics365.md`](docs/dynamics365.md).

A CRM-based wealth management platform for **Halden Private Wealth**, a fictitious UK wealth manager,
designed on Microsoft Dynamics 365 Customer Engagement, Dataverse, Power Automate and Power BI –
together with the full QA estate used to test it: SIT, functional, regression, integration, data and UAT
testing, Azure DevOps test cases and defects, SQL reconciliation, and a GitHub Actions CI/CD pipeline.

> All people, accounts and identifiers are invented. The web app is a working, browser-based prototype
> of the model-driven app; the Dataverse solution is described in `solution/` and deployed by the
> Power Platform ALM workflow once a tenant is connected.

## What's in the app

| Area | What you can do | Rules exercised |
|------|-----------------|-----------------|
| **Dashboard** | Power BI-style Wealth Overview: AUM, clients, cases, recon breaks | `powerbi/measures.dax` |
| **Clients** | Views, search, sort; main form with tabs, field validation, audit history | BR-01–BR-07, duplicate detection |
| **Onboarding** | Business process flow Identify → KYC & AML → Suitability → Account Opening → Activate, with stage gates | BPF-01, KYC-01 |
| **Wealth accounts** | ISA, SIPP, GIA, discretionary, cash; request accounts, add contributions | BR-08–BR-12 |
| **Cases** | SLA timers, status transitions, complaints with root cause | BR-13–BR-15, SLA-01/02 |
| **Interface monitor** | CustodyHub, VerifyID, DocuVault, Finance GL messages; payload viewer; retry | INT-01, contract v2.3 |
| **SQL reconciliation** | CRM vs custody valuation recon and data-integrity rules | `sql/03`, `sql/04` |
| **Test plans** | Azure DevOps-style plan: 32 cases, run the regression pack in the browser, RTM | `app/data/qa.js` |
| **Defects** | Board with the New → Active → Resolved → Closed lifecycle; closing requires a passing retest | – |

## Architecture

```mermaid
flowchart LR
  subgraph D365["Dynamics 365 CE / Dataverse"]
    MDA["Model-driven app<br/>Wealth CRM"] --- DV[("Dataverse<br/>contact, hwm_wealthaccount,<br/>hwm_kycscreening, incident,<br/>hwm_integrationmessage")]
    BR["Business rules<br/>+ plug-ins"] --- DV
    BPF["BPF: Client Onboarding"] --- DV
  end
  PA["Power Automate flows"] --- DV
  PA -- PARTY_ACCOUNT_UPSERT --> SB{{"Azure Service Bus"}} --> CH["CustodyHub<br/>(custodian)"]
  VID["VerifyID KYC"] -- SCREENING_RESULT webhook --> PA
  CH -- daily valuation file --> ADF["Data Factory"] --> STG[("stg_custody_valuation")]
  DV -- TDS / Synapse Link --> SQL[("Reporting SQL")] --> PBI["Power BI<br/>Wealth Overview"]
  STG --> SQL
  PA --> DOC["DocuVault"]
  PA --> GL["Finance GL"]
```

## Repository map

| Folder | Contents |
|--------|----------|
| `app/` | The CRM web app (no build step). `assets/rules.js` is the business-rules engine shared with the tests |
| `solution/` | Dataverse schema, business rules catalogue, BPF, Power Automate flow definitions |
| `integration/` | Interface catalogue, field mapping, JSON Schema contracts, sample messages and files |
| `sql/` | Reporting schema, seed, reconciliation, data-integrity and report-check queries |
| `powerbi/` | DAX measures and report specification |
| `test-management/` | Test strategy, UAT plan, regression pack, traceability matrix, defect log, **Azure DevOps import CSV** |
| `tests/` | `unit` (rules + 31 automated cases), `integration` (contracts), `sql` (Python), `e2e` (Playwright) |
| `dataverse/` | Provisioning script that builds the real Dynamics 365 solution, plus form-script web resources |
| `.github/workflows/` | CI, CD to GitHub Pages, Power Platform ALM, Dataverse provisioning |

## How the testing maps to the work

| Testing activity | Where it lives |
|------------------|----------------|
| SIT, functional, regression, integration, UAT | `test-management/test-strategy.md`, `tests/`, `uat-plan.md` |
| End-to-end journeys: onboarding, profile, servicing, cases, interactions | `tests/e2e/crm.spec.js`, TC-1001 – TC-1111 |
| Data accuracy, business rules, workflows, field validations | `solution/business-rules.md`, `tests/unit/` |
| Upstream/downstream interface testing | `integration/`, `tests/integration/contracts.test.js` |
| Test cases and regression packs in Azure DevOps | `test-management/ado-test-cases.csv` (Test Plans import format) |
| SQL data validation, reconciliation, integrity | `sql/`, `tests/sql/test_sql_suite.py` |
| Reports, dashboards, Power BI | `powerbi/`, `sql/05_reporting_checks.sql`, TC-1100/1101 |
| Defect lifecycle | `test-management/defect-log.md`, in-app Defects board |

## Run it locally

```bash
npm ci
npm run serve            # http://localhost:4173
npm test                 # unit + regression pack + contracts + SQL
npx playwright install chromium && npm run test:e2e
```

## CI/CD

See [`docs/cicd.md`](docs/cicd.md). In short: every push and pull request runs the regression pack
(lint and solution checks → unit and SIT contract tests → SQL validation → Playwright). Merging to `main`
runs the pack again, builds the site, deploys it to GitHub Pages and runs smoke tests against the live URL.
The Power Platform ALM workflow exports, packs and promotes the Dynamics 365 solution through
SIT → UAT → PROD with approval gates.
