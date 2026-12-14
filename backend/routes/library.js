import express from 'express';
import db, { releaseExpiredSeatHolds } from '../db.js';

const router = express.Router();

// Stub for Sanal (feat/sanal-ops)
router.get('/seats', (req, res) => {
  releaseExpiredSeatHolds();
  const seats = db.prepare('SELECT * FROM library_seats ORDER BY zone_id, id').all();
  res.json({
    owner: 'Sanal (feat/sanal-ops)',
    status: 'stub_ready',
    total: seats.length,
    seats,
  });
});

export default router;
