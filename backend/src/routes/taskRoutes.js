const express = require('express');

function createTaskRouter(controller) {
  const router = express.Router();

  router.get('/tasks/stats', controller.getStats);
  router.get('/tasks', controller.getTasks);
  router.post('/tasks', controller.createTask);
  router.put('/tasks/:id', controller.updateTask);
  router.patch('/tasks/:id/toggle', controller.toggleTask);
  router.delete('/tasks/:id', controller.deleteTask);

  return router;
}

module.exports = { createTaskRouter };
