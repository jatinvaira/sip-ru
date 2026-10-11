-- PJSIP realtime tables for Asterisk res_config_sqlite3 (minimal columns)

CREATE TABLE IF NOT EXISTS ps_auths (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  auth_type VARCHAR(40) DEFAULT 'digest',
  password VARCHAR(80),
  username VARCHAR(40)
);

CREATE TABLE IF NOT EXISTS ps_aors (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  max_contacts INTEGER DEFAULT 3,
  remove_existing VARCHAR(3) DEFAULT 'yes',
  qualify_frequency INTEGER DEFAULT 60
);

CREATE TABLE IF NOT EXISTS ps_endpoints (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  transport VARCHAR(40),
  aors VARCHAR(200),
  auth VARCHAR(40),
  context VARCHAR(40) DEFAULT 'internal',
  disallow VARCHAR(200) DEFAULT 'all',
  allow VARCHAR(200) DEFAULT 'opus,ulaw,alaw',
  direct_media VARCHAR(3) DEFAULT 'no',
  rtp_symmetric VARCHAR(3) DEFAULT 'yes',
  force_rport VARCHAR(3) DEFAULT 'yes',
  rewrite_contact VARCHAR(3) DEFAULT 'yes',
  dtmf_mode VARCHAR(20) DEFAULT 'rfc4733'
);

CREATE TABLE IF NOT EXISTS ps_domain_aliases (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  domain VARCHAR(80)
);

CREATE TABLE IF NOT EXISTS ps_globals (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  max_forwards INTEGER
);

CREATE TABLE IF NOT EXISTS ps_systems (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  timer_t1 INTEGER,
  timer_b INTEGER
);

CREATE TABLE IF NOT EXISTS ps_transports (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  protocol VARCHAR(10),
  bind VARCHAR(40)
);

CREATE TABLE IF NOT EXISTS ps_registrations (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  outbound_auth VARCHAR(40),
  server_uri VARCHAR(80),
  client_uri VARCHAR(80)
);
