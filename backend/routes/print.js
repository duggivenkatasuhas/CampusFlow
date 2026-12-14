import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import multer from 'multer';
import pdfParse from 'pdf-parse/lib/pdf-parse.js';
import { v4 as uuidv4 } from 'uuid';
import db from '../db.js';

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, '../uploads');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// Safely migrate print_jobs table with extended columns if missing
function ensurePrintJobsColumns() {
  const existingCols = new Set(
    db.prepare('PRAGMA table_info(print_jobs)').all().map((col) => col.name)
  );

  const migrations = [
    ['file_path', 'TEXT'],
    ['double_sided', 'INTEGER NOT NULL DEFAULT 0'],
    ['binding', 'INTEGER NOT NULL DEFAULT 0'],
    ['lane', "TEXT NOT NULL DEFAULT 'EXPRESS'"],
    ['est_minutes', 'INTEGER NOT NULL DEFAULT 2'],
    ['amount', 'REAL NOT NULL DEFAULT 0'],
    ['purged_at', 'TEXT'],
  ];

  for (const [colName, colDef] of migrations) {
    if (!existingCols.has(colName)) {
      db.exec(`ALTER TABLE print_jobs ADD COLUMN ${colName} ${colDef};`);
    }
  }
}

ensurePrintJobsColumns();

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeName = path.basename(file.originalname || 'document.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${uuidv4().slice(0, 8)}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const isPdf =
      file.mimetype === 'application/pdf' ||
      file.originalname.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      return cb(new Error('Only PDF files are supported'));
    }
    cb(null, true);
  },
});

const PRESET_SAMPLES = {
  express: {
    filename: 'OS_Lab_Cover_and_Index.pdf',
    pages: 3,
  },
  bulk: {
    filename: 'Final_Project_Synopsis_Report.pdf',
    pages: 48,
  },
};

function toBool(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  }
  return false;
}

function toPositiveInt(val, fallback = 1) {
  const n = parseInt(val, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function computePrintQuote({ pages, copies, color, doubleSided, binding }) {
  const { cnt: expressQueueLoad } = db
    .prepare("SELECT COUNT(*) AS cnt FROM print_jobs WHERE status = 'QUEUED' AND lane = 'EXPRESS'")
    .get();

  const colorFactor = color ? 2.5 : 1.0;
  const bindingPenalty = binding ? 15 : 0;
  const effectivePages = pages * copies;
  const workloadScore = Number(
    (effectivePages * colorFactor + bindingPenalty + 0.5 * expressQueueLoad).toFixed(2)
  );

  const lane =
    effectivePages <= 8 && !color && !binding && workloadScore <= 12 ? 'EXPRESS' : 'BULK';

  const estMinutes =
    lane === 'EXPRESS'
      ? Math.max(2, Math.ceil(effectivePages * 0.5 + expressQueueLoad))
      : Math.max(8, Math.ceil(effectivePages * 0.25 + (binding ? 5 : 0)));

  const ratePerPage = color ? 8 : doubleSided ? 1.5 : 2;
  const rateLabel = color
    ? '₹8/p Color'
    : doubleSided
      ? '₹1.5/p Duplex B&W'
      : '₹2/p Single B&W';

  const printCost = Number((pages * copies * ratePerPage).toFixed(2));
  const bindingCost = binding ? 25 : 0;
  const totalAmount = Number((printCost + bindingCost).toFixed(2));

  return {
    effectivePages,
    workloadScore,
    expressQueueLoad,
    lane,
    estMinutes,
    breakdown: {
      ratePerPage,
      rateLabel,
      printCost,
      bindingCost,
      totalAmount,
    },
  };
}

// POST /api/print/analyze
router.post('/analyze', (req, res, next) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    next();
  });
}, async (req, res) => {
  try {
    const body = req.body || {};
    let filename = null;
    let filePath = null;
    let pages = null;
    let source = 'preset';

    if (req.file) {
      source = 'upload';
      filename = req.file.originalname;
      filePath = req.file.path;
      try {
        const buffer = fs.readFileSync(req.file.path);
        const parsed = await pdfParse(buffer);
        pages = toPositiveInt(parsed?.numpages, toPositiveInt(body.pages, 1));
      } catch {
        pages = toPositiveInt(body.pages, 1);
      }
    } else if (body.sampleType && PRESET_SAMPLES[body.sampleType]) {
      const sample = PRESET_SAMPLES[body.sampleType];
      filename = sample.filename;
      pages = sample.pages;
      source = `sample:${body.sampleType}`;
    } else if (body.pages) {
      filename = body.filename || 'Custom_Document.pdf';
      pages = toPositiveInt(body.pages, 1);
      source = 'manual';
    } else {
      return res.status(400).json({
        error: 'Provide a PDF file upload, sampleType ("express" or "bulk"), or page count.',
      });
    }

    const copies = toPositiveInt(body.copies, 1);
    const color = toBool(body.color);
    const doubleSided = toBool(body.doubleSided ?? body.double_sided);
    const binding = toBool(body.binding);

    const quote = computePrintQuote({ pages, copies, color, doubleSided, binding });

    res.json({
      source,
      filename,
      filePath,
      pages,
      copies,
      color,
      doubleSided,
      binding,
      ...quote,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to analyze print job' });
  }
});

// POST /api/print/checkout
router.post('/checkout', (req, res) => {
  const {
    paymentConfirmed,
    filename,
    filePath = null,
    pages,
    copies = 1,
    color = false,
    doubleSided = false,
    binding = false,
  } = req.body || {};

  if (paymentConfirmed !== true) {
    return res.status(400).json({ error: 'Prepaid payment confirmation is required (paymentConfirmed: true).' });
  }

  if (!filename || !pages) {
    return res.status(400).json({ error: 'filename and pages are required for checkout.' });
  }

  const parsedPages = toPositiveInt(pages, 1);
  const parsedCopies = toPositiveInt(copies, 1);
  const isColor = toBool(color);
  const isDoubleSided = toBool(doubleSided);
  const hasBinding = toBool(binding);

  const quote = computePrintQuote({
    pages: parsedPages,
    copies: parsedCopies,
    color: isColor,
    doubleSided: isDoubleSided,
    binding: hasBinding,
  });

  const tokenId = `PRT-${Math.floor(1000 + Math.random() * 9000)}`;
  const jobId = `JOB-${uuidv4().slice(0, 8).toUpperCase()}`;
  const pin = String(Math.floor(1000 + Math.random() * 9000));
  const nowISO = new Date().toISOString();

  const subtitle = `${parsedPages}p · ${parsedCopies}x · ${isColor ? 'Color' : isDoubleSided ? 'B&W Duplex' : 'B&W Single'}${hasBinding ? ' · Spiral' : ''} · ${quote.lane} (~${quote.estMinutes}m)`;

  const checkoutTx = db.transaction(() => {
    db.prepare(`
      INSERT INTO tokens (id, module, zone_id, pin, status, title, subtitle, hold_expires_at, created_at)
      VALUES (?, 'PRINT', 'PRINT_HUB', ?, 'QUEUED', ?, ?, NULL, ?)
    `).run(tokenId, pin, filename, subtitle, nowISO);

    db.prepare(`
      INSERT INTO print_jobs (
        id, token_id, filename, pages, copies, color, status, created_at,
        file_path, double_sided, binding, lane, est_minutes, amount, purged_at
      )
      VALUES (?, ?, ?, ?, ?, ?, 'QUEUED', ?, ?, ?, ?, ?, ?, ?, NULL)
    `).run(
      jobId,
      tokenId,
      filename,
      parsedPages,
      parsedCopies,
      isColor ? 1 : 0,
      nowISO,
      filePath,
      isDoubleSided ? 1 : 0,
      hasBinding ? 1 : 0,
      quote.lane,
      quote.estMinutes,
      quote.breakdown.totalAmount
    );

    db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, 'STUDENT_PORTAL', 'PRINT_JOB_QUEUED', 'PRINT_HUB', ?, ?)
    `).run(
      uuidv4(),
      `Queued ${tokenId} (${filename}) on ${quote.lane} lane — ₹${quote.breakdown.totalAmount.toFixed(2)} paid`,
      nowISO
    );
  });

  try {
    checkoutTx();
    const token = db.prepare('SELECT * FROM tokens WHERE id = ?').get(tokenId);
    const job = db.prepare('SELECT * FROM print_jobs WHERE id = ?').get(jobId);
    res.status(201).json({
      token,
      job,
      quote,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Checkout failed' });
  }
});

// POST /api/print/:tokenId/complete
router.post('/:tokenId/complete', (req, res) => {
  const { tokenId } = req.params;
  const job = db.prepare('SELECT * FROM print_jobs WHERE token_id = ?').get(tokenId);

  if (!job) {
    return res.status(404).json({ error: `Print job for token ${tokenId} not found.` });
  }

  let fileDeleted = false;
  if (job.file_path) {
    try {
      if (fs.existsSync(job.file_path)) {
        fs.unlinkSync(job.file_path);
        fileDeleted = true;
      }
    } catch (unlinkErr) {
      return res.status(500).json({ error: `Failed to purge PDF from disk: ${unlinkErr.message}` });
    }
  }

  const nowISO = new Date().toISOString();

  const completeTx = db.transaction(() => {
    db.prepare(`
      UPDATE print_jobs
      SET status = 'READY', purged_at = ?, file_path = NULL
      WHERE token_id = ?
    `).run(nowISO, tokenId);

    db.prepare(`
      UPDATE tokens
      SET status = 'READY'
      WHERE id = ?
    `).run(tokenId);

    db.prepare(`
      INSERT INTO audit_logs (id, actor, action, zone_id, details, created_at)
      VALUES (?, 'PRINT_KIOSK', 'DOCUMENT_PURGED', 'PRINT_HUB', ?, ?)
    `).run(
      uuidv4(),
      `Completed ${tokenId} (${job.filename}) and auto-purged PDF${fileDeleted ? ' from disk' : ' (preset/already purged)'}`,
      nowISO
    );
  });

  try {
    completeTx();
    const updatedJob = db.prepare('SELECT * FROM print_jobs WHERE token_id = ?').get(tokenId);
    res.json({
      ok: true,
      tokenId,
      status: 'READY',
      purgedAt: nowISO,
      fileDeleted,
      job: updatedJob,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Failed to complete print job' });
  }
});

// GET /api/print/jobs
router.get('/jobs', (_req, res) => {
  const jobs = db
    .prepare('SELECT * FROM print_jobs ORDER BY created_at DESC LIMIT 20')
    .all();
  const auditLogs = db
    .prepare("SELECT * FROM audit_logs WHERE zone_id = 'PRINT_HUB' ORDER BY created_at DESC LIMIT 20")
    .all();

  res.json({
    jobs,
    auditLogs,
  });
});

export default router;
