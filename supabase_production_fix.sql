-- Correctif production Kiveclair Teem
-- À exécuter dans Supabase SQL Editor pour réaligner la base de production avec le code.
-- Script idempotent : il ne casse pas les tables/policies si elles existent déjà.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

ALTER TABLE public.events ADD COLUMN IF NOT EXISTS month_key text;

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

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Autre',
  file_path text NOT NULL,
  file_name text NOT NULL,
  visible_to text[] NOT NULL DEFAULT ARRAY['all'],
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invitations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  email text UNIQUE NOT NULL,
  role text NOT NULL,
  title text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.propositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS propositions_created_by_idx ON public.propositions(created_by);
CREATE INDEX IF NOT EXISTS propositions_created_at_idx ON public.propositions(created_at DESC);
CREATE INDEX IF NOT EXISTS comments_entity_idx ON public.comments(entity_type, entity_id, created_at);
CREATE INDEX IF NOT EXISTS comments_created_by_idx ON public.comments(created_by);
CREATE INDEX IF NOT EXISTS documents_uploaded_by_idx ON public.documents(uploaded_by);
CREATE INDEX IF NOT EXISTS documents_created_at_idx ON public.documents(created_at DESC);
CREATE INDEX IF NOT EXISTS invitations_email_idx ON public.invitations(email);

INSERT INTO storage.buckets (id, name, public)
VALUES ('documents', 'documents', false)
ON CONFLICT (id) DO NOTHING;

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

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'documents' AND policyname = 'Documents: Lecture ciblée'
  ) THEN
    CREATE POLICY "Documents: Lecture ciblée"
    ON public.documents FOR SELECT USING (
      EXISTS (
        SELECT 1 FROM public.profiles
        WHERE id = auth.uid()
        AND (role = ANY(public.documents.visible_to) OR 'all' = ANY(public.documents.visible_to))
      )
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'documents' AND policyname = 'Documents: CRUD admin'
  ) THEN
    CREATE POLICY "Documents: CRUD admin"
    ON public.documents FOR ALL USING (
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    ) WITH CHECK (
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Documents bucket: lecture authentifiée'
  ) THEN
    CREATE POLICY "Documents bucket: lecture authentifiée"
    ON storage.objects FOR SELECT USING (
      bucket_id = 'documents' AND auth.role() = 'authenticated'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Documents bucket: insertion authentifiée'
  ) THEN
    CREATE POLICY "Documents bucket: insertion authentifiée"
    ON storage.objects FOR INSERT WITH CHECK (
      bucket_id = 'documents' AND auth.role() = 'authenticated'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Documents bucket: suppression authentifiée'
  ) THEN
    CREATE POLICY "Documents bucket: suppression authentifiée"
    ON storage.objects FOR DELETE USING (
      bucket_id = 'documents' AND auth.role() = 'authenticated'
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Invitations: Lecture pour tous les authentifiés'
  ) THEN
    CREATE POLICY "Invitations: Lecture pour tous les authentifiés"
    ON public.invitations FOR SELECT USING (auth.role() = 'authenticated');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'invitations' AND policyname = 'Invitations: Modification master fenelon'
  ) THEN
    CREATE POLICY "Invitations: Modification master fenelon"
    ON public.invitations FOR ALL USING (
      EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
    );
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
