"use client";

import Link from "next/link";
import { useAuth } from "@/lib/AuthContext";
import { usePathname } from "next/navigation";

export default function Sidebar() {
  const { currentUser, signOut, loading } = useAuth();
  const pathname = usePathname();

  if (loading || pathname === '/login') return null; // Ne pas afficher pendant le chargement ou sur login

  return (
    <aside className="sidebar">
      <div className="sidebar-logo" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ width: '24px', height: '24px', background: 'var(--accent)', borderRadius: '4px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', fontSize: '14px' }}>K</div>
        Kiveclair Teem
      </div>
      <div className="sidebar-subtitle">Espace de travail interne</div>
      
      <nav>
        <Link href="/" className={`nav-link ${pathname === '/' ? 'active' : ''}`}>
          <span className="nav-icon">📊</span> Accueil
        </Link>
        <Link href="/agenda" className={`nav-link ${pathname === '/agenda' ? 'active' : ''}`}>
          <span className="nav-icon">📅</span> Calendrier
        </Link>
        <Link href="/finances" className={`nav-link ${pathname === '/finances' ? 'active' : ''}`}>
          <span className="nav-icon">💰</span> Finances
        </Link>
        <Link href="/taches" className={`nav-link ${pathname === '/taches' ? 'active' : ''}`}>
          <span className="nav-icon">✅</span> Tâches
        </Link>
        <Link href="/equipe" className={`nav-link ${pathname === '/equipe' ? 'active' : ''}`}>
          <span className="nav-icon">👥</span> Équipe
        </Link>
        <Link href="/documents" className={`nav-link ${pathname === '/documents' ? 'active' : ''}`}>
          <span className="nav-icon">📄</span> Documents
        </Link>
        <Link href="/boite-a-idees" className={`nav-link ${pathname === '/boite-a-idees' ? 'active' : ''}`}>
          <span className="nav-icon">💡</span> Boîte à idées
        </Link>
      </nav>

      <div className="sidebar-footer">
        {currentUser && (
          <Link href="/profil" style={{ textDecoration: 'none' }}>
            <div className="sidebar-user">
              <div className="sidebar-avatar">{currentUser.initials}</div>
              <div className="sidebar-user-info">
                <span className="sidebar-user-name">{currentUser.name.split(' ')[0]}</span>
                <span className="sidebar-user-role">{currentUser.title}</span>
              </div>
            </div>
          </Link>
        )}
        
        <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <button 
            onClick={() => signOut()}
            style={{ width: '100%', background: 'transparent', color: 'var(--sidebar-fg)', border: 'none', padding: '0.25rem', textAlign: 'left', cursor: 'pointer', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            className="nav-link"
          >
            🚪 Déconnexion
          </button>
        </div>
      </div>
    </aside>
  );
}
