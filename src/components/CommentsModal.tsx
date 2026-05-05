"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { getCommentFallbackKey, isMissingTableError, SYSTEM_COMMENT_STATUS } from "@/lib/compat";

type Comment = {
  id: string;
  content: string;
  created_at: string;
  created_by: string | null;
  profiles?: {
    name: string;
    initials: string;
    title: string;
  };
};

type FallbackCommentRow = {
  id: string;
  detail: string | null;
  created_at: string;
  created_by: string | null;
};

type CommentsModalProps = {
  isOpen: boolean;
  onClose: () => void;
  entityId: string;
  entityType: 'proposition' | 'task';
  title: string;
  description?: string;
  authorName?: string;
  authorInitials?: string;
};

export default function CommentsModal({
  isOpen,
  onClose,
  entityId,
  entityType,
  title,
  description,
  authorName,
  authorInitials
}: CommentsModalProps) {
  const { currentUser } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState("");
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchComments = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const { data, error: fetchError } = await supabase
      .from('comments')
      .select('id, content, created_at, created_by')
      .eq('entity_id', entityId)
      .eq('entity_type', entityType)
      .order('created_at', { ascending: true });

    if (fetchError) {
      console.error("Erreur récupération commentaires:", fetchError);
      setComments([]);
      if (isMissingTableError(fetchError, "comments")) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('tasks')
          .select('id, detail, created_at, created_by')
          .eq('statut', SYSTEM_COMMENT_STATUS)
          .eq('responsable', getCommentFallbackKey(entityType, entityId))
          .order('created_at', { ascending: true });

        if (fallbackError) {
          setErrorMessage(`Impossible de charger les commentaires pour le moment : ${fallbackError.message}`);
        } else {
          setComments(((fallbackData || []) as FallbackCommentRow[]).map((row) => ({
            id: row.id,
            content: row.detail || "",
            created_at: row.created_at,
            created_by: row.created_by,
          })));
          setLoading(false);
          return;
        }
      } else {
        setErrorMessage(`Impossible de charger les commentaires pour le moment : ${fetchError.message}`);
      }
    }
    if (data) {
      const rows = data as Comment[];
      const profileIds = [...new Set(rows.map((row) => row.created_by).filter(Boolean))] as string[];

      if (profileIds.length === 0) {
        setComments(rows);
      } else {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, name, initials, title')
          .in('id', profileIds);

        if (profilesError) {
          console.error("Erreur récupération profils commentaires:", profilesError);
          setComments(rows);
        } else {
          const profilesById = new Map(
            (profilesData || []).map((profile) => [profile.id, {
              name: profile.name,
              initials: profile.initials,
              title: profile.title,
            }]),
          );

          setComments(rows.map((row) => ({
            ...row,
            profiles: row.created_by ? profilesById.get(row.created_by) : undefined,
          })));
        }
      }
    }
    setLoading(false);
  }, [entityId, entityType]);

  useEffect(() => {
    if (isOpen) {
      queueMicrotask(() => {
        void fetchComments();
      });
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => { document.body.style.overflow = 'unset'; };
  }, [isOpen, fetchComments]);

  const handleAddComment = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !currentUser) return;

    const commentData = {
      entity_type: entityType,
      entity_id: entityId,
      content: newComment.trim(),
      created_by: currentUser.id
    };

    const { error } = await supabase.from('comments').insert([commentData]);

    if (!error) {
      setNewComment("");
      void fetchComments();
    } else if (isMissingTableError(error, "comments")) {
      const { error: fallbackError } = await supabase.from('tasks').insert([{
        titre: "Commentaire",
        detail: newComment.trim(),
        responsable: getCommentFallbackKey(entityType, entityId),
        deadline: entityType,
        urgent: false,
        statut: SYSTEM_COMMENT_STATUS,
        created_by: currentUser.id
      }]);

      if (fallbackError) {
        setErrorMessage(`Erreur lors de l'envoi du commentaire : ${fallbackError.message}`);
        return;
      }

      setNewComment("");
      void fetchComments();
    } else {
      setErrorMessage(`Erreur lors de l'envoi du commentaire : ${error.message}`);
    }
  }, [currentUser, entityId, entityType, fetchComments, newComment]);

  if (!isOpen) return null;

  return (
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 1000, padding: '1rem'
    }} onClick={onClose}>
      
      <div 
        onClick={e => e.stopPropagation()}
        style={{
          background: 'white', borderRadius: '16px', width: '100%', maxWidth: '600px',
          maxHeight: '90vh', display: 'flex', flexDirection: 'column',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)', overflow: 'hidden'
        }}
        className="animate-in"
      >
        {/* Header */}
        <div style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.7rem', fontWeight: 700, background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.2rem 0.5rem', borderRadius: '4px', textTransform: 'uppercase' }}>
                {entityType === 'proposition' ? '💡 Proposition' : '✅ Tâche'}
              </span>
              {authorName && (
                <span style={{ fontSize: '0.8rem', color: 'var(--secondary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <div style={{ width: '18px', height: '18px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.6rem', fontWeight: 'bold' }}>
                    {authorInitials || authorName.charAt(0)}
                  </div>
                  Par {authorName}
                </span>
              )}
            </div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>{title}</h2>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', fontSize: '1.5rem', cursor: 'pointer', color: 'var(--secondary)' }}>&times;</button>
        </div>

        {/* Body */}
        <div style={{ padding: '1.5rem', overflowY: 'auto', flex: 1, backgroundColor: '#f8fafc' }}>
          {description && (
            <div style={{ marginBottom: '2rem', padding: '1.25rem', backgroundColor: 'white', borderRadius: '8px', border: '1px solid var(--border-light)', fontSize: '0.95rem', lineHeight: 1.5 }}>
              {description}
            </div>
          )}

          <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem', color: 'var(--text-main)' }}>Commentaires</h3>

          {errorMessage && (
            <div style={{ marginBottom: '1rem', padding: '0.9rem 1rem', borderRadius: '8px', backgroundColor: '#fef2f2', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '0.9rem' }}>
              {errorMessage}
            </div>
          )}
          
          {loading ? (
            <p style={{ textAlign: 'center', color: 'var(--secondary)', fontSize: '0.9rem', padding: '2rem' }}>Chargement...</p>
          ) : comments.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--secondary)', fontSize: '0.9rem', padding: '2rem', backgroundColor: 'white', borderRadius: '8px', border: '1px dashed var(--border-light)' }}>
              Aucun commentaire pour le moment. Soyez le premier à participer !
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {comments.map(c => (
                <div key={c.id} style={{ display: 'flex', gap: '1rem', backgroundColor: 'white', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-light)', boxShadow: '0 2px 4px rgba(0,0,0,0.02)' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'linear-gradient(135deg, var(--primary), var(--accent))', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', flexShrink: 0 }}>
                    {c.profiles?.initials || '?'}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{c.profiles?.name || 'Membre inconnu'}</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>
                        {new Date(c.created_at).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.9rem', lineHeight: 1.4, color: 'var(--text-main)' }}>{c.content}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer / Input */}
        <div style={{ padding: '1.25rem 1.5rem', borderTop: '1px solid var(--border-light)', backgroundColor: 'white' }}>
          <form onSubmit={handleAddComment} style={{ display: 'flex', gap: '0.75rem' }}>
            <input 
              type="text" 
              placeholder="Ajouter un commentaire..." 
              value={newComment}
              onChange={e => setNewComment(e.target.value)}
              className="form-input"
              style={{ flex: 1 }}
            />
            <button type="submit" className="btn btn-primary" disabled={!newComment.trim()}>Envoyer</button>
          </form>
        </div>
      </div>
    </div>
  );
}
