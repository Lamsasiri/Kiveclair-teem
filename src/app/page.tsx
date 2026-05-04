"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import CommentsModal from "@/components/CommentsModal";

type Proposition = {
  id: string;
  titre: string;
  description: string;
  statut: string;
  created_at: string;
  profiles: {
    name: string;
    initials: string;
  };
};

export default function Home() {
  const [latestProp, setLatestProp] = useState<Proposition | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    fetchLatestProposition();
  }, []);

  const fetchLatestProposition = async () => {
    const { data } = await supabase
      .from('propositions')
      .select(`id, titre, description, statut, created_at, profiles(name, initials)`)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    
    if (data) {
      setLatestProp(data as unknown as Proposition);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tableau de bord</h1>
          <p className="page-subtitle">Vue d&apos;ensemble des opérations Kiveclair</p>
        </div>
      </div>

      {/* Stat Cards Row */}
      <div className="stat-grid">
        <div className="stat-card accent animate-in">
          <p className="stat-label">Prochain meetup</p>
          <p className="stat-value" style={{ fontSize: '1.5rem' }}>10 Mai</p>
          <p className="stat-detail">🤖 Pôle Intelligence Artificielle</p>
        </div>

        <div className="stat-card success animate-in" style={{ animationDelay: '0.1s' }}>
          <p className="stat-label">Solde HRF</p>
          <p className="stat-value">$4,250</p>
          <div className="progress-bar">
            <div className="progress-fill accent" style={{ width: '65%' }}></div>
          </div>
          <p className="stat-detail">65% du budget restant</p>
        </div>

        {/* NOUVEAU WIDGET : Dernière Proposition */}
        <div 
          className="stat-card animate-in" 
          style={{ 
            animationDelay: '0.2s', 
            cursor: 'pointer',
            border: '1px solid var(--primary-light)',
            background: 'linear-gradient(to bottom right, #ffffff, #f8fafc)'
          }}
          onClick={() => { if (latestProp) setIsModalOpen(true); }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p className="stat-label">💡 Dernière Idée</p>
            {latestProp && (
              <span style={{ fontSize: '0.7rem', fontWeight: 600, background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                {latestProp.statut.toUpperCase()}
              </span>
            )}
          </div>
          
          {latestProp ? (
            <>
              <p className="stat-value" style={{ fontSize: '1.1rem', marginTop: '0.5rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {latestProp.titre}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.5rem' }}>
                <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.5rem', fontWeight: 'bold' }}>
                  {latestProp.profiles?.initials || '?'}
                </div>
                <p className="stat-detail" style={{ margin: 0, display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span>Par {latestProp.profiles?.name.split(' ')[0]}</span>
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>💬 Discuter</span>
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="stat-value" style={{ fontSize: '1rem', marginTop: '0.5rem', color: 'var(--secondary)' }}>Aucune idée</p>
              <p className="stat-detail">Soyez le premier à proposer !</p>
            </>
          )}
        </div>

        <div className="stat-card danger animate-in" style={{ animationDelay: '0.3s' }}>
          <p className="stat-label">Tâches urgentes</p>
          <p className="stat-value">2</p>
          <p className="stat-detail">à compléter ce mois</p>
        </div>
      </div>

      {/* Two column layout */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '1.25rem' }}>
        
        {/* Upcoming events */}
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Prochains Samedis</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Pôle</th>
                <th>Sujet</th>
                <th>Speaker</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ fontWeight: 600 }}>10 Mai</td>
                <td><span className="badge ia">🤖 IA</span></td>
                <td>Automatisation des processus</td>
                <td>Evan M.</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>17 Mai</td>
                <td><span className="badge bitcoin">🟠 Bitcoin</span></td>
                <td>Lightning pour les marchands</td>
                <td>Fénelon L.</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>24 Mai</td>
                <td><span className="badge libre">🐧 Libre</span></td>
                <td>Alternatives à Microsoft Office</td>
                <td>—</td>
              </tr>
              <tr>
                <td style={{ fontWeight: 600 }}>31 Mai</td>
                <td><span className="badge business">🚀 Business</span></td>
                <td>Lancer son projet numérique</td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Tasks overview */}
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Tâches prioritaires</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: '#fef2f2' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#ef4444', color: 'white', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>URGENT</span>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 600, fontSize: '0.85rem' }}>Rapport financier HRF</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Mosengo • 20 Mai</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: '#fffbeb' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#f59e0b', color: 'white', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>MOYEN</span>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 600, fontSize: '0.85rem' }}>Contrats Bridge</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Gloire • 15 Mai</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: '#f0fdf4' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#10b981', color: 'white', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>FAIT</span>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 600, fontSize: '0.85rem', textDecoration: 'line-through', opacity: 0.6 }}>Lancement Podcast</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Stewart • 5 Mai</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem', borderRadius: 'var(--radius-sm)', background: '#f0fdf4' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, background: '#10b981', color: 'white', padding: '0.15rem 0.4rem', borderRadius: '4px' }}>FAIT</span>
              <div style={{ flex: 1 }}>
                <p style={{ fontWeight: 600, fontSize: '0.85rem', textDecoration: 'line-through', opacity: 0.6 }}>Meetup Lancement V2</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Équipe • 25 Avril</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {latestProp && (
        <CommentsModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          entityId={latestProp.id}
          entityType="proposition"
          title={latestProp.titre}
          description={latestProp.description}
          authorName={latestProp.profiles?.name}
          authorInitials={latestProp.profiles?.initials}
        />
      )}
    </div>
  );
}

