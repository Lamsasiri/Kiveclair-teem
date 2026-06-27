"use client";

import { useAuth } from "@/lib/AuthContext";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";

type Document = {
  id: string;
  title: string;
  category: string;
  file_path: string;
  file_name: string;
  visible_to: string[];
  created_at: string;
  uploaded_by?: string;
};

const CATEGORIES = ["Statut", "Règlement", "Contrat", "Fiche de poste", "PV", "Autre"];

export default function DocumentsAdminPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  
  // Form state
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Autre");
  const [file, setFile] = useState<File | null>(null);
  const [visibleTo, setVisibleTo] = useState<string[]>(['all']);

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error fetching documents:", error);
    } else if (data) {
      setDocuments(data as Document[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (currentUser) {
      queueMicrotask(() => {
        void fetchDocuments();
      });
    }
  }, [currentUser, fetchDocuments]);

  if (authLoading) return null;
  
  // Note: Tous les membres peuvent accéder à cette page pour voir et ajouter des documents.

  const handleCheckboxChange = (role: string) => {
    if (role === 'all') {
      setVisibleTo(['all']);
    } else {
      let newVisibleTo = visibleTo.filter(r => r !== 'all');
      if (newVisibleTo.includes(role)) {
        newVisibleTo = newVisibleTo.filter(r => r !== role);
      } else {
        newVisibleTo.push(role);
      }
      if (newVisibleTo.length === 0) newVisibleTo = ['all'];
      setVisibleTo(newVisibleTo);
    }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !title || !currentUser) return;

    setUploading(true);

    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const filePath = `documents/${fileName}`;

      // 1. Upload file
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      // 2. Insert record
      const { error: dbError } = await supabase.from('documents').insert([{
        title,
        category,
        file_path: filePath,
        file_name: file.name,
        visible_to: visibleTo,
        uploaded_by: currentUser.id
      }]);

      if (dbError) throw dbError;

      setIsModalOpen(false);
      setTitle("");
      setFile(null);
      setVisibleTo(['all']);
      fetchDocuments();
      alert("Document ajouté avec succès !");

    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Erreur inconnue";
      alert("Erreur lors de l'ajout: " + message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, filePath: string) => {
    if (!confirm("Voulez-vous vraiment supprimer ce document ? Il disparaîtra des profils des membres.")) return;

    // 1. Delete from storage
    await supabase.storage.from('documents').remove([filePath]);

    // 2. Delete from db
    const { error } = await supabase.from('documents').delete().eq('id', id);
    
    if (error) {
      alert("Erreur: " + error.message);
    } else {
      fetchDocuments();
    }
  };

  const handleDownload = async (filePath: string) => {
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(filePath, 60);
    if (error || !data) {
      alert("Erreur de téléchargement");
      return;
    }
    window.open(data.signedUrl, '_blank');
  };

  return (
    <div className="animate-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">Gestion Documentaire</h1>
          <p className="page-subtitle">Centralisation des statuts, contrats et règlements</p>
        </div>
        <button className="btn btn-primary" onClick={() => setIsModalOpen(true)}>
          + Ajouter un document
        </button>
      </div>

      <div className="card">
        <div className="card-header">
          <span className="card-title">Tous les documents ({documents.length})</span>
        </div>

        {loading ? (
          <p style={{ padding: '2rem', textAlign: 'center', color: 'var(--secondary)' }}>Chargement...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {documents.map(doc => (
              <div key={doc.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', background: 'var(--bg)', borderRadius: 'var(--radius-sm)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flex: 1 }}>
                  <div style={{ width: '40px', height: '40px', background: 'var(--surface-hover)', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
                    📄
                  </div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 600 }}>{doc.title}</span>
                      <span className="badge" style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>
                        {doc.category}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '1rem', fontSize: '0.8rem', color: 'var(--secondary)' }}>
                      <span>Ajouté le {new Date(doc.created_at).toLocaleDateString('fr-FR')}</span>
                      <span>•</span>
                      <span>
                        Visibilité: {doc.visible_to.includes('all') ? <strong style={{color:'var(--success)'}}>Toute l&apos;équipe</strong> : doc.visible_to.join(', ')}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button onClick={() => handleDownload(doc.file_path)} className="btn btn-ghost" style={{ padding: '0.4rem 0.5rem', color: 'var(--info)', border: 'none' }}>
                    ⬇️
                  </button>
                  {(currentUser?.role === 'fenelon' || doc.uploaded_by === currentUser?.id) && (
                    <button onClick={() => handleDelete(doc.id, doc.file_path)} className="btn btn-ghost" style={{ padding: '0.4rem 0.5rem', color: 'var(--danger)', border: 'none' }}>
                      🗑️
                    </button>
                  )}
                </div>
              </div>
            ))}
            
            {documents.length === 0 && (
              <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>
                <p>Aucun document dans la base de données.</p>
              </div>
            )}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="modal-overlay" onClick={() => !uploading && setIsModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px', width: '95%', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <h3>Ajouter un document officiel</h3>
              {!uploading && <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>}
            </div>
            
            <form onSubmit={handleUpload}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                
                <div className="form-group">
                  <label>Titre du document</label>
                  <input type="text" className="form-input" value={title} onChange={e => setTitle(e.target.value)} required placeholder="Ex: Contrat de partenariat 2026" />
                </div>

                <div className="form-group">
                  <label>Catégorie</label>
                  <select className="form-select" value={category} onChange={e => setCategory(e.target.value)}>
                    {CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                  </select>
                </div>

                <div className="form-group">
                  <label>Fichier (PDF, DOCX)</label>
                  <input type="file" className="form-input" onChange={e => {
                    const selectedFile = e.target.files?.[0] || null;
                    setFile(selectedFile);
                    if (selectedFile && !title) {
                      setTitle(selectedFile.name.split('.').slice(0, -1).join('.'));
                    }
                  }} required accept=".pdf,.doc,.docx" />
                  <span style={{ fontSize: '0.75rem', color: 'var(--secondary)', marginTop: '0.25rem', display: 'block' }}>Max 5 MB</span>
                </div>

                {currentUser?.role === 'fenelon' && (
                  <div className="form-group">
                    <label>Visibilité (Destinataires)</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.5rem', background: 'var(--bg)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', fontWeight: visibleTo.includes('all') ? 600 : 400 }}>
                        <input type="checkbox" checked={visibleTo.includes('all')} onChange={() => handleCheckboxChange('all')} />
                        Toute l&apos;équipe (Document public interne)
                      </label>
                      <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '0.25rem 0' }} />
                      <span style={{ fontSize: '0.75rem', color: 'var(--secondary)', marginBottom: '0.25rem' }}>Ou restreindre à :</span>
                      
                      {['fenelon', 'mosengo', 'stewart', 'gloire', 'evan', 'programme'].map(role => (
                        <label key={role} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                          <input type="checkbox" checked={visibleTo.includes(role)} onChange={() => handleCheckboxChange(role)} />
                          <span style={{ textTransform: 'capitalize' }}>{role}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setIsModalOpen(false)} disabled={uploading}>Annuler</button>
                <button type="submit" className="btn btn-primary" disabled={uploading || !file || !title}>
                  {uploading ? 'Upload en cours...' : 'Sauvegarder et partager'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
