"use client";

import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/AuthContext";
import { supabase } from "@/lib/supabase";
import { FINANCE_SETTING_KEYS, loadFinanceSettings } from "@/lib/settings";

type Expense = {
  id: string; // uuid
  date_str: string;
  description: string;
  montant: string | number;
  type: "debit" | "credit" | "swap";
  categorie: string;
  par: string;
};

type Swap = {
  id: string;
  date_str?: string;
  swap_date?: string;
  btc?: string;
  btc_amount?: string;
  usdt?: string;
  usdt_amount?: string;
  par?: string;
  done_by?: string;
};

function parseMoney(value: unknown) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }

  const normalized = String(value ?? "").replace(/[^0-9.-]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value: number) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(value);
}

export default function FinancesPage() {
  const { currentUser, loading: authLoading } = useAuth();
  const [editingExp, setEditingExp] = useState<Expense | null>(null);
  const [btcPrice, setBtcPrice] = useState<number | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [swaps, setSwaps] = useState<Swap[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Solde depuis les paramètres (localStorage)
  const [treasuryBTC, setTreasuryBTC] = useState(0.04634);
  const [treasuryUsdt, setTreasuryUsdt] = useState("3600");
  const [fondsOp, setFondsOp] = useState("1165");

  useEffect(() => {
    void (async () => {
      const settings = await loadFinanceSettings(FINANCE_SETTING_KEYS);
      setTreasuryBTC(parseFloat(settings.kiveclair_tresorerie_btc) || 0.04634);
      setTreasuryUsdt(settings.kiveclair_tresorerie_usdt);
      setFondsOp(settings.kiveclair_fonds_op);
    })();
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setErrorMessage(null);
    const [txRes, swapsRes] = await Promise.all([
      supabase.from('transactions').select('*').order('created_at', { ascending: false }),
      supabase.from('swaps').select('*').order('created_at', { ascending: false })
    ]);

    if (txRes.error) {
      console.error("Erreur récupération transactions:", txRes.error);
      setErrorMessage("Impossible de charger les transactions pour le moment.");
    } else if (txRes.data) {
      setExpenses(txRes.data as Expense[]);
    }

    if (swapsRes.error) {
      console.error("Erreur récupération swaps:", swapsRes.error);
      setErrorMessage("Impossible de charger l'historique des swaps pour le moment.");
    } else if (swapsRes.data) {
      setSwaps(swapsRes.data as Swap[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (currentUser) {
      // Appel API Binance pour le prix du BTC en temps réel
      fetch("https://api.binance.com/api/v3/ticker/price?symbol=BTCUSDT")
        .then(res => res.json())
        .then(data => {
          setBtcPrice(parseFloat(data.price));
        })
        .catch(err => console.error("Erreur API Binance", err));
        
      queueMicrotask(() => {
        void fetchData();
      });
    }
  }, [currentUser, fetchData]);

  if (authLoading) return null;
  if (!currentUser) return null;
  if (currentUser.role === 'programme') {
    return (
      <div style={{ padding: '3rem 1.5rem', textAlign: 'center', maxWidth: '600px', margin: '0 auto' }}>
        <h2 style={{ color: 'var(--danger)', marginBottom: '1rem' }}>Accès Non Autorisé</h2>
        <p style={{ color: 'var(--secondary)' }}>
          Désolé, votre rôle de coordination de programme ne vous permet pas de consulter la trésorerie ou les transactions globales de l&apos;ASBL.
        </p>
      </div>
    );
  }

  const isMiniAdmin = currentUser.role === 'fenelon' || currentUser.role === 'mosengo';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingExp || !currentUser) return;
    
    let saveError = null;
    
    if (editingExp.id === "new") {
      const newExp = { ...editingExp };
      delete (newExp as Partial<Expense>).id;
      const { error } = await supabase.from('transactions').insert([{
        ...newExp,
        montant: parseMoney(newExp.montant),
        created_by: currentUser.id
      }]);
      saveError = error;
    } else {
      const { error } = await supabase.from('transactions').update({
        ...editingExp,
        montant: parseMoney(editingExp.montant),
      }).eq('id', editingExp.id);
      saveError = error;
    }
    
    if (saveError) {
      alert("Erreur lors de la sauvegarde : " + saveError.message);
      return;
    }
    
    setEditingExp(null);
    await fetchData();
  };

  const handleRowClick = (exp: Expense) => {
    if (!isMiniAdmin) return;
    setEditingExp(exp);
  };

  const totalSpent = expenses.reduce((acc, curr) => {
    if (curr.type === 'debit') {
      return acc + parseMoney(curr.montant);
    }
    return acc;
  }, 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Finances & Trésorerie</h1>
          <p className="page-subtitle">Gestion du portefeuille et des fonds opérationnels</p>
        </div>
        {isMiniAdmin && (
          <button className="btn btn-primary" onClick={() => setEditingExp({ id: "new", date_str: "", description: "", montant: "", type: "debit", categorie: "Meetup", par: currentUser.name.split(' ')[0] })}>
            + Saisir une transaction
          </button>
        )}
      </div>

      {/* Financial Strategy: BTC vs USDT */}
      <div className="stat-grid">
        <div className="stat-card accent animate-in" style={{ gridColumn: 'span 2', background: 'linear-gradient(135deg, #1e293b, #0f172a)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <p className="stat-label" style={{ color: '#94a3b8' }}>Trésorerie Principale (Cold Wallet)</p>
              <p className="stat-value" style={{ color: 'white', fontSize: '1.75rem' }}>{treasuryBTC} ₿</p>
              <p className="stat-detail" style={{ color: '#cbd5e1', fontSize: '0.75rem' }}>
                ${formatMoney(parseMoney(treasuryUsdt))} USDT enregistré
                {btcPrice ? ` · BTC ≈ $${(treasuryBTC * btcPrice).toLocaleString('en-US', {maximumFractionDigits: 2})}` : ""}
              </p>
            </div>
            <span className="badge bitcoin" style={{ padding: '0.25rem 0.5rem', fontSize: '0.75rem' }}>Bitcoin</span>
          </div>
        </div>

        <div className="stat-card success animate-in">
          <p className="stat-label">Fonds Opérationnel</p>
          <p className="stat-value" style={{ fontSize: '1.5rem' }}>${formatMoney(parseMoney(fondsOp))}</p>
          <p className="stat-detail">USDT (2 mois)</p>
        </div>

        <div className="stat-card info animate-in">
          <p className="stat-label">Dépenses</p>
          <p className="stat-value" style={{ fontSize: '1.5rem' }}>${formatMoney(totalSpent)}</p>
          <p className="stat-detail">Total débits</p>
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>Chargement...</div>
      ) : errorMessage ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--danger)', background: '#fef2f2', borderRadius: '8px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
          {errorMessage}
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem' }}>
          
          {/* Strategy Card & Swap History */}
          <div className="card animate-in" style={{ display: 'flex', flexDirection: 'column' }}>
            <div className="card-header">
              <span className="card-title">Stratégie de couverture</span>
            </div>
            <p style={{ color: 'var(--secondary)', lineHeight: 1.6, marginBottom: '1.5rem' }}>
              Pour éviter l&apos;impact de la volatilité de Bitcoin sur nos opérations, nous effectuons un <strong>Swap vers USDT</strong> pour couvrir 2 mois de budget.
            </p>

            <h4 style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              Historique des Swaps
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {swaps.map(swap => {
                    const btcVal = swap.btc_amount ? `${swap.btc_amount} ₿` : (swap.btc || '?');
                    const usdtVal = swap.usdt_amount ? `$${Number(swap.usdt_amount).toLocaleString('en-US')}` : (swap.usdt || '?');
                const dateVal = swap.date_str || swap.swap_date || '';
                const parVal = swap.par || swap.done_by || '';
                return (
                <div key={swap.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem', background: 'var(--bg)', borderRadius: 'var(--radius-sm)' }}>
                  <div>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600 }}>{btcVal} → {usdtVal}</p>
                    <p style={{ fontSize: '0.7rem', color: 'var(--secondary)' }}>Le {dateVal} par {parVal}</p>
                  </div>
                  <span style={{ fontSize: '1rem' }}>🔄</span>
                </div>
                );
              })}
              {swaps.length === 0 && (
                <p style={{ fontSize: '0.8rem', color: 'var(--secondary)', textAlign: 'center', padding: '1rem' }}>Aucun swap enregistré</p>
              )}
            </div>
          </div>

          {/* Transactions list */}
          <div className="card animate-in">
            <div className="card-header">
              <span className="card-title">Registre des Transactions (USDT)</span>
              {!isMiniAdmin && <span className="badge" style={{ fontSize: '0.65rem' }}>🔒 Lecture seule</span>}
            </div>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Montant</th>
                    <th>Catégorie</th>
                    <th>Par</th>
                  </tr>
                </thead>
                <tbody>
                  {expenses.map(exp => (
                    <tr
                      key={exp.id}
                      onClick={() => handleRowClick(exp)}
                      style={{ cursor: isMiniAdmin ? 'pointer' : 'default' }}
                      title={isMiniAdmin ? "Cliquez pour modifier" : ""}
                    >
                      <td data-label="Date">{exp.date_str}</td>
                      <td data-label="Description">{exp.description}</td>
                      <td style={{ color: exp.type === 'debit' ? 'var(--danger)' : 'var(--success)', fontWeight: 600 }}>
                        {exp.type === 'debit' ? '-' : '+'}${formatMoney(parseMoney(exp.montant))}
                      </td>
                      <td data-label="Catégorie"><span className="badge ia" style={{ fontSize: '0.7rem' }}>{exp.categorie}</span></td>
                      <td data-label="Par">{exp.par}</td>
                    </tr>
                  ))}
                  {expenses.length === 0 && (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', color: 'var(--secondary)' }}>Aucune transaction enregistrée</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* Edit Modal (Visible only for Mosengo/Fenelon) */}
      {editingExp && isMiniAdmin && (
        <div className="modal-overlay" onClick={() => setEditingExp(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingExp.id === "new" ? 'Nouvelle Transaction' : 'Éditer la Transaction'}</h3>
              <button className="modal-close" onClick={() => setEditingExp(null)}>×</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Description</label>
                  <input type="text" className="form-input" value={editingExp.description} onChange={e => setEditingExp({...editingExp, description: e.target.value})} autoFocus />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                <div className="form-group">
                  <label>Montant (USDT)</label>
                  <input type="number" step="0.01" className="form-input" value={editingExp.montant} onChange={e => setEditingExp({...editingExp, montant: e.target.value})} placeholder="Ex: 150" />
                </div>
                  <div className="form-group">
                    <label>Date</label>
                    <input type="text" className="form-input" value={editingExp.date_str} onChange={e => setEditingExp({...editingExp, date_str: e.target.value})} placeholder="Ex: 10 Mai" />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Type</label>
                    <select className="form-select" value={editingExp.type} onChange={e => setEditingExp({...editingExp, type: e.target.value as Expense["type"]})}>
                      <option value="debit">Dépense (-)</option>
                      <option value="credit">Revenu (+)</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Catégorie</label>
                    <input type="text" className="form-input" value={editingExp.categorie} onChange={e => setEditingExp({...editingExp, categorie: e.target.value})} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                {editingExp.id !== "new" && (
                  <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={async () => {
                    const { error } = await supabase.from('transactions').delete().eq('id', editingExp.id);
                    if (error) {
                      alert("Erreur lors de la suppression : " + error.message);
                      return;
                    }
                    setEditingExp(null);
                    fetchData();
                  }}>Supprimer</button>
                )}
                <div style={{ flex: 1 }}></div>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingExp(null)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Sauvegarder</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
