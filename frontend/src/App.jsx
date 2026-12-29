import React, { useCallback, useEffect, useState } from 'react';
import * as api from './services/api';

const PRIORITIES = [
  { value: 'high', label: 'Alta' },
  { value: 'medium', label: 'Media' },
  { value: 'low', label: 'Baja' },
];

const CATEGORIES = ['Trabajo', 'Estudio', 'Personal', 'DevOps'];

const EMPTY_FORM = {
  title: '',
  description: '',
  priority: 'medium',
  category: 'Trabajo',
  dueDate: '',
};

const PRIORITY_LABELS = {
  high: 'Alta',
  medium: 'Media',
  low: 'Baja',
};

export default function App() {
  const [theme, setTheme] = useState(() => localStorage.getItem('taskflow-theme') || 'dark');
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    pending: 0,
    completionRate: 0,
    byPriority: { high: 0, medium: 0, low: 0 },
  });
  const [health, setHealth] = useState({ ok: false, label: 'Conectando...', storage: '', latencyMs: null });
  const [filters, setFilters] = useState({ status: 'all', priority: 'all', category: 'all', q: '' });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('taskflow-theme', theme);
  }, [theme]);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  const loadHealth = useCallback(async () => {
    try {
      const h = await api.getHealth();
      setHealth({
        ok: true,
        label: h.storage === 'mongo' ? 'MongoDB conectado' : 'Memoria local',
        storage: h.storage,
        latencyMs: h.latencyMs,
      });
    } catch {
      setHealth({ ok: false, label: 'API desconectada', storage: '', latencyMs: null });
    }
  }, []);

  const refreshData = useCallback(
    async (activeFilters = filters) => {
      try {
        setLoading(true);
        const [taskList, statsData] = await Promise.all([api.getTasks(activeFilters), api.getStats()]);
        setTasks(taskList);
        setStats(statsData);
      } catch (err) {
        showToast(`Error al cargar tareas: ${err.message}`, 'error');
      } finally {
        setLoading(false);
      }
    },
    [filters, showToast]
  );

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  useEffect(() => {
    const t = setTimeout(() => refreshData(filters), 120);
    return () => clearTimeout(t);
  }, [filters, refreshData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast('Escribe un título para la tarea', 'error');
      return;
    }
    try {
      setSubmitting(true);
      await api.createTask(form);
      setForm(EMPTY_FORM);
      await refreshData(filters);
      showToast('Tarea agregada correctamente');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      await api.toggleTask(id);
      await refreshData(filters);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteTask(id);
      await refreshData(filters);
      showToast('Tarea eliminada');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) {
      showToast('El título no puede estar vacío', 'error');
      return;
    }
    try {
      await api.updateTask(editing._id, {
        title: editing.title,
        description: editing.description,
        priority: editing.priority,
        category: editing.category,
        dueDate: editing.dueDate || '',
        completed: editing.completed,
      });
      setEditing(null);
      await refreshData(filters);
      showToast('Tarea actualizada');
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  return (
    <div className="page">
      <header className="topbar">
        <div className="brand">
          <div className="brand-icon" aria-hidden="true">TF</div>
          <div>
            <h1>TaskFlow</h1>
            <p className="subtitle">Gestor Full-Stack · React + Vite + Express + MongoDB + Docker</p>
          </div>
        </div>

        <div className="topbar-actions">
          <span className={`status-pill ${health.ok ? 'online' : 'offline'}`}>
            <span className="dot" />
            {health.label}
            {health.latencyMs !== null ? ` · ${health.latencyMs}ms` : ''}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
            aria-label="Cambiar tema"
          >
            {theme === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          </button>
        </div>
      </header>

      <main className="container">
        <section className="kpi-grid" aria-label="Resumen de tareas">
          <article className="kpi-card">
            <span className="kpi-label">Total</span>
            <strong className="kpi-value">{stats.total}</strong>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Pendientes</span>
            <strong className="kpi-value accent-amber">{stats.pending}</strong>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Completadas</span>
            <strong className="kpi-value accent-green">{stats.completed}</strong>
          </article>
          <article className="kpi-card">
            <span className="kpi-label">Alta prioridad (pend.)</span>
            <strong className="kpi-value accent-red">{stats.byPriority.high}</strong>
          </article>
        </section>

        <div className="progress-card">
          <div className="progress-meta">
            <span>Progreso general</span>
            <strong>{stats.completionRate}%</strong>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${stats.completionRate}%` }} />
          </div>
        </div>

        <section className="card form-card">
          <h2>Nueva tarea</h2>
          <form onSubmit={handleCreate} className="task-form">
            <div className="form-row main-row">
              <input
                type="text"
                placeholder="Título de la tarea..."
                maxLength={120}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                required
              />
              <button type="submit" className="btn-primary" disabled={submitting}>
                {submitting ? 'Guardando...' : '+ Agregar'}
              </button>
            </div>
            <textarea
              rows={2}
              placeholder="Descripción opcional..."
              maxLength={600}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
            <div className="form-row options-row">
              <label>
                Prioridad
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                >
                  {PRIORITIES.map((p) => (
                    <option key={p.value} value={p.value}>{p.label}</option>
                  ))}
                </select>
              </label>
              <label>
                Categoría
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label>
                Fecha límite
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                />
              </label>
            </div>
          </form>
        </section>

        <section className="card toolbar-card">
          <div className="status-tabs" role="tablist">
            {[
              { id: 'all', label: 'Todas' },
              { id: 'pending', label: 'Pendientes' },
              { id: 'completed', label: 'Completadas' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={filters.status === tab.id}
                className={`tab-btn ${filters.status === tab.id ? 'active' : ''}`}
                onClick={() => setFilters({ ...filters, status: tab.id })}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="filter-controls">
            <input
              type="search"
              placeholder="Buscar tareas..."
              value={filters.q}
              onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            />
            <select
              value={filters.priority}
              onChange={(e) => setFilters({ ...filters, priority: e.target.value })}
              aria-label="Filtrar por prioridad"
            >
              <option value="all">Prioridad: Todas</option>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              aria-label="Filtrar por categoría"
            >
              <option value="all">Categoría: Todas</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
        </section>

        <section className="task-list" aria-label="Lista de tareas">
          {loading ? (
            <div className="empty-state">Cargando tareas...</div>
          ) : tasks.length === 0 ? (
            <div className="empty-state">No hay tareas que coincidan con tus filtros.</div>
          ) : (
            tasks.map((task) => (
              <article key={task._id} className={`task-item ${task.completed ? 'completed' : ''}`}>
                <button
                  type="button"
                  className={`check-btn ${task.completed ? 'checked' : ''}`}
                  onClick={() => handleToggle(task._id)}
                  aria-label={task.completed ? 'Marcar como pendiente' : 'Marcar como completada'}
                >
                  {task.completed ? '✓' : ''}
                </button>

                <div className="task-body">
                  <div className="task-head">
                    <h3>{task.title}</h3>
                    <div className="badges">
                      <span className={`pill prio-${task.priority}`}>
                        {PRIORITY_LABELS[task.priority] || task.priority}
                      </span>
                      <span className="pill cat-pill">{task.category}</span>
                      {task.dueDate && <span className="pill date-pill">{task.dueDate}</span>}
                    </div>
                  </div>
                  {task.description && <p className="task-desc">{task.description}</p>}
                </div>

                <div className="task-actions">
                  <button
                    type="button"
                    className="btn-ghost btn-sm"
                    onClick={() => setEditing({ ...task })}
                  >
                    Editar
                  </button>
                  <button
                    type="button"
                    className="btn-danger btn-sm"
                    onClick={() => handleDelete(task._id)}
                  >
                    Eliminar
                  </button>
                </div>
              </article>
            ))
          )}
        </section>
      </main>

      {editing && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Editar tarea">
          <div className="modal-card">
            <h2>Editar tarea</h2>
            <form onSubmit={handleSaveEdit} className="task-form">
              <label>
                Título
                <input
                  type="text"
                  maxLength={120}
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  required
                />
              </label>
              <label>
                Descripción
                <textarea
                  rows={3}
                  maxLength={600}
                  value={editing.description || ''}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </label>
              <div className="form-row options-row">
                <label>
                  Prioridad
                  <select
                    value={editing.priority}
                    onChange={(e) => setEditing({ ...editing, priority: e.target.value })}
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Categoría
                  <select
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Fecha límite
                  <input
                    type="date"
                    value={editing.dueDate || ''}
                    onChange={(e) => setEditing({ ...editing, dueDate: e.target.value })}
                  />
                </label>
              </div>
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={Boolean(editing.completed)}
                  onChange={(e) => setEditing({ ...editing, completed: e.target.checked })}
                />
                <span>Marcar como completada</span>
              </label>
              <div className="modal-actions">
                <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                  Cancelar
                </button>
                <button type="submit" className="btn-primary">Guardar cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
