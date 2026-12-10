# Business process flow: Client Onboarding (`hwm_clientonboarding`)

| Stage | Steps (data steps on the BPF) | Gate – cannot move on until |
|-------|-------------------------------|-----------------------------|
| Identify | Name, DOB, NI number, email, address | BR-01–BR-05 all pass |
| KYC & AML | VerifyID screening, proof of address | KYC status Cleared or Cleared (EDD); proof of address received |
| Suitability | Attitude-to-risk score, objective, time horizon, capacity for loss | All four completed, score 0–100 |
| Account Opening | One or more Wealth Accounts requested | Every requested product passes BR-08–BR-11 |
| Activate | – | On entry: client and accounts set Active, CustodyHub PARTY_ACCOUNT_UPSERT sent |
