-- Script SQL complet pour Kiveclair Teem

-- 1. Activer l'extension pgcrypto pour générer des UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- TABLES
-- ==========================================

-- Table: profiles (Gestion des rôles et informations utilisateurs)
CREATE TABLE public.profiles (
  id uuid REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  email text UNIQUE NOT NULL,
  role text NOT NULL,
  name text NOT NULL,
  initials text NOT NULL,
  title text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table: events (Agenda)
CREATE TABLE public.events (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  date_str text NOT NULL,
  pole text NOT NULL,
  sujet text,
  intervenant text,
  lieu text,
  statut text DEFAULT 'tbd',
  month_key text,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- Table: tasks (Kanban)
CREATE TABLE public.tasks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  titre text NOT NULL,
  detail text,
  responsable text,
  deadline text,
  urgent boolean DEFAULT false,
  statut text DEFAULT 'todo',
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- Table: transactions (Finances - Dépenses/Revenus)
CREATE TABLE public.transactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  date_str text NOT NULL,
  description text NOT NULL,
  montant numeric NOT NULL,
  type text NOT NULL, -- 'debit' ou 'credit'
  categorie text,
  par text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- Table: swaps (Historique des conversions BTC -> USDT)
CREATE TABLE public.swaps (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  date_str text NOT NULL,
  btc_amount numeric NOT NULL,
  usdt_amount numeric NOT NULL,
  par text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- Table: vault (Coffre-fort d'identifiants)
CREATE TABLE public.vault (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  username text NOT NULL,
  password text NOT NULL,
  type text NOT NULL,
  access_roles text[] NOT NULL, -- Tableau des rôles autorisés ex: {'fenelon', 'stewart'}
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Table: settings (Paramètres globaux gérés par Fénelon/Mosengo)
CREATE TABLE public.settings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  key text UNIQUE NOT NULL,
  value text NOT NULL,
  updated_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================
-- ROW LEVEL SECURITY (RLS)
-- ==========================================

-- Activer le RLS sur toutes les tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.swaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vault ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;

-- ------------------------------------------
-- POLICIES (Règles d'accès)
-- ------------------------------------------

-- Profils : Tout le monde peut lire les profils
CREATE POLICY "Lecture des profils pour tous les utilisateurs authentifiés" 
ON public.profiles FOR SELECT USING (auth.role() = 'authenticated');

-- Tâches : tout utilisateur authentifié peut lire et créer, mais seuls le créateur ou Fénelon peuvent modifier/supprimer
CREATE POLICY "Tâches: Lecture pour tous" 
ON public.tasks FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Tâches: Insertion pour tous" 
ON public.tasks FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Tâches: Modification propriétaire ou fenelon" 
ON public.tasks FOR UPDATE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
) WITH CHECK (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);
CREATE POLICY "Tâches: Suppression propriétaire ou fenelon" 
ON public.tasks FOR DELETE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);

-- Événements (Agenda) : Tout le monde peut lire.
CREATE POLICY "Événements: Lecture pour tous" 
ON public.events FOR SELECT USING (auth.role() = 'authenticated');

-- Événements : Seuls fenelon, gloire, stewart peuvent modifier
CREATE POLICY "Événements: Insertion restreinte" 
ON public.events FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'gloire', 'stewart'))
);
CREATE POLICY "Événements: Modification restreinte" 
ON public.events FOR UPDATE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'gloire', 'stewart'))
) WITH CHECK (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'gloire', 'stewart'))
);
CREATE POLICY "Événements: Suppression restreinte" 
ON public.events FOR DELETE USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'gloire', 'stewart'))
);

-- Transactions & Swaps : Tout le monde peut lire.
CREATE POLICY "Finances: Lecture pour tous" 
ON public.transactions FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Swaps: Lecture pour tous" 
ON public.swaps FOR SELECT USING (auth.role() = 'authenticated');

-- Transactions & Swaps : Seuls fenelon, mosengo peuvent modifier/insérer
CREATE POLICY "Finances: Modification restreinte" 
ON public.transactions FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'mosengo'))
);
CREATE POLICY "Swaps: Modification restreinte" 
ON public.swaps FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'mosengo'))
);

-- Settings : Tout le monde lit, fenelon/mosengo modifient
CREATE POLICY "Settings: Lecture pour tous" 
ON public.settings FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Settings: Modification restreinte" 
ON public.settings FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'mosengo'))
);

-- Coffre-fort (Vault) : Magie du RLS
-- Un utilisateur ne peut lire une ligne que si son rôle est dans le tableau access_roles de cette ligne
CREATE POLICY "Vault: Lecture restreinte aux rôles autorisés" 
ON public.vault FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE id = auth.uid() AND role = ANY(public.vault.access_roles)
  )
);

-- Vault : Seul Fénelon peut ajouter/modifier des accès
CREATE POLICY "Vault: Modification master fenelon" 
ON public.vault FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
);

-- ==========================================
-- DONNÉES INITIALES (SEEDING)
-- ==========================================

-- Insertion des paramètres initiaux
INSERT INTO public.settings (key, value) VALUES
  ('budget_annuel_usd', '6530'),
  ('remuneration_part', '25'),
  ('fonds_remuneration_usd', '15000'),
  ('kiveclair_budget_annuel', '6530'),
  ('kiveclair_fonds_op', '1165'),
  ('kiveclair_tresorerie_btc', '0.084'),
  ('kiveclair_tresorerie_usdt', '240')
ON CONFLICT (key) DO NOTHING;

-- Insertion des accès partagés initiaux
INSERT INTO public.vault (name, username, password, type, access_roles) VALUES
  ('Kiveclair Info', 'contact@kiveclair.com', 'kiveclair123!', 'Email', ARRAY['fenelon', 'gloire']),
  ('Kiveclair Goma', 'kiveclairgoma@gmail.com', 'goma123!', 'Email', ARRAY['fenelon', 'gloire', 'stewart', 'mosengo', 'evan']),
  ('Bitwarden ASBL', 'Global Vault', 'bitwarden123!', 'Sécurité', ARRAY['fenelon', 'gloire', 'stewart', 'mosengo', 'evan']),
  ('Hostinger', 'admin@kiveclair.com', 'hostinger123!', 'Infrastructure', ARRAY['fenelon', 'evan']),
  ('Compte X (Twitter)', '@kiveclair', 'twitter123!', 'Social Media', ARRAY['fenelon', 'stewart']),
  ('Page LinkedIn', 'Kiveclair', 'linkedin123!', 'Social Media', ARRAY['fenelon', 'stewart']),
  ('Page Facebook', 'Kiveclair ASBL', 'facebook123!', 'Social Media', ARRAY['fenelon', 'stewart']),
  ('Chaîne YouTube', 'Kiveclair', 'youtube123!', 'Social Media', ARRAY['fenelon', 'stewart']),
  ('Tether Wallet (USDT)', 'Cold Storage Keys', 'tether123!', 'Finance', ARRAY['fenelon', 'mosengo']);

-- ==========================================
-- TRIGGERS POUR LA GESTION DES PROFILS
-- ==========================================

-- Création automatique d'un profil quand un utilisateur se connecte pour la première fois
-- Note: Dans Supabase, auth.users contient l'email de l'utilisateur
CREATE OR REPLACE FUNCTION public.handle_new_user() 
RETURNS trigger AS $$
DECLARE
  assigned_role text;
  assigned_name text;
  assigned_initials text;
  assigned_title text;
BEGIN
  -- Mapper l'email au rôle approprié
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
  VALUES (new.id, new.email, assigned_role, assigned_name, assigned_initials, assigned_title);
  
  RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Déclencheur sur auth.users
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Table: invitations (Invitations pour les membres de l'équipe)
CREATE TABLE public.invitations (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  email text UNIQUE NOT NULL,
  role text NOT NULL,
  title text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Invitations: Lecture pour tous les authentifiés" 
ON public.invitations FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "Invitations: Modification master fenelon" 
ON public.invitations FOR ALL USING (
  EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
);

-- ==========================================
-- NOUVELLES TABLES : PROPOSITIONS & COMMENTAIRES
-- ==========================================

-- Table: propositions (Boîte à idées)
CREATE TABLE public.propositions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  titre text NOT NULL,
  description text NOT NULL,
  statut text DEFAULT 'en attente', -- en attente, approuvée, rejetée
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

-- Table: comments (Commentaires pour propositions et tâches)
CREATE TABLE public.comments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  entity_type text NOT NULL, -- 'proposition' ou 'task'
  entity_id uuid NOT NULL, -- L'ID de la proposition ou de la tâche
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id),
  CONSTRAINT valid_entity_type CHECK (entity_type IN ('proposition', 'task'))
);

-- Activer RLS
ALTER TABLE public.propositions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

-- Propositions : lecture et création pour tous les authentifiés, modifications réservées au créateur ou à Fénelon
CREATE POLICY "Propositions: Lecture pour tous" 
ON public.propositions FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Propositions: Insertion pour tous" 
ON public.propositions FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Propositions: Modification propriétaire ou fenelon" 
ON public.propositions FOR UPDATE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
) WITH CHECK (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);
CREATE POLICY "Propositions: Suppression propriétaire ou fenelon" 
ON public.propositions FOR DELETE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);

-- Comments : lecture et création pour tous les authentifiés, suppression réservée au créateur ou à Fénelon
CREATE POLICY "Comments: Lecture pour tous" 
ON public.comments FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Comments: Insertion pour tous" 
ON public.comments FOR INSERT WITH CHECK (auth.role() = 'authenticated');
CREATE POLICY "Comments: Modification propriétaire ou fenelon" 
ON public.comments FOR UPDATE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
) WITH CHECK (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);
CREATE POLICY "Comments: Suppression propriétaire ou fenelon" 
ON public.comments FOR DELETE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('fenelon', 'programme'))
);

-- Table: signed_documents (Documents signés)
CREATE TABLE public.signed_documents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  file_path text NOT NULL,
  created_at timestamp with time zone DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_by uuid REFERENCES public.profiles(id)
);

ALTER TABLE public.signed_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Documents signés: Lecture propriétaire ou fenelon" 
ON public.signed_documents FOR SELECT USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
);

CREATE POLICY "Documents signés: Insertion pour tous" 
ON public.signed_documents FOR INSERT WITH CHECK (auth.role() = 'authenticated');

CREATE POLICY "Documents signés: Modification propriétaire ou fenelon" 
ON public.signed_documents FOR UPDATE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
) WITH CHECK (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
);

CREATE POLICY "Documents signés: Suppression propriétaire ou fenelon" 
ON public.signed_documents FOR DELETE USING (
  created_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
);

-- ==========================================
-- GESTION DOCUMENTAIRE CENTRALISÉE
-- ==========================================

-- Table: documents
CREATE TABLE public.documents (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'Autre',
  file_path text NOT NULL,
  file_name text NOT NULL,
  visible_to text[] NOT NULL DEFAULT ARRAY['all'],
  uploaded_by uuid REFERENCES public.profiles(id),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- Tout le monde peut voir les documents qui lui sont destinés (soit 'all', soit son rôle spécifique)
CREATE POLICY "Documents: Lecture ciblée" ON public.documents
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.profiles 
      WHERE id = auth.uid() 
      AND (role = ANY(public.documents.visible_to) OR 'all' = ANY(public.documents.visible_to))
    )
  );

-- Tout le monde peut ajouter un document
CREATE POLICY "Documents: Insertion" ON public.documents
  FOR INSERT WITH CHECK (auth.role() = 'authenticated');

-- Le créateur ou Fénelon peut modifier ou supprimer
CREATE POLICY "Documents: UpdateDelete createur ou admin" ON public.documents
  FOR ALL USING (
    uploaded_by = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'fenelon')
  );
