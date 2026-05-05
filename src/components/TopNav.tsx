"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

export default function MobileHeader() {
  const pathname = usePathname();
  const { currentUser, loading } = useAuth();

  // Ne pas afficher sur la page de connexion, si non connecté ou pendant le chargement
  if (loading || pathname === '/login' || !currentUser) return null;

  return (
    <header className="mobile-header">
      <div className="mobile-logo">
        Kiveclair <span>Teem</span>
      </div>
      
      <div className="mobile-actions">
        <Link href="/equipe" className={`mobile-action-btn ${pathname === '/equipe' ? 'active' : ''}`}>
          <span className="icon">👥</span>
        </Link>
        
        <Link href="/profil" className={`mobile-action-btn ${pathname === '/profil' ? 'active' : ''}`}>
          <div className="mobile-avatar">
            {currentUser.initials}
          </div>
        </Link>
      </div>
    </header>
  );
}
