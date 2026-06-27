"use client";

import { useAuth } from "@/lib/AuthContext";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import CommentsModal from "@/components/CommentsModal";
import { isMissingTableError, SYSTEM_IDEA_RESPONSIBLE, SYSTEM_IDEA_STATUS } from "@/lib/compat";

type Proposition = {
  id: string;
  titre: string;
  description: string;
  statut: string;
  created_at: string;
  created_by: string | null;
  profiles?: {
    name: string;
    initials: string;
  };
  source?: "propositions" | "tasks";
};

type FallbackIdeaRow = {
  id: string;
  titre: string;
  detail: string | null;
  deadline: string | null;
  created_at: string;
  created_by: string | null;
};

export default function BoiteAIdeesPage() {
  const { currentUser } = useAuth();
  const [propositions, setPropositions] = useState<Proposition[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  
  // Modal state
  const [selectedProp, setSelectedProp] = useState<Proposition | null>(null);
  const [isNewIdeaModalOpen, setIsNewIdeaModalOpen] = useState(false);

  // Form state
  const [titre, setTitre] = useState("");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchPropositions = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const { data, error: fetchError } = await supabase
      .from('propositions')
      .select('id, titre, description, statut, created_at, created_by')
      .order('created_at', { ascending: false });
    
    if (fetchError) {
      console.error("Erreur récupération propositions:", fetchError);
      if (isMissingTableError(fetchError, "propositions")) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('tasks')
          .select('id, titre, detail, deadline, created_at, created_by')
          .eq('statut', SYSTEM_IDEA_STATUS)
          .eq('responsable', SYSTEM_IDEA_RESPONSIBLE)
          .order('created_at', { ascending: false });

        if (fallbackError) {
          console.error("Erreur récupération propositions de secours:", fallbackError);
          setErrorMessage(`Impossible de charger les propositions pour le moment : ${fallbackError.message}`);
        } else {
          const rows = (fallbackData || []) as FallbackIdeaRow[];
          setPropositions(rows.map((row) => ({
            id: row.id,
            titre: row.titre,
            description: row.detail || "",
            statut: row.deadline || "en attente",
            created_at: row.created_at,
            created_by: row.created_by,
            source: "tasks",
          })));
        }
      } else {
        setErrorMessage(`Impossible de charger les propositions pour le moment : ${fetchError.message}`);
      }
    }
    if (data) {
      const rows = data as Proposition[];
      const profileIds = [...new Set(rows.map((row) => row.created_by).filter(Boolean))] as string[];

      if (profileIds.length === 0) {
        setPropositions(rows);
      } else {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, initials')
          .in('id', profileIds);

        if (profilesError) {
          console.error("Erreur récupération profils propositions:", profilesError);
          setPropositions(rows);
        } else {
          const profilesById = new Map(
            (profilesData || []).map((profile) => [profile.id, {
              name: profile.name,
              initials: profile.initials,
            }]),
          );

          setPropositions(rows.map((row) => ({
            ...row,
            source: "propositions",
            profiles: row.created_by ? profilesById.get(row.created_by) : undefined,
          })));
        }
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchPropositions();
    });
  }, [fetchPropositions]);

  const handleDelete = async (id: string) => {
    if (!confirm("Supprimer cette proposition ?")) return;
    const target = propositions.find((prop) => prop.id === id);
    const { error } = target?.source === "tasks"
      ? await supabase.from('tasks').delete().eq('id', id)
      : await supabase.from('propositions').delete().eq('id', id);
    if (!error) {
      fetchPropositions();
    } else {
      alert("Erreur lors de la suppression : " + error.message);
    }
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
      setIsNewIdeaModalOpen(false);
      
      // Notification Email
      try {
        await fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'new_idea',
            data: {
              titre,
              description,
              auteur: currentUser.name
            }
          })
        });
      } catch (err) {
        console.error("Erreur notification email:", err);
      }

      fetchPropositions();
    } else if (isMissingTableError(error, "propositions")) {
      const { error: fallbackError } = await supabase.from('tasks').insert([{
        titre,
        detail: description,
        responsable: SYSTEM_IDEA_RESPONSIBLE,
        deadline: "en attente",
        urgent: false,
        statut: SYSTEM_IDEA_STATUS,
        created_by: currentUser.id
      }]);

      if (!fallbackError) {
        setTitre("");
        setDescription("");
        setIsNewIdeaModalOpen(false);
        fetchPropositions();
      } else {
        alert("Erreur lors de la création de la proposition : " + fallbackError.message);
      }
    } else {
      alert("Erreur lors de la création de la proposition : " + error.message);
    }
    setIsSubmitting(false);
  };

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement...</div>;

  return (
    <div>
      <div className="page-header" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title">Boîte à Idées</h1>
          <p className="page-subtitle">Proposez et discutez des nouvelles initiatives</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsNewIdeaModalOpen(true)}>
          + Nouvelle Idée
        </button>
      </div>

      <div>
        {/* Liste des propositions */}
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Toutes les idées</span>
          </div>
          
          {loading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--secondary)' }}>Chargement des idées...</div>
          ) : errorMessage ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--danger)', backgroundColor: '#fef2f2', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
              {errorMessage}
            </div>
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
                    <div style={{ fontSize: '0.8rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
                      {(currentUser?.role === 'fenelon' || currentUser?.role === 'programme' || prop.created_by === currentUser?.id) && (
                        <button 
                          onClick={(e) => { e.stopPropagation(); handleDelete(prop.id); }}
                          style={{ background: 'transparent', border: 'none', color: 'var(--danger)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer' }}
                        >
                          🗑️ Supprimer
                        </button>
                      )}
                      <div style={{ color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        💬 Discuter
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {isNewIdeaModalOpen && (
        <div className="modal-overlay" onClick={() => setIsNewIdeaModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Nouvelle proposition</h3>
              <button className="modal-close" onClick={() => setIsNewIdeaModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Titre de l&apos;idée</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Ex: Organiser un hackathon Bitcoin"
                    value={titre}
                    onChange={e => setTitre(e.target.value)}
                    required 
                    autoFocus
                  />
                </div>
                <div className="form-group">
                  <label>Description détaillée</label>
                  <textarea 
                    className="form-input" 
                    placeholder="Décrivez votre idée, les avantages pour l'ASBL, le budget estimé..."
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    rows={3}
                    required 
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setIsNewIdeaModalOpen(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
                  {isSubmitting ? 'Envoi...' : 'Soumettre l\'idée'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
