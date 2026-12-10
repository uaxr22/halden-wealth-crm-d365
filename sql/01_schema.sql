-- Halden Private Wealth – reporting copy of the Dataverse tables used for
-- back-end validation (mirrors the Dataverse TDS / Synapse Link schema).
-- Portable: SQLite (CI) and SQL Server (Azure SQL reporting replica).
CREATE TABLE hwm_client (
  hwm_clientid        VARCHAR(10)  PRIMARY KEY,
  hwm_clientref       VARCHAR(10)  NOT NULL UNIQUE,
  firstname           VARCHAR(100) NOT NULL,
  lastname            VARCHAR(100) NOT NULL,
  birthdate           DATE         NOT NULL,
  hwm_ninumber        VARCHAR(9)   NOT NULL,
  emailaddress1       VARCHAR(200) NOT NULL,
  address1_postalcode VARCHAR(10),
  hwm_riskscore       INT,
  hwm_riskprofile     INT,
  hwm_kycstatus       VARCHAR(40)  NOT NULL,
  statuscode          VARCHAR(20)  NOT NULL,
  hwm_adviserid       VARCHAR(10)
);
CREATE TABLE hwm_account (
  hwm_accountid       VARCHAR(10)  PRIMARY KEY,
  hwm_accountnumber   VARCHAR(20)  NOT NULL UNIQUE,
  hwm_clientid        VARCHAR(10)  NOT NULL REFERENCES hwm_client(hwm_clientid),
  hwm_product         VARCHAR(50)  NOT NULL,
  statuscode          VARCHAR(20)  NOT NULL,
  hwm_value           DECIMAL(18,2) NOT NULL,
  hwm_subscribedytd   DECIMAL(18,2) NOT NULL DEFAULT 0
);
CREATE TABLE hwm_case (
  hwm_caseid          VARCHAR(12)  PRIMARY KEY,
  hwm_clientid        VARCHAR(10)  NOT NULL REFERENCES hwm_client(hwm_clientid),
  title               VARCHAR(200) NOT NULL,
  hwm_category        VARCHAR(40)  NOT NULL,
  prioritycode        VARCHAR(10)  NOT NULL,
  statuscode          VARCHAR(20)  NOT NULL,
  createdon           VARCHAR(30)  NOT NULL,
  resolvedon          VARCHAR(30),
  hwm_rootcause       VARCHAR(100)
);
-- Landing table for the CustodyHub daily valuation file (ADF / Logic App load)
CREATE TABLE stg_custody_valuation (
  account_id          VARCHAR(20)  NOT NULL,
  market_value        DECIMAL(18,2) NOT NULL,
  currency            CHAR(3)      NOT NULL,
  status              VARCHAR(10)  NOT NULL,
  valuation_date      DATE         NOT NULL
);
