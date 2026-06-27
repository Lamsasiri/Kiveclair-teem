"use client";

import { useAuth } from "@/lib/AuthContext";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { FINANCE_SETTING_KEYS, loadFinanceSettings, saveFinanceSettings } from "@/lib/settings";

type Document = {
  id: string;
  title: string;
  category: string;
  file_path: string;
  file_name: string;
  visible_to: string[];
  created_at: string;
};

export default function ProfilPage() {
  const { currentUser } = useAuth();
  
  // Paramètres persistés dans localStorage
  const [budgetAnnuel, setBudgetAnnuel] = useState("6530");
  const [fondsOp, setFondsOp] = useState("1165");
  const [tresorerieBTC, setTresorerieBTC] = useState("0.04634");
  const [tresorerieUsdt, setTresorerieUsdt] = useState("3600");
  const [remunerationPart] = useState("25");
  const [settingsSaved, setSettingsSaved] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("stewart");
  const [isInviting, setIsInviting] = useState(false);
  const [generatedInviteLink, setGeneratedInviteLink] = useState<string | null>(null);

  // Charger les paramètres depuis localStorage au montage
  useEffect(() => {
    void (async () => {
      const settings = await loadFinanceSettings(FINANCE_SETTING_KEYS);
      setBudgetAnnuel(settings.kiveclair_budget_annuel);
      setFondsOp(settings.kiveclair_fonds_op);
      setTresorerieBTC(settings.kiveclair_tresorerie_btc);
      setTresorerieUsdt(settings.kiveclair_tresorerie_usdt);
    })();
  }, []);

  // Sauvegarder automatiquement dans localStorage
  const handleSettingChange = async (
    key: "kiveclair_budget_annuel" | "kiveclair_fonds_op" | "kiveclair_tresorerie_btc" | "kiveclair_tresorerie_usdt",
    value: string,
    setter: (v: string) => void,
  ) => {
    setter(value);
    const error = await saveFinanceSettings({ [key]: value });
    if (error) {
      alert("Erreur lors de la sauvegarde des paramètres : " + error.message);
      return;
    }
    setSettingsSaved(true);
    setTimeout(() => setSettingsSaved(false), 2000);
  };

  const [documents, setDocuments] = useState<Document[]>([]);
  const [documentsError, setDocumentsError] = useState<string | null>(null);

  const fetchDocuments = useCallback(async () => {
    if (!currentUser?.role) return;
    setDocumentsError(null);

    const { data, error } = await supabase
      .from('documents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Erreur récupération documents:", error);
      setDocumentsError("Impossible de charger vos documents.");
      return;
    }

    if (data) setDocuments(data as Document[]);
  }, [currentUser]);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchDocuments();
    });
  }, [fetchDocuments]);

  const handleDownload = async (filePath: string) => {
    const { data, error: signedUrlError } = await supabase.storage.from('documents').createSignedUrl(filePath, 60);
    if (signedUrlError) {
      console.error("Erreur génération URL signée:", signedUrlError);
    }
    if (data) {
      window.open(data.signedUrl, '_blank');
    } else {
      alert("Erreur lors du téléchargement");
    }
  };

  const handleInvite = async () => {
    if (!inviteEmail) return;
    setIsInviting(true);
    setGeneratedInviteLink(null);
    
    try {
      const roleToTitle: Record<string, string> = {
        stewart: "Direction Média",
        evan: "Lead Tech",
        mosengo: "Finance",
        gloire: "Partenariats",
        programme: "Coordination Programme",
        inconnu: "Membre Actif"
      };

      // Récupérer le token de session pour l'authentification serveur
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Session expirée, reconnectez-vous.");

      // Appeler l'API serveur qui envoie l'email via Supabase Admin
      const res = await fetch("/api/invite", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify({
          email: inviteEmail.toLowerCase().trim(),
          role: inviteRole,
          title: roleToTitle[inviteRole] || "Membre"
        })
      });

      const result = await res.json();

      if (!res.ok) throw new Error(result.error || "Erreur serveur");

      if (result.actionLink) {
        setGeneratedInviteLink(result.actionLink);
        alert(`⚠️ L'invitation a été créée avec succès, mais l'envoi automatique de l'e-mail a échoué.\n\nCopiez le lien affiché en bleu sous le formulaire d'invitation pour l'envoyer manuellement.`);
      } else {
        alert(`✅ ${result.message}\n\nRôle attribué : ${roleToTitle[inviteRole] || "Membre"}`);
        setInviteEmail("");
      }
      
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Erreur inconnue";
      alert("Erreur d'invitation: " + msg);
    } finally {
      setIsInviting(false);
    }
  };

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement de la session...</div>;

  const isMiniAdmin = currentUser.role === 'fenelon' || currentUser.role === 'mosengo';

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Mon Profil</h1>
          <p className="page-subtitle">Informations personnelles et documents signés</p>
        </div>
      </div>

      <div className="page-grid">

        {/* Profile card */}
        <div className="card animate-in" style={{ textAlign: 'center' }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: 'linear-gradient(135deg, var(--accent), #f97316)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: '1.75rem', fontWeight: 700, color: 'white',
            margin: '0 auto 1rem',
          }}>{currentUser.initials}</div>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.25rem' }}>{currentUser.name}</h2>
          <p style={{ color: 'var(--secondary)', fontSize: '0.9rem', marginBottom: '1.5rem' }}>{currentUser.title}</p>

          <div style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', padding: '0.5rem 0', borderBottom: '1px solid var(--border-light)' }}>
              <span style={{ color: 'var(--secondary)' }}>Email</span>
              <span style={{ fontWeight: 500 }}>{currentUser.email}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', padding: '0.5rem 0', borderBottom: '1px solid var(--border-light)' }}>
              <span style={{ color: 'var(--secondary)' }}>Rôle</span>
              <span style={{ fontWeight: 500 }}>{currentUser.title}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', padding: '0.5rem 0', borderBottom: '1px solid var(--border-light)' }}>
              <span style={{ color: 'var(--secondary)' }}>Rémunération</span>
              <span style={{ fontWeight: 500 }}>{remunerationPart}% — ${(parseInt(budgetAnnuel) * parseInt(remunerationPart) / 100).toFixed(0)}/an</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Section Documents */}
          <div className="card animate-in" style={{ animationDelay: '0.1s' }}>
            <div className="card-header">
              <span className="card-title">Documents Officiels (Accessibles à tous)</span>
            </div>

            {documentsError && (
              <div style={{ marginBottom: '1rem', padding: '0.9rem 1rem', borderRadius: '8px', backgroundColor: '#fef2f2', color: 'var(--danger)', border: '1px solid rgba(239, 68, 68, 0.25)', fontSize: '0.9rem' }}>
                {documentsError}
              </div>
            )}
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {documents.filter(d => d.visible_to.includes('all')).map(doc => (
                <div key={doc.id} onClick={() => handleDownload(doc.file_path)} style={{
                  display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)',
                  cursor: 'pointer', transition: 'all 0.2s',
                }}>
                  <span style={{ fontSize: '1.5rem' }}>📜</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 600 }}>{doc.title}</span>
                      <span className="badge" style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>
                        {doc.category}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Ajouté le {new Date(doc.created_at).toLocaleDateString('fr-FR')} • Cliquez pour télécharger</p>
                  </div>
                </div>
              ))}
              {documents.filter(d => d.visible_to.includes('all')).length === 0 && (
                <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', textAlign: 'center', padding: '1rem' }}>
                  Aucun document officiel public.
                </p>
              )}
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '1.5rem 0' }} />

            <div className="card-header">
              <span className="card-title">Mes Documents Privés</span>
            </div>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {documents.filter(d => !d.visible_to.includes('all') && d.visible_to.includes(currentUser?.role || '')).map(doc => (
                <div key={doc.id} onClick={() => handleDownload(doc.file_path)} style={{
                  display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.85rem 1rem',
                  borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-light)',
                  cursor: 'pointer', transition: 'all 0.2s',
                }}>
                  <span style={{ fontSize: '1.5rem' }}>📄</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                      <span style={{ fontWeight: 600 }}>{doc.title}</span>
                      <span className="badge" style={{ background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.1rem 0.4rem', fontSize: '0.7rem' }}>
                        {doc.category}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--secondary)' }}>Ajouté le {new Date(doc.created_at).toLocaleDateString('fr-FR')} • Cliquez pour télécharger</p>
                  </div>
                </div>
              ))}
              {documents.filter(d => !d.visible_to.includes('all') && d.visible_to.includes(currentUser?.role || '')).length === 0 && (
                <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', textAlign: 'center', padding: '1rem' }}>
                  Aucun document privé vous concernant.
                </p>
              )}
            </div>
          </div>

          {/* Section Paramètres (Mini-Admin pour Fénelon & Mosengo) */}
          {isMiniAdmin && (
            <div className="card animate-in" style={{ animationDelay: '0.2s', borderLeft: '4px solid var(--info)' }}>
              <div className="card-header">
                <div>
                  <span className="card-title">Paramètres de Gestion Finances</span>
                  <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', textTransform: 'none', letterSpacing: 0 }}>Visible uniquement par Fénelon et Mosengo</p>
                </div>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Trésorerie Principale (BTC)</label>
                    <input type="text" className="form-input" value={tresorerieBTC} onChange={(e) => void handleSettingChange('kiveclair_tresorerie_btc', e.target.value, setTresorerieBTC)} placeholder="Ex: 0.084" />
                    <span style={{ fontSize: '0.7rem', color: 'var(--secondary)' }}>Solde du Cold Wallet en BTC</span>
                  </div>
                  <div className="form-group">
                    <label>Trésorerie Principale (USDT)</label>
                    <input type="text" className="form-input" value={tresorerieUsdt} onChange={(e) => void handleSettingChange('kiveclair_tresorerie_usdt', e.target.value, setTresorerieUsdt)} placeholder="Ex: 240" />
                    <span style={{ fontSize: '0.7rem', color: 'var(--secondary)' }}>Montant USDT/USD affiché sur le tableau de bord</span>
                  </div>
                </div>
                <div className="form-grid">
                  <div className="form-group">
                    <label>Fonds Opérationnel (USDT)</label>
                    <input type="text" className="form-input" value={fondsOp} onChange={(e) => void handleSettingChange('kiveclair_fonds_op', e.target.value, setFondsOp)} placeholder="Ex: 1165" />
                    <span style={{ fontSize: '0.7rem', color: 'var(--secondary)' }}>Solde du Hot Wallet en USDT</span>
                  </div>
                  <div className="form-group">
                    <label>Budget Total Annuel (USD)</label>
                    <input type="number" className="form-input" value={budgetAnnuel} onChange={(e) => void handleSettingChange('kiveclair_budget_annuel', e.target.value, setBudgetAnnuel)} />
                  </div>
                  <div className="form-group">
                    <label>Fonds de Rémunération Annuel (USD)</label>
                    <input type="number" className="form-input" value="15000" disabled />
                  </div>
                </div>
                {settingsSaved && <span style={{ fontSize: '0.75rem', color: 'var(--success)', fontWeight: 600 }}>✓ Paramètres sauvegardés !</span>}
                
                <hr style={{ border: 'none', borderTop: '1px solid var(--border-light)', margin: '0.5rem 0' }} />
                
                <div>
                  <h4 style={{ fontSize: '0.9rem', marginBottom: '0.75rem', color: 'var(--primary)' }}>Couverture Volatilité (Swap)</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginBottom: '1rem' }}>
                    Utilisez cet outil pour enregistrer une conversion du Cold Wallet BTC vers le portefeuille opérationnel USDT.
                  </p>
                  <form 
                    className="form-grid"
                    style={{ alignItems: 'end' }}
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = e.currentTarget;
                      const formData = new FormData(form);
                      const btcVal = String(formData.get("btc") ?? "");
                      const usdtVal = String(formData.get("usdt") ?? "");
                      if (!btcVal || !usdtVal) return;
                      
                      const dateStr = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
                      
                      const { error } = await supabase.from('swaps').insert([{
                        btc_amount: parseFloat(btcVal),
                        usdt_amount: parseFloat(usdtVal),
                        par: currentUser.name.split(' ')[0],
                        date_str: dateStr,
                        created_by: currentUser.id
                      }]);
                      
                      if (error) {
                        alert("Erreur : " + error.message);
                        return;
                      }
                      
                      form.reset();
                      alert("Swap enregistré avec succès !");
                    }}
                  >
                    <div className="form-group">
                      <label>Montant en BTC retiré</label>
                      <input type="text" name="btc" className="form-input" placeholder="Ex: 0.025" required />
                    </div>
                    <div className="form-group">
                      <label>Équivalent reçu en USDT</label>
                      <input type="text" name="usdt" className="form-input" placeholder="Ex: 1500" required />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ padding: '0.75rem 1.5rem', height: '42px', width: '100%', justifyContent: 'center' }}>Enregistrer le Swap</button>
                  </form>
                </div>

              </div>
            </div>
          )}

          {/* Section d'invitation (Réservé à Fénelon) */}
          {currentUser.role === 'fenelon' && (
            <div className="card animate-in" style={{ animationDelay: '0.3s', borderLeft: '4px solid var(--accent)' }}>
              <div className="card-header">
                <div>
                  <span className="card-title">Inviter un Membre</span>
                  <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', textTransform: 'none', letterSpacing: 0 }}>Envoyer un lien magique à un nouveau membre</p>
                </div>
              </div>
              <div className="form-grid" style={{ alignItems: 'end' }}>
                <div className="form-group">
                  <label>Adresse e-mail</label>
                  <input 
                    type="email" 
                    className="form-input" 
                    placeholder="nouveau@kiveclair.com" 
                    value={inviteEmail}
                    onChange={e => setInviteEmail(e.target.value)}
                    disabled={isInviting}
                  />
                </div>
                <div className="form-group">
                  <label>Pôle / Rôle</label>
                  <select 
                    className="form-select" 
                    value={inviteRole}
                    onChange={e => setInviteRole(e.target.value)}
                    disabled={isInviting}
                  >
                    <option value="stewart">Direction Média</option>
                    <option value="evan">Lead Tech</option>
                    <option value="mosengo">Finance</option>
                    <option value="gloire">Partenariats</option>
                    <option value="programme">Coordination Programme</option>
                    <option value="inconnu">Membre Actif</option>
                  </select>
                </div>
                 <button 
                  className="btn btn-primary" 
                  style={{ padding: '0.75rem 1.5rem', height: '42px', width: '100%', justifyContent: 'center' }}
                  onClick={handleInvite}
                  disabled={isInviting || !inviteEmail}
                >
                  {isInviting ? 'Envoi...' : 'Envoyer Invitation'}
                </button>
                {generatedInviteLink && (
                  <div style={{ gridColumn: '1 / -1', marginTop: '1.25rem', padding: '1rem', background: 'var(--primary-light)', border: '1px solid var(--primary)', borderRadius: '8px', width: '100%' }}>
                    <p style={{ fontWeight: 700, color: 'var(--primary)', margin: '0 0 0.5rem 0', fontSize: '0.85rem' }}>🔗 Lien d&apos;invitation généré :</p>
                    <input 
                      type="text" 
                      readOnly 
                      value={generatedInviteLink} 
                      onClick={e => (e.target as HTMLInputElement).select()}
                      className="form-input" 
                      style={{ background: 'white', cursor: 'pointer', width: '100%' }} 
                    />
                    <p style={{ fontSize: '0.75rem', color: 'var(--secondary)', margin: '0.5rem 0 0 0' }}>Cliquez sur le champ pour sélectionner le lien, puis envoyez-le manuellement.</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
