"use client";

import { useState } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

type ChatMessage = {
  sender: "user" | "gemini";
  text: string;
};

export default function ChatWidget() {
  const { currentUser, loading } = useAuth();
  const [chatOpen, setChatOpen] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    { sender: "gemini", text: "Bonjour ! Je suis l'assistant Gemini de Kiveclair. Je peux vous aider à faire le point sur vos tâches, vos meetups ou vos documents. Que puis-je faire pour vous ?" }
  ]);
  const [userInput, setUserInput] = useState("");
  const [sendingChat, setSendingChat] = useState(false);

  if (loading || !currentUser) return null;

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

  return (
    <>
      {/* 🤖 Assistant Gemini - Bouton Flottant Global (Très visible et fixe sur le côté latéral droit) */}
      <button 
        className="chat-widget-btn" 
        onClick={() => setChatOpen(!chatOpen)}
        title="Assistant Gemini Kiveclair"
        style={{
          background: "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)",
          border: "2px solid rgba(255, 255, 255, 0.2)",
          animation: !chatOpen ? "pulseGlow 2s infinite" : "none"
        }}
      >
        <span style={{ fontSize: "1.6rem" }}>💬</span>
        {!chatOpen && (
          <span style={{
            position: "absolute",
            top: "-2px",
            right: "-2px",
            width: "12px",
            height: "12px",
            borderRadius: "50%",
            background: "#10b981",
            border: "2px solid var(--surface)"
          }} />
        )}
      </button>

      {/* Assistant Gemini - Tiroir Coulissant Latéral */}
      {chatOpen && (
        <div className="chat-widget-drawer">
          {/* Header du Chat */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "1rem 1.25rem", borderBottom: "1px solid var(--border-light)", background: "linear-gradient(to right, #1e3a8a, #3b82f6)", color: "white" }}>
            <div>
              <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: 0, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <span>🤖</span> Assistant Gemini
              </h3>
              <span style={{ fontSize: "0.7rem", opacity: 0.8 }}>Kiveclair Teem AI (Gemini 2.5 Flash)</span>
            </div>
            <button 
              onClick={() => setChatOpen(false)} 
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
    </>
  );
}
