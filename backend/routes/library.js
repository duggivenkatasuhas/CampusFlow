import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import db, { releaseExpiredSeatHolds } from '../db.js';

const router = express.Router();

const LIB_META = {
    LIB_1: { building: 'Main Block · 2nd Floor', walkMins: 2, facilities: ['Silent Zone', 'Power Outlets', 'AC', 'Reference Books'] },
    LIB_2: { building: 'B-Block · 4th Floor', walkMins: 1, facilities: ['High-Speed WiFi', 'Power Outlets', 'Group Pods', 'Desktops'] },
    LIB_3: { building: 'C-Block · 1st Floor', walkMins: 5, facilities: ['Silent Zone', 'Journals', 'Discussion Room'] },
};

router.get('/overview', (req, res) => {
    releaseExpiredSeatHolds();
    const desiredFacility = req.query.need || '';
    const zones = db.prepare(`SELECT * FROM zones WHERE id IN ('LIB_1', 'LIB_2', 'LIB_3') ORDER BY id`).all();

    const libraries = zones.map((z) => {
        const seats = db.prepare(`SELECT * FROM library_seats WHERE zone_id = ? ORDER BY id`).all(z.id);
        const available = seats.filter((s) => s.status === 'AVAILABLE').length;
        const held = seats.filter((s) => s.status === 'HELD').length;
        const occupied = seats.filter((s) => s.status === 'OCCUPIED').length;
        const meta = LIB_META[z.id] || { building: 'Campus Block', walkMins: 3, facilities: [] };

        const availRatio = seats.length ? available / seats.length : 0;
        const facilityBonus = desiredFacility && meta.facilities.includes(desiredFacility) ? 25 : 0;
        const score = Math.round(availRatio * 65 - meta.walkMins * 5 + facilityBonus);

        return {
            id: z.id,
            name: z.name,
            building: meta.building,
            walkMins: meta.walkMins,
            facilities: meta.facilities,
            totalSeats: seats.length,
            available,
            held,
            occupied,
            occupancyPct: seats.length ? Math.round(((occupied + held) / seats.length) * 100) : 0,
            recommendationScore: score,
            seats,
        };
    });

    const best = [...libraries].sort((a, b) => b.recommendationScore - a.recommendationScore)[0];
    libraries.forEach((l) => {
        l.isRecommended = Boolean(best && l.id === best.id && l.available > 0);
    });

    res.json({ libraries, serverTime: new Date().toISOString() });
});

router.post('/reserve', (req, res) => {
    releaseExpiredSeatHolds();
    const { seatId, holdMinutes = 15 } = req.body;
    if (!seatId) return res.status(400).json({ error: 'seatId is required' });

    const reserveTx = db.transaction(() => {
        const seat = db.prepare(`SELECT * FROM library_seats WHERE id = ?`).get(seatId);
        if (!seat) throw new Error('Seat not found');
        if (seat.status !== 'AVAILABLE') throw new Error('Seat was just taken or held by another student');

        const zone = db.prepare(`SELECT * FROM zones WHERE id = ?`).get(seat.zone_id);
        const now = new Date();
        const nowISO = now.toISOString();
        const expiresISO = new Date(now.getTime() + holdMinutes * 60 * 1000).toISOString();
        const tokenId = `LIB-${Math.floor(100 + Math.random() * 900)}`;
        const pin = String(Math.floor(1000 + Math.random() * 9000));

        db.prepare(`UPDATE library_seats SET status = 'HELD', hold_expires_at = ?, token_id = ? WHERE id = ?`)
            .run(expiresISO, tokenId, seatId);

        db.prepare(`
      INSERT INTO tokens (id, module, zone_id, pin, status, title, subtitle, hold_expires_at, created_at)
      VALUES (?, 'LIBRARY', ?, ?, 'HELD', ?, ?, ?, ?)
    `).run(tokenId, seat.zone_id, pin, `${zone.name} · Seat ${seat.seat_label}`, `15-min anti-ghosting hold`, expiresISO, nowISO);

        db.prepare(`UPDATE zones SET physical_occupancy = MIN(capacity, physical_occupancy + 1), last_ping_at = ? WHERE id = ?`)
            .run(nowISO, seat.zone_id);

        db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'STUDENT', 'SEAT_HELD', ?, ?, ?)`)
            .run(uuidv4(), seat.zone_id, `Held seat ${seat.seat_label} (Token ${tokenId})`, nowISO);

        return { tokenId, pin, expiresAt: expiresISO, seatLabel: seat.seat_label, libraryName: zone.name };
    });

    try {
        const booking = reserveTx();
        res.json({ success: true, booking });
    } catch (err) {
        res.status(409).json({ error: err.message });
    }
});

router.post('/checkin', (req, res) => {
    releaseExpiredSeatHolds();
    const { tokenId } = req.body;
    const seat = db.prepare(`SELECT * FROM library_seats WHERE token_id = ?`).get(tokenId);
    if (!seat) return res.status(404).json({ error: 'Hold not found or already expired' });

    const nowISO = new Date().toISOString();
    db.prepare(`UPDATE library_seats SET status = 'OCCUPIED', hold_expires_at = NULL WHERE id = ?`).run(seat.id);
    db.prepare(`UPDATE tokens SET status = 'ACTIVE', hold_expires_at = NULL WHERE id = ?`).run(tokenId);
    db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'STUDENT', 'SEAT_CHECKIN', ?, ?, ?)`)
        .run(uuidv4(), seat.zone_id, `Checked into seat ${seat.seat_label} (${tokenId})`, nowISO);

    res.json({ success: true, message: `Checked into seat ${seat.seat_label}` });
});

export default router;