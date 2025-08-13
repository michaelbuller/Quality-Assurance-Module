-- Create storage bucket for test media files
INSERT INTO storage.buckets (id, name, public)
VALUES ('test-media', 'test-media', true);

-- Set up storage policies for test-media bucket
CREATE POLICY "Authenticated users can upload test media"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'test-media');

CREATE POLICY "Authenticated users can view test media"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'test-media');

CREATE POLICY "Users can update their own test media"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'test-media' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can delete their own test media"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'test-media' AND auth.uid()::text = (storage.foldername(name))[1]);