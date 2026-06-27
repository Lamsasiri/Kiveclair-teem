"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

type GmailMessage = {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
};

type ChatMessage = {
  sender: "user" | "gemini";
  text: string;
};

export default function RapportPage() {
  const { currentUser } = useAuth();
  const [googleConnected, setGoogleConnected] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(true);
  const [emails, setEmails] = useState<GmailMessage[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);

  // Génération de rapport
  const [reportType, setReportType] = useState<"activity" | "finance">("finance");
  const [exporting, setExporting] = useState<string | null>(null); // 'docs' | 'sheets' | 'slides'
  const [exportUrl, setExportUrl] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Liste des rapports et upload PDF
  const [reports, setReports] = useState<any[]>([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const [reportTitle, setReportTitle] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState(false);

  // 1. Charger les rapports partagés et les profils d'auteurs
  const fetchReports = useCallback(async () => {
    setLoadingReports(true);
    try {
      const { data: profilesData } = await supabase
        .from("profiles")
        .select("id, name");
      
      const pMap: Record<string, string> = {};
      if (profilesData) {
        profilesData.forEach(p => {
          pMap[p.id] = p.name;
        });
        setProfiles(pMap);
      }

      const { data, error } = await supabase
        .from("documents")
        .select("*")
        .eq("category", "Rapport")
        .order("created_at", { ascending: false });

      if (!error && data) {
        setReports(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  // 2. Vérifier si Google est connecté
  const checkGoogleConnection = useCallback(async () => {
    if (!currentUser) return;
    setLoadingGoogle(true);
    try {
      const { data, error } = await supabase
        .from("google_tokens")
        .select("id")
        .eq("user_id", currentUser.id)
        .maybeSingle();

      if (!error && data) {
        setGoogleConnected(true);
        void fetchGmail();
      } else {
        setGoogleConnected(false);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGoogle(false);
    }
  }, [currentUser]);

  // 3. Récupérer les mails via l'API Gmail
  const fetchGmail = async () => {
    if (!currentUser) return;
    setLoadingEmails(true);
    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;
      
      const res = await fetch("/api/google/gmail", {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      
      if (data.success && data.messages) {
        setEmails(data.messages);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingEmails(false);
    }
  };

  useEffect(() => {
    queueMicrotask(() => {
      void checkGoogleConnection();
      void fetchReports();
    });
    if (currentUser) {
      setReportType(currentUser.role === "programme" ? "activity" : "finance");
    }
  }, [currentUser, checkGoogleConnection, fetchReports]);

  // 4. Déposer un rapport PDF
  const handleUploadPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile || !reportTitle || !currentUser) return;

    setUploadingPdf(true);
    setUploadError(null);
    setUploadSuccess(false);

    try {
      const fileExt = pdfFile.name.split('.').pop();
      if (fileExt?.toLowerCase() !== 'pdf') {
        throw new Error("Seuls les fichiers PDF sont acceptés comme rapports.");
      }

      const fileName = `${crypto.randomUUID()}.pdf`;
      const filePath = `documents/${fileName}`;

      // A. Uploader le fichier dans le bucket "documents"
      const { error: uploadError } = await supabase.storage
        .from('documents')
        .upload(filePath, pdfFile);

      if (uploadError) throw uploadError;

      // B. Insérer l'enregistrement en base
      const { error: dbError } = await supabase.from('documents').insert([{
        title: reportTitle,
        category: "Rapport",
        file_path: filePath,
        file_name: pdfFile.name,
        visible_to: ['all'],
        uploaded_by: currentUser.id
      }]);

      if (dbError) throw dbError;

      setUploadSuccess(true);
      setReportTitle("");
      setPdfFile(null);
      
      // Réinitialiser le champ file
      const fileInput = document.getElementById("pdf-file-input") as HTMLInputElement;
      if (fileInput) fileInput.value = "";

      void fetchReports();
    } catch (err: any) {
      console.error(err);
      setUploadError(err.message || "Erreur lors de l'envoi du rapport.");
    } finally {
      setUploadingPdf(false);
    }
  };

  // 5. Consulter/télécharger un rapport PDF
  const handleDownloadReport = async (filePath: string) => {
    try {
      const { data, error: signedUrlError } = await supabase.storage
        .from('documents')
        .createSignedUrl(filePath, 60);

      if (signedUrlError) throw signedUrlError;

      if (data) {
        window.open(data.signedUrl, '_blank');
      }
    } catch (err) {
      console.error(err);
      alert("Erreur lors du téléchargement du rapport");
    }
  };

  // 3. Connecter le compte Google
  const handleConnectGoogle = async () => {
    if (!currentUser) return;
    window.location.href = `/api/auth/google?userId=${currentUser.id}`;
  };

  // 4. Déconnecter Google (supprimer les tokens)
  const handleDisconnectGoogle = async () => {
    if (!currentUser || !confirm("Voulez-vous déconnecter votre compte Google ?")) return;
    setLoadingGoogle(true);
    try {
      const { error } = await supabase
        .from("google_tokens")
        .delete()
        .eq("user_id", currentUser.id);

      if (!error) {
        setGoogleConnected(false);
        setEmails([]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingGoogle(false);
    }
  };

  // 5. Exporter un rapport vers Google Docs / Sheets / Slides
  const handleExport = async (target: "docs" | "sheets" | "slides") => {
    if (!currentUser) return;
    setExporting(target);
    setExportUrl(null);
    setExportError(null);

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      const res = await fetch("/api/google/export", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reportType, exportTarget: target })
      });
      const data = await res.json();

      if (data.success && data.fileUrl) {
        setExportUrl(data.fileUrl);
      } else {
        setExportError(data.error || "Une erreur est survenue lors de la génération du rapport.");
      }
    } catch (err: any) {
      setExportError(err.message || "Erreur réseau.");
    } finally {
      setExporting(null);
    }
  };



  if (!currentUser) return <div style={{ padding: "2rem", textAlign: "center" }}>Chargement...</div>;

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto", paddingBottom: "3rem" }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Rapports & Outils Connectés</h1>
          <p className="page-subtitle">Génération automatique de rapports et intégration Google Workspace / Gemini AI</p>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "2rem", marginBottom: "2rem" }}>
        
        {/* 1. Carte de connexion Google */}
        <div className="card animate-in">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
            <div>
              <h2 style={{ fontSize: "1.2rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.5rem", color: "var(--primary)" }}>
                <span>📁</span> Google Workspace
              </h2>
              <p style={{ color: "var(--secondary)", fontSize: "0.85rem", marginTop: "0.25rem" }}>
                {googleConnected 
                  ? "Votre compte Google est lié avec succès. Les exports Drive et Gmail sont disponibles."
                  : "Connectez votre compte Google pour exporter vers Docs, Sheets, Slides et voir vos e-mails."}
              </p>
            </div>

            {loadingGoogle ? (
              <span style={{ fontSize: "0.9rem", color: "var(--secondary)" }}>Vérification...</span>
            ) : googleConnected ? (
              <button className="btn btn-secondary" onClick={handleDisconnectGoogle} style={{ background: "#fee2e2", color: "#ef4444", border: "1px solid #fecaca" }}>
                🔴 Déconnecter Google
              </button>
            ) : (
              <button className="btn btn-primary" onClick={handleConnectGoogle} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                🔵 Lier mon compte Google
              </button>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr", maxWidth: "800px", margin: "0 auto", gap: "2rem", width: "100%" }}>
        
        {/* Colonne Gauche : Rapports et Gmail */}
        <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
          
          {/* A. Générateur de rapports */}
          <div className="card animate-in">
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem", color: "var(--primary)" }}>📊 Générer un Rapport</h3>
            
            <div className="form-group" style={{ marginBottom: "1.5rem" }}>
              <label style={{ display: "block", marginBottom: "0.25rem", fontWeight: 600 }}>Type de rapport</label>
              <div style={{ padding: "0.5rem 0.75rem", borderRadius: "8px", background: "var(--border-light)", fontSize: "0.9rem", fontWeight: 600, color: "var(--primary)" }}>
                {currentUser.role === "programme" 
                  ? "Prestations & Activités Coordonnées ($15 / activité)" 
                  : "Analyse Financière & Flux de Trésorerie"}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <button 
                onClick={() => handleExport("docs")}
                disabled={!googleConnected || exporting !== null}
                className="btn btn-primary"
                style={{ width: "100%", background: "#3b82f6", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}
              >
                {exporting === "docs" ? "Création du document..." : "📄 Exporter vers Google Docs"}
              </button>

              <button 
                onClick={() => handleExport("sheets")}
                disabled={!googleConnected || exporting !== null}
                className="btn btn-primary"
                style={{ width: "100%", background: "#10b981", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}
              >
                {exporting === "sheets" ? "Création de la feuille..." : "🟢 Exporter vers Google Sheets"}
              </button>

              <button 
                onClick={() => handleExport("slides")}
                disabled={!googleConnected || exporting !== null}
                className="btn btn-primary"
                style={{ width: "100%", background: "#f59e0b", display: "flex", justifyContent: "center", alignItems: "center", gap: "0.5rem" }}
              >
                {exporting === "slides" ? "Création des diapositives..." : "🍊 Exporter vers Google Slides"}
              </button>
            </div>

            {!googleConnected && (
              <p style={{ color: "var(--danger)", fontSize: "0.8rem", marginTop: "1rem", textAlign: "center" }}>
                ⚠️ Veuillez connecter votre compte Google ci-dessus pour activer les exports.
              </p>
            )}

            {exportUrl && (
              <div style={{ marginTop: "1.25rem", padding: "1rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", textAlign: "center" }}>
                <p style={{ color: "#16a34a", fontSize: "0.9rem", fontWeight: 600, marginBottom: "0.5rem" }}>✨ Rapport créé avec succès !</p>
                <a href={exportUrl} target="_blank" rel="noreferrer" className="btn btn-secondary" style={{ padding: "0.4rem 1rem", fontSize: "0.85rem" }}>
                  👁️ Ouvrir sur Google Drive
                </a>
              </div>
            )}

            {exportError && (
              <div style={{ marginTop: "1.25rem", padding: "1rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "8px", color: "var(--danger)", fontSize: "0.85rem" }}>
                {exportError}
              </div>
            )}
          </div>

          {/* B. Widget Gmail Express */}
          {googleConnected && (
            <div className="card animate-in" style={{ flexGrow: 1 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h3 style={{ fontSize: "1.1rem", fontWeight: 700, color: "var(--primary)" }}>📧 Gmail Express</h3>
                <button onClick={fetchGmail} disabled={loadingEmails} style={{ background: "none", border: "none", cursor: "pointer", fontSize: "1.1rem" }} title="Actualiser">🔄</button>
              </div>

              {loadingEmails ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--secondary)" }}>Lecture de vos emails...</div>
              ) : emails.length === 0 ? (
                <div style={{ textAlign: "center", padding: "2rem", color: "var(--secondary)", fontSize: "0.9rem" }}>Aucun email non lu.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  {emails.map(mail => (
                    <div key={mail.id} style={{ padding: "0.75rem", borderRadius: "8px", background: "var(--border-light)", border: "1px solid rgba(0,0,0,0.03)" }}>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.8rem", color: "var(--secondary)", marginBottom: "0.25rem" }}>
                        <span style={{ fontWeight: 700, color: "var(--primary)" }}>{mail.from}</span>
                        <span>{mail.date.substring(0, 16)}</span>
                      </div>
                      <h4 style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--primary)", marginBottom: "0.25rem" }}>{mail.subject}</h4>
                      <p style={{ fontSize: "0.8rem", color: "var(--secondary)", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                        {mail.snippet}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

      </div>

      {/* C. Liste des rapports partagés de l'équipe (Visible et accessible pour tout le monde) */}
      <div className="card animate-in" style={{ maxWidth: "800px", margin: "2rem auto 0" }}>
        <h3 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem", color: "var(--primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span>📂</span> Rapports Partagés de l&apos;Équipe
        </h3>
        <p style={{ color: "var(--secondary)", fontSize: "0.85rem", marginBottom: "1.5rem" }}>
          Retrouvez ici tous les rapports d&apos;activité et d&apos;analyse financière partagés par l&apos;équipe, ainsi que les fichiers PDF importés.
        </p>

        {/* Formulaire d'upload PDF */}
        <form onSubmit={handleUploadPdf} style={{ background: "var(--background)", padding: "1.25rem", borderRadius: "12px", border: "1px solid var(--border-light)", marginBottom: "1.5rem" }}>
          <h4 style={{ fontSize: "0.9rem", fontWeight: 700, marginBottom: "0.75rem", color: "var(--primary)" }}>➕ Déposer un rapport au format PDF</h4>
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "1rem" }}>
              <div className="form-group">
                <label style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.8rem", fontWeight: 600 }}>Titre du rapport</label>
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ex: Rapport d'activité Juin 2026" 
                  value={reportTitle}
                  onChange={e => setReportTitle(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label style={{ display: "block", marginBottom: "0.25rem", fontSize: "0.8rem", fontWeight: 600 }}>Fichier PDF</label>
                <input 
                  type="file" 
                  id="pdf-file-input"
                  accept=".pdf"
                  onChange={e => setPdfFile(e.target.files?.[0] || null)}
                  className="form-input"
                  required
                />
              </div>
            </div>
            <button 
              type="submit" 
              disabled={uploadingPdf || !pdfFile || !reportTitle}
              className="btn btn-primary"
              style={{ alignSelf: "flex-end", padding: "0.6rem 1.5rem", fontSize: "0.85rem" }}
            >
              {uploadingPdf ? "Envoi en cours..." : "Téléverser le rapport"}
            </button>
          </div>

          {uploadSuccess && (
            <p style={{ color: "var(--success)", fontSize: "0.8rem", marginTop: "0.75rem", fontWeight: 600 }}>
              ✓ Le rapport PDF a été mis en ligne et partagé avec succès !
            </p>
          )}
          {uploadError && (
            <p style={{ color: "var(--danger)", fontSize: "0.8rem", marginTop: "0.75rem" }}>
              ⚠️ {uploadError}
            </p>
          )}
        </form>

        {/* Tableau des rapports */}
        {loadingReports ? (
          <p style={{ textAlign: "center", padding: "2rem", color: "var(--secondary)", fontSize: "0.9rem" }}>Chargement des rapports...</p>
        ) : reports.length === 0 ? (
          <p style={{ textAlign: "center", padding: "2rem", color: "var(--secondary)", fontSize: "0.9rem" }}>Aucun rapport partagé disponible.</p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--border-light)", color: "var(--secondary)", fontWeight: 600 }}>
                  <th style={{ padding: "0.75rem 0.5rem" }}>Date</th>
                  <th style={{ padding: "0.75rem 0.5rem" }}>Titre</th>
                  <th style={{ padding: "0.75rem 0.5rem" }}>Auteur</th>
                  <th style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id} style={{ borderBottom: "1px solid var(--border-light)", transition: "background 0.2s" }} className="table-row-hover">
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--secondary)" }}>
                      {new Date(report.created_at).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", fontWeight: 600, color: "var(--primary)" }}>
                      📕 {report.title}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", color: "var(--secondary)" }}>
                      {profiles[report.uploaded_by || ""] || "Collaborateur"}
                    </td>
                    <td style={{ padding: "0.75rem 0.5rem", textAlign: "right" }}>
                      <button 
                        onClick={() => handleDownloadReport(report.file_path)}
                        className="btn btn-secondary"
                        style={{ padding: "0.3rem 0.75rem", fontSize: "0.8rem" }}
                      >
                        👁️ Consulter
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
}
