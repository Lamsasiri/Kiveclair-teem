-- ==============================================================
-- CREATION DE LA TABLE GOOGLE_TOKENS ET POLITIQUES DE SECURITE
-- À exécuter dans l'éditeur SQL de votre Dashboard Supabase
-- ==============================================================

-- 1. Création de la table pour stocker les tokens Google OAuth
CREATE TABLE IF NOT EXISTS public.google_tokens (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE,
  access_token text NOT NULL, -- Chiffré côté Next.js (AES-256)
  refresh_token text,        -- Chiffré côté Next.js (AES-256)
  expiry_date bigint NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 2. Activation de la sécurité RLS (Row Level Security)
ALTER TABLE public.google_tokens ENABLE ROW LEVEL SECURITY;

-- 3. Politiques d'accès :
-- A. Lecture : L'utilisateur connecté ne peut voir que son propre token. Fénelon (Admin) peut voir tous les tokens pour la maintenance.
DROP POLICY IF EXISTS "Google Tokens: Lecture propriétaire" ON public.google_tokens;
CREATE POLICY "Google Tokens: Lecture propriétaire" ON public.google_tokens
  FOR SELECT USING (
    auth.uid() = user_id 
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
  );

-- B. Modification / Insertion : Uniquement l'utilisateur concerné
DROP POLICY IF EXISTS "Google Tokens: Modification propriétaire" ON public.google_tokens;
CREATE POLICY "Google Tokens: Modification propriétaire" ON public.google_tokens
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Forcer le rechargement du schéma
NOTIFY pgrst, 'reload schema';
