// models/Note.js
const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema(
  {
    ticketId: {
      type:     String,
      required: [true, 'ticketId is required'],
      trim:     true,
      index:    true,   // speeds up per-ticket queries
    },
    // MongoDB _id of the linked ticket document (kept as string for flexibility)
    ticketRef: {
      type:  String,
      trim:  true,
    },
    ticketType: {
      type:    String,
      enum:    ['regular', 'rdb'],
      default: 'regular',
    },
    text: {
      type:     String,
      required: [true, 'Note text is required'],
      trim:     true,
    },
    createdBy: {
      type:    String,
      default: 'NOC Operator',
      trim:    true,
    },
  },
  {
    // Adds createdAt + updatedAt automatically; createdAt is used for display
    timestamps: true,
  }
);

module.exports = mongoose.model('Note', noteSchema);