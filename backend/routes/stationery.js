import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';

const router = express.Router();

const CAMPUS_BUNDLES = [
  {
    id: 'BUNDLE-CSE-LAB',
    name: 'CSE Lab Day Bundle',
    description: 'Lab Record Hardbound Book + Engineering Graph Pad (A3)',
    itemIds: ['ST-04', 'ST-03'],
    badge: 'Lab Ready',
  },
  {
    id: 'BUNDLE-EXAM-KIT',
    name: 'Internal Exam Survival Kit',
    description: 'A4 Ruled Spiral Notebook (200p) + Blue/Black Gel Pen Pack (5x)',
    itemIds: ['ST-01', 'ST-02'],
    badge: 'Most Popular',
  },
];

// GET /api/stationery/items
router.get('/items', (_req, res) => {
  const rows = db.prepare('SELECT * FROM stationery_items ORDER BY id ASC').all();

  const items = rows.map((row) => ({
    ...row,
    isLowStock: row.stock > 0 && row.stock <= 30,
    isOutOfStock: row.stock <= 0,
  }));

  const itemsById = Object.fromEntries(items.map((item) => [item.id, item]));

  const bundles = CAMPUS_BUNDLES.map((bundle) => {
    const bundleItems = bundle.itemIds.map((id) => itemsById[id]).filter(Boolean);
    const totalPrice = bundleItems.reduce((sum, item) => sum + item.price, 0);
    const allInStock =
      bundleItems.length === bundle.itemIds.length &&
      bundleItems.every((item) => item.stock > 0);

    return {
      ...bundle,
      totalPrice,
      available: allInStock,
      items: bundleItems,
    };
  });

  res.json({
    items,
    bundles,
  });
});

// POST /api/stationery/checkout
router.post('/checkout', (req, res) => {
  const { paymentConfirmed, items } = req.body || {};

  if (paymentConfirmed !== true) {
    return res.status(400).json({
      error: 'Prepaid payment confirmation is required (paymentConfirmed: true).',
    });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      error: 'At least one stationery item with a positive quantity is required.',
    });
  }

  // Normalize and aggregate duplicate item IDs
  const qtyById = new Map();
  for (const entry of items) {
    const id = entry?.id;
    const qty = parseInt(entry?.quantity, 10);
    if (!id || !Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({
        error: 'Each item must include a valid id and positive integer quantity.',
      });
    }
    qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }

  const nowISO = new Date().toISOString();
  const tokenId = `STN-${Math.floor(1000 + Math.random() * 9000)}`;
  const pin = String(Math.floor(1000 + Math.random() * 9000));

  class HttpError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }

  const checkoutTx = db.transaction(() => {
    const selectItemStmt = db.prepare('SELECT * FROM stationery_items WHERE id = ?');
    const decrementStockStmt = db.prepare(`
      UPDATE stationery_items
      SET stock = stock - ?
      WHERE id = ? AND stock >= ?
    `);

    const purchased = [];
    let totalAmount = 0;
    let totalCount = 0;

    for (const [id, qty] of qtyById.entries()) {
      const row = selectItemStmt.get(id);
      if (!row) {
        throw new HttpError(404, `Stationery item ${id} not found.`);
      }
      if (row.stock < qty) {
        throw new HttpError(
          409,
          `Insufficient stock for ${row.name}: requested ${qty}, available ${row.stock}.`
        );
      }

      const result = decrementStockStmt.run(qty, id, qty);
      if (result.changes === 0) {
        throw new HttpError(409, `Stock conflict while reserving ${row.name}. Please retry.`);
      }

      const lineTotal = Number((row.price * qty).toFixed(2));
      totalAmount = Number((totalAmount + lineTotal).toFixed(2));
      totalCount += qty;
      purchased.push({
        id: row.id,
        name: row.name,
        quantity: qty,
        unitPrice: row.price,
        lineTotal,
        remainingStock: row.stock - qty,
      });
    }

    const title =
      purchased.length === 1
        ? `${purchased[0].name} ×${purchased[0].quantity}`
        : `${purchased[0].name} + ${purchased.length - 1} more`;
    const subtitle = `${totalCount} item${totalCount === 1 ? '' : 's'} · ₹${totalAmount.toFixed(0)} Prepaid · Ready for counter pickup`;

    db.prepare(`
      INSERT INTO tokens (id, module, zone_id, pin, status, title, subtitle, hold_expires_at, created_at)
      VALUES (?, 'STATIONERY', 'STATIONERY', ?, 'READY', ?, ?, NULL, ?)
    `).run(tokenId, pin, title, subtitle, nowISO);

    db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, 'STUDENT_PORTAL', 'STATIONERY_CHECKOUT', 'STATIONERY', ?, ?)
    `).run(
      uuidv4(),
      `Token ${tokenId} READY (PIN ${pin}) — ${totalCount} items, ₹${totalAmount.toFixed(2)} paid`,
      nowISO
    );

    return { purchased, totalAmount, totalCount };
  });

  try {
    const summary = checkoutTx();
    const token = db.prepare('SELECT * FROM tokens WHERE id = ?').get(tokenId);
    res.status(201).json({
      token,
      items: summary.purchased,
      totalAmount: summary.totalAmount,
      totalCount: summary.totalCount,
    });
  } catch (err) {
    const status = err.status || 500;
    res.status(status).json({ error: err.message || 'Stationery checkout failed' });
  }
});

export default router;
