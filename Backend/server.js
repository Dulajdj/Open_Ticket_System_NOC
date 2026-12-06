const dns        = require('dns');
// Local router DNS can't resolve MongoDB Atlas hostnames — use public resolvers
dns.setServers(['8.8.8.8', '1.1.1.1']);

// The driver's socket connections use the OS resolver (getaddrinfo) by default,
// which ignores dns.setServers — so resolve hosts via the public servers instead.
function atlasLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  dns.resolve4(hostname, (err, addrs) => {
    if (err || !addrs.length) return dns.lookup(hostname, options, cb);
    if (options.all) return cb(null, addrs.map(a => ({ address: a, family: 4 })));
    cb(null, addrs[0], 4);
  });
}

const express    = require('express');
const mongoose   = require('mongoose');
const cors       = require('cors');
const dotenv     = require('dotenv');
const ticketRoutes = require('./routes/tickets');
const rdbRoutes    = require('./routes/rdbTickets');
const noteRoutes   = require('./routes/notes');      // ← Notes routes

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors());

mongoose.connect(process.env.MONGO_URI, { lookup: atlasLookup })
  .then(() => console.log('✅ MongoDB connected'))
  .catch((err) => { console.error('MongoDB connection error:', err); process.exit(1); });

app.use('/api/tickets',     ticketRoutes);
app.use('/api/rdb-tickets', rdbRoutes);
app.use('/api/notes',       noteRoutes);             // ← Mount notes

// ── 404 handler (catches any unmatched route) ─────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ message: err.message || 'Internal server error' });
});

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () =>
  console.log(`🚀 Server running on port ${PORT}`)
);

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Stop the existing process or change PORT in .env.`);
    process.exit(1);
  }
  console.error('Server error:', err);
  process.exit(1);
});