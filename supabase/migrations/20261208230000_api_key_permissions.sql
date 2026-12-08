-- Feature ticks for a limited key. Null means every feature, so keys created
-- before this column keep working. A new limited key stores the chosen ids.
-- Super admin keys leave this null and ignore it.
-- Apply this in the Supabase SQL editor after 20261208220000_api_key_access.sql.

alter table public.api_keys
  add column if not exists permissions jsonb;

alter table public.api_keys
  drop constraint if exists api_keys_permissions_check;

alter table public.api_keys
  add constraint api_keys_permissions_check
  check (
    permissions is null
    or (
      jsonb_typeof(permissions) = 'array'
      and permissions <@ '[
        "project.read", "project.write",
        "reports.read", "reports.write", "reports.delete",
        "folders.read", "folders.write", "folders.delete",
        "specs.read", "specs.write", "specs.approve", "specs.delete",
        "milestones.read", "milestones.write", "milestones.delete",
        "work.read", "work.create", "work.edit", "work.claim", "work.handoff",
        "work.notes", "work.checks", "work.scope", "work.approve", "work.accept",
        "work.decide", "work.drop", "work.release", "work.reopen",
        "checklist.read", "checklist.write", "checklist.delete", "checklist.comment",
        "monitoring.read", "monitoring.write", "monitoring.delete",
        "activity.read"
      ]'::jsonb
    )
  );
