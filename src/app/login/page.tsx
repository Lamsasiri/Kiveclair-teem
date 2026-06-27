"use client";

import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [showBypass, setShowBypass] = useState(false);
  const [bypassCode, setBypassCode] = useState("");

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          email: email.toLowerCase().trim(),
          bypassCode: showBypass ? bypassCode.trim() : undefined
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Une erreur est survenue lors de l'envoi");
      }

      if (data.redirectUrl) {
        setMessage({ type: 'success', text: 'Connexion de secours réussie ! Redirection...' });
        window.location.href = data.redirectUrl;
      } else {
        setMessage({ type: 'success', text: 'Un lien de connexion a été envoyé à votre adresse email via Resend.' });
      }
    } catch (error: unknown) {
      const text = error instanceof Error ? error.message : 'Une erreur est survenue';
      setMessage({ type: 'error', text });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container animate-in">
      <div className="login-box">
        <div className="login-logo">
          <img src="/logo.png" alt="Kiveclair Logo" style={{ height: '64px', width: 'auto', margin: '0 auto 1rem', display: 'block' }} />
          <h1 className="login-title">Application de Gestion Kiveclair</h1>
          <p className="login-subtitle">Kiveclair Teem</p>
        </div>

        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label>Adresse e-mail</label>
            <input 
              type="email" 
              className="form-input" 
              placeholder="votre.nom@kiveclair.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required 
            />
          </div>

          {showBypass && (
            <div className="form-group animate-in" style={{ marginTop: '1rem' }}>
              <label>Code de connexion de secours</label>
              <input 
                type="password" 
                className="form-input" 
                placeholder="Entrez le code de secours" 
                value={bypassCode}
                onChange={(e) => setBypassCode(e.target.value)}
                required
              />
            </div>
          )}
          
          <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '48px', marginTop: '1.5rem', fontSize: '1rem' }} disabled={loading}>
            {loading ? 'Connexion...' : showBypass ? 'Se connecter directement' : 'Recevoir le lien de connexion'}
          </button>
          
          <div style={{ marginTop: '1rem', textAlign: 'center' }}>
            <button 
              type="button" 
              onClick={() => setShowBypass(!showBypass)} 
              style={{ background: 'transparent', border: 'none', color: 'var(--accent)', fontSize: '0.8rem', cursor: 'pointer', textDecoration: 'underline' }}
            >
              {showBypass ? "Utiliser l'envoi d'e-mail classique" : "Problème d'e-mail ? Connexion de secours"}
            </button>
          </div>
          
          {message && (
            <div style={{ marginTop: '1.5rem', padding: '1rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', background: message.type === 'success' ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', color: message.type === 'success' ? 'var(--success)' : 'var(--danger)', border: `1px solid ${message.type === 'success' ? 'var(--success)' : 'var(--danger)'}` }}>
              {message.text}
            </div>
          )}

          <div style={{ marginTop: '2rem', textAlign: 'center', fontSize: '0.8rem', color: 'var(--secondary)' }}>
            <p>Accès restreint aux membres autorisés.</p>
            <p style={{ marginTop: '0.25rem' }}>Sécurisé par Kiveclair ASBL</p>
          </div>
        </form>
      </div>
    </div>
  );
}
