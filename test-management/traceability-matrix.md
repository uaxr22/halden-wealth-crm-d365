# Requirements traceability matrix

Generated from app/data/qa.js. Every user story has at least one test case (enforced in CI by tests/unit/regression-pack.test.js).

| User story | Area | Test cases | Automated | Defects |
|---|---|---|---|---|
| US-101 Client onboarding – capture personal details | Onboarding | TC-1001 (Functional), TC-1002 (Functional), TC-1003 (Functional), TC-1004 (Functional), TC-1005 (Functional), TC-1006 (Functional), TC-1111 (UAT) | 6/7 | BUG-4540 Resolved |
| US-102 KYC / AML screening via VerifyID | Onboarding | TC-1010 (SIT), TC-1011 (SIT), TC-1012 (SIT), TC-1013 (Functional) | 4/4 |  |
| US-103 Suitability – attitude to risk assessment | Onboarding | TC-1020 (Functional), TC-1021 (Functional) | 2/2 | BUG-4545 Resolved |
| US-104 Account opening with product eligibility | Onboarding | TC-1030 (Functional), TC-1031 (Functional), TC-1032 (Functional) | 3/3 |  |
| US-105 Client profile management and audit | Client Profile | TC-1040 (Regression) | 1/1 |  |
| US-106 ISA and SIPP annual allowance enforcement | Account Servicing | TC-1050 (Functional), TC-1051 (Functional), TC-1052 (Functional) | 3/3 | BUG-4521 Closed |
| US-107 Case management with SLA timers | Case Management | TC-1060 (Functional), TC-1061 (Functional), TC-1062 (Regression) | 3/3 |  |
| US-108 Complaints handling (FCA DISP) | Case Management | TC-1070 (Functional) | 1/1 | BUG-4530 Active |
| US-109 CRM → CustodyHub party/account interface | Integration | TC-1080 (SIT), TC-1081 (SIT), TC-1082 (SIT) | 3/3 | BUG-4527 Resolved, BUG-4536 New, BUG-4542 Active |
| US-110 Daily CRM vs custody valuation reconciliation | Integration | TC-1090 (Integration), TC-1091 (Integration) | 2/2 |  |
| US-111 Wealth management Power BI dashboard | Reporting | TC-1100 (Functional), TC-1101 (Functional) | 2/2 | BUG-4533 Active |
| US-112 Client interaction timeline | Client Profile | TC-1110 (UAT) | 1/1 | BUG-4538 New |
