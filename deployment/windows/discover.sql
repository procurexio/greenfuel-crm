\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT current_setting('server_version'),inet_server_addr(),inet_server_port(),current_setting('listen_addresses'),current_setting('ssl'),current_setting('password_encryption');
SELECT count(*) AS other_clients FROM pg_stat_activity WHERE backend_type='client backend' AND pid<>pg_backend_pid();
SELECT count(*) AS crm_databases FROM pg_database WHERE datname LIKE 'greenfuel%';
SELECT count(*) AS crm_roles FROM pg_roles WHERE rolname LIKE 'greenfuel%';
SELECT type,auth_method,address IN ('127.0.0.1','::1') AND netmask IN ('255.255.255.255','ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff') AS loopback_only,error IS NOT NULL AS invalid FROM pg_hba_file_rules ORDER BY rule_number;
SELECT count(*) AS config_errors FROM pg_file_settings WHERE error IS NOT NULL;
ROLLBACK;
