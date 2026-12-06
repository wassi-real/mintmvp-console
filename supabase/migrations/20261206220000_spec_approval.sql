-- Who approved a spec, and when. An agent key cannot set this.
-- The status column already exists. These two columns are the audit trail.

alter table public.specs
	add column if not exists approved_by text,
	add column if not exists approved_at timestamptz;
