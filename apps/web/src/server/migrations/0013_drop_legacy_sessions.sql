-- Sessions now live in web_session; the previous backend's session tables are no longer used.
DROP TABLE IF EXISTS "spring_session_attributes";
DROP TABLE IF EXISTS "spring_session";
