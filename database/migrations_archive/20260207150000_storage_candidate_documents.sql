-- Storage bucket for candidate documents (resumes, cover letters, etc.)

-- Create the storage bucket if it doesn't exist
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'candidate-documents',
  'candidate-documents',
  false, -- private bucket
  10485760, -- 10MB limit
  array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png']
)
on conflict (id) do nothing;

-- RLS policies for the bucket
-- Allow authenticated users to upload files
create policy "Authenticated users can upload candidate documents"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'candidate-documents'
);

-- Allow authenticated users to read files (HR users)
create policy "Authenticated users can read candidate documents"
on storage.objects for select
to authenticated
using (
  bucket_id = 'candidate-documents'
);

-- Allow authenticated users to update their uploads
create policy "Authenticated users can update candidate documents"
on storage.objects for update
to authenticated
using (
  bucket_id = 'candidate-documents'
);

-- Allow authenticated users to delete files
create policy "Authenticated users can delete candidate documents"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'candidate-documents'
);
