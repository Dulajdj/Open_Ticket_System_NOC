const express = require('express');
const XLSX = require('xlsx-js-style');
const router = express.Router();
const Ticket = require('../models/Ticket');
const { buildTicketExportFilter, buildExportFileName } = require('../utils/exportFilters');
const { TECHNICIAN_NAMES, normalizeTechnician } = require('../utils/technicians');

const EXPORT_COLUMNS = ['Ticket ID', 'Subject', 'Technician', 'Create Date', 'End Date', 'Requester', 'Status', 'SLA Violated'];
const TECHNICIAN_STATUSES = ['Assigned', 'In Progress', 'Resolved', 'Closed'];

const buildExportRows = (tickets) => tickets.map((ticket) => ({
  'Ticket ID': ticket.ticketId || '-',
  'Subject': ticket.subject || '-',
  'Technician': ticket.assignedTechnician || '-',
  'Create Date': formatExportDate(ticket.dateCreated || ticket.createdDate),
  'End Date': formatExportDate(ticket.resolvedDate),
  'Requester': ticket.requester || '-',
  'Status': ticket.status || '-',
  'SLA Violated': typeof ticket.slaViolated === 'string' && ticket.slaViolated.toLowerCase() === 'true' ? 'True' : 'False',
}));

const appendExportSheet = (workbook, sheetName, rows, headerStyle) => {
  const sheetData = [
    EXPORT_COLUMNS,
    ...rows.map((row) => EXPORT_COLUMNS.map((column) => row[column] ?? '-')),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);

  const range = XLSX.utils.decode_range(worksheet['!ref']);
  for (let col = range.s.c; col <= range.e.c; col += 1) {
    const cellRef = XLSX.utils.encode_cell({ r: 0, c: col });
    if (worksheet[cellRef]) worksheet[cellRef].s = headerStyle;
  }

  worksheet['!cols'] = EXPORT_COLUMNS.map((column) => {
    const width = column === 'Subject' || column === 'Requester' ? 28 : 18;
    return { wch: width };
  });
  worksheet['!freeze'] = { ySplit: 1 };
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
};

const getSafeSheetName = (name, usedNames) => {
  const baseName = String(name || 'Unknown Technician')
    .replace(/[\\/*?:[\]]/g, '-')
    .trim()
    .slice(0, 31) || 'Unknown Technician';
  let sheetName = baseName;
  let suffix = 2;
  while (usedNames.has(sheetName)) {
    const suffixText = ` (${suffix})`;
    sheetName = `${baseName.slice(0, 31 - suffixText.length)}${suffixText}`;
    suffix += 1;
  }
  usedNames.add(sheetName);
  return sheetName;
};

const formatExportDate = (value) => {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);
};

// 1. Add a new ticket (POST)
router.post('/', async (req, res) => {
  try {
    const ticketData = { ...req.body };

    // sanitize empty date strings
    if (ticketData.createdDate === '') delete ticketData.createdDate;
    if (ticketData.dueDate === '') delete ticketData.dueDate;
    if (ticketData.resolvedDate === '') delete ticketData.resolvedDate;

    // Safety check: "Open" -> "Assigned"
    if (ticketData.status === 'Open') ticketData.status = 'Assigned';

    // One spelling per technician (prevents "Mr." / "Mr" / typo duplicates)
    if (ticketData.assignedTechnician !== undefined) {
      ticketData.assignedTechnician = normalizeTechnician(ticketData.assignedTechnician);
    }

    // Sync createdDate → dateCreated
    if (ticketData.createdDate) {
      ticketData.dateCreated = new Date(ticketData.createdDate);
    }

    // Normalise slaViolated: accept 'True'/'False' strings or booleans; default False
    if (ticketData.slaViolated === undefined || ticketData.slaViolated === null || ticketData.slaViolated === '') {
      ticketData.slaViolated = 'False';
    }

    const newTicket = new Ticket(ticketData);
    await newTicket.save();
    res.status(201).json(newTicket);
  } catch (err) {
    if (err.name === 'MongoServerError' && err.code === 11000) {
      const dupField = Object.keys(err.keyValue || {}).join(', ');
      return res.status(409).json({ message: `${dupField || 'Field'} already exists` });
    }
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message).join('; ');
      return res.status(400).json({ message: messages || err.message });
    }
    res.status(400).json({ message: err.message });
  }
});

// 2. Get all tickets
router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.hasCreated === 'true') {
      filter.dateCreated = { $exists: true, $ne: null };
    }
    const tickets = await Ticket.find(filter).sort({ dateCreated: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 3. Get tickets by bank
router.get('/bank/:bankName', async (req, res) => {
  try {
    const filter = { bankName: req.params.bankName };
    const tickets = await Ticket.find(filter).sort({ dateCreated: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 4. Get daily tickets
router.get('/daily-open', async (req, res) => {
  try {
    const tickets = await Ticket.find({}).sort({ dateCreated: -1 });
    res.json(tickets);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.post('/export', async (req, res) => {
  try {
    const payload = req.body || {};
    const timePeriod = payload.timePeriod || 'allTime';
    const startDate = payload.startDate || '';
    const endDate = payload.endDate || '';
    const statuses = payload.statuses || ['All Status'];
    const backEntity = payload.backEntity || 'ALL';
    const technicianWise = payload.technicianWise === true
      || String(payload.technicianWise).toLowerCase() === 'true';

    const filter = buildTicketExportFilter({
      timePeriod,
      startDate,
      endDate,
      selectedStatuses: statuses,
      backEntity,
    });

    let tickets = await Ticket.find(filter).sort({ dateCreated: -1 }).lean();
    if (technicianWise) {
      tickets = tickets
        .map((ticket) => ({
          ...ticket,
          assignedTechnician: normalizeTechnician(ticket.assignedTechnician),
        }))
        .filter((ticket) => (
          TECHNICIAN_STATUSES.includes(ticket.status) && ticket.assignedTechnician
        ));
    }

    if (!tickets.length) {
      return res.status(200).json({ message: 'No tickets found for the selected filters.' });
    }

    const rows = buildExportRows(tickets);

    const headerStyle = {
      fill: {
        fgColor: { rgb: 'D9EAD3' },
      },
      font: {
        bold: true,
        color: { rgb: '000000' },
      },
      border: {
        top: { style: 'thin', color: { rgb: 'C6D9B7' } },
        bottom: { style: 'thin', color: { rgb: 'C6D9B7' } },
        left: { style: 'thin', color: { rgb: 'C6D9B7' } },
        right: { style: 'thin', color: { rgb: 'C6D9B7' } },
      },
      alignment: { vertical: 'center', horizontal: 'center' },
    };

    const workbook = XLSX.utils.book_new();
    if (technicianWise) {
      const ticketsByTechnician = tickets.reduce((groups, ticket) => {
        const technician = String(ticket.assignedTechnician).trim();
        if (!groups.has(technician)) groups.set(technician, []);
        groups.get(technician).push(ticket);
        return groups;
      }, new Map());
      const usedSheetNames = new Set();

      ticketsByTechnician.forEach((technicianTickets, technician) => {
        appendExportSheet(workbook, getSafeSheetName(technician, usedSheetNames), buildExportRows(technicianTickets), headerStyle);
      });
    } else {
      appendExportSheet(workbook, 'Ticket Export', rows, headerStyle);
    }
    const fileName = buildExportFileName(timePeriod, startDate, endDate);
    const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('x-export-file-name', fileName);
    res.setHeader('x-export-count', String(tickets.length));
    res.status(200).send(buffer);
  } catch (err) {
    const message = err?.message || 'Unable to export ticket data.';
    const statusCode = err?.code === 'INVALID_DATE_RANGE' || err?.code === 'INVALID_TIME_PERIOD' ? 400 : 500;
    return res.status(statusCode).json({ message });
  }
});

// Technician list for dropdowns: the canonical list plus any other (normalized)
// name already used on a ticket. Must stay above '/:id'.
router.get('/technicians', async (req, res) => {
  try {
    const used = await Ticket.distinct('assignedTechnician');
    const known = new Set(TECHNICIAN_NAMES);
    const extra = [...new Set(used.map(normalizeTechnician))]
      .filter((name) => name && !known.has(name))
      .sort((a, b) => a.localeCompare(b));
    res.json([...TECHNICIAN_NAMES, ...extra]);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 5. Get ticket by ID
router.get('/:id', async (req, res) => {
  try {
    const ticket = await Ticket.findById(req.params.id);
    if (!ticket) return res.status(404).json({ message: 'Ticket not found' });
    res.json(ticket);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// 6. Update a ticket (PUT)
router.put('/:id', async (req, res) => {
  try {
    const updateData = { ...req.body };

    // sanitize empty date strings
    if (updateData.createdDate === '') delete updateData.createdDate;
    if (updateData.dueDate === '') delete updateData.dueDate;
    if (updateData.resolvedDate === '') delete updateData.resolvedDate;

    // Safety check: "Open" -> "Assigned"
    if (updateData.status === 'Open') updateData.status = 'Assigned';

    // One spelling per technician (prevents "Mr." / "Mr" / typo duplicates)
    if (updateData.assignedTechnician !== undefined) {
      updateData.assignedTechnician = normalizeTechnician(updateData.assignedTechnician);
    }

    // Sync createdDate → dateCreated
    if (updateData.createdDate) {
      updateData.dateCreated = new Date(updateData.createdDate);
    }

    // Normalise slaViolated on update too
    if (updateData.slaViolated === undefined || updateData.slaViolated === null || updateData.slaViolated === '') {
      updateData.slaViolated = 'False';
    }

    const updated = await Ticket.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { new: true, runValidators: true }
    );

    if (!updated) return res.status(404).json({ message: 'Ticket not found' });
    res.json(updated);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// 7. Delete a ticket
router.delete('/:id', async (req, res) => {
  try {
    const deleted = await Ticket.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ message: 'Ticket not found' });
    res.json({ message: 'Ticket deleted successfully' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;