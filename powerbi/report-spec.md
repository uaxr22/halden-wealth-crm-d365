# Power BI report: Wealth Overview

Embedded on the CRM dashboard (Power BI system dashboard component) and published to the
"Halden Wealth – Reporting" workspace. Row-level security: advisers see their own book
(`contact[hwm_adviserid] = USERPRINCIPALNAME()`), managers see their team, Compliance sees all.

| Visual | Measure / field | Validated by |
|--------|-----------------|--------------|
| KPI card – Assets under management | `[Total AUM]` | TC-1100, SQL "AUM total" |
| KPI card – Active clients, Onboarding | `[Active Clients]`, `[Clients In Onboarding]` | SQL row counts |
| KPI card – Open cases / SLA breached | `[Open Cases]`, `[SLA Breached Cases]` | TC-1101, SQL "Open cases" |
| KPI card – Reconciliation breaks | `[Recon Breaks]` | TC-1090 |
| Bar – AUM by product | `[Total AUM]` by `hwm_product` | SQL "AUM by product" |
| Bar – AUM by risk profile, by adviser | `[Total AUM]` by `hwm_riskprofile`, adviser | Manual UAT |
| Bar – Open cases by category | `[Open Cases]` by `hwm_category` | Manual UAT |
| Funnel – Onboarding pipeline | `[Clients In Onboarding]` by BPF stage | Manual UAT |

Report testing approach: compare every card to the SQL check, test RLS with "View as role"
for one adviser of each team, check filters and drill-through, and confirm refresh timestamps.
