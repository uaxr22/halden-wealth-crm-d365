# Regression pack

Runs on every push and pull request (`ci.yml`) and before each deployment. Also runnable in the app (Test plans › Run regression pack).

| Layer | Suite | Count | Command |
|-------|-------|-------|---------|
| Business rules | `tests/unit/rules.test.js` | 11 | `npm run test:unit` |
| Automated test cases | `tests/unit/regression-pack.test.js` | 31 + 2 coverage checks | `npm run test:unit` |
| Interface contracts (SIT) | `tests/integration/contracts.test.js` | 6 | `npm run test:integration` |
| SQL data validation | `tests/sql/test_sql_suite.py` | 6 | `npm run test:sql` |
| UI journeys | `tests/e2e/crm.spec.js` | 11 desktop + 2 mobile | `npm run test:e2e` |
| Post-deploy smoke | same journeys against the live site | 3 | `deploy.yml` smoke job |

Regression cases added for fixed defects: BUG-4527 (postcode normalisation), BUG-4545 (blank risk score), BUG-4521 (tax-year boundary, TC-1051).
