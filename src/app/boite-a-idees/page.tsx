"use client";

import { useAuth } from "@/lib/AuthContext";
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

export default function BoiteAIdeesPage() {
  const { currentUser } = useAuth();
  const [propositions, setPropositions] = useState<Proposition[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modal state
  const [selectedProp, setSelectedProp] = useState<Proposition | null>(null);

  // Form state
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchPropositions();
  }, []);

  const fetchPropositions = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('propositions')
      .select(`
        id, titre, description, statut, created_at,
        profiles (name, initials)
      `)
      .order('created_at', { ascending: false });
    
    if (data) {
      setPropositions(data as unknown as Proposition[]);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !titre || !description) return;

    setIsSubmitting(true);
    const { error } = await supabase.from('propositions').insert([{
      titre,
      description,
      created_by: currentUser.id
    }]);

    if (!error) {
      setTitre("");
      setDescription("");
      fetchPropositions();
    } else {
      alert("Erreur lors de la création de la proposition");
    }
    setIsSubmitting(false);
  };

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Boîte à Idées</h1>
          <p className="page-subtitle">Proposez et discutez des nouvelles initiatives pour Kiveclair</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem', alignItems: 'start' }}>
        
        {/* Formulaire d'ajout */}
        <div className="card animate-in" style={{ position: 'sticky', top: '1.25rem' }}>
          <div className="card-header">
            <span className="card-title">Nouvelle proposition</span>
          </div>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div className="form-group">
              <label>Titre de l'idée</label>
              <input 
                type="text" 
                className="form-input" 
                placeholder="Ex: Organiser un hackathon Bitcoin"
                value={titre}
                onChange={e => setTitre(e.target.value)}
                required 
              />
            </div>
            <div className="form-group">
              <label>Description détaillée</label>
              <textarea 
                className="form-input" 
                placeholder="Décrivez votre idée, les avantages pour l'ASBL, le budget estimé..."
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={5}
                required 
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={isSubmitting} style={{ width: '100%', justifyContent: 'center', marginTop: '0.5rem' }}>
              {isSubmitting ? 'Envoi en cours...' : 'Soumettre l\'idée'}
            </button>
          </form>
        </div>

        {/* Liste des propositions */}
        <div className="card animate-in" style={{ animationDelay: '0.1s' }}>
          <div className="card-header">
            <span className="card-title">Toutes les idées</span>
          </div>
          
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--secondary)' }}>Chargement des idées...</div>
          ) : propositions.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--secondary)', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px dashed var(--border-light)' }}>
              <span style={{ fontSize: '2rem', display: 'block', marginBottom: '1rem' }}>💡</span>
              La boîte à idées est vide.<br/>Soyez le premier à proposer quelque chose !
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {propositions.map(prop => (
                <div 
                  key={prop.id} 
                  onClick={() => setSelectedProp(prop)}
                  style={{ 
                    padding: '1.25rem', border: '1px solid var(--border-light)', borderRadius: '8px', 
                    cursor: 'pointer', transition: 'all 0.2s', backgroundColor: 'white',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.02)'
                  }}
                  onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--primary-light)'}
                  onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border-light)'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem' }}>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>{prop.titre}</h3>
                    <span style={{ 
                      fontSize: '0.75rem', fontWeight: 600, padding: '0.25rem 0.5rem', borderRadius: '4px',
                      backgroundColor: prop.statut === 'en attente' ? '#fef3c7' : (prop.statut === 'approuvée' ? '#dcfce7' : '#fee2e2'),
                      color: prop.statut === 'en attente' ? '#d97706' : (prop.statut === 'approuvée' ? '#16a34a' : '#ef4444')
                    }}>
                      {prop.statut.toUpperCase()}
                    </span>
                  </div>
                  
                  <p style={{ fontSize: '0.9rem', color: 'var(--secondary)', marginBottom: '1rem', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {prop.description}
                  </p>
                  
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid var(--border-light)', paddingTop: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), var(--accent))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: '0.7rem', fontWeight: 'bold' }}>
                        {prop.profiles?.initials || '?'}
                      </div>
                      <span style={{ fontSize: '0.8rem', color: 'var(--secondary)', fontWeight: 500 }}>
                        {prop.profiles?.name || 'Membre'}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                      💬 Discuter
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {selectedProp && (
        <CommentsModal 
          isOpen={!!selectedProp}
          onClose={() => setSelectedProp(null)}
          entityId={selectedProp.id}
          entityType="proposition"
          title={selectedProp.titre}
          description={selectedProp.description}
          authorName={selectedProp.profiles?.name}
          authorInitials={selectedProp.profiles?.initials}
        />
      )}
    </div>
  );
}
