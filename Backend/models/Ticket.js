// models/Ticket.js
// Drop-in replacement — adds the slaViolated field.
// Existing documents without slaViolated will read as 'False' (the default).

const mongoose = require('mongoose');

const ticketSchema = new mongoose.Schema(
  {
    ticketId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    requester: {
      type: String,
      trim: true,
    },
    bankName: {
      type: String,
      trim: true,
    },
    subject: {
      type: String,
      trim: true,
    },
    status: {
      type: String,
      enum: ['Open', 'Assigned', 'In Progress', 'Resolved', 'Closed', 'On Hold'],
      default: 'Assigned',
    },
    assignedTechnician: {
      type: String,
      trim: true,
    },
    fitOperator: {
      type: String,
      trim: true,
    },
    sla: {
      type: String,
      trim: true,
    },

    // ── NEW FIELD ────────────────────────────────────────────────────────────
    // Stores 'True' or 'False' (string) to be consistent with the RDB model.
    // Existing documents that have no value will get the default 'False'.
    slaViolated: {
      type: String,
      enum: ['True', 'False'],
      default: 'False',
    },
    // ─────────────────────────────────────────────────────────────────────────

    dueDate: {
      type: Date,
    },
    resolvedDate: {
      type: Date,
    },

    // Primary date field used for sorting / display
    dateCreated: {
      type: Date,
      default: Date.now,
    },

    // Legacy alias sent from the form; synced to dateCreated in the route
    createdDate: {
      type: Date,
    },
  },
  {
    timestamps: true,  // adds createdAt / updatedAt (used by getLatestUpdateTime)
  }
);

module.exports = mongoose.model('Ticket', ticketSchema);