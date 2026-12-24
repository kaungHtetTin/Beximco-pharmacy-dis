CREATE TABLE IF NOT EXISTS accounts(
 code varchar(32) PRIMARY KEY, name varchar(120) NOT NULL, role enum('Office','TM','MPO','Distributor','RSM') NOT NULL,
 rsm varchar(32), tm varchar(32), active boolean NOT NULL DEFAULT true, hash varchar(255) NOT NULL, FOREIGN KEY(rsm) REFERENCES accounts(code), FOREIGN KEY(tm) REFERENCES accounts(code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS records(
 id int AUTO_INCREMENT PRIMARY KEY, kind varchar(24) NOT NULL, owner varchar(32) NOT NULL, dist varchar(32), created datetime NOT NULL,
 version int NOT NULL DEFAULT 1, payload json NOT NULL, unique_key varchar(128) UNIQUE,
 FOREIGN KEY(owner) REFERENCES accounts(code), FOREIGN KEY(dist) REFERENCES accounts(code),
 INDEX(kind,created), INDEX(owner,kind), INDEX(dist,kind)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE IF NOT EXISTS audit(id bigint AUTO_INCREMENT PRIMARY KEY, actor varchar(32), action varchar(50), ref varchar(64), logged timestamp DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS environment_settings (id tinyint PRIMARY KEY,demo boolean NOT NULL DEFAULT false) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS account_profiles(
 code varchar(32) PRIMARY KEY,
 phone varchar(40) NOT NULL DEFAULT '',
 photo MEDIUMBLOB,
 FOREIGN KEY(code) REFERENCES accounts(code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS remember_tokens (
 token_hash BINARY(32) PRIMARY KEY,
 code VARCHAR(32) NOT NULL,
 password_fingerprint BINARY(32) NOT NULL,
 expires_at BIGINT NOT NULL,
 INDEX(code), INDEX(expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS app_icons (
 size_px SMALLINT PRIMARY KEY,
 revision CHAR(24) NOT NULL,
 image MEDIUMBLOB NOT NULL
) ENGINE=InnoDB;
