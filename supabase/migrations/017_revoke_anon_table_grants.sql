-- Revoke unnecessary default anon SQL privileges on internal tables
-- Public website (app.js) only needs SELECT on compliance_deadlines.

REVOKE ALL ON TABLE
  public.admin_notifications,
  public.biometric_punches,
  public.employee_attendance,
  public.employee_monthly_reviews,
  public.invoices,
  public.office_reminders,
  public.tally_connector_heartbeat,
  public.tally_sync_queue,
  public.task_subassignments,
  public.training_videos
FROM anon;

REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
ON TABLE public.compliance_deadlines
FROM anon;
