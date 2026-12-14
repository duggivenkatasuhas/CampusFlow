import express from 'express';
import db from '../db.js';

const router = express.Router();

// Stub for Sanal (feat/sanal-ops)
router.get('/status', (req, res) => {
  const zones = db.prepare('SELECT id, name, physical_occupancy, capacity, last_ping_at FROM zones').all();
  res.json({
    owner: 'Sanal (feat/sanal-ops)',
    status: 'stub_ready',
    zones,
  });
});

export default router;
