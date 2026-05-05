-- Correctif production Kiveclair Teem
-- À exécuter dans Supabase SQL Editor pour activer la boîte à idées et les commentaires.
-- Script idempotent : il ne casse pas les tables/policies si elles existent déjà.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.propositions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  titre text NOT NULL,
  description text NOT NULL,
  statut text DEFAULT 'en attente' NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

CREATE TABLE IF NOT EXISTS public.comments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id),
  CONSTRAINT valid_entity_type CHECK (entity_type IN ('proposition', 'task'))
);

ALTER TABLE public.propositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS propositions_created_by_idx ON public.propositions(created_by);
CREATE INDEX IF NOT EXISTS propositions_created_at_idx ON public.propositions(created_at DESC);
CREATE INDEX IF NOT EXISTS comments_entity_idx ON public.comments(entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS comments_created_by_idx ON public.comments(created_by);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'propositions' AND policyname = 'Propositions: Lecture pour tous'
  ) THEN
    CREATE POLICY "Propositions: Lecture pour tous"
    ON public.propositions FOR SELECT USING (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'propositions' AND policyname = 'Propositions: Insertion pour tous'
  ) THEN
    CREATE POLICY "Propositions: Insertion pour tous"
    ON public.propositions FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'propositions' AND policyname = 'Propositions: Modification propriétaire ou fenelon'
  ) THEN
    CREATE POLICY "Propositions: Modification propriétaire ou fenelon"
    ON public.propositions FOR UPDATE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    ) WITH CHECK (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'propositions' AND policyname = 'Propositions: Suppression propriétaire ou fenelon'
  ) THEN
    CREATE POLICY "Propositions: Suppression propriétaire ou fenelon"
    ON public.propositions FOR DELETE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'comments' AND policyname = 'Comments: Lecture pour tous'
  ) THEN
    CREATE POLICY "Comments: Lecture pour tous"
    ON public.comments FOR SELECT USING (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'comments' AND policyname = 'Comments: Insertion pour tous'
  ) THEN
    CREATE POLICY "Comments: Insertion pour tous"
    ON public.comments FOR INSERT WITH CHECK (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'comments' AND policyname = 'Comments: Modification propriétaire ou fenelon'
  ) THEN
    CREATE POLICY "Comments: Modification propriétaire ou fenelon"
    ON public.comments FOR UPDATE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    ) WITH CHECK (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'comments' AND policyname = 'Comments: Suppression propriétaire ou fenelon'
  ) THEN
    CREATE POLICY "Comments: Suppression propriétaire ou fenelon"
    ON public.comments FOR DELETE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
