"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

const getEmailRedirectTo = () => {
  if (process.env.NODE_ENV === "development") {
    return window.location.origin;
  }

  return process.env.NEXT_PUBLIC_APP_URL || "https://teem.kiveclair.com";
};

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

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
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Une erreur est survenue lors de l'envoi");
      }

      setMessage({ type: 'success', text: 'Un lien de connexion a été envoyé à votre adresse email via Resend.' });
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
          
          <button type="submit" className="btn btn-primary" style={{ width: '100%', height: '48px', marginTop: '1rem', fontSize: '1rem' }} disabled={loading}>
            {loading ? 'Envoi en cours...' : 'Recevoir le lien de connexion'}
          </button>
          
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
