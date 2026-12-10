-- Workspace icons and logos. Owners set logo_url to either an uploaded picture
-- or a built-in mark such as "icon:loop". Apply this in the Supabase SQL editor.

alter table public.organizations
  add column if not exists logo_url text;

alter table public.organizations
  drop constraint if exists organizations_logo_url_len;

alter table public.organizations
  add constraint organizations_logo_url_len
  check (logo_url is null or char_length(logo_url) <= 500);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'workspace-logos',
  'workspace-logos',
  true,
  2097152,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Owners upload workspace logos" on storage.objects;
create policy "Owners upload workspace logos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'workspace-logos'
    and (storage.foldername(name))[1] in (
      select m.organization_id::text
      from public.organization_members m
      where m.user_id = auth.uid() and m.role = 'owner'
    )
  );

drop policy if exists "Owners replace workspace logos" on storage.objects;
create policy "Owners replace workspace logos"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'workspace-logos'
    and (storage.foldername(name))[1] in (
      select m.organization_id::text
      from public.organization_members m
      where m.user_id = auth.uid() and m.role = 'owner'
    )
  )
  with check (
    bucket_id = 'workspace-logos'
    and (storage.foldername(name))[1] in (
      select m.organization_id::text
      from public.organization_members m
      where m.user_id = auth.uid() and m.role = 'owner'
    )
  );

drop policy if exists "Owners delete workspace logos" on storage.objects;
create policy "Owners delete workspace logos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'workspace-logos'
    and (storage.foldername(name))[1] in (
      select m.organization_id::text
      from public.organization_members m
      where m.user_id = auth.uid() and m.role = 'owner'
    )
  );
