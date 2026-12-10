# Test strategy – Wealth CRM Release 2026.12

**System under test:** Halden Private Wealth Wealth CRM – Dynamics 365 Customer Engagement (model-driven Power App) on Dataverse, with Power Automate flows, Azure Service Bus integrations and a Power BI report. Halden is a fictitious firm.

## Scope

| In scope | Out of scope |
|----------|--------------|
| Client onboarding (BPF), profile management, KYC/AML, suitability | CustodyHub internal processing |
| Wealth account opening and servicing (ISA, SIPP, GIA, DPM, cash) | Trading and order management |
| Case management, SLAs, complaints (FCA DISP) | Client portal (separate release) |
| Interfaces: CustodyHub, VerifyID, DocuVault, Finance GL | Performance and penetration testing (separate teams) |
| Reports and dashboards (Power BI) | |

## Test levels

| Level | Who | Where | How | Exit criteria |
|-------|-----|-------|-----|---------------|
| Unit / rules | Dev + QA | CI on every push | `tests/unit` (node:test) | 100% pass |
| Functional | QA | SIT environment | Azure DevOps manual test cases, Playwright `tests/e2e` | All P1/P2 executed, no open Sev 1 |
| System integration (SIT) | QA + integration team | SIT | Contract tests (`tests/integration`), message log checks, stubbed CustodyHub | All interfaces pass contract tests; failures retry and log |
| Data validation | QA | SIT / UAT | SQL suite (`tests/sql`, `sql/`) against the Dataverse TDS endpoint | Reconciliation explains every break; integrity rules return 0 rows |
| Regression | QA | CI + each release | Regression pack: 31 automated cases + Playwright journeys | 100% pass before deploy |
| Report testing | QA + BI | UAT | Card-by-card comparison to `sql/05_reporting_checks.sql`, RLS "View as role" | Figures match to the penny |
| UAT | Business users, supported by QA | UAT | Scripted business scenarios (`uat-plan.md`) | Business sign-off, no open Sev 1/2 |

## Environments and data
DEV → SIT → UAT → PROD, promoted as managed solutions by the `power-platform-alm` workflow. Test data is synthetic (`scripts/generate-seed.js`): no production client data in lower environments.

## Defect management
Bugs are logged in Azure DevOps with repro steps, linked to the failing test case and user story. Severity: 1 Critical (blocks a journey or regulatory rule), 2 High, 3 Medium, 4 Low. Daily triage with the BA, Product Owner and dev lead. Lifecycle: New → Active → Resolved → (retest) Closed, or back to Active if the retest fails. The in-app board enforces this: a bug linked to an automated case cannot close unless that case passes.

## Entry / exit
- Entry to SIT: build deployed by pipeline, smoke tests green, interface stubs available.
- Exit from SIT: P1/P2 cases executed, pass rate ≥ 95%, no open Sev 1, Sev 2s agreed with the PO.
- Exit from UAT: business sign-off recorded on the release work item.
