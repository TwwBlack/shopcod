ALTER TABLE public.ai_agents ADD COLUMN IF NOT EXISTS avatar_url text;
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS avatar_url text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('shopcod-media', 'shopcod-media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

CREATE POLICY "public reads shopcod media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'shopcod-media');