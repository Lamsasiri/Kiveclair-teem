"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/AuthContext";
import { useState, useEffect } from "react";

export default function BottomNav() {
  const pathname = usePathname();
  const { currentUser, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  // Fermer le sous-menu en cas de changement de page
  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  // Ne pas afficher sur la page de connexion, si non connecté ou pendant le chargement
  if (loading || pathname === '/login' || !currentUser) return null;

  // Déterminer si une des options du sous-menu est active
  const isSubMenuActive = ['/finances', '/documents', '/boite-a-idees', '/rapport'].includes(pathname);

  return (
    <>
      {/* Tiroir Popup (Sous-menu mobile) */}
      {menuOpen && (
        <div className="mobile-menu-overlay" onClick={() => setMenuOpen(false)}>
          <div className="mobile-menu-drawer" onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.5rem" }}>
              <span style={{ fontWeight: 700, fontSize: "1rem", color: "var(--primary)" }}>Fonctionnalités</span>
              <button 
                onClick={() => setMenuOpen(false)} 
                style={{ background: "none", border: "none", fontSize: "1.5rem", color: "var(--secondary)", cursor: "pointer", padding: "0.25rem" }}
              >
                ×
              </button>
            </div>
            
            <div className="mobile-menu-grid">
              {currentUser.role !== 'programme' && (
                <Link href="/finances" className="mobile-menu-item">
                  <span style={{ fontSize: "1.5rem" }}>💰</span>
                  <span>Budget</span>
                </Link>
              )}
              
              <Link href="/documents" className="mobile-menu-item">
                <span style={{ fontSize: "1.5rem" }}>📄</span>
                <span>Docs</span>
              </Link>
              
              <Link href="/boite-a-idees" className="mobile-menu-item">
                <span style={{ fontSize: "1.5rem" }}>💡</span>
                <span>Idées</span>
              </Link>
              
              <Link href="/rapport" className="mobile-menu-item">
                <span style={{ fontSize: "1.5rem" }}>📈</span>
                <span>Rapports</span>
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Menu Principal Mobile (Fixe en bas, 4 boutons) */}
      <nav className="bottom-nav">
        <Link href="/" className={`bottom-nav-item ${pathname === '/' ? 'active' : ''}`}>
          <span className="icon">📊</span>
          <span>Accueil</span>
        </Link>
        
        <Link href="/agenda" className={`bottom-nav-item ${pathname === '/agenda' ? 'active' : ''}`}>
          <span className="icon">📅</span>
          <span>Agenda</span>
        </Link>
        
        <Link href="/taches" className={`bottom-nav-item ${pathname === '/taches' ? 'active' : ''}`}>
          <span className="icon">✅</span>
          <span>Tâches</span>
        </Link>
        
        <button 
          onClick={() => setMenuOpen(!menuOpen)} 
          className="bottom-nav-item"
          style={{ 
            background: "none", 
            border: "none", 
            cursor: "pointer", 
            color: menuOpen || isSubMenuActive ? "var(--accent)" : "var(--secondary)",
            outline: "none"
          }}
        >
          <span className="icon">☰</span>
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
}
