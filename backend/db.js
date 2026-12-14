import { DatabaseSync } from 'node:sqlite';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'campusflow.db');

export const db = new DatabaseSync(DB_PATH);

// Provide a transaction() helper compatible with better-sqlite3 ergonomics
db.transaction = (fn) => {
  return (...args) => {
    db.exec('BEGIN');
    try {
      const result = fn(...args);
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  };
};

// Enable WAL mode for high-concurrency reads/writes
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

function initializeSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS zones (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      physical_occupancy INTEGER NOT NULL DEFAULT 0,
      service_rate REAL NOT NULL DEFAULT 1.0,
      last_ping_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stationery_items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS canteen_menu (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      price REAL NOT NULL,
      prep_mins INTEGER NOT NULL DEFAULT 5,
      available INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS library_seats (
      id TEXT PRIMARY KEY,
      zone_id TEXT NOT NULL,
      seat_label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'AVAILABLE',
      hold_expires_at TEXT,
      token_id TEXT,
      FOREIGN KEY (zone_id) REFERENCES zones(id)
    );

    CREATE TABLE IF NOT EXISTS print_jobs (
      id TEXT PRIMARY KEY,
      token_id TEXT NOT NULL,
      filename TEXT NOT NULL,
      pages INTEGER NOT NULL DEFAULT 1,
      copies INTEGER NOT NULL DEFAULT 1,
      color INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tokens (
      id TEXT PRIMARY KEY,
      module TEXT NOT NULL,
      zone_id TEXT NOT NULL,
      pin TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'QUEUED',
      title TEXT NOT NULL,
      subtitle TEXT,
      hold_expires_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (zone_id) REFERENCES zones(id)
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor TEXT NOT NULL,
      action TEXT NOT NULL,
      zone_id TEXT,
      details TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

function seedDatabaseIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM zones').get();
  if (count > 0) return;

  const now = new Date();
  const nowISO = now.toISOString();
  const stalePingISO = new Date(now.getTime() - 18 * 60 * 1000).toISOString();

  const seedTx = db.transaction(() => {
    // 1. Seed 6 campus zones
    const insertZone = db.prepare(`
      INSERT INTO zones (id, name, capacity, physical_occupancy, service_rate, last_ping_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const zones = [
      ['CANTEEN', 'Central Canteen', 120, 86, 3.5, nowISO],
      ['PRINT_HUB', 'Print & Photocopy Hub', 25, 16, 1.8, nowISO],
      ['STATIONERY', 'Campus Stationery', 20, 7, 2.5, stalePingISO],
      ['LIB_1', 'Library 1 (Main Quiet)', 40, 34, 1.0, nowISO],
      ['LIB_2', 'Library 2 (Collab Floor)', 30, 12, 1.0, nowISO],
      ['LIB_3', 'Library 3 (Research Wing)', 24, 9, 1.0, stalePingISO],
    ];
    for (const z of zones) {
      insertZone.run(...z);
    }

    // 2. Seed 5 stationery items (ST-01 to ST-05)
    const insertStationery = db.prepare(`
      INSERT INTO stationery_items (id, name, category, price, stock)
      VALUES (?, ?, ?, ?, ?)
    `);

    const stationeryItems = [
      ['ST-01', 'A4 Ruled Spiral Notebook (200p)', 'Notebooks', 85, 64],
      ['ST-02', 'Blue/Black Gel Pen Pack (5x)', 'Writing', 60, 110],
      ['ST-03', 'Engineering Graph Pad (A3)', 'Drafting', 120, 28],
      ['ST-04', 'Lab Record Hardbound Book', 'Academic', 145, 42],
      ['ST-05', 'Highlighter & Sticky Notes Kit', 'Study Aid', 95, 37],
    ];
    for (const item of stationeryItems) {
      insertStationery.run(...item);
    }

    // 3. Seed 5 canteen menu items (FD-01 to FD-05)
    const insertCanteen = db.prepare(`
      INSERT INTO canteen_menu (id, name, category, price, prep_mins, available)
      VALUES (?, ?, ?, ?, ?, 1)
    `);

    const canteenItems = [
      ['FD-01', 'Masala Dosa & Filter Coffee', 'Breakfast', 75, 6],
      ['FD-02', 'Paneer Tikka Roll', 'Quick Bites', 90, 5],
      ['FD-03', 'South Indian Mini Meals', 'Lunch', 110, 8],
      ['FD-04', 'Cold Brew & Veg Sandwich', 'Cafe', 95, 4],
      ['FD-05', 'Veg Fried Rice Bowl', 'Lunch', 105, 7],
    ];
    for (const item of canteenItems) {
      insertCanteen.run(...item);
    }

    // 4. Seed 40 library seats across 3 libraries
    // LIB_1: 16 seats / 12 occupied
    // LIB_2: 12 seats / 4 occupied
    // LIB_3: 12 seats / 3 occupied
    const insertSeat = db.prepare(`
      INSERT INTO library_seats (id, zone_id, seat_label, status, hold_expires_at, token_id)
      VALUES (?, ?, ?, ?, NULL, NULL)
    `);

    const libConfigs = [
      { zoneId: 'LIB_1', prefix: 'L1', total: 16, occupied: 12 },
      { zoneId: 'LIB_2', prefix: 'L2', total: 12, occupied: 4 },
      { zoneId: 'LIB_3', prefix: 'L3', total: 12, occupied: 3 },
    ];

    for (const cfg of libConfigs) {
      for (let i = 1; i <= cfg.total; i++) {
        const seatLabel = `${cfg.prefix}-${String(i).padStart(2, '0')}`;
        const status = i <= cfg.occupied ? 'OCCUPIED' : 'AVAILABLE';
        insertSeat.run(seatLabel, cfg.zoneId, seatLabel, status);
      }
    }

    // 5. Seed 2 active tokens (PRT-104 READY, CNT-209 IN_PROGRESS)
    const insertToken = db.prepare(`
      INSERT INTO tokens (id, module, zone_id, pin, status, title, subtitle, hold_expires_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insertToken.run(
      'PRT-104',
      'PRINT',
      'PRINT_HUB',
      '4829',
      'READY',
      'OS_Lab_Manual_v3.pdf',
      '24 pages · 2 copies · B&W Duplex',
      null,
      new Date(now.getTime() - 6 * 60 * 1000).toISOString()
    );

    insertToken.run(
      'CNT-209',
      'CANTEEN',
      'CANTEEN',
      '7310',
      'IN_PROGRESS',
      'Masala Dosa & Filter Coffee',
      'Counter 2 · Est. 4 mins remaining',
      null,
      new Date(now.getTime() - 2 * 60 * 1000).toISOString()
    );

    // Seed corresponding print job for PRT-104
    db.prepare(`
      INSERT INTO print_jobs (id, token_id, filename, pages, copies, color, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'JOB-104',
      'PRT-104',
      'OS_Lab_Manual_v3.pdf',
      24,
      2,
      0,
      'READY',
      new Date(now.getTime() - 6 * 60 * 1000).toISOString()
    );

    // 6. Seed initial audit logs
    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    insertAudit.run(
      uuidv4(),
      'SYSTEM',
      'SYSTEM_BOOTSTRAP',
      null,
      'Initialized CampusFlow WAL database with 6 zones, 40 library seats, and 2 active tokens',
      nowISO
    );

    insertAudit.run(
      uuidv4(),
      'PRINT_KIOSK',
      'TOKEN_READY',
      'PRINT_HUB',
      'Token PRT-104 marked READY for pickup (PIN 4829)',
      new Date(now.getTime() - 1 * 60 * 1000).toISOString()
    );
  });

  seedTx();
}

/**
 * Releases any HELD library seats whose hold_expires_at has passed.
 * Marks associated tokens as EXPIRED and records audit_logs entries.
 */
export function releaseExpiredSeatHolds() {
  const nowISO = new Date().toISOString();
  const expiredSeats = db
    .prepare(
      `SELECT id, zone_id, seat_label, token_id
       FROM library_seats
       WHERE status = 'HELD' AND hold_expires_at IS NOT NULL AND hold_expires_at <= ?`
    )
    .all(nowISO);

  if (expiredSeats.length === 0) {
    return [];
  }

  const releaseTx = db.transaction((seats) => {
    const resetSeatStmt = db.prepare(`
      UPDATE library_seats
      SET status = 'AVAILABLE', hold_expires_at = NULL, token_id = NULL
      WHERE id = ?
    `);
    const expireTokenStmt = db.prepare(`
      UPDATE tokens
      SET status = 'EXPIRED'
      WHERE id = ? AND status = 'HELD'
    `);
    const insertAuditStmt = db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, 'SYSTEM', 'SEAT_HOLD_EXPIRED', ?, ?, ?)
    `);

    for (const seat of seats) {
      resetSeatStmt.run(seat.id);
      if (seat.token_id) {
        expireTokenStmt.run(seat.token_id);
      }
      insertAuditStmt.run(
        uuidv4(),
        seat.zone_id,
        `Released expired hold on seat ${seat.seat_label}${seat.token_id ? ` (token ${seat.token_id})` : ''}`,
        nowISO
      );
    }
  });

  releaseTx(expiredSeats);
  return expiredSeats;
}

initializeSchema();
seedDatabaseIfEmpty();

export default db;
