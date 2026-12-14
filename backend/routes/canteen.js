import express from 'express';
import db from '../db.js';

const router = express.Router();

// Stub for Sanal (feat/sanal-ops)
router.get('/menu', (req, res) => {
  const menu = db.prepare('SELECT * FROM canteen_menu ORDER BY id').all();
  res.json({
    owner: 'Sanal (feat/sanal-ops)',
    status: 'stub_ready',
    menu,
  });
});

export default router;
