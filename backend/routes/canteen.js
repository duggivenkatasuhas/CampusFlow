import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';

const router = express.Router();

function computeCongestion() {
    const zone = db.prepare(`SELECT * FROM zones WHERE id = 'CANTEEN'`).get();
    const activeOrders = db.prepare(`SELECT COUNT(*) AS c FROM tokens WHERE module = 'CANTEEN' AND status IN ('QUEUED', 'IN_PROGRESS')`).get().c;

    const occPct = Math.min(100, Math.round((zone.physical_occupancy / zone.capacity) * 100));
    const kitchenPct = Math.min(100, Math.round((activeOrders / 12) * 100));
    const score = Math.round(occPct * 0.65 + kitchenPct * 0.35);

    let level = 'GREEN';
    let advisory = 'Walk-in seating open & fast counter turnaround.';
    if (score >= 80) {
        level = 'RED';
        advisory = 'Severe lunch rush — pre-order now or wait ~20 mins.';
    } else if (score >= 60) {
        level = 'ORANGE';
        advisory = 'High crowd — pre-order recommended to skip counter line.';
    } else if (score >= 35) {
        level = 'YELLOW';
        advisory = 'Moderate crowd — ~8–12 min wait at counter.';
    }

    const ageMins = Math.round((Date.now() - new Date(zone.last_ping_at).getTime()) / 60000);
    return {
        level,
        score,
        occPct,
        availableSeats: Math.max(0, zone.capacity - zone.physical_occupancy),
        physicalOccupancy: zone.physical_occupancy,
        capacity: zone.capacity,
        activeOrders,
        estWaitMins: Math.max(3, Math.round(activeOrders * 2 + occPct * 0.08)),
        confidence: ageMins <= 10 ? 'High (Live Telemetry)' : 'Medium (Baseline Decay)',
        advisory,
    };
}

router.get('/state', (req, res) => {
    const menu = db.prepare(`SELECT * FROM canteen_menu WHERE available = 1 ORDER BY id`).all();
    res.json({ menu, congestion: computeCongestion() });
});

router.post('/order', (req, res) => {
    const { items = [] } = req.body;
    if (!items.length) return res.status(400).json({ error: 'Cart is empty' });

    let total = 0;
    let maxPrep = 4;
    const parts = [];

    for (const cartItem of items) {
        const dbItem = db.prepare(`SELECT * FROM canteen_menu WHERE id = ? AND available = 1`).get(cartItem.id);
        if (!dbItem) return res.status(400).json({ error: `Unavailable item: ${cartItem.id}` });
        const qty = Math.max(1, Number(cartItem.qty || 1));
        total += dbItem.price * qty;
        maxPrep = Math.max(maxPrep, dbItem.prep_mins);
        parts.push(`${qty}x ${dbItem.name}`);
    }

    const tokenId = `CNT-${Math.floor(100 + Math.random() * 900)}`;
    const pin = String(Math.floor(1000 + Math.random() * 9000));
    const nowISO = new Date().toISOString();

    db.prepare(`
    INSERT INTO tokens (id, module, zone_id, pin, status, title, subtitle, hold_expires_at, created_at)
    VALUES (?, 'CANTEEN', 'CANTEEN', ?, 'QUEUED', ?, ?, NULL, ?)
  `).run(tokenId, pin, parts.join(', '), `₹${total} Prepaid · Est. ${maxPrep + 2} mins`, nowISO);

    db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'STUDENT', 'CANTEEN_ORDER', 'CANTEEN', ?, ?)`)
        .run(uuidv4(), `Pre-order ${tokenId} (₹${total})`, nowISO);

    res.json({ success: true, order: { tokenId, pin, total, estPrepMins: maxPrep + 2, items: parts } });
});

router.post('/walkin-pulse', (req, res) => {
    const { delta = 0 } = req.body;
    const zone = db.prepare(`SELECT * FROM zones WHERE id = 'CANTEEN'`).get();
    const nextOcc = Math.max(0, Math.min(zone.capacity, zone.physical_occupancy + Number(delta)));
    const nowISO = new Date().toISOString();

    db.prepare(`UPDATE zones SET physical_occupancy = ?, last_ping_at = ? WHERE id = 'CANTEEN'`).run(nextOcc, nowISO);
    db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'OPERATOR', 'WALKIN_PULSE', 'CANTEEN', ?, ?)`)
        .run(uuidv4(), `Canteen headcount updated to ${nextOcc}/${zone.capacity}`, nowISO);

    res.json({ success: true, congestion: computeCongestion() });
});

export default router;