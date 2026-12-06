// scripts/normalizeTechnicians.js
// Merges duplicate technician names in existing tickets.
//
//   node scripts/normalizeTechnicians.js          → preview only (changes nothing)
//   node scripts/normalizeTechnicians.js --apply  → update the database
//
// Before applying, the original value of every changed ticket is written to
// scripts/backups/technicians-<timestamp>.json so the change can be undone.

const fs = require('fs');
const path = require('path');
const dns = require('dns');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const { normalizeTechnician } = require('../utils/technicians');

// Same DNS workaround as server.js (local router can't resolve Atlas hosts)
dns.setServers(['8.8.8.8', '1.1.1.1']);
const atlasLookup = (hostname, options, cb) => {
  if (typeof options === 'function') { cb = options; options = {}; }
  dns.resolve4(hostname, (err, addrs) => {
    if (err || !addrs.length) return dns.lookup(hostname, options, cb);
    if (options.all) return cb(null, addrs.map((a) => ({ address: a, family: 4 })));
    cb(null, addrs[0], 4);
  });
};

const APPLY = process.argv.includes('--apply');

(async () => {
  await mongoose.connect(process.env.MONGO_URI, { lookup: atlasLookup });
  const tickets = mongoose.connection.db.collection('tickets');

  const docs = await tickets
    .find({ assignedTechnician: { $type: 'string' } }, { projection: { assignedTechnician: 1 } })
    .toArray();

  const changes = docs
    .map((d) => ({ _id: d._id, from: d.assignedTechnician, to: normalizeTechnician(d.assignedTechnician) }))
    .filter((c) => c.from !== c.to);

  // Summary grouped by new name
  const groups = new Map();
  changes.forEach(({ from, to }) => {
    if (!groups.has(to)) groups.set(to, new Map());
    const g = groups.get(to);
    g.set(from, (g.get(from) || 0) + 1);
  });
  [...groups.keys()].sort().forEach((to) => {
    console.log(`\n→ ${to}`);
    groups.get(to).forEach((n, from) => console.log(`    ${JSON.stringify(from)}  ×${n}`));
  });

  const before = new Set(docs.map((d) => d.assignedTechnician)).size;
  const after = new Set(docs.map((d) => normalizeTechnician(d.assignedTechnician))).size;
  console.log(`\n${changes.length} of ${docs.length} tickets need updating; technician names: ${before} → ${after}`);

  if (!APPLY) {
    console.log('\nPreview only. Run with --apply to update the database.');
    return mongoose.disconnect();
  }
  if (!changes.length) return mongoose.disconnect();

  const backupDir = path.join(__dirname, 'backups');
  fs.mkdirSync(backupDir, { recursive: true });
  const backupFile = path.join(backupDir, `technicians-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  fs.writeFileSync(backupFile, JSON.stringify(changes.map((c) => ({ _id: String(c._id), assignedTechnician: c.from })), null, 2));
  console.log(`\nBackup of original values: ${backupFile}`);

  const result = await tickets.bulkWrite(changes.map((c) => ({
    updateOne: { filter: { _id: c._id }, update: { $set: { assignedTechnician: c.to } } },
  })));
  console.log(`Updated ${result.modifiedCount} tickets.`);
  return mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
