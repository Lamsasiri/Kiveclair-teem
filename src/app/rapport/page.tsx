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

  // Gemini Chat
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { sender: "gemini", text: "Bonjour ! Je suis l'assistant Gemini. Je peux vous aider à analyser les tâches en cours, lister les meetups, ou résumer vos prestations. Que puis-je faire pour vous aujourd'hui ?" }
  ]);
  const [userInput, setUserInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  // 1. Vérifier si Google est connecté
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

  // 2. Récupérer les mails via l'API Gmail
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
    });
    if (currentUser) {
      setReportType(currentUser.role === "programme" ? "activity" : "finance");
    }
  }, [currentUser, checkGoogleConnection]);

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

  // 6. Envoyer un message au chatbot Gemini
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || sendingChat) return;

    const userText = userInput.trim();
    setUserInput("");
    setChatMessages(prev => [...prev, { sender: "user", text: userText }]);
    setSendingChat(true);

    try {
      const session = await supabase.auth.getSession();
      const token = session.data.session?.access_token;

      const res = await fetch("/api/gemini/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ message: userText })
      });
      const data = await res.json();

      if (data.success && data.reply) {
        setChatMessages(prev => [...prev, { sender: "gemini", text: data.reply }]);
      } else {
        setChatMessages(prev => [...prev, { sender: "gemini", text: data.message || "Erreur de communication avec l'assistant." }]);
      }
    } catch (err: any) {
      setChatMessages(prev => [...prev, { sender: "gemini", text: "Erreur réseau." }]);
    } finally {
      setSendingChat(false);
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

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "2rem" }}>
        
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

        {/* Assistant Gemini - Version Bureau (Masqué sur mobile via .desktop-chat-container) */}
        <div className="card animate-in desktop-chat-container" style={{ display: "flex", flexDirection: "column", height: "600px", border: "1px solid var(--border)", boxShadow: "var(--shadow-md)" }}>
          <div style={{ paddingBottom: "1rem", borderBottom: "1px solid var(--border-light)", marginBottom: "1rem" }}>
            <h3 style={{ fontSize: "1.1rem", fontWeight: 700, margin: 0, color: "var(--primary)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
              <span>🤖</span> Assistant Kiveclair Gemini
            </h3>
            <p style={{ fontSize: "0.8rem", color: "var(--secondary)", margin: "0.25rem 0 0 0" }}>Propulsé par Gemini 1.5 Flash</p>
          </div>
          
          <div style={{ flexGrow: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "1.25rem", padding: "0.5rem", marginBottom: "1rem", background: "var(--surface)" }}>
            {chatMessages.map((msg, i) => (
              <div 
                key={i} 
                style={{ 
                  alignSelf: msg.sender === "user" ? "flex-end" : "flex-start",
                  backgroundColor: msg.sender === "user" ? "var(--primary)" : "var(--border-light)",
                  color: msg.sender === "user" ? "white" : "var(--primary)",
                  padding: "0.85rem 1.25rem",
                  borderRadius: msg.sender === "user" ? "18px 18px 2px 18px" : "18px 18px 18px 2px",
                  maxWidth: "80%",
                  fontSize: "0.9rem",
                  lineHeight: "1.5",
                  whiteSpace: "pre-wrap",
                  boxShadow: "0 2px 5px rgba(0,0,0,0.03)"
                }}
              >
                {msg.text}
              </div>
            ))}
            {sendingChat && (
              <div style={{ alignSelf: "flex-start", backgroundColor: "var(--border-light)", color: "var(--secondary)", padding: "0.85rem 1.25rem", borderRadius: "18px 18px 18px 2px", fontSize: "0.9rem", boxShadow: "0 2px 5px rgba(0,0,0,0.03)" }}>
                Gemini réfléchit... ⏳
              </div>
            )}
          </div>

          <form onSubmit={handleSendMessage} style={{ display: "flex", gap: "0.5rem", borderTop: "1px solid var(--border-light)", paddingTop: "1rem" }}>
            <input 
              type="text" 
              value={userInput}
              onChange={e => setUserInput(e.target.value)}
              placeholder="Posez une question sur vos tâches ou meetups..."
              className="form-input"
              style={{ flexGrow: 1, borderRadius: "24px", paddingLeft: "1.25rem" }}
              disabled={sendingChat}
            />
            <button type="submit" className="btn btn-primary" style={{ borderRadius: "24px", padding: "0 1.5rem" }} disabled={sendingChat || !userInput.trim()}>
              Envoyer
            </button>
          </form>
        </div>

      </div>

      {/* 🤖 Assistant Gemini - Version Mobile (Bouton Flottant & Chat Overlay) */}
      <button 
        className="chat-fab" 
        onClick={() => setMobileChatOpen(true)}
        title="Ouvrir l'assistant IA"
      >
        💬
      </button>

      {mobileChatOpen && (
        <div className="mobile-chat-overlay">
          {/* Header du Chat */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 1.25rem", borderBottom: "1px solid var(--border-light)", background: "var(--primary)", color: "white" }}>
            <div>
              <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span>🤖</span> Assistant Gemini
              </h3>
              <span style={{ fontSize: "0.7rem", opacity: 0.8 }}>Kiveclair Teem AI</span>
            </div>
            <button 
              onClick={() => setMobileChatOpen(false)} 
              style={{ background: "none", border: "none", fontSize: "1.75rem", color: "white", cursor: "pointer", padding: "0.25rem", lineHeight: 1 }}
            >
              ×
            </button>
          </div>
          
          {/* Messages */}
          <div style={{ flexGrow: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: "1rem", padding: "1.25rem", background: "#f8fafc" }}>
            {chatMessages.map((msg, i) => (
              <div 
                key={i} 
                style={{ 
                  alignSelf: msg.sender === "user" ? "flex-end" : "flex-start",
                  backgroundColor: msg.sender === "user" ? "var(--primary)" : "var(--surface)",
                  color: msg.sender === "user" ? "white" : "var(--primary)",
                  padding: "0.85rem 1.15rem",
                  borderRadius: msg.sender === "user" ? "16px 16px 2px 16px" : "16px 16px 16px 2px",
                  maxWidth: "85%",
                  fontSize: "0.88rem",
                  lineHeight: "1.5",
                  whiteSpace: "pre-wrap",
                  boxShadow: "0 2px 6px rgba(0,0,0,0.04)",
                  border: msg.sender === "user" ? "none" : "1px solid var(--border-light)"
                }}
              >
                {msg.text}
              </div>
            ))}
            {sendingChat && (
              <div style={{ alignSelf: "flex-start", backgroundColor: "var(--surface)", color: "var(--secondary)", padding: "0.85rem 1.15rem", borderRadius: "16px 16px 16px 2px", fontSize: "0.88rem", boxShadow: "0 2px 6px rgba(0,0,0,0.04)", border: "1px solid var(--border-light)" }}>
                Gemini réfléchit... ⏳
              </div>
            )}
          </div>

          {/* Formulaire d'envoi */}
          <form 
            onSubmit={handleSendMessage} 
            style={{ 
              display: "flex", 
              gap: "0.5rem", 
              padding: "1rem 1.25rem", 
              borderTop: "1px solid var(--border-light)", 
              background: "var(--surface)", 
              paddingBottom: "calc(1rem + env(safe-area-inset-bottom, 0px))" 
            }}
          >
            <input 
              type="text" 
              value={userInput}
              onChange={e => setUserInput(e.target.value)}
              placeholder="Écrivez un message..."
              className="form-input"
              style={{ flexGrow: 1, borderRadius: "24px", paddingLeft: "1.25rem" }}
              disabled={sendingChat}
            />
            <button 
              type="submit" 
              className="btn btn-primary" 
              style={{ borderRadius: "24px", padding: "0 1.25rem" }} 
              disabled={sendingChat || !userInput.trim()}
            >
              Envoyer
            </button>
          </form>
        </div>
      )}

    </div>
  );
}
