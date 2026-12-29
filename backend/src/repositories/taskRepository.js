const mongoose = require('mongoose');
const { Task } = require('../models/Task');

class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
    this.status = 400;
  }
}

function buildStats(tasks) {
  const total = tasks.length;
  const completed = tasks.filter((t) => t.completed).length;
  const pending = total - completed;
  const completionRate = total === 0 ? 0 : Math.round((completed / total) * 100);
  const byPriority = {
    high: tasks.filter((t) => t.priority === 'high' && !t.completed).length,
    medium: tasks.filter((t) => t.priority === 'medium' && !t.completed).length,
    low: tasks.filter((t) => t.priority === 'low' && !t.completed).length,
  };
  return { total, completed, pending, completionRate, byPriority };
}

function applyFilters(tasks, filters = {}) {
  const { status = 'all', priority = 'all', category = 'all', q = '' } = filters;
  const query = q.trim().toLowerCase();

  return tasks.filter((task) => {
    if (status === 'pending' && task.completed) return false;
    if (status === 'completed' && !task.completed) return false;
    if (priority !== 'all' && task.priority !== priority) return false;
    if (category !== 'all' && task.category !== category) return false;
    if (query) {
      const hay = `${task.title} ${task.description} ${task.category}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });
}

class MongoTaskRepository {
  async findAll(filters = {}) {
    const query = {};
    if (filters.status === 'pending') query.completed = false;
    if (filters.status === 'completed') query.completed = true;
    if (filters.priority && filters.priority !== 'all') query.priority = filters.priority;
    if (filters.category && filters.category !== 'all') query.category = filters.category;

    if (filters.q && filters.q.trim()) {
      const escaped = filters.q.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      query.$or = [{ title: regex }, { description: regex }, { category: regex }];
    }

    const docs = await Task.find(query).sort({ createdAt: -1 }).lean();
    return docs.map((d) => ({ ...d, _id: String(d._id) }));
  }

  async getStats() {
    const docs = await Task.find({}, { completed: 1, priority: 1 }).lean();
    return buildStats(docs);
  }

  async create(data) {
    const task = new Task(data);
    await task.save();
    const obj = task.toObject();
    return { ...obj, _id: String(obj._id) };
  }

  assertValidId(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new ValidationError('ID de tarea inválido');
    }
  }

  async update(id, data) {
    this.assertValidId(id);
    const updated = await Task.findByIdAndUpdate(id, { $set: data }, { new: true, runValidators: true }).lean();
    return updated ? { ...updated, _id: String(updated._id) } : null;
  }

  async toggle(id) {
    this.assertValidId(id);
    const task = await Task.findById(id);
    if (!task) return null;
    task.completed = !task.completed;
    await task.save();
    const obj = task.toObject();
    return { ...obj, _id: String(obj._id) };
  }

  async remove(id) {
    this.assertValidId(id);
    const deleted = await Task.findByIdAndDelete(id).lean();
    return deleted ? { ...deleted, _id: String(deleted._id) } : null;
  }

  isHealthy() {
    return mongoose.connection.readyState === 1;
  }
}

class MemoryTaskRepository {
  constructor({ seed = false } = {}) {
    this.counter = 1;
    this.tasks = [];

    if (seed) {
      const now = Date.now();
      const samples = [
        {
          title: 'Revisar docker-compose.yml y healthchecks',
          description: 'Confirmar que frontend espere a backend healthy y mongodb tenga volumen persistente.',
          priority: 'high',
          category: 'DevOps',
          completed: false,
          dueDate: new Date(now + 2 * 86400000).toISOString().slice(0, 10),
        },
        {
          title: 'Preparar demo del portafolio GitHub',
          description: 'Probar creación, filtros por prioridad y toggle de tareas en modo local.',
          priority: 'medium',
          category: 'Trabajo',
          completed: false,
          dueDate: new Date(now + 4 * 86400000).toISOString().slice(0, 10),
        },
        {
          title: 'Migrar React a Vite + Nginx reverse proxy',
          description: 'Se eliminó react-scripts 5 y se corrigió la ruta /api para evitar errores CORS.',
          priority: 'low',
          category: 'Estudio',
          completed: true,
          dueDate: new Date(now - 86400000).toISOString().slice(0, 10),
        },
      ];

      samples.forEach((item, idx) => {
        const ts = new Date(now - (idx + 1) * 3600000).toISOString();
        this.tasks.push({
          _id: `mem-${this.counter++}`,
          ...item,
          createdAt: ts,
          updatedAt: ts,
        });
      });
    }
  }

  async findAll(filters = {}) {
    const sorted = [...this.tasks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    return applyFilters(sorted, filters);
  }

  async getStats() {
    return buildStats(this.tasks);
  }

  async create(data) {
    const ts = new Date().toISOString();
    const task = {
      _id: `mem-${this.counter++}`,
      title: data.title,
      description: data.description || '',
      priority: data.priority || 'medium',
      category: data.category || 'Trabajo',
      completed: Boolean(data.completed),
      dueDate: data.dueDate || '',
      createdAt: ts,
      updatedAt: ts,
    };
    this.tasks.push(task);
    return { ...task };
  }

  async update(id, data) {
    const idx = this.tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    const updated = {
      ...this.tasks[idx],
      ...data,
      updatedAt: new Date().toISOString(),
    };
    this.tasks[idx] = updated;
    return { ...updated };
  }

  async toggle(id) {
    const idx = this.tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    const updated = {
      ...this.tasks[idx],
      completed: !this.tasks[idx].completed,
      updatedAt: new Date().toISOString(),
    };
    this.tasks[idx] = updated;
    return { ...updated };
  }

  async remove(id) {
    const idx = this.tasks.findIndex((t) => t._id === id);
    if (idx === -1) return null;
    const [deleted] = this.tasks.splice(idx, 1);
    return { ...deleted };
  }

  isHealthy() {
    return true;
  }
}

module.exports = {
  MongoTaskRepository,
  MemoryTaskRepository,
  ValidationError,
};
