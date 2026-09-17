ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone text;

UPDATE public.profiles
SET avatar_url = '/api/public/media/' || split_part(avatar_url, '/storage/v1/object/public/shopcod-media/', 2)
WHERE avatar_url LIKE '%/storage/v1/object/public/shopcod-media/%';

UPDATE public.ai_agents
SET avatar_url = '/api/public/media/' || split_part(avatar_url, '/storage/v1/object/public/shopcod-media/', 2)
WHERE avatar_url LIKE '%/storage/v1/object/public/shopcod-media/%';

UPDATE public.leads
SET avatar_url = '/api/public/media/' || split_part(avatar_url, '/storage/v1/object/public/shopcod-media/', 2)
WHERE avatar_url LIKE '%/storage/v1/object/public/shopcod-media/%';

UPDATE public.products
SET image_url = '/api/public/media/' || split_part(image_url, '/storage/v1/object/public/shopcod-media/', 2)
WHERE image_url LIKE '%/storage/v1/object/public/shopcod-media/%';