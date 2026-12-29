const mongoose = require('mongoose');

const PRIORITIES = ['low', 'medium', 'high'];
const CATEGORIES = ['Trabajo', 'Estudio', 'Personal', 'DevOps'];

const taskSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 600,
    },
    priority: {
      type: String,
      enum: PRIORITIES,
      default: 'medium',
    },
    category: {
      type: String,
      enum: CATEGORIES,
      default: 'Trabajo',
    },
    completed: {
      type: Boolean,
      default: false,
    },
    dueDate: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

const Task = mongoose.model('Task', taskSchema);

module.exports = {
  Task,
  PRIORITIES,
  CATEGORIES,
};
