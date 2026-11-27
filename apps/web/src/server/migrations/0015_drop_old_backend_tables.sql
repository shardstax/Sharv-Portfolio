-- Remove the migration-history table left behind by the previous backend.
DROP TABLE IF EXISTS flyway_schema_history;
