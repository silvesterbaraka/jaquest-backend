-- JAQuest production-safe administrator migration.
-- The existing applications, application_documents and application_status_history
-- tables have already been inspected. Do not recreate or alter them here.
-- Back up the database before running this migration.

CREATE TABLE IF NOT EXISTS administrators (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_administrators_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Existing verified schema already contains:
-- applications.application_status (VARCHAR(40)), scholarship_provider,
-- admin_remarks, status_updated_at, academic_qualification,
-- preferred_study_level and intended_course.
-- application_documents has the fields used by the admin document endpoints.
-- application_status_history has application_id INT UNSIGNED and changed_by
-- VARCHAR(100). The application API writes administrator email truncated to 100
-- characters to respect that existing column. No existing records are changed.
