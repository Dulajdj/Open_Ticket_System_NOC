// routes/notes.js
const express = require('express');
const router  = express.Router();
const Note    = require('../models/Note');

// ─────────────────────────────────────────────────────────────────────────────
// IMPORTANT: /counts MUST be declared before any /:id routes so Express never
// interprets the literal string "counts" as a MongoDB ObjectId.
// ─────────────────────────────────────────────────────────────────────────────

// ── GET /api/notes/counts ─────────────────────────────────────────────────────
// Accepts both:
//   ?ticketIds[]=A&ticketIds[]=B   (URLSearchParams / axios array style)
//   ?ticketIds=A&ticketIds=B       (repeated key without brackets)
// Returns: { "TKT-001": 3, "TKT-002": 0, ... }
router.get('/counts', async (req, res) => {
  try {
    // Normalise both bracket and non-bracket query-param conventions
    let ids =
      req.query['ticketIds[]'] ||
      req.query.ticketIds      ||
      [];

    if (!Array.isArray(ids)) ids = [ids];
    ids = ids.map(String).filter(Boolean);

    if (!ids.length) return res.status(200).json({});

    const results = await Note.aggregate([
      { $match: { ticketId: { $in: ids } } },
      { $group: { _id: '$ticketId', count: { $sum: 1 } } },
    ]);

    // Seed every requested id with 0 so the frontend always gets a complete map
    const counts = {};
    ids.forEach((id) => (counts[id] = 0));
    results.forEach((r) => (counts[r._id] = r.count));

    return res.status(200).json(counts);
  } catch (err) {
    console.error('[notes GET /counts]', err.message);
    return res.status(500).json({ message: err.message || 'Failed to fetch counts' });
  }
});

// ── GET /api/notes?ticketId=XXX ───────────────────────────────────────────────
// Returns all notes for a single ticket, newest first.
router.get('/', async (req, res) => {
  try {
    const ticketId = (req.query.ticketId || '').trim();

    if (!ticketId) {
      return res.status(400).json({ message: 'ticketId query param is required' });
    }

    const notes = await Note.find({ ticketId })
      .sort({ createdAt: -1 })
      .lean(); // plain JS objects — faster serialisation

    return res.status(200).json(notes);
  } catch (err) {
    console.error('[notes GET /]', err.message);
    return res.status(500).json({ message: err.message || 'Failed to fetch notes' });
  }
});

// ── POST /api/notes ───────────────────────────────────────────────────────────
// Body: { ticketId, text, createdBy?, ticketRef?, ticketType? }
router.post('/', async (req, res) => {
  try {
    const { ticketId, ticketRef, ticketType, text, createdBy } = req.body;

    // ── Validation ──────────────────────────────────────────────────────────
    const tid  = ticketId  ? String(ticketId).trim()  : '';
    const body = text      ? String(text).trim()      : '';

    if (!tid)  return res.status(400).json({ message: 'ticketId is required' });
    if (!body) return res.status(400).json({ message: 'Note text cannot be empty' });

    // ── Persist ─────────────────────────────────────────────────────────────
    const note = new Note({
      ticketId:   tid,
      ticketRef:  ticketRef ? String(ticketRef).trim() : tid,
      ticketType: ticketType || 'regular',
      text:       body,
      createdBy:  createdBy && String(createdBy).trim()
                    ? String(createdBy).trim()
                    : 'NOC Operator',
    });

    const saved = await note.save();

    // Return plain object (toObject strips Mongoose internals)
    return res.status(201).json(saved.toObject());
  } catch (err) {
    console.error('[notes POST /]', err.message);

    if (err.name === 'ValidationError') {
      const msg = Object.values(err.errors).map((e) => e.message).join('; ');
      return res.status(400).json({ message: msg || err.message });
    }

    return res.status(500).json({ message: err.message || 'Failed to save note' });
  }
});

// ── DELETE /api/notes/:id ─────────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Guard against non-ObjectId strings to prevent Mongoose CastError
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return res.status(400).json({ message: 'Invalid note id format' });
    }

    const deleted = await Note.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Note not found' });
    }

    return res.status(200).json({ message: 'Note deleted successfully', id });
  } catch (err) {
    console.error('[notes DELETE /:id]', err.message);
    return res.status(500).json({ message: err.message || 'Failed to delete note' });
  }
});

module.exports = router;