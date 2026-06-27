"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter, usePathname } from "next/navigation";

export type UserRole = "fenelon" | "mosengo" | "stewart" | "evan" | "gloire" | "programme" | "inconnu";

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  initials: string;
  title: string;
};

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Fonction pour récupérer le profil depuis Supabase
    const fetchProfile = async (userId: string, email?: string) => {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();
        
      if (data) {
        setCurrentUser(data as User);
        setLoading(false);
      } else if (email) {
        // Pas de profil ? Vérifier s'il y a une invitation en attente
        const { data: invData } = await supabase
          .from('invitations')
          .select('*')
          .eq('email', email)
          .maybeSingle();

        if (invData) {
          // Créer le profil automatiquement à partir de l'invitation
          const initials = email.split('@')[0].substring(0, 2).toUpperCase();
          const name = email.split('@')[0].charAt(0).toUpperCase() + email.split('@')[0].slice(1);
          
          const { data: newProfile, error: createError } = await supabase
            .from('profiles')
            .insert([{
              id: userId,
              email: email,
              role: invData.role,
              name: name,
              initials: initials,
              title: invData.title || "Membre"
            }])
            .select()
            .single();

          if (!createError && newProfile) {
            setCurrentUser(newProfile as User);
            // Supprimer l'invitation consommée
            await supabase.from('invitations').delete().eq('id', invData.id);
          } else {
            console.error("Erreur création profil auto:", createError);
          }
        }
        setLoading(false);
      } else {
        console.error("Erreur de récupération du profil:", error);
        setCurrentUser(null);
        setLoading(false);
      }
    };

    // Vérifier la session actuelle
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email);
      } else {
        setCurrentUser(null);
        setLoading(false);
      }
    });

    // Écouter les changements d'état d'authentification
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        fetchProfile(session.user.id, session.user.email);
      } else {
        setCurrentUser(null);
        setLoading(false);
        if (pathname !== '/login') router.push('/login');
      }
    });

    return () => subscription.unsubscribe();
  }, [pathname, router]);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider value={{ currentUser, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
