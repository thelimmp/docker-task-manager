const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');
const { MemoryTaskRepository, MongoTaskRepository, ValidationError } = require('../src/repositories/taskRepository');

describe('TaskFlow API', () => {
  let server;
  let baseUrl;
  let createdId;

  before(async () => {
    const repo = new MemoryTaskRepository({ seed: false });
    const app = createApp({ repo, storageMode: 'memory' });
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  test('GET /api/health returns healthy status and storage metadata', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.success, true);
    assert.equal(body.status, 'healthy');
    assert.equal(body.storage, 'memory');
    assert.equal(body.dbConnected, true);
    assert.equal(typeof body.uptimeSec, 'number');
  });

  test('POST /api/tasks creates a valid task (201)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Configurar CI en GitHub Actions',
        description: 'Validar backend, build Vite y docker compose',
        priority: 'high',
        category: 'DevOps',
        dueDate: '2026-12-31',
      }),
    });
    const body = await res.json();
    assert.equal(res.status, 201);
    assert.equal(body.success, true);
    assert.equal(body.data.title, 'Configurar CI en GitHub Actions');
    assert.equal(body.data.priority, 'high');
    assert.equal(body.data.completed, false);
    createdId = body.data._id;
    assert.ok(createdId);
  });

  test('POST /api/tasks rejects missing title (400)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ description: 'sin titulo' }),
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/tasks rejects invalid priority (400)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', priority: 'urgent' }),
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/tasks rejects invalid category (400)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', category: 'Otros' }),
    });
    assert.equal(res.status, 400);
  });

  test('POST /api/tasks rejects invalid dueDate format (400)', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', dueDate: '31/12/2026' }),
    });
    assert.equal(res.status, 400);
  });

  test('GET /api/tasks lists and filters by priority, category, and search query', async () => {
    await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Estudiar Docker Compose', priority: 'low', category: 'Estudio' }),
    });

    const allRes = await fetch(`${baseUrl}/api/tasks`);
    const allBody = await allRes.json();
    assert.equal(allRes.status, 200);
    assert.equal(allBody.count, 2);

    const prioRes = await fetch(`${baseUrl}/api/tasks?priority=high`);
    const prioBody = await prioRes.json();
    assert.equal(prioBody.count, 1);
    assert.equal(prioBody.data[0].category, 'DevOps');

    const catRes = await fetch(`${baseUrl}/api/tasks?category=Estudio`);
    const catBody = await catRes.json();
    assert.equal(catBody.count, 1);

    const qRes = await fetch(`${baseUrl}/api/tasks?q=github`);
    const qBody = await qRes.json();
    assert.equal(qBody.count, 1);
    assert.equal(qBody.data[0]._id, createdId);
  });

  test('PATCH /api/tasks/:id/toggle flips completed state', async () => {
    const res1 = await fetch(`${baseUrl}/api/tasks/${createdId}/toggle`, { method: 'PATCH' });
    const body1 = await res1.json();
    assert.equal(res1.status, 200);
    assert.equal(body1.data.completed, true);

    const pendingRes = await fetch(`${baseUrl}/api/tasks?status=pending`);
    const pendingBody = await pendingRes.json();
    assert.equal(pendingBody.count, 1);

    const res2 = await fetch(`${baseUrl}/api/tasks/${createdId}/toggle`, { method: 'PATCH' });
    const body2 = await res2.json();
    assert.equal(body2.data.completed, false);
  });

  test('GET /api/tasks/stats returns accurate counts and completionRate', async () => {
    await fetch(`${baseUrl}/api/tasks/${createdId}/toggle`, { method: 'PATCH' });
    const res = await fetch(`${baseUrl}/api/tasks/stats`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.data.total, 2);
    assert.equal(body.data.completed, 1);
    assert.equal(body.data.pending, 1);
    assert.equal(body.data.completionRate, 50);
    assert.equal(body.data.byPriority.low, 1);
    assert.equal(body.data.byPriority.high, 0);
  });

  test('PUT /api/tasks/:id updates fields and validates payload', async () => {
    const badRes = await fetch(`${baseUrl}/api/tasks/${createdId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(badRes.status, 400);

    const missingRes = await fetch(`${baseUrl}/api/tasks/does-not-exist`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Nuevo' }),
    });
    assert.equal(missingRes.status, 404);

    const okRes = await fetch(`${baseUrl}/api/tasks/${createdId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'CI/CD configurado', priority: 'medium' }),
    });
    const okBody = await okRes.json();
    assert.equal(okRes.status, 200);
    assert.equal(okBody.data.title, 'CI/CD configurado');
    assert.equal(okBody.data.priority, 'medium');
  });

  test('DELETE /api/tasks/:id deletes task and returns 404 on repeat', async () => {
    const res1 = await fetch(`${baseUrl}/api/tasks/${createdId}`, { method: 'DELETE' });
    assert.equal(res1.status, 200);

    const res2 = await fetch(`${baseUrl}/api/tasks/${createdId}`, { method: 'DELETE' });
    assert.equal(res2.status, 404);
  });

  test('MongoTaskRepository rejects malformed ObjectId with ValidationError (400)', () => {
    const mongoRepo = new MongoTaskRepository();
    assert.throws(
      () => mongoRepo.assertValidId('invalid-id'),
      (err) => err instanceof ValidationError && err.status === 400
    );
  });

  test('Unknown API route returns 404 JSON', async () => {
    const res = await fetch(`${baseUrl}/api/nonexistent`);
    const body = await res.json();
    assert.equal(res.status, 404);
    assert.equal(body.success, false);
  });
});
