import express from 'express';
import db from '../db.js';

const router = express.Router();

// Stub for Arun (feat/arun-commerce)
router.get('/jobs', (req, res) => {
  const jobs = db.prepare('SELECT * FROM print_jobs ORDER BY created_at DESC').all();
  res.json({
    owner: 'Arun (feat/arun-commerce)',
    status: 'stub_ready',
    jobs,
  });
});

export default router;
