"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";

const MONTHS = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"
];

const POLES = [
  { key: "bitcoin", label: "🟠 Bitcoin", badge: "bitcoin" },
  { key: "ia", label: "🤖 IA", badge: "ia" },
  { key: "libre", label: "🐧 Libre", badge: "libre" },
  { key: "business", label: "🚀 Business", badge: "business" },
  { key: "special", label: "⭐ Spécial", badge: "bitcoin" },
];

type EventData = {
  id: string;
  date_str: string;
  pole: string;
  sujet: string;
  intervenant: string;
  lieu: string;
  statut: string;
  month_key: string;
};

function getStatusLabel(statut: string) {
  switch (statut) {
    case "done": return <span style={{ color: 'var(--success)', fontWeight: 600, fontSize: '0.85rem' }}>✓ Terminé</span>;
    case "next": return <span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.85rem' }}>● Prochain</span>;
    case "planned": return <span style={{ color: 'var(--secondary)', fontSize: '0.85rem' }}>○ Planifié</span>;
    case "event": return <span style={{ color: 'var(--accent)', fontWeight: 600, fontSize: '0.85rem' }}>★ Événement</span>;
    default: return <span style={{ color: 'var(--secondary)', fontSize: '0.85rem' }}>○ À définir</span>;
  }
}

function getPoleInfo(key: string) {
  return POLES.find(p => p.key === key) || POLES[0];
}

export default function AgendaPage() {
  const { currentUser } = useAuth();
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth()); // 0-indexed
  const [editingEvent, setEditingEvent] = useState<EventData | null>(null);
  const [allEvents, setAllEvents] = useState<EventData[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from('events')
      .select('*')
      .order('created_at', { ascending: true });
    
    if (fetchError) {
      console.error("Erreur récupération événements:", fetchError);
    }
    if (data) setAllEvents(data as EventData[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchEvents();
    });
  }, [fetchEvents]);

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement de la session...</div>;

  const monthKey = `${year}-${month}`;
  // Les anciens seeds de la db n'ont pas de month_key, on filter ceux qui ont month_key ou on fallback sur la logique locale
  const events = allEvents.filter(e => e.month_key === monthKey);

  const canEditAgenda = ['fenelon', 'gloire', 'stewart'].includes(currentUser.role);

  const goToPrev = () => {
    if (month === 0) { setMonth(11); setYear(y => y - 1); }
    else setMonth(m => m - 1);
  };
  const goToNext = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1); }
    else setMonth(m => m + 1);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEvent || !currentUser) return;

    if (editingEvent.id === "new") {
      const newEventData = { ...editingEvent };
      delete (newEventData as Partial<EventData>).id;
      const { error } = await supabase
        .from('events')
        .insert([{ ...newEventData, month_key: monthKey, created_by: currentUser.id }]);
      if (!error) fetchEvents();
    } else {
      const { error } = await supabase
        .from('events')
        .update(editingEvent)
        .eq('id', editingEvent.id);
      if (!error) fetchEvents();
    }
    setEditingEvent(null);
  };

  const handleRowClick = (ev: EventData) => {
    if (!canEditAgenda) return;
    setEditingEvent(ev);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Calendrier des Activités</h1>
          <p className="page-subtitle">Programme des Samedis Kiveclair</p>
        </div>
        {canEditAgenda && (
          <button className="btn btn-primary" onClick={() => setEditingEvent({ id: "new", date_str: "", pole: "bitcoin", sujet: "", intervenant: "", lieu: "Genesis", statut: "tbd", month_key: monthKey })}>
            + Ajouter un événement
          </button>
        )}
      </div>

      <div className="card animate-in">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
            <button className="btn btn-ghost" onClick={goToPrev} style={{ padding: '0.4rem 0.75rem' }}>← Précédent</button>
            <span className="card-title" style={{ fontSize: '1.1rem', textTransform: 'none', letterSpacing: 0, margin: 0 }}>
              {MONTHS[month]} {year}
            </span>
            <button className="btn btn-ghost" onClick={goToNext} style={{ padding: '0.4rem 0.75rem' }}>Suivant →</button>
          </div>
          {!canEditAgenda && <span className="badge" style={{ fontSize: '0.65rem' }}>🔒 Lecture seule</span>}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>Chargement...</div>
        ) : events.length > 0 ? (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Pôle</th>
                  <th>Sujet</th>
                  <th>Intervenant</th>
                  <th>Lieu</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>
                {events.map(ev => {
                  const pole = getPoleInfo(ev.pole);
                  return (
                    <tr
                      key={ev.id}
                      onClick={() => handleRowClick(ev)}
                      style={{ cursor: canEditAgenda ? 'pointer' : 'default', background: ev.statut === 'event' ? 'var(--accent-glow)' : undefined }}
                      title={canEditAgenda ? "Cliquez pour modifier" : ""}
                    >
                      <td data-label="Date" style={{ fontWeight: 600 }}>{ev.date_str}</td>
                      <td data-label="Pôle"><span className={`badge ${pole.badge}`}>{pole.label}</span></td>
                      <td data-label="Sujet">{ev.sujet || '—'}</td>
                      <td data-label="Intervenant">{ev.intervenant}</td>
                      <td data-label="Lieu">{ev.lieu}</td>
                      <td data-label="Statut">{getStatusLabel(ev.statut)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>
            <p style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Aucun événement pour {MONTHS[month]} {year}</p>
          </div>
        )}
      </div>

      <div className="stat-grid" style={{ marginTop: '2rem' }}>
        <div className="stat-card accent animate-in">
          <p className="stat-label">Semaine 1</p>
          <p className="stat-value" style={{ fontSize: '1.25rem' }}>🟠 Bitcoin</p>
        </div>
        <div className="stat-card info animate-in">
          <p className="stat-label">Semaine 2</p>
          <p className="stat-value" style={{ fontSize: '1.25rem' }}>🤖 IA</p>
        </div>
        <div className="stat-card success animate-in">
          <p className="stat-label">Semaine 3</p>
          <p className="stat-value" style={{ fontSize: '1.25rem' }}>🐧 Logiciel Libre</p>
        </div>
        <div className="stat-card animate-in" style={{ position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '3px', background: 'linear-gradient(90deg, #a855f7, #c084fc)' }}></div>
          <p className="stat-label">Semaine 4</p>
          <p className="stat-value" style={{ fontSize: '1.25rem' }}>🚀 Entrepreneuriat</p>
        </div>
      </div>



      {editingEvent && canEditAgenda && (
        <div className="modal-overlay" onClick={() => setEditingEvent(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingEvent.id === "new" ? 'Ajouter un Événement' : 'Modifier l\'Événement'}</h3>
              <button className="modal-close" onClick={() => setEditingEvent(null)}>×</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Sujet / Titre</label>
                  <input type="text" className="form-input" value={editingEvent.sujet} onChange={e => setEditingEvent({...editingEvent, sujet: e.target.value})} autoFocus />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Date</label>
                    <input type="text" className="form-input" value={editingEvent.date_str} onChange={e => setEditingEvent({...editingEvent, date_str: e.target.value})} placeholder="Ex: 03 Mai" />
                  </div>
                  <div className="form-group">
                    <label>Pôle / Thématique</label>
                    <select className="form-select" value={editingEvent.pole} onChange={e => setEditingEvent({...editingEvent, pole: e.target.value})}>
                      {POLES.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
                    </select>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Intervenant</label>
                    <input type="text" className="form-input" value={editingEvent.intervenant} onChange={e => setEditingEvent({...editingEvent, intervenant: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label>Lieu</label>
                    <input type="text" className="form-input" value={editingEvent.lieu} onChange={e => setEditingEvent({...editingEvent, lieu: e.target.value})} />
                  </div>
                </div>
                <div className="form-group">
                  <label>Statut</label>
                  <select className="form-select" value={editingEvent.statut} onChange={e => setEditingEvent({...editingEvent, statut: e.target.value})}>
                    <option value="tbd">À définir</option>
                    <option value="planned">Planifié (Pas encore annoncé)</option>
                    <option value="next">Prochain (Actif)</option>
                    <option value="done">Terminé</option>
                    <option value="event">Événement Spécial</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                {editingEvent.id !== "new" && (
                  <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={async () => {
                    await supabase.from('events').delete().eq('id', editingEvent.id);
                    setEditingEvent(null);
                    fetchEvents();
                  }}>Supprimer</button>
                )}
                <div style={{ flex: 1 }}></div>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingEvent(null)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Sauvegarder</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
