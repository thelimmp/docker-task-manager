const API_BASE = import.meta.env.VITE_API_URL || '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.message || `HTTP ${res.status}`);
  }
  return payload;
}

export async function getHealth() {
  const started = performance.now();
  const payload = await request('/health');
  return {
    ...payload,
    latencyMs: Math.round(performance.now() - started),
  };
}

export async function getTasks(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status && filters.status !== 'all') params.set('status', filters.status);
  if (filters.priority && filters.priority !== 'all') params.set('priority', filters.priority);
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.q && filters.q.trim()) params.set('q', filters.q.trim());

  const query = params.toString();
  const payload = await request(`/tasks${query ? `?${query}` : ''}`);
  return payload.data;
}

export async function getStats() {
  const payload = await request('/tasks/stats');
  return payload.data;
}

export async function createTask(data) {
  const payload = await request('/tasks', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return payload.data;
}

export async function updateTask(id, data) {
  const payload = await request(`/tasks/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  return payload.data;
}

export async function toggleTask(id) {
  const payload = await request(`/tasks/${id}/toggle`, {
    method: 'PATCH',
  });
  return payload.data;
}

export async function deleteTask(id) {
  await request(`/tasks/${id}`, { method: 'DELETE' });
}
