"use client";

import { useAuth } from "@/lib/AuthContext";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import CommentsModal from "@/components/CommentsModal";
import { FINANCE_SETTING_KEYS, loadFinanceSettings } from "@/lib/settings";
import { isMissingTableError, SYSTEM_IDEA_RESPONSIBLE, SYSTEM_IDEA_STATUS } from "@/lib/compat";

type Proposition = {
  id: string;
  titre: string;
  description: string;
  statut: string;
  created_at: string;
  created_by: string | null;
  profiles?: {
    name: string;
    initials: string;
  };
};

type FallbackIdeaRow = {
  id: string;
  titre: string;
  detail: string | null;
  deadline: string | null;
  created_at: string;
  created_by: string | null;
};

type EventData = {
  id: string;
  date_str: string;
  pole: string;
  sujet: string | null;
  intervenant: string | null;
  lieu: string | null;
  statut: string;
  created_at: string;
};

type PriorityTask = {
  id: string;
  titre: string;
  detail: string | null;
  responsable: string | null;
  deadline: string | null;
  urgent: boolean;
  statut: string;
  created_at: string;
};

const POLE_LABELS: Record<string, string> = {
  ia: "IA",
  libre: "Logiciel Libre",
  business: "Entrepreneuriat",
  bitcoin: "Bitcoin",
  special: "Spécial",
};

const POLE_BADGES: Record<string, string> = {
  ia: "ia",
  libre: "libre",
  business: "business",
  bitcoin: "bitcoin",
  special: "bitcoin",
};

function getPoleLabel(pole: string) {
  return POLE_LABELS[pole] || pole || "À définir";
}

function getPoleBadge(pole: string) {
  return POLE_BADGES[pole] || "ia";
}

const MONTHS = [
  "janvier", "février", "mars", "avril", "mai", "juin",
  "juillet", "août", "septembre", "octobre", "novembre", "décembre"
];

function getEventSortValue(event: EventData) {
  const normalized = event.date_str.toLowerCase();
  const monthIndex = MONTHS.findIndex((month) => normalized.includes(month));
  if (monthIndex < 0) return Number.MAX_SAFE_INTEGER;

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth();
  const year = monthIndex < currentMonth ? currentYear + 1 : currentYear;
  return year * 12 + monthIndex;
}

function parseSettingNumber(value: string) {
  const parsed = Number(String(value).replace(/[^0-9.-]/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function Home() {
  const { currentUser, loading } = useAuth();
  const [latestProp, setLatestProp] = useState<Proposition | null>(null);
  const [upcomingEvents, setUpcomingEvents] = useState<EventData[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isMeetupModalOpen, setIsMeetupModalOpen] = useState(false);
  const [tresorerieUsdt, setTresorerieUsdt] = useState("240");
  const [budgetAnnuel, setBudgetAnnuel] = useState("6530");
  const [urgentCount, setUrgentCount] = useState(0);
  const [totalSpend, setTotalSpend] = useState(0);
  const [priorityTasks, setPriorityTasks] = useState<PriorityTask[]>([]);
  const [tasksError, setTasksError] = useState<string | null>(null);
  const [doneEventsCount, setDoneEventsCount] = useState(0);

  const fetchLatestProposition = useCallback(async () => {
    if (!currentUser) return;
    const { data, error } = await supabase
      .from('propositions')
      .select('id, titre, description, statut, created_at, created_by')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      console.error("Erreur récupération dernière proposition:", error);
      if (isMissingTableError(error, "propositions")) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from('tasks')
          .select('id, titre, detail, deadline, created_at, created_by')
          .eq('statut', SYSTEM_IDEA_STATUS)
          .eq('responsable', SYSTEM_IDEA_RESPONSIBLE)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (fallbackError || !fallbackData) return;

        const row = fallbackData as FallbackIdeaRow;
        setLatestProp({
          id: row.id,
          titre: row.titre,
          description: row.detail || "",
          statut: row.deadline || "en attente",
          created_at: row.created_at,
          created_by: row.created_by,
        });
      }
      return;
    }

    if (data) {
      const proposition = data as Proposition;
      if (!proposition.created_by) {
        setLatestProp(proposition);
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('name, initials')
        .eq('id', proposition.created_by)
        .maybeSingle();

      if (profileError) {
        console.error("Erreur récupération auteur proposition:", profileError);
        setLatestProp(proposition);
        return;
      }

      setLatestProp({
        ...proposition,
        profiles: profileData || undefined,
      });
    }
  }, [currentUser]);

  const fetchUpcomingEvents = useCallback(async () => {
    if (!currentUser) return;
    setEventsError(null);

    const { data, error } = await supabase
      .from('events')
      .select('id, date_str, pole, sujet, intervenant, lieu, statut, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      console.error("Erreur récupération événements dashboard:", error);
      setEventsError("Impossible de charger les prochains meetups.");
      return;
    }

    const now = new Date();
    const currentMonthValue = now.getFullYear() * 12 + now.getMonth();
    const candidates = (data || [])
      .filter((event) => event.statut !== 'done')
      .filter((event) => event.statut === 'next' || getEventSortValue(event as EventData) >= currentMonthValue)
      .sort((a, b) => {
        if (a.statut === 'next' && b.statut !== 'next') return -1;
        if (b.statut === 'next' && a.statut !== 'next') return 1;
        return getEventSortValue(a as EventData) - getEventSortValue(b as EventData);
      });

    const doneCount = (data || []).filter((event) => event.statut === 'done').length;
    setDoneEventsCount(doneCount);
    setUpcomingEvents(candidates.slice(0, 4) as EventData[]);
  }, [currentUser]);

  const fetchPriorityTasks = useCallback(async () => {
    if (!currentUser) return;
    setTasksError(null);

    const { data, error } = await supabase
      .from('tasks')
      .select('id, titre, detail, responsable, deadline, urgent, statut, created_at')
      .eq('urgent', true)
      .eq('statut', 'todo')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Erreur récupération tâches prioritaires:", error);
      setTasksError("Impossible de charger les tâches prioritaires.");
      return;
    }

    const tasks = (data || []) as PriorityTask[];
    setPriorityTasks(tasks.slice(0, 4));
    setUrgentCount(tasks.length);
  }, [currentUser]);

  const fetchTotalSpend = useCallback(async () => {
    const { data, error } = await supabase
      .from('transactions')
      .select('montant')
      .eq('type', 'debit');

    if (error) {
      console.error("Erreur calcul dépenses dashboard:", error);
      return;
    }

    const total = (data || []).reduce((sum, item: { montant: unknown }) => sum + parseSettingNumber(String(item.montant)), 0);
    setTotalSpend(total);
  }, []);

  useEffect(() => {
    void (async () => {
      await Promise.all([
        fetchLatestProposition(), 
        fetchUpcomingEvents(), 
        fetchPriorityTasks(),
        fetchTotalSpend()
      ]);
      const settings = await loadFinanceSettings(FINANCE_SETTING_KEYS);
      setTresorerieUsdt(settings.kiveclair_tresorerie_usdt);
      setBudgetAnnuel(settings.kiveclair_budget_annuel);
    })();
  }, [fetchLatestProposition, fetchPriorityTasks, fetchUpcomingEvents, fetchTotalSpend]);

  if (loading) return null;
  if (!currentUser) return null;

  const nextMeetup = upcomingEvents[0] || null;
  const tresorerieAmount = parseSettingNumber(tresorerieUsdt);
  const budgetAmount = parseSettingNumber(budgetAnnuel);
  const budgetRestant = Math.max(0, budgetAmount - totalSpend);
  const budgetPercent = budgetAmount > 0 ? Math.round((budgetRestant / budgetAmount) * 100) : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Tableau de bord</h1>
          <p className="page-subtitle">Vue d&apos;ensemble des opérations Kiveclair</p>
        </div>
      </div>

      {/* Stat Cards Row */}
      <div className="stat-grid">
        <div 
          className="stat-card accent animate-in" 
          onClick={() => setIsMeetupModalOpen(true)}
          style={{ cursor: 'pointer', border: '1px solid var(--border)', transition: 'all 0.2s' }}
          onMouseEnter={e => e.currentTarget.style.borderColor = 'var(--accent)'}
          onMouseLeave={e => e.currentTarget.style.borderColor = 'var(--border)'}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p className="stat-label">Prochain meetup</p>
            <span style={{ fontSize: '0.8rem' }}>ℹ️</span>
          </div>
          {nextMeetup ? (
            <>
              <p className="stat-value" style={{ fontSize: '1.5rem' }}>{nextMeetup.date_str}</p>
              <p className="stat-detail">{getPoleLabel(nextMeetup.pole)} — {nextMeetup.sujet || 'Sujet à définir'}</p>
            </>
          ) : (
            <>
              <p className="stat-value" style={{ fontSize: '1rem', color: 'var(--secondary)' }}>Aucun meetup</p>
              <p className="stat-detail">Ajoutez un événement dans l&apos;Agenda</p>
            </>
          )}
        </div>

        {currentUser?.role === 'programme' ? (
          <div className="stat-card success animate-in" style={{ animationDelay: '0.1s' }}>
            <p className="stat-label">Prestations Coordination</p>
            <p className="stat-value">${(doneEventsCount * 50).toLocaleString('en-US')}</p>
            <div className="progress-bar">
              <div className="progress-fill success" style={{ width: '100%' }}></div>
            </div>
            <p className="stat-detail">{doneEventsCount} activités coordonnées ($50/act.)</p>
          </div>
        ) : (
          <div className="stat-card success animate-in" style={{ animationDelay: '0.1s' }}>
            <p className="stat-label">Trésorerie Principale</p>
            <p className="stat-value">${tresorerieAmount.toLocaleString('en-US')}</p>
            <div className="progress-bar">
              <div className="progress-fill accent" style={{ width: `${Math.min(100, budgetPercent)}%` }}></div>
            </div>
            <p className="stat-detail">{budgetPercent}% du budget annuel restant</p>
          </div>
        )}

        <div className="stat-card danger animate-in" style={{ animationDelay: '0.2s' }}>
          <p className="stat-label">Tâches urgentes</p>
          <p className="stat-value">{urgentCount}</p>
          <p className="stat-detail">à compléter ce mois</p>
        </div>

        {/* Dernière Proposition */}
        <div 
          className="stat-card animate-in" 
          style={{ 
            animationDelay: '0.3s', 
            cursor: 'pointer',
            border: '1px solid var(--primary-light)',
            background: 'linear-gradient(to bottom right, #ffffff, #f8fafc)'
          }}
          onClick={() => { if (latestProp) setIsModalOpen(true); }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <p className="stat-label">Dernière Proposition</p>
            {latestProp && (
              <span style={{ fontSize: '0.7rem', fontWeight: 600, background: 'var(--primary-light)', color: 'var(--primary)', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                {latestProp.statut.toUpperCase()}
              </span>
            )}
          </div>
          
          {latestProp ? (
            <>
              <p className="stat-value" style={{ fontSize: '1.1rem', marginTop: '0.5rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {latestProp.titre}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: 'auto', paddingTop: '0.5rem' }}>
                <div style={{ width: '16px', height: '16px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.5rem', fontWeight: 'bold' }}>
                  {latestProp.profiles?.initials || '?'}
                </div>
                <p className="stat-detail" style={{ margin: 0, display: 'flex', justifyContent: 'space-between', width: '100%' }}>
                  <span>Par {latestProp.profiles?.name.split(' ')[0]}</span>
                  <span style={{ color: 'var(--primary)', fontWeight: 600 }}>Discuter</span>
                </p>
              </div>
            </>
          ) : (
            <>
              <p className="stat-value" style={{ fontSize: '1rem', marginTop: '0.5rem', color: 'var(--secondary)' }}>Aucune proposition</p>
              <p className="stat-detail">Soyez le premier à proposer !</p>
            </>
          )}
        </div>
      </div>

      {/* Two column layout */}
      <div className="page-grid">
        
        {/* Agenda Section */}
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Prochains Meetups</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Pôle</th>
                <th>Sujet</th>
                <th>Speaker</th>
              </tr>
            </thead>
            <tbody>
              {eventsError ? (
                <tr>
                  <td colSpan={4} data-label="Erreur" style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger)' }}>
                    {eventsError}
                  </td>
                </tr>
              ) : upcomingEvents.length > 0 ? (
                upcomingEvents.map((event) => (
                  <tr key={event.id}>
                    <td data-label="Date" style={{ fontWeight: 600 }}>{event.date_str}</td>
                    <td data-label="Pôle"><span className={`badge ${getPoleBadge(event.pole)}`} style={{ fontSize: '0.7rem' }}>{getPoleLabel(event.pole)}</span></td>
                    <td data-label="Sujet">{event.sujet || 'À définir'}</td>
                    <td data-label="Speaker">{event.intervenant || 'À confirmer'}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} data-label="Programme" style={{ textAlign: 'center', padding: '2rem', color: 'var(--secondary)' }}>
                    Aucun meetup planifié pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Tasks overview */}
        <div className="card animate-in">
          <div className="card-header">
            <span className="card-title">Tâches prioritaires</span>
          </div>
          {tasksError ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--danger)' }}>
              {tasksError}
            </div>
          ) : priorityTasks.length > 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {priorityTasks.map((task) => (
                <div
                  key={task.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '1rem',
                    padding: '0.9rem 1rem',
                    background: '#fff7ed',
                    border: '1px solid rgba(249, 115, 22, 0.25)',
                    borderRadius: 'var(--radius-sm)'
                  }}
                >
                  <div>
                    <p style={{ fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.25rem' }}>{task.titre}</p>
                    {task.detail && (
                      <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', lineHeight: 1.4 }}>{task.detail}</p>
                    )}
                    <p style={{ fontSize: '0.75rem', color: 'var(--secondary)', marginTop: '0.5rem' }}>
                      {task.responsable || 'Responsable à définir'}
                      {task.deadline ? ` · ${task.deadline}` : ''}
                    </p>
                  </div>
                  <span className="badge" style={{ background: '#fee2e2', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.25)', fontSize: '0.65rem' }}>
                    Urgent
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', textAlign: 'center', padding: '2rem', color: 'var(--secondary)' }}>
              <p>Aucune tâche prioritaire pour le moment.</p>
              <p style={{ fontSize: '0.75rem' }}>Utilisez l&apos;onglet Tâches pour en créer.</p>
            </div>
          )}
        </div>
      </div>

      {latestProp && (
        <CommentsModal 
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          entityId={latestProp.id}
          entityType="proposition"
          title={latestProp.titre}
          description={latestProp.description}
          authorName={latestProp.profiles?.name}
          authorInitials={latestProp.profiles?.initials}
        />
      )}

      {/* Modal Prochain Meetup */}
      {isMeetupModalOpen && nextMeetup && (
        <div className="modal-overlay" onClick={() => setIsMeetupModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Détails du Meetup</h3>
              <button className="modal-close" onClick={() => setIsMeetupModalOpen(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ background: 'var(--surface-hover)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border-light)' }}>
                <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginBottom: '0.25rem' }}>Date et Heure</p>
                <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '1rem' }}>{nextMeetup.date_str}</p>
                
                <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginBottom: '0.25rem' }}>Thématique</p>
                <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '1rem' }}>{getPoleLabel(nextMeetup.pole)}</p>
                
                <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginBottom: '0.25rem' }}>Sujet du jour</p>
                <p style={{ fontWeight: 600, fontSize: '1.1rem', marginBottom: '1rem' }}>{nextMeetup.sujet || 'À définir'}</p>
                
                <p style={{ fontSize: '0.85rem', color: 'var(--secondary)', marginBottom: '0.25rem' }}>Lieu</p>
                <p style={{ fontWeight: 600, fontSize: '1.1rem' }}>{nextMeetup.lieu || 'À confirmer'}</p>
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={() => setIsMeetupModalOpen(false)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
