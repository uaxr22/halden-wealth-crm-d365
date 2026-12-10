# Business rules, validations and automations

Every rule is implemented once in Dataverse (business rule, plug-in, flow or SLA) and mirrored in
`app/assets/rules.js`, so the same behaviour is tested in CI. The last column is the covering test case.

| ID | Table | Rule | Implemented as | Test |
|----|-------|------|----------------|------|
| BR-01 | Client | First name, last name, DOB, email, NI number, address line 1, city required | Column requirement + form | TC-1001 |
| BR-02 | Client | Client must be 18 or over on the day of creation | Plug-in `ValidateClient` (pre-operation) | TC-1002 |
| BR-03 | Client | NI number matches HMRC format; stored upper-case without spaces | Plug-in `ValidateClient` | TC-1003 |
| BR-04 | Client | Email format; mobile must be UK (07… / +447…) | Plug-in `ValidateClient` | TC-1005 |
| BR-05 | Client | Postcode required and valid when country = United Kingdom; normalised to `SW3 4HN` | Business rule + plug-in | TC-1004 |
| BR-06 | Client | Risk profile derived from score bands 0–20 / 21–40 / 41–60 / 61–80 / 81–100 | Business rule | TC-1020 |
| BR-07 | Client | Client reference HPW-nnnnnn | Autonumber column | TC-1006 |
| DDR-01 | Client | Duplicate NI number blocked | Duplicate detection rule | SQL DI-01 |
| BR-08 | Wealth Account | Discretionary Portfolio needs risk profile Balanced (3) or higher | Plug-in `CheckEligibility` | TC-1030 |
| BR-09 | Wealth Account | Discretionary Portfolio minimum £250,000 | Plug-in `CheckEligibility` | TC-1031 |
| BR-10 | Wealth Account | ISA for UK residents only | Plug-in `CheckEligibility` | TC-1032 |
| BR-11 | Wealth Account | No SIPP contributions at age 75+ | Plug-in `CheckEligibility` | TC-1052 |
| BR-12 | Wealth Account | ISA £20,000 / SIPP £60,000 annual allowance per UK tax year (6 April) | Plug-in `ValidateContribution` | TC-1050, TC-1051 |
| BR-13 | Case | Status transitions New→In Progress→On Hold/Resolved; Cancelled is final | Plug-in `CaseStateGuard` | TC-1062 |
| BR-14 | Case | Resolution notes required to resolve | Business rule | TC-1061 |
| BR-15 | Case | Complaint needs root cause; final response within 56 days, timer never paused | SLA-02 + business rule | TC-1070 |
| KYC-01 | KYC Screening | Fail → Rejected; sanctions → Referred; PEP / high-risk country → EDD Required until approved; Refer → Manual Review | Flow `KYC – Screening result received` | TC-1010–1012 |
| BPF-01 | Client | Each onboarding stage gated (see `bpf-client-onboarding.md`) | Business process flow + stage-gating plug-in | TC-1013, TC-1021 |
| INT-01 | Client / Account | Address change or activation sends PARTY_ACCOUNT_UPSERT to CustodyHub | Flow `Client – Sync to CustodyHub` | TC-1040, TC-1080 |
