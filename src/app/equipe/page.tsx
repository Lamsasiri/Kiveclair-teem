"use client";

import Link from "next/link";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

const TEAM = [
  { initials: "FL", name: "Fénelon LAMSASIRI", role: "Direction Générale", color: "linear-gradient(135deg, #f59e0b, #f97316)" },
  { initials: "GW", name: "Gloire WANZAVALERE", role: "Stratégie & Partenariats", color: "linear-gradient(135deg, #3b82f6, #6366f1)" },
  { initials: "SM", name: "Stewart MUHINDO", role: "Direction Média & Programmation", color: "linear-gradient(135deg, #10b981, #14b8a6)" },
  { initials: "MK", name: "Mosengo KIHAMBAMBUKA", role: "Finance", color: "linear-gradient(135deg, #ef4444, #f97316)" },
  { initials: "EM", name: "Evan MUHINDO", role: "Lead Tech & Map BTC", color: "linear-gradient(135deg, #8b5cf6, #a855f7)" },
  { initials: "SH", name: "Samson HANGI", role: "Coordination Programme", color: "linear-gradient(135deg, #ec4899, #f43f5e)" },
];

type VaultItem = {
  id: string;
  name: string;
  username: string;
  type: string;
  password?: string;
};

export default function EquipePage() {
  const { currentUser } = useAuth();
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAddingVault, setIsAddingVault] = useState(false);
  const [editingVault, setEditingVault] = useState<VaultItem | null>(null);

  const fetchVault = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const { data, error: fetchError } = await supabase.from('vault').select('*').order('name');
    if (fetchError) {
      console.error("Erreur récupération coffre-fort:", fetchError);
      setErrorMessage("Impossible de charger le coffre-fort pour le moment.");
    }
    if (data) setVaultItems(data as VaultItem[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchVault();
    });
  }, [fetchVault]);

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement de la session...</div>;

  const handleCopyPassword = (id: string, password?: string) => {
    if (password) {
      navigator.clipboard.writeText(password);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  const handleDeleteVault = async (id: string) => {
    if (!confirm("Supprimer cet accès du coffre-fort ?")) return;
    const { error } = await supabase.from('vault').delete().eq('id', id);
    if (!error) {
      fetchVault();
    } else {
      alert("Erreur lors de la suppression");
    }
  };

  const handleSaveVault = async (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(formData.get("service") ?? "");
    const type = String(formData.get("type") ?? "");
    const username = String(formData.get("identifiant") ?? "");
    const password = String(formData.get("password") ?? "");
    
    // Récupérer les rôles cochés
    const access_roles: string[] = [];
    if (formData.get("role_gloire") !== null) access_roles.push('gloire');
    if (formData.get("role_stewart") !== null) access_roles.push('stewart');
    if (formData.get("role_mosengo") !== null) access_roles.push('mosengo');
    if (formData.get("role_evan") !== null) access_roles.push('evan');
    
    // Fénelon a toujours accès
    if (!access_roles.includes('fenelon')) access_roles.push('fenelon');

    const { error } = await supabase.from('vault').insert([{
      name, type, username, password, access_roles
    }]);

    if (!error) {
      setIsAddingVault(false);
      setEditingVault(null);
      fetchVault();
    } else {
      console.error(error);
      alert("Erreur lors de l'enregistrement");
    }
  };

  const handleUpdateVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVault) return;
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const name = String(formData.get("service") ?? "");
    const type = String(formData.get("type") ?? "");
    const username = String(formData.get("identifiant") ?? "");
    const password = String(formData.get("password") ?? "");

    const { error } = await supabase.from('vault').update({
      name, type, username, password
    }).eq('id', editingVault.id);

    if (!error) {
      setEditingVault(null);
      fetchVault();
    } else {
      alert("Erreur lors de la modification");
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">L&apos;Équipe Kiveclair</h1>
          <p className="page-subtitle">Membres de la direction et accès partagés</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', marginBottom: '3rem' }}>
        {TEAM.map((member) => (
          <Link href="/profil" key={member.initials} style={{ textDecoration: 'none' }}>
            <div className="card animate-in" style={{ cursor: 'pointer', textAlign: 'center', transition: 'all 0.2s', padding: '2rem 1rem' }}>
              <div style={{
                width: 64, height: 64, borderRadius: '50%',
                background: member.color,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '1.25rem', fontWeight: 700, color: 'white',
                margin: '0 auto 1rem',
                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              }}>{member.initials}</div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: '0.25rem', color: 'var(--primary)' }}>{member.name}</h3>
              <p style={{ color: 'var(--secondary)', fontSize: '0.8rem' }}>{member.role}</p>
            </div>
          </Link>
        ))}
      </div>

      {currentUser?.role !== 'programme' && (
        <div className="card animate-in" style={{ animationDelay: '0.3s' }}>
        <div className="card-header" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '1rem' }}>
          <div>
            <span className="card-title">COFFRE-FORT PARTAGÉ</span>
            <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginTop: '0.5rem' }}>
              Accès restreints selon votre pôle d&apos;activité.
            </p>
          </div>
          {['fenelon', 'gloire'].includes(currentUser.role) && (
            <button className="btn btn-secondary" onClick={() => setIsAddingVault(true)} style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}>+ Ajouter un accès</button>
          )}
        </div>
        
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>Ouverture du coffre-fort...</div>
        ) : errorMessage ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--danger)', background: '#fef2f2', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
            {errorMessage}
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Service</th>
                  <th>Catégorie</th>
                  <th>Identifiant</th>
                  <th style={{ textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {vaultItems.map(item => (
                  <tr key={item.id}>
                    <td data-label="Service" style={{ fontWeight: 600 }}>{item.name}</td>
                    <td data-label="Catégorie"><span className="badge" style={{ background: 'var(--border-light)', color: 'var(--secondary)' }}>{item.type}</span></td>
                    <td data-label="Identifiant" style={{ fontFamily: 'monospace' }}>{item.username}</td>
                    <td data-label="Action" style={{ textAlign: 'right' }}>
                      <button 
                        onClick={() => handleCopyPassword(item.id, item.password)}
                        className={`btn ${copiedId === item.id ? 'btn-primary' : 'btn-ghost'}`}
                        style={{ padding: '0.4rem 0.75rem', fontSize: '0.8rem' }}
                      >
                        {copiedId === item.id ? '✓ Copié' : '📋 Copier MDP'}
                      </button>
                      {currentUser.role === 'fenelon' && (
                        <>
                          <button 
                            onClick={() => setEditingVault(item)}
                            className="btn btn-ghost"
                            style={{ padding: '0.4rem 0.5rem', fontSize: '0.8rem', color: 'var(--info)', border: 'none' }}
                            title="Modifier"
                          >
                            ✏️
                          </button>
                          <button 
                            onClick={() => handleDeleteVault(item.id)}
                            className="btn btn-ghost"
                            style={{ padding: '0.4rem 0.5rem', fontSize: '0.8rem', color: 'var(--danger)', border: 'none' }}
                            title="Supprimer définitivement"
                          >
                            🗑️
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {vaultItems.length === 0 && (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', color: 'var(--secondary)', padding: '2rem' }}>
                      Aucun accès partagé pour votre rôle.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
      )}

      {/* Modal d'ajout de mot de passe (Fénelon & Gloire) */}
      {currentUser?.role !== 'programme' && isAddingVault && ['fenelon', 'gloire'].includes(currentUser.role) && (
        <div className="modal-overlay" onClick={() => setIsAddingVault(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Ajouter au Coffre-fort</h3>
              <button className="modal-close" onClick={() => setIsAddingVault(false)}>×</button>
            </div>
            <form onSubmit={handleSaveVault}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Nom du service (ex: Twitter)</label>
                    <input type="text" name="service" className="form-input" required autoFocus />
                  </div>
                  <div className="form-group">
                    <label>Catégorie</label>
                    <select name="type" className="form-select">
                      <option value="Social Media">Social Media</option>
                      <option value="Email">Email</option>
                      <option value="Finance">Finance</option>
                      <option value="Infrastructure">Infrastructure</option>
                      <option value="Sécurité">Sécurité</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Identifiant / Email</label>
                    <input type="text" name="identifiant" className="form-input" required />
                  </div>
                  <div className="form-group">
                    <label>Mot de passe</label>
                    <input type="text" name="password" className="form-input" required />
                  </div>
                </div>
                
                <div className="form-group" style={{ marginTop: '1rem' }}>
                  <label>Rôles autorisés à voir cet accès</label>
                  <p style={{ fontSize: '0.75rem', color: 'var(--secondary)', marginBottom: '0.75rem' }}>
                    Le système masquera automatiquement ce mot de passe pour les autres membres.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input type="checkbox" name="role_fenelon" defaultChecked disabled /> Fénelon (Admin)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input type="checkbox" name="role_gloire" /> Gloire (Partenariats)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input type="checkbox" name="role_stewart" /> Stewart (Média)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input type="checkbox" name="role_mosengo" /> Mosengo (Finance)
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                      <input type="checkbox" name="role_evan" /> Evan (Tech)
                    </label>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setIsAddingVault(false)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Enregistrer l&apos;accès sécurisé</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal d'édition de mot de passe (Fénelon) */}
      {currentUser?.role !== 'programme' && editingVault && currentUser.role === 'fenelon' && (
        <div className="modal-overlay" onClick={() => setEditingVault(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Modifier l&apos;accès</h3>
              <button className="modal-close" onClick={() => setEditingVault(null)}>×</button>
            </div>
            <form onSubmit={handleUpdateVault}>
              <div className="modal-body">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Nom du service</label>
                    <input type="text" name="service" className="form-input" defaultValue={editingVault.name} required autoFocus />
                  </div>
                  <div className="form-group">
                    <label>Catégorie</label>
                    <select name="type" className="form-select" defaultValue={editingVault.type}>
                      <option value="Social Media">Social Media</option>
                      <option value="Email">Email</option>
                      <option value="Finance">Finance</option>
                      <option value="Infrastructure">Infrastructure</option>
                      <option value="Sécurité">Sécurité</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Identifiant / Email</label>
                    <input type="text" name="identifiant" className="form-input" defaultValue={editingVault.username} required />
                  </div>
                  <div className="form-group">
                    <label>Mot de passe</label>
                    <input type="text" name="password" className="form-input" defaultValue={editingVault.password || ''} required />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setEditingVault(null)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Sauvegarder</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
