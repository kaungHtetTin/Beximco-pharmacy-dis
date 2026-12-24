ALTER TABLE accounts
  MODIFY role ENUM('Office','TM','MPO','Distributor','RSM') NOT NULL,
  ADD COLUMN rsm VARCHAR(32) NULL,
  ADD CONSTRAINT accounts_rsm_fk FOREIGN KEY (rsm) REFERENCES accounts(code);
