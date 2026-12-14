import express from 'express';
import db, { releaseExpiredSeatHolds } from '../db.js';

const router = express.Router();

const ACTIVE_TOKEN_STATUSES = new Set(['READY', 'IN_PROGRESS', 'HELD', 'QUEUED']);

// Class-Bell Wave windows in minutes from midnight
const BELL_WINDOWS = [
  { start: 9 * 60, end: 9 * 60 + 30, label: '09:00-09:30 Morning Bell', intensity: 1.0 },
  { start: 10 * 60 + 30, end: 11 * 60, label: '10:30-11:00 Break Wave', intensity: 1.1 },
  { start: 12 * 60 + 45, end: 13 * 60 + 45, label: '12:45-13:45 Lunch Peak', intensity: 1.35 },
  { start: 15 * 60 + 30, end: 16 * 60 + 15, label: '15:30-16:15 Afternoon Bell', intensity: 1.05 },
];

// Zone-specific sensitivity to Class-Bell Waves (percentage points added at full intensity)
const ZONE_BELL_BOOST = {
  CANTEEN: 24,
  PRINT_HUB: 20,
  STATIONERY: 16,
  LIB_1: 12,
  LIB_2: 14,
  LIB_3: 10,
};

function getTrafficLight(pct) {
  if (pct < 45) return 'GREEN';
  if (pct < 70) return 'YELLOW';
  if (pct < 85) return 'ORANGE';
  return 'RED';
}

function getBellWaveBoost(zoneId, targetDate) {
  const mins = targetDate.getHours() * 60 + targetDate.getMinutes();
  const baseBoost = ZONE_BELL_BOOST[zoneId] ?? 12;

  for (const win of BELL_WINDOWS) {
    if (mins >= win.start && mins <= win.end) {
      return { boost: Math.round(baseBoost * win.intensity), windowLabel: win.label };
    }
    // Mild pre-bell ramp 10 mins before a wave
    if (mins >= win.start - 10 && mins < win.start) {
      return { boost: Math.round(baseBoost * win.intensity * 0.45), windowLabel: `Pre-${win.label}` };
    }
  }
  return { boost: 0, windowLabel: null };
}

function predictCongestion(zone, currentPct, deltaMinutes, now) {
  const targetTime = new Date(now.getTime() + deltaMinutes * 60 * 1000);
  const decayFactor = Math.exp(-0.022 * deltaMinutes);
  const baselinePct = 32; // Ambient campus baseline
  const decayed = baselinePct + (currentPct - baselinePct) * decayFactor;
  const { boost, windowLabel } = getBellWaveBoost(zone.id, targetTime);
  const predictedPct = Math.max(5, Math.min(100, Math.round(decayed + boost)));

  return {
    delta_mins: deltaMinutes,
    congestion_pct: predictedPct,
    level: getTrafficLight(predictedPct),
    bell_wave: windowLabel,
  };
}

function buildRecommendation(zone, currentPct, waitMins, forecasts) {
  const f15 = forecasts[0];
  const f30 = forecasts[1];

  if (currentPct < 45) {
    return {
      action: 'GO_NOW',
      label: 'Go Now',
      reason: `Low load (${currentPct}%) with ~${waitMins} min wait. Ideal window before next bell.`,
    };
  }

  if (currentPct < 70) {
    if (f15.congestion_pct >= 80) {
      return {
        action: 'GO_NOW',
        label: 'Go Before Rush',
        reason: `Moderate now (${currentPct}%), but rising to ${f15.congestion_pct}% in 15m.`,
      };
    }
    return {
      action: 'GO_NOW',
      label: 'Go Now',
      reason: `Manageable queue (~${waitMins} min wait).`,
    };
  }

  if (f30.congestion_pct < currentPct - 10) {
    return {
      action: 'WAIT',
      label: 'Wait 30m',
      reason: `Busy now (${currentPct}%). Expected to ease to ${f30.congestion_pct}% in 30m.`,
    };
  }

  return {
    action: 'WAIT',
    label: currentPct >= 85 ? 'Avoid / Pre-Order' : 'Expect Wait',
    reason: `High congestion (${currentPct}%, ~${waitMins} min wait). Consider digital token or alternate zone.`,
  };
}

/**
 * GET /api/intelligence/pulse
 * Computes live blended occupancy, traffic-light status, wait times,
 * data confidence, and +15m/+30m/+60m Class-Bell forecasts for all 6 zones.
 */
router.get('/pulse', (req, res) => {
  try {
    const released = releaseExpiredSeatHolds();
    const now = new Date();

    const zones = db.prepare('SELECT * FROM zones ORDER BY id').all();
    const activeTokens = db
      .prepare("SELECT id, zone_id, status FROM tokens WHERE status IN ('READY', 'IN_PROGRESS', 'HELD', 'QUEUED')")
      .all();

    const tokensByZone = new Map();
    for (const token of activeTokens) {
      if (!ACTIVE_TOKEN_STATUSES.has(token.status)) continue;
      tokensByZone.set(token.zone_id, (tokensByZone.get(token.zone_id) || 0) + 1);
    }

    const enrichedZones = zones.map((zone) => {
      const digitalTokens = tokensByZone.get(zone.id) || 0;
      const blendedOccupancy = Math.min(zone.capacity, zone.physical_occupancy + digitalTokens);
      const congestionPct = Math.min(100, Math.round((blendedOccupancy / zone.capacity) * 100));
      const level = getTrafficLight(congestionPct);

      // Wait time model: excess load over comfortable 40% threshold divided by zone service_rate
      const comfortableThreshold = Math.floor(zone.capacity * 0.4);
      const queuePressure = Math.max(0, blendedOccupancy - comfortableThreshold) + digitalTokens * 1.5;
      const estimatedWaitMins =
        congestionPct < 35
          ? 0
          : Math.max(1, Math.round(queuePressure / Math.max(0.5, zone.service_rate) / 2.5));

      // Data confidence based on operator ping recency (<= 10 mins)
      const pingAgeMins = (now.getTime() - new Date(zone.last_ping_at).getTime()) / (60 * 1000);
      const isFreshPing = Number.isFinite(pingAgeMins) && pingAgeMins <= 10;
      const dataConfidence = isFreshPing ? 'High (Live + Bell Model)' : 'Moderate (Bell Baseline)';

      const forecast15 = predictCongestion(zone, congestionPct, 15, now);
      const forecast30 = predictCongestion(zone, congestionPct, 30, now);
      const forecast60 = predictCongestion(zone, congestionPct, 60, now);
      const forecasts = [forecast15, forecast30, forecast60];

      const recommendation = buildRecommendation(zone, congestionPct, estimatedWaitMins, forecasts);

      return {
        id: zone.id,
        name: zone.name,
        capacity: zone.capacity,
        physical_occupancy: zone.physical_occupancy,
        digital_tokens: digitalTokens,
        blended_occupancy: blendedOccupancy,
        congestion_pct: congestionPct,
        level,
        estimated_wait_mins: estimatedWaitMins,
        service_rate: zone.service_rate,
        last_ping_at: zone.last_ping_at,
        ping_age_mins: Math.max(0, Math.round(pingAgeMins)),
        data_confidence: dataConfidence,
        forecasts: {
          '+15m': forecast15,
          '+30m': forecast30,
          '+60m': forecast60,
        },
        recommendation,
      };
    });

    const totalCap = enrichedZones.reduce((acc, z) => acc + z.capacity, 0);
    const totalOcc = enrichedZones.reduce((acc, z) => acc + z.blended_occupancy, 0);

    res.json({
      timestamp: now.toISOString(),
      released_expired_holds: released.length,
      campus_summary: {
        total_capacity: totalCap,
        total_occupancy: totalOcc,
        overall_congestion_pct: totalCap > 0 ? Math.round((totalOcc / totalCap) * 100) : 0,
        active_tokens_count: activeTokens.length,
      },
      zones: enrichedZones,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to compute campus pulse', details: err.message });
  }
});

/**
 * GET /api/intelligence/tokens
 * Returns all tokens ordered by actionability priority:
 * READY -> IN_PROGRESS -> HELD -> QUEUED -> others.
 */
router.get('/tokens', (req, res) => {
  try {
    releaseExpiredSeatHolds();
    const tokens = db
      .prepare(
        `SELECT t.*, z.name AS zone_name
         FROM tokens t
         LEFT JOIN zones z ON z.id = t.zone_id
         ORDER BY
           CASE t.status
             WHEN 'READY' THEN 1
             WHEN 'IN_PROGRESS' THEN 2
             WHEN 'HELD' THEN 3
             WHEN 'QUEUED' THEN 4
             ELSE 5
           END,
           t.created_at DESC`
      )
      .all();

    res.json({
      timestamp: new Date().toISOString(),
      count: tokens.length,
      tokens,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch tokens', details: err.message });
  }
});

/**
 * GET /api/intelligence/audit
 * Returns the latest 20 audit log entries.
 */
router.get('/audit', (req, res) => {
  try {
    const logs = db
      .prepare('SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 20')
      .all();

    res.json({
      timestamp: new Date().toISOString(),
      count: logs.length,
      logs,
    });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch audit logs', details: err.message });
  }
});

export default router;
