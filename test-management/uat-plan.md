# UAT plan – business scenarios

Run by advisers, client services and compliance in the UAT environment, supported by QA (reproducing issues, logging defects, retesting).

| # | Scenario | Persona | Steps | Expected result |
|---|----------|---------|-------|-----------------|
| UAT-01 | Onboard a new UK client end to end | Wealth Adviser | Create client → KYC → suitability → request ISA + GIA → activate | Client Active, accounts open, CustodyHub message Success |
| UAT-02 | PEP client needs Compliance approval | Adviser + Compliance | Onboard client flagged PEP; Compliance approves EDD | Blocked at KYC until EDD approved; compliance case created |
| UAT-03 | Client moves house | Client Services | Update address on active client | Audit history shows change; custody updated same day |
| UAT-04 | ISA top-up near the allowance | Client Services | Add contributions up to and over £20,000 | Over-allowance rejected with remaining amount shown |
| UAT-05 | Handle a complaint | Client Services | Log complaint, investigate, resolve with root cause | 8-week deadline shown; cannot resolve without root cause |
| UAT-06 | Vulnerable client with power of attorney | Adviser | Flag vulnerable, open case | Vulnerability visible only to permitted roles |
| UAT-07 | Month-end MI | Wealth Manager | Open Wealth Overview report | AUM and case figures agree with the finance extract |
| UAT-08 | Reconciliation break investigation | Operations | Run reconciliation, investigate each break | Every break explained and owner assigned |

Sign-off: Head of Client Services, Head of Compliance, Product Owner.
