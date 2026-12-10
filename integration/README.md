# Integrations

| Interface | Direction | Transport | Contract | Tests |
|-----------|-----------|-----------|----------|-------|
| CustodyHub party/account upsert | CRM → custody | Power Automate → Azure Service Bus queue `custodyhub-party-upsert` | `contracts/custodyhub-party-account.schema.json` (v2.3) | TC-1080, TC-1081, `tests/integration` |
| CustodyHub daily valuation | custody → CRM | SFTP file → Azure Data Factory → `stg_custody_valuation` | `contracts/custody-valuation-file.schema.json` | TC-1090, `tests/sql` |
| VerifyID screening result | KYC provider → CRM | HTTPS webhook → flow `KYC – Screening result received` | `contracts/verifyid-screening-result.schema.json` | TC-1010–1012 |
| DocuVault archive | CRM → DMS | Power Automate custom connector | – | TC-1082 |
| Finance GL fee posting | CRM → finance | Service Bus topic `finance-postings` | – | – |

Field mapping CRM → CustodyHub: `hwm_clientref → partyId`, `firstname → party.givenName`,
`lastname → party.familyName (upper-case)`, `birthdate → party.birthDate (YYYYMMDD)`,
`hwm_ninumber → party.taxId (upper-case, no spaces)`, `hwm_riskprofile → party.riskClass (1–5)`,
`address1_postalcode → party.address.postCode (normalised "SW3 4HN")`, country → ISO 3166-1 alpha-2,
`hwm_accountnumber → account.accountId`, product → `account.productCode` (ISA, SIPP, GIA, DPM, CASH).
