import express from 'express';
import db from '../db.js';

const router = express.Router();

// Stub for Arun (feat/arun-commerce)
router.get('/items', (req, res) => {
  const items = db.prepare('SELECT * FROM stationery_items ORDER BY id').all();
  res.json({
    owner: 'Arun (feat/arun-commerce)',
    status: 'stub_ready',
    items,
  });
});

export default router;
