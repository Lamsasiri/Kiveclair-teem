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
      <div className="mobile-logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <img src="/logo.png" alt="Kiveclair Logo" style={{ height: '28px', width: 'auto' }} />
        <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--primary)' }}>Teem</span>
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
