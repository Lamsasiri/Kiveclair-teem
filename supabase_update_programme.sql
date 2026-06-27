-- ==============================================================
-- MISE A JOUR DES RÔLES SUPABASE POUR SAMSON HANGI (PROGRAMME)
-- À exécuter dans l'éditeur SQL de votre Dashboard Supabase
-- Script 100% sécurisé et conditionnel (sans erreur)
-- ==============================================================

-- 1. Mise à jour de la fonction trigger pour associer automatiquement Samson Hangi au rôle 'programme'
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
DECLARE
  assigned_role text;
  assigned_name text;
  assigned_initials text;
  assigned_title text;
BEGIN
  IF new.email = 'lamsasfenelon@gmail.com' THEN
    assigned_role := 'fenelon';
    assigned_name := 'Fénelon LAMSASIRI';
    assigned_initials := 'FL';
    assigned_title := 'Directeur Général';
  ELSIF new.email = 'mosengokm@gmail.com' THEN
    assigned_role := 'mosengo';
    assigned_name := 'Mosengo KIHAMBAMBUKA';
    assigned_initials := 'MK';
    assigned_title := 'Finance';
  ELSIF new.email = 'stewarmuhindo@gmail.com' THEN
    assigned_role := 'stewart';
    assigned_name := 'Stewart MUHINDO';
    assigned_initials := 'SM';
    assigned_title := 'Direction Média';
  ELSIF new.email = 'wanzavkambale@gmail.com' THEN
    assigned_role := 'gloire';
    assigned_name := 'Gloire WANZAVALERE';
    assigned_initials := 'GW';
    assigned_title := 'Partenariats';
  ELSIF new.email = 'evansselemani@gmail.com' THEN
    assigned_role := 'evan';
    assigned_name := 'Evan MUHINDO';
    assigned_initials := 'EM';
    assigned_title := 'Lead Tech';
  ELSIF new.email = 'samsonhangi@gmail.com' OR new.email = 'samsonhangi20@gmail.com' THEN
    assigned_role := 'programme';
    assigned_name := 'Samson HANGI';
    assigned_initials := 'SH';
    assigned_title := 'Coordination Programme';
  ELSE
    assigned_role := 'inconnu';
    assigned_name := 'Membre';
    assigned_initials := '??';
    assigned_title := 'Membre';
  END IF;

  INSERT INTO public.profiles (id, email, role, name, initials, title)
  VALUES (new.id, new.email, assigned_role, assigned_name, assigned_initials, assigned_title)
  ON CONFLICT (id) DO UPDATE SET
    role = EXCLUDED.role,
    name = EXCLUDED.name,
    initials = EXCLUDED.initials,
    title = EXCLUDED.title;
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Recréation conditionnelle des règles de sécurité (RLS) pour autoriser le rôle 'programme' à modifier/supprimer
DO $$
BEGIN
  -- A. Tâches (Tasks) - Toujours appliqué
  DROP POLICY IF EXISTS "Tâches: Modification propriétaire ou fenelon" ON public.tasks;
  CREATE POLICY "Tâches: Modification propriétaire ou fenelon" 
  ON public.tasks FOR UPDATE USING (
    created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
  ) WITH CHECK (
    created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
  );

  DROP POLICY IF EXISTS "Tâches: Suppression propriétaire ou fenelon" ON public.tasks;
  CREATE POLICY "Tâches: Suppression propriétaire ou fenelon" 
  ON public.tasks FOR DELETE USING (
    created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
  );

  -- B. Propositions (Boîte à idées) - Uniquement si la table existe en base
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'propositions') THEN
    DROP POLICY IF EXISTS "Propositions: Modification propriétaire ou fenelon" ON public.propositions;
    CREATE POLICY "Propositions: Modification propriétaire ou fenelon" 
    ON public.propositions FOR UPDATE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    ) WITH CHECK (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    );

    DROP POLICY IF EXISTS "Propositions: Suppression propriétaire ou fenelon" ON public.propositions;
    CREATE POLICY "Propositions: Suppression propriétaire ou fenelon" 
    ON public.propositions FOR DELETE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    );
  END IF;

  -- C. Commentaires (Comments) - Uniquement si la table existe en base
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'comments') THEN
    DROP POLICY IF EXISTS "Comments: Modification propriétaire ou fenelon" ON public.comments;
    CREATE POLICY "Comments: Modification propriétaire ou fenelon" 
    ON public.comments FOR UPDATE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    ) WITH CHECK (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    );

    DROP POLICY IF EXISTS "Comments: Suppression propriétaire ou fenelon" ON public.comments;
    CREATE POLICY "Comments: Suppression propriétaire ou fenelon" 
    ON public.comments FOR DELETE USING (
      created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
    );
  END IF;
END $$;

-- Forcer PostgREST à recharger le schéma
NOTIFY pgrst, 'reload schema';
