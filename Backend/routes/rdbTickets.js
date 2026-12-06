const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const RDBTicket = require('../models/RDBTicket');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    const allowedMimeTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel'
    ];
    if (allowedMimeTypes.includes(file.mimetype) || /\.(xlsx|xls)$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('Only .xlsx or .xls files are accepted'));
    }
  }
});

const allowedColumns = [
  'Date',
  'Customer / Branch',
  'Problem',
  'Caller / User Name',
  'Telephone Number',
  'Status',
  'SLA Violated',
  'M.E Ticket Number'
];

const statusOptions = ['Assigned', 'Resolved', 'Onhold', 'Send to Quotation', 'In Progress'];
const slaOptions = ['True', 'False'];

const normalizeKey = (value) => String(value || '').trim();

// ─── Unified date parser ───────────────────────────────────────────────────────
// Handles ALL of these formats coming from Excel:
//   M/D/YYYY   → 4/2/2026  (Excel US format, most common)
//   M/D/YY     → 4/15/26   (Excel short-year, the bug source)
//   MM/DD/YYYY → 04/02/2026
//   YYYY-MM-DD → 2026-04-02 (ISO)
//   Excel serial number → 46000 (raw numeric cell)
//   JS Date object (already parsed by xlsx with raw:false)

const parseAnyDate = (value) => {
  if (value == null || value === '') return null;

  // Already a JS Date
  if (value instanceof Date) {
    return isNaN(value.getTime()) ? null : value;
  }

  // Excel serial number (raw numeric)
  if (typeof value === 'number') {
    try {
      const parsed = XLSX.SSF.parse_date_code(value, { date1904: false });
      if (parsed && typeof parsed.y === 'number') {
        return new Date(Date.UTC(parsed.y, parsed.m - 1, parsed.d, parsed.H || 0, parsed.M || 0, parsed.S || 0));
      }
    } catch (_) {}
    return null;
  }

  const raw = String(value).trim();
  if (!raw) return null;

  // ISO: YYYY-MM-DD (optionally with time)
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const d = new Date(raw);
    return isNaN(d.getTime()) ? null : d;
  }

  // M/D/YYYY, M/D/YY, MM/DD/YYYY, MM/DD/YY  (slash or dash separators)
  // First part = MONTH, second = DAY  (US/Excel convention)
  const mdyMatch = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (mdyMatch) {
    let [, month, day, year] = mdyMatch;
    // Expand 2-digit year: 00-49 → 2000-2049, 50-99 → 1950-1999
    if (year.length === 2) {
      const y2 = parseInt(year, 10);
      year = String(y2 < 50 ? 2000 + y2 : 1900 + y2);
    }
    const monthN = parseInt(month, 10);
    const dayN   = parseInt(day, 10);
    // Sanity check: month 1-12, day 1-31
    if (monthN >= 1 && monthN <= 12 && dayN >= 1 && dayN <= 31) {
      const iso = `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
      const d = new Date(iso);
      return isNaN(d.getTime()) ? null : d;
    }
    // If month part > 12 it must actually be DD/MM — swap and retry
    if (dayN >= 1 && dayN <= 12 && monthN >= 1 && monthN <= 31) {
      const iso = `${year.padStart(4, '0')}-${day.padStart(2, '0')}-${month.padStart(2, '0')}`;
      const d = new Date(iso);
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  // D-Mon-YYYY  e.g.  2-Apr-2026
  const dmonMatch = raw.match(/^(\d{1,2})[\/\- ]([A-Za-z]{3,9})[\/\- ](\d{2,4})$/);
  if (dmonMatch) {
    const d = new Date(`${dmonMatch[2]} ${dmonMatch[1]}, ${dmonMatch[3]}`);
    return isNaN(d.getTime()) ? null : d;
  }

  // Last resort — let JS engine try
  const fallback = new Date(raw);
  return isNaN(fallback.getTime()) ? null : fallback;
};

// Format a parsed Date to YYYY-MM-DD string (for DB storage)
const toISODateString = (date) => {
  if (!(date instanceof Date) || isNaN(date.getTime())) return null;
  const y  = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${mm}-${dd}`;
};

// Standardize any incoming date value → "YYYY-MM-DD" string or throw
const standardizeDate = (value) => {
  if (value == null || value === '') return '';

  // Already stored as YYYY-MM-DD
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    return value.trim();
  }

  const parsed = parseAnyDate(value);
  if (!parsed) return null; // caller will throw with the original value shown
  return toISODateString(parsed);
};

// ─────────────────────────────────────────────────────────────────────────────

const cleanRow = (row) => {
  const cleaned = {};
  const rowKeys = Object.keys(row || {}).map(normalizeKey);
  const unexpectedColumns = rowKeys.filter((key) => !allowedColumns.includes(key));

  if (unexpectedColumns.length) {
    throw new Error(`Unexpected columns found: ${unexpectedColumns.join(', ')}`);
  }

  allowedColumns.forEach((column) => {
    let value = row[column];

    if (column === 'Date') {
      if (value === null || value === undefined || value === '') {
        value = '';
      } else {
        const standardized = standardizeDate(value);
        if (standardized === null) {
          // Give a helpful message showing the actual raw value
          throw new Error(
            `Invalid Date value for column 'Date': "${value}". ` +
            `Expected formats: M/D/YYYY, MM/DD/YYYY, M/D/YY, YYYY-MM-DD.`
          );
        }
        value = standardized;
      }
    }

    if (column === 'Status') {
      if (value == null || value === '') {
        value = 'Assigned';
      }
      if (!statusOptions.includes(String(value))) {
        throw new Error(`Invalid Status value: ${value}. Allowed: ${statusOptions.join(', ')}`);
      }
    }

    if (column === 'SLA Violated') {
      if (value == null || value === '') {
        value = 'False';
      }
      const text = String(value).trim();
      if (['true', 'True', 'TRUE', '1', 'yes', 'Yes'].includes(text)) {
        value = 'True';
      } else if (['false', 'False', 'FALSE', '0', 'no', 'No'].includes(text)) {
        value = 'False';
      } else {
        throw new Error(`Invalid SLA Violated value: "${value}". Allowed: True or False.`);
      }
    }

    if (value == null) value = '';
    cleaned[column] = value;
  });

  return cleaned;
};

const buildDocument = ({ row, index, fileName }) => {
  const data = cleanRow(row);
  return {
    rowId: `${fileName}-${index + 1}`,
    sourceFileName: fileName,
    columns: allowedColumns,
    data,
    bankName: 'RDB Bank'
  };
};

// ─── Routes ───────────────────────────────────────────────────────────────────

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Excel file is required' });
    }

    // Use raw:false so xlsx converts dates to formatted strings using dateNF
    // cellDates:true also lets xlsx auto-parse date serials into JS Date objects
    const workbook = XLSX.read(req.file.buffer, {
      type: 'buffer',
      cellDates: true,   // parse serial dates → JS Date objects automatically
    });

    const sheetName = workbook.SheetNames[0];
    if (!sheetName) {
      return res.status(400).json({ message: 'No worksheet found in the uploaded Excel file' });
    }

    const worksheet = workbook.Sheets[sheetName];

    // raw:true keeps dates as JS Date (because we used cellDates:true above)
    const rows = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: true });

    if (!rows.length) {
      return res.status(400).json({ message: 'The Excel sheet does not contain any rows' });
    }

    const headerKeys = Object.keys(rows[0]).map(normalizeKey);
    const invalidColumns = headerKeys.filter((col) => !allowedColumns.includes(col));
    const missingColumns = allowedColumns.filter((col) => !headerKeys.includes(col));

    if (invalidColumns.length) {
      return res.status(400).json({ message: `Unexpected columns in file: ${invalidColumns.join(', ')}` });
    }

    if (missingColumns.length && !(missingColumns.length === 1 && missingColumns[0] === 'SLA Violated')) {
      return res.status(400).json({ message: `Missing required columns: ${missingColumns.join(', ')}` });
    }

    const documents = rows.map((row, index) =>
      buildDocument({ row, index, fileName: req.file.originalname })
    );

    const insertedRows = await RDBTicket.insertMany(documents, { ordered: false });

    return res.status(201).json({
      message: 'Excel data uploaded successfully',
      count: insertedRows.length,
      inserted: insertedRows
    });
  } catch (err) {
    if (err.message && (err.message.includes('Invalid') || err.message.includes('Unexpected') || err.message.includes('Missing'))) {
      return res.status(400).json({ message: err.message });
    }
    if (err.name === 'BulkWriteError' || err.code === 11000) {
      const insertedRows = err.insertedDocs || [];
      return res.status(201).json({
        message: 'Some rows were inserted. Duplicate records were skipped.',
        count: insertedRows.length,
        inserted: insertedRows
      });
    }
    return res.status(500).json({ message: err.message || 'Upload failed' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { data, sourceFileName } = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ message: 'Row data is required for creation' });
    }
    const cleanedData = cleanRow(data);
    const newRow = new RDBTicket({
      rowId: `manual-${Date.now()}`,
      sourceFileName: sourceFileName || 'manual',
      columns: allowedColumns,
      data: cleanedData,
      bankName: 'RDB Bank'
    });
    await newRow.save();
    res.status(201).json(newRow);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Create failed' });
  }
});

router.get('/', async (req, res) => {
  try {
    const tickets = await RDBTicket.find({}).sort({ uploadedAt: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/files', async (req, res) => {
  try {
    const files = await RDBTicket.distinct('sourceFileName');
    res.json(files.filter(Boolean));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const ticket = await RDBTicket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'RDB ticket not found' });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { data } = req.body;
    if (!data || typeof data !== 'object') {
      return res.status(400).json({ message: 'Updated row data is required' });
    }
    const cleanedData = cleanRow(data);
    const updated = await RDBTicket.findByIdAndUpdate(
      req.params.id,
      { data: cleanedData, columns: allowedColumns },
      { new: true, runValidators: true }
    );
    if (!updated) return res.status(404).json({ message: 'RDB ticket not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message || 'Update failed' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const deleted = await RDBTicket.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'RDB ticket not found' });
    res.json({ message: 'Row deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.delete('/file/:fileName', async (req, res) => {
  try {
    const fileName = decodeURIComponent(req.params.fileName);
    const result = await RDBTicket.deleteMany({ sourceFileName: fileName });
    res.json({ message: `Deleted ${result.deletedCount} rows for file ${fileName}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;