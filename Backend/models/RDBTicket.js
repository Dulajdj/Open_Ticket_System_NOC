const mongoose = require('mongoose');

const rdbTicketSchema = new mongoose.Schema({
  rowId: { type: String, required: true, unique: true },
  sourceFileName: { type: String },
  uploadedAt: { type: Date, default: Date.now },
  columns: { type: [String], required: true },
  data: { type: mongoose.Schema.Types.Mixed, required: true },
  bankName: { type: String, default: 'RDB Bank' },
}, { strict: false });

module.exports = mongoose.model('RDBTicket', rdbTicketSchema);
