CREATE TABLE public.shared_snapshots (
  token text PRIMARY KEY,
  manage_secret text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  expires_at timestamp with time zone NOT NULL,
  revoked boolean NOT NULL DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT ALL ON public.shared_snapshots TO service_role;

ALTER TABLE public.shared_snapshots ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_shared_snapshots_updated_at
BEFORE UPDATE ON public.shared_snapshots
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

DROP TABLE IF EXISTS public.day_activities;
DROP TABLE IF EXISTS public.mood_entries;
DROP TABLE IF EXISTS public.day_notes;
DROP TABLE IF EXISTS public.activities;