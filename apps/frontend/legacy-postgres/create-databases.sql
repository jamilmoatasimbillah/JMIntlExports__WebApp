SELECT 'CREATE DATABASE jmintl_backend_db'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'jmintl_backend_db'
)\gexec


SELECT 'CREATE DATABASE jmintl_ws_relayer_db'
WHERE NOT EXISTS (
  SELECT FROM pg_database WHERE datname = 'jmintl_ws_relayer_db'
)\gexec
