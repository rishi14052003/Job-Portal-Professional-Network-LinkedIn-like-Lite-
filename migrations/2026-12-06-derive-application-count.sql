-- Run after deploying the API that derives applicant totals from job_applications.
CREATE OR REPLACE VIEW active_jobs_with_company AS
SELECT
    j.id,
    j.title,
    j.description,
    j.location,
    j.company_name,
    j.job_type,
    j.salary_range,
    j.experience_level,
    j.remote_work,
    (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id AND a.status <> 'withdrawn') AS application_count,
    j.created_at,
    c.industry,
    c.company_size,
    c.company_type
FROM jobs j
LEFT JOIN companies c ON j.company_id = c.user_id
WHERE j.status = 'active'
ORDER BY j.created_at DESC;

DROP TRIGGER IF EXISTS update_application_count;
DROP TRIGGER IF EXISTS decrease_application_count;

-- Older installations have the cached column. Allow retries after any DDL step.
SET @drop_counter = IF(EXISTS(
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'jobs' AND column_name = 'application_count'
), 'ALTER TABLE jobs DROP COLUMN application_count', 'SELECT 1');
PREPARE drop_counter FROM @drop_counter;
EXECUTE drop_counter;
DEALLOCATE PREPARE drop_counter;
