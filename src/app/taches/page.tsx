"use client";

import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import CommentsModal from "@/components/CommentsModal";

type Task = {
  id: string; // uuid
  titre: string;
  detail: string;
  responsable: string;
  deadline: string;
  urgent: boolean;
  statut: "todo" | "progress" | "done";
  created_by?: string;
};

export default function TachesPage() {
  const { currentUser } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [commentingTask, setCommentingTask] = useState<Task | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('tasks')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error("Erreur récupération tâches:", error);
    } else if (data) {
      setTasks(data as Task[]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    queueMicrotask(() => {
      void fetchTasks();
    });
  }, [fetchTasks]);

  const todo = tasks.filter(t => t.statut === "todo");
  const progress = tasks.filter(t => t.statut === "progress");
  const done = tasks.filter(t => t.statut === "done");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !currentUser) return;

    if (editingTask.id === "new") {
      // Create
      const newTaskData = { ...editingTask };
      delete (newTaskData as Partial<Task>).id;
      const { error } = await supabase
        .from('tasks')
        .insert([{ ...newTaskData, created_by: currentUser.id }]);
      if (error) {
        alert("Erreur lors de la création de la tâche : " + error.message);
        return;
      }
      
      // Notification Email
      try {
        await fetch('/api/notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'task_assigned',
            data: {
              titre: editingTask.titre,
              responsable: editingTask.responsable,
              detail: editingTask.detail,
              deadline: editingTask.deadline,
              assigne_par: currentUser.name
            }
          })
        });
      } catch (err) {
        console.error("Erreur notification email:", err);
      }

      fetchTasks();
    } else {
      // Update
      const { error } = await supabase
        .from('tasks')
        .update(editingTask)
        .eq('id', editingTask.id);
      if (error) {
        alert("Erreur lors de la mise à jour de la tâche : " + error.message);
        return;
      }
      fetchTasks();
    }
    
    setEditingTask(null);
  };

  const renderCard = (task: Task) => {
    const priorityClass = task.statut === "done" ? "done" : task.urgent ? "priority-high" : "priority-medium";

    return (
      <div
        key={task.id}
        className={`kanban-card ${priorityClass}`}
        onClick={() => {
          if (currentUser?.role === 'fenelon' || currentUser?.role === 'programme' || task.created_by === currentUser?.id) {
            setEditingTask(task);
          }
        }}
        title={(currentUser?.role === 'fenelon' || currentUser?.role === 'programme' || task.created_by === currentUser?.id) ? "Cliquez pour modifier" : "Lecture seule"}
      >
        <h4 style={{ textDecoration: task.statut === "done" ? 'line-through' : undefined }}>
          {task.titre}
        </h4>
        <p>{task.detail}</p>
        <div className="kanban-card-footer" style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
          <div>
            <span className="kanban-assignee">{task.responsable}</span>
            <span className={`kanban-deadline ${task.urgent ? 'urgent' : ''}`}>{task.deadline}</span>
          </div>
          <button 
            onClick={(e) => { e.stopPropagation(); setCommentingTask(task); }}
            style={{ background: 'transparent', border: '1px solid var(--border-light)', borderRadius: '4px', padding: '0.2rem 0.5rem', fontSize: '0.75rem', cursor: 'pointer', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.25rem' }}
          >
            💬 Discuter
          </button>
        </div>
      </div>
    );
  };

  const newTaskTemplate: Task = { id: "new", titre: "", detail: "", responsable: currentUser?.name.split(' ')[0] || "Fénelon", deadline: "", urgent: false, statut: "todo" };

  if (!currentUser) return <div style={{ padding: '2rem', textAlign: 'center' }}>Chargement de la session...</div>;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Gestion des Tâches</h1>
          <p className="page-subtitle">Suivi des opérations en cours</p>
        </div>
        <button className="btn btn-primary" onClick={() => setEditingTask(newTaskTemplate)}>+ Nouvelle tâche</button>
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--secondary)' }}>Chargement des tâches...</div>
      ) : (
        <div className="kanban-board">
          <div className="kanban-column animate-in">
            <div className="kanban-column-header">
              <span className="kanban-column-title">📋 À Faire</span>
              <span className="kanban-count">{todo.length}</span>
            </div>
            {todo.map(renderCard)}
            <button className="btn btn-ghost" style={{ width: '100%', marginTop: '0.5rem' }} onClick={() => setEditingTask({ ...newTaskTemplate, statut: 'todo' })}>+ Ajouter une tâche</button>
          </div>

          <div className="kanban-column animate-in">
            <div className="kanban-column-header">
              <span className="kanban-column-title">⏳ En Cours</span>
              <span className="kanban-count">{progress.length}</span>
            </div>
            {progress.map(renderCard)}
            <button className="btn btn-ghost" style={{ width: '100%', marginTop: '0.5rem' }} onClick={() => setEditingTask({ ...newTaskTemplate, statut: 'progress' })}>+ Ajouter en cours</button>
          </div>

          <div className="kanban-column animate-in">
            <div className="kanban-column-header">
              <span className="kanban-column-title">✅ Terminé</span>
              <span className="kanban-count">{done.length}</span>
            </div>
            {done.map(renderCard)}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editingTask && (
        <div className="modal-overlay" onClick={() => setEditingTask(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{editingTask.id === "new" ? 'Créer une Tâche' : 'Modifier la Tâche'}</h3>
              <button className="modal-close" onClick={() => setEditingTask(null)}>×</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="form-group">
                  <label>Titre de la tâche</label>
                  <input type="text" className="form-input" value={editingTask.titre} onChange={e => setEditingTask({...editingTask, titre: e.target.value})} autoFocus required />
                </div>
                <div className="form-group">
                  <label>Détails / Description</label>
                  <textarea className="form-textarea" value={editingTask.detail} onChange={e => setEditingTask({...editingTask, detail: e.target.value})}></textarea>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Responsable</label>
                    <select className="form-select" value={editingTask.responsable} onChange={e => setEditingTask({...editingTask, responsable: e.target.value})}>
                      <option>Fénelon</option>
                      <option>Gloire</option>
                      <option>Stewart</option>
                      <option>Mosengo</option>
                      <option>Evan</option>
                      <option>Samson</option>
                      <option>Équipe</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Échéance (Deadline)</label>
                    <input type="text" className="form-input" value={editingTask.deadline} onChange={e => setEditingTask({...editingTask, deadline: e.target.value})} placeholder="Ex: 15 Mai" />
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label>Statut</label>
                    <select className="form-select" value={editingTask.urgent && editingTask.statut === 'todo' ? 'urgent' : editingTask.statut} onChange={e => {
                      const val = e.target.value;
                      if (val === 'urgent') {
                        setEditingTask({...editingTask, statut: 'todo', urgent: true});
                      } else {
                        setEditingTask({...editingTask, statut: val as Task["statut"], urgent: false});
                      }
                    }}>
                      <option value="todo">À Faire</option>
                      <option value="urgent">Urgent (Priorité Haute)</option>
                      <option value="progress">En Cours</option>
                      <option value="done">Terminé</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ justifyContent: 'center' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginTop: '1.5rem' }}>
                      <input type="checkbox" checked={editingTask.urgent} onChange={e => setEditingTask({...editingTask, urgent: e.target.checked})} style={{ width: '1.25rem', height: '1.25rem', accentColor: 'var(--danger)' }} />
                      <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Priorité Haute (Urgent)</span>
                    </label>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                {editingTask.id !== "new" && (currentUser?.role === 'fenelon' || currentUser?.role === 'programme' || editingTask.created_by === currentUser?.id) && (
                  <button type="button" className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={async () => {
                    if (confirm("Supprimer cette tâche ?")) {
                      const { error } = await supabase.from('tasks').delete().eq('id', editingTask.id);
                      if (error) {
                        alert("Erreur lors de la suppression de la tâche : " + error.message);
                        return;
                      }
                      setEditingTask(null);
                      fetchTasks();
                    }
                  }}>Supprimer</button>
                )}
                <div style={{ flex: 1 }}></div>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingTask(null)}>Annuler</button>
                <button type="submit" className="btn btn-primary">Sauvegarder</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Comments Modal */}
      {commentingTask && (
        <CommentsModal 
          isOpen={!!commentingTask}
          onClose={() => setCommentingTask(null)}
          entityId={commentingTask.id}
          entityType="task"
          title={commentingTask.titre}
          description={commentingTask.detail}
        />
      )}
    </div>
  );
}
