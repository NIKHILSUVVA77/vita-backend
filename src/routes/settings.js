import express from 'express';
import { requireAuth } from '../middleware/auth.js';

export const settingsRouter = express.Router();

const defaultSettings = {
  idle_threshold_minutes: 10,
  auto_clock_out_minutes: 30,
  work_locations: [],
  task_templates: []
};

settingsRouter.get('/', requireAuth(['manager', 'admin']), (_req, res) => {
  res.json(defaultSettings);
});

settingsRouter.patch('/', requireAuth(['manager', 'admin']), (req, res) => {
  Object.assign(defaultSettings, req.body || {});
  res.json(defaultSettings);
});









