# CI/CD

```mermaid
flowchart LR
  PR["Push / pull request"] --> CI
  subgraph CI["ci.yml – regression pack"]
    L["Lint & solution checks"] 
    U["Rules + 31 automated cases<br/>+ SIT contracts"]
    S["SQL reconciliation<br/>& integrity"]
    E["Playwright journeys<br/>desktop + mobile"]
    U --> E
  end
  M["Merge to main"] --> D
  subgraph D["deploy.yml"]
    R["Regression pack<br/>(calls ci.yml)"] --> B["Build dist/<br/>+ version.json"] --> P["Deploy GitHub Pages"] --> SM["Smoke tests on live URL"]
  end
  subgraph ALM["power-platform-alm.yml (manual)"]
    X["Export from DEV<br/>unpack → PR"]
    RP["Regression pack"] --> PK["Pack managed<br/>+ solution checker"] --> SIT["Import SIT"] --> UAT["Import UAT<br/>approval"] --> PROD["Import PROD<br/>approval"]
  end
```

## Workflows

| Workflow | Trigger | What it does |
|----------|---------|--------------|
| `ci.yml` | Push to any branch except `main`, PRs to `main`, called by others | JSON/JS checks, seed and ADO CSV drift checks, unit + regression + contract tests (JUnit artifacts), SQL suite, Playwright (HTML report artifact), summary table |
| `deploy.yml` | Push to `main`, manual | Calls `ci.yml`; builds `dist/`; deploys to the `github-pages` environment; waits until `version.json` shows the new commit; runs smoke journeys on the live site |
| `power-platform-alm.yml` | Manual (`export` or `release`, target `sit`/`uat`/`production`) | Uses `microsoft/powerplatform-actions` to export/unpack from DEV, or pack managed, run solution checker and import to SIT → UAT → PROD. Skips with a summary note until credentials are set |

## Connecting a real Power Platform tenant

1. Create an app registration in Entra ID and add it as an **application user** with System Customizer (DEV) and System Administrator (SIT/UAT/PROD) in each environment.
2. Repository secrets: `PP_APP_ID`, `PP_CLIENT_SECRET`, `PP_TENANT_ID`.
3. Repository variables: `PP_URL_DEV`, `PP_URL_SIT`, `PP_URL_UAT`, `PP_URL_PROD` (e.g. `https://halden-sit.crm11.dynamics.com`).
4. Settings › Environments: add required reviewers to `uat` and `production`.
5. Run **Power Platform ALM** with `action: export` to bring the real solution into `solution/src`, review the PR, then `action: release`.

## Branch protection (recommended)
Require the `Test summary` check from `ci.yml` on `main`, and require pull requests with one review.

## Optional: publish results to Azure DevOps
The JUnit files uploaded by CI (`junit-node`, `playwright-report`) can be published to Azure DevOps Test Plans with
`az devops invoke` or the `PublishTestResults` task in an Azure Pipeline that consumes the GitHub artifact.
