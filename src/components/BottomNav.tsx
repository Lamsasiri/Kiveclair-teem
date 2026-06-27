"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";

export default function BottomNav() {
  const pathname = usePathname();
  const { currentUser, loading } = useAuth();

  // Ne pas afficher sur la page de connexion, si non connecté ou pendant le chargement
  if (loading || pathname === '/login' || !currentUser) return null;

  return (
    <nav className="bottom-nav">
      <Link href="/" className={`bottom-nav-item ${pathname === '/' ? 'active' : ''}`}>
        <span className="icon">📊</span>
        <span>Accueil</span>
      </Link>
      
      <Link href="/agenda" className={`bottom-nav-item ${pathname === '/agenda' ? 'active' : ''}`}>
        <span className="icon">📅</span>
        <span>Agenda</span>
      </Link>
      
      {currentUser.role !== 'programme' && (
        <Link href="/finances" className={`bottom-nav-item ${pathname === '/finances' ? 'active' : ''}`}>
          <span className="icon">💰</span>
          <span>Budget</span>
        </Link>
      )}
      
      <Link href="/taches" className={`bottom-nav-item ${pathname === '/taches' ? 'active' : ''}`}>
        <span className="icon">✅</span>
        <span>Tâches</span>
      </Link>
      
      {(currentUser.role === 'fenelon' || currentUser.role === 'programme') && (
        <Link href="/documents" className={`bottom-nav-item ${pathname === '/documents' ? 'active' : ''}`}>
          <span className="icon">📄</span>
          <span>Docs</span>
        </Link>
      )}
      
      <Link href="/boite-a-idees" className={`bottom-nav-item ${pathname === '/boite-a-idees' ? 'active' : ''}`}>
        <span className="icon">💡</span>
        <span>Idées</span>
      </Link>
      
      <Link href="/rapport" className={`bottom-nav-item ${pathname === '/rapport' ? 'active' : ''}`}>
        <span className="icon">📈</span>
        <span>Rapports</span>
      </Link>
    </nav>
  );
}
