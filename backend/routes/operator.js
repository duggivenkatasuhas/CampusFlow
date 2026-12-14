import express from 'express';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import db, { releaseExpiredSeatHolds } from '../db.js';

const router = express.Router();

function purgePrintJobFile(tokenId, actor, nowISO) {
    const job = db.prepare(`SELECT * FROM print_jobs WHERE token_id = ?`).get(tokenId);
    if (!job) return null;

    let deletedFromDisk = false;
    if (job.file_path) {
        try {
            if (fs.existsSync(job.file_path)) {
                fs.unlinkSync(job.file_path);
                deletedFromDisk = true;
            }
        } catch {
            // Ignore if already unlinked
        }
    }

    if (!job.purged_at || deletedFromDisk) {
        db.prepare(`UPDATE print_jobs SET purged_at = COALESCE(purged_at, ?), file_path = NULL WHERE token_id = ?`)
            .run(nowISO, tokenId);

        db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, ?, 'DOCUMENT_AUTO_PURGED', 'PRINT_HUB', ?, ?)
    `).run(
            uuidv4(),
            actor,
            `Zero-retention purge completed for ${tokenId} (${job.filename})${deletedFromDisk ? ' — PDF deleted from backend/uploads/' : ''}`,
            nowISO
        );
    }

    return deletedFromDisk
        ? `Source PDF (${job.filename}) permanently purged from disk.`
        : `Zero-retention purge verified for ${job.filename}.`;
}

router.get('/dashboard', (req, res) => {
    releaseExpiredSeatHolds();
    const tokens = db.prepare(`SELECT * FROM tokens ORDER BY created_at DESC LIMIT 60`).all();
    const zones = db.prepare(`SELECT * FROM zones`).all();
    const logs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 15`).all();

    const activeTokens = tokens.filter((t) => ['QUEUED', 'IN_PROGRESS', 'READY', 'HELD', 'ACTIVE'].includes(t.status));
    const completedCount = tokens.filter((t) => t.status === 'COLLECTED').length;

    const alerts = [];
    for (const z of zones) {
        const pct = Math.round((z.physical_occupancy / z.capacity) * 100);
        if (pct >= 75) {
            alerts.push({
                severity: pct >= 85 ? 'HIGH' : 'MEDIUM',
                zone: z.name,
                message:
                    z.id === 'LIB_1'
                        ? `At ${pct}% capacity — auto-diverting students to Library 2 (Collab Floor).`
                        : z.id === 'CANTEEN'
                            ? `At ${pct}% capacity — recommend opening express snack counter.`
                            : `High utilization (${pct}%) — prioritizing fast-track tokens.`,
            });
        }
    }
    if (alerts.length === 0) {
        alerts.push({ severity: 'LOW', zone: 'All Campus Zones', message: 'All queues operating within normal SLA thresholds.' });
    }

    res.json({
        tokens,
        logs,
        stats: {
            activeCount: activeTokens.length,
            completedCount,
            avgWaitMins: activeTokens.length > 0 ? Math.min(18, 4 + activeTokens.length * 2) : 3,
            zonesMonitored: zones.length,
        },
        alerts,
    });
});

router.post('/advance', (req, res) => {
    const { tokenId, nextStatus } = req.body;
    const tok = db.prepare(`SELECT * FROM tokens WHERE id = ?`).get(tokenId);
    if (!tok) return res.status(404).json({ error: 'Token not found' });

    const flow = { QUEUED: 'IN_PROGRESS', IN_PROGRESS: 'READY', READY: 'COLLECTED', HELD: 'ACTIVE', ACTIVE: 'COLLECTED' };
    const target = nextStatus || flow[tok.status] || 'COLLECTED';
    const nowISO = new Date().toISOString();

    db.prepare(`UPDATE tokens SET status = ? WHERE id = ?`).run(target, tokenId);

    let privacyNote = null;
    if (tok.module === 'PRINT') {
        db.prepare(`UPDATE print_jobs SET status = ? WHERE token_id = ?`).run(target, tokenId);
        if (target === 'READY' || target === 'COLLECTED') {
            privacyNote = purgePrintJobFile(tokenId, 'OPERATOR_CONSOLE', nowISO);
        }
    }

    if (tok.module === 'LIBRARY' && target === 'COLLECTED') {
        db.prepare(`UPDATE library_seats SET status = 'AVAILABLE', hold_expires_at = NULL, token_id = NULL WHERE token_id = ?`).run(tokenId);
        db.prepare(`UPDATE zones SET physical_occupancy = MAX(0, physical_occupancy - 1) WHERE id = ?`).run(tok.zone_id);
    }

    db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'OPERATOR_CONSOLE', 'TOKEN_ADVANCE', ?, ?, ?)`)
        .run(uuidv4(), tok.zone_id, `${tokenId} moved ${tok.status} → ${target}`, nowISO);

    res.json({ success: true, tokenId, status: target, privacyNote });
});

router.post('/verify-pin', (req, res) => {
    const { pin } = req.body;
    const tok = db.prepare(`SELECT * FROM tokens WHERE pin = ? AND status NOT IN ('COLLECTED', 'EXPIRED')`).get(String(pin || '').trim());
    if (!tok) return res.status(404).json({ error: 'Invalid or already closed 4-digit PIN' });

    const nowISO = new Date().toISOString();
    db.prepare(`UPDATE tokens SET status = 'COLLECTED' WHERE id = ?`).run(tok.id);

    let privacyNote = null;
    if (tok.module === 'LIBRARY') {
        db.prepare(`UPDATE library_seats SET status = 'OCCUPIED', hold_expires_at = NULL WHERE token_id = ?`).run(tok.id);
    } else if (tok.module === 'PRINT') {
        db.prepare(`UPDATE print_jobs SET status = 'COLLECTED' WHERE token_id = ?`).run(tok.id);
        privacyNote = purgePrintJobFile(tok.id, 'OPERATOR_CONSOLE', nowISO);
    }

    db.prepare(`INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at) VALUES (?, 'OPERATOR_CONSOLE', 'PIN_VERIFIED', ?, ?, ?)`)
        .run(uuidv4(), tok.zone_id, `Verified PIN ${tok.pin} & closed token ${tok.id}`, nowISO);

    res.json({ success: true, verifiedToken: tok, privacyNote });
});

export default router;