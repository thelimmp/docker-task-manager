const { PRIORITIES, CATEGORIES } = require('../models/Task');

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function validateCreatePayload(body = {}) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title) return { error: 'El título es requerido' };
  if (title.length > 120) return { error: 'El título no puede superar 120 caracteres' };

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 600) return { error: 'La descripción no puede superar 600 caracteres' };

  const priority = body.priority !== undefined ? body.priority : 'medium';
  if (!PRIORITIES.includes(priority)) {
    return { error: `Prioridad inválida. Valores permitidos: ${PRIORITIES.join(', ')}` };
  }

  const category = body.category !== undefined ? body.category : 'Trabajo';
  if (!CATEGORIES.includes(category)) {
    return { error: `Categoría inválida. Valores permitidos: ${CATEGORIES.join(', ')}` };
  }

  const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
  if (dueDate && !DATE_RE.test(dueDate)) {
    return { error: 'La fecha límite debe tener formato YYYY-MM-DD' };
  }

  return {
    data: {
      title,
      description,
      priority,
      category,
      dueDate,
      completed: Boolean(body.completed),
    },
  };
}

function validateUpdatePayload(body = {}) {
  const data = {};

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) return { error: 'El título no puede estar vacío' };
    if (title.length > 120) return { error: 'El título no puede superar 120 caracteres' };
    data.title = title;
  }

  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > 600) return { error: 'La descripción no puede superar 600 caracteres' };
    data.description = description;
  }

  if (body.priority !== undefined) {
    if (!PRIORITIES.includes(body.priority)) {
      return { error: `Prioridad inválida. Valores permitidos: ${PRIORITIES.join(', ')}` };
    }
    data.priority = body.priority;
  }

  if (body.category !== undefined) {
    if (!CATEGORIES.includes(body.category)) {
      return { error: `Categoría inválida. Valores permitidos: ${CATEGORIES.join(', ')}` };
    }
    data.category = body.category;
  }

  if (body.dueDate !== undefined) {
    const dueDate = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';
    if (dueDate && !DATE_RE.test(dueDate)) {
      return { error: 'La fecha límite debe tener formato YYYY-MM-DD' };
    }
    data.dueDate = dueDate;
  }

  if (body.completed !== undefined) {
    data.completed = Boolean(body.completed);
  }

  if (Object.keys(data).length === 0) {
    return { error: 'Debe enviar al menos un campo para actualizar' };
  }

  return { data };
}

function createTaskController(repo) {
  return {
    async getTasks(req, res, next) {
      try {
        const filters = {
          status: req.query.status || 'all',
          priority: req.query.priority || 'all',
          category: req.query.category || 'all',
          q: req.query.q || '',
        };
        const tasks = await repo.findAll(filters);
        res.json({
          success: true,
          count: tasks.length,
          data: tasks,
        });
      } catch (err) {
        next(err);
      }
    },

    async getStats(_req, res, next) {
      try {
        const stats = await repo.getStats();
        res.json({
          success: true,
          data: stats,
        });
      } catch (err) {
        next(err);
      }
    },

    async createTask(req, res, next) {
      try {
        const { error, data } = validateCreatePayload(req.body);
        if (error) {
          return res.status(400).json({ success: false, message: error });
        }
        const created = await repo.create(data);
        res.status(201).json({
          success: true,
          message: 'Tarea creada exitosamente',
          data: created,
        });
      } catch (err) {
        next(err);
      }
    },

    async updateTask(req, res, next) {
      try {
        const { error, data } = validateUpdatePayload(req.body);
        if (error) {
          return res.status(400).json({ success: false, message: error });
        }
        const updated = await repo.update(req.params.id, data);
        if (!updated) {
          return res.status(404).json({ success: false, message: 'Tarea no encontrada' });
        }
        res.json({
          success: true,
          message: 'Tarea actualizada exitosamente',
          data: updated,
        });
      } catch (err) {
        next(err);
      }
    },

    async toggleTask(req, res, next) {
      try {
        const updated = await repo.toggle(req.params.id);
        if (!updated) {
          return res.status(404).json({ success: false, message: 'Tarea no encontrada' });
        }
        res.json({
          success: true,
          message: 'Estado de tarea actualizado',
          data: updated,
        });
      } catch (err) {
        next(err);
      }
    },

    async deleteTask(req, res, next) {
      try {
        const deleted = await repo.remove(req.params.id);
        if (!deleted) {
          return res.status(404).json({ success: false, message: 'Tarea no encontrada' });
        }
        res.json({
          success: true,
          message: 'Tarea eliminada exitosamente',
          data: deleted,
        });
      } catch (err) {
        next(err);
      }
    },
  };
}

module.exports = { createTaskController };
