const mongoose = require('mongoose');

// Technician list shown in dropdowns. `key` is the duplicate-check form of the
// name (see utils/technicians.js technicianKey) so "Mr.X" and "X" can't both exist.
const technicianSchema = new mongoose.Schema({
  name:  { type: String, required: true, trim: true },
  key:   { type: String, required: true, unique: true },
  order: { type: Number, default: 0 },
}, { timestamps: true });

module.exports = mongoose.model('Technician', technicianSchema);
