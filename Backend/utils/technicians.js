// utils/technicians.js
// Single source of truth for technician names.
//
// Names were typed by hand for a long time, so the same person appears as
// "Mr Yohan Bashitha", "Mr.Yohan Bashitha", "Yohan Bashitha", etc.
// normalizeTechnician() maps every known variant to one canonical name.
//
// To add a technician: add an entry below. To catch a new misspelling: add it
// to that entry's `aliases` (case, spacing, dots and Mr/Ms are ignored anyway).

const TECHNICIANS = [
  { name: 'Mr Yohan Bashitha' },
  { name: 'Mr Ramya Peiris', aliases: ['Ramya'] },
  { name: 'Mr Sandaru Udayanga', aliases: ['Sandaru'] },
  { name: 'Mr Kantha Wijesekara' },
  { name: 'Mr Buddhima Sri', aliases: ['Buddima Sri'] },
  { name: 'Mr Naveen Viduranga' },
  { name: 'Mr Chamindu Geevinda', aliases: ['Chamindu'] },
  { name: 'Mr Nadeera Madusanka', aliases: ['Nadeera Madhusanka', 'Ndeera Madusanka'] },
  { name: 'Mr Dineth Pathirana' },
  { name: 'Mr Janith Madushan', aliases: ['Janith Madhushan', 'Janith Madushanka'] },
  { name: 'Mr Dushan Hettiarachchi' },
  { name: 'Mr Mahesh Gunasekara' },
  { name: 'Mr Saumya Sangeeth' },
  { name: 'Mr Samitha Rajakaruna' },
  { name: 'Mr Samitha Indika', aliases: ['Samith Indika'] },
  { name: 'Mr Reshan Siriwardhana', aliases: ['Reshan Siriwardhena', 'Reshan Siriwardhane', 'Reahan Siriwardene'] },
  { name: 'Mr Madhusha Dilshan', aliases: ['Madusha Dilshan'] },
  { name: 'Mr Minindu Thiranjaya' },
  { name: 'Mr Kavindu Chathuranga' },
  { name: 'Mr Isuru Madushanka' },
  { name: 'Mr Anura Silva' },
  { name: 'Mr Chandima Janakantha' },
  { name: 'Mr Dimuthu Weerasinghe' },
  { name: 'Mr Supun Weerasinghe', aliases: ['Supun Weerasighe'] },
  { name: 'Mr Yasiru Fernando' },
  { name: 'Ms Parindi Uthpala' },
  { name: 'FIT Cyber Security' },
  { name: 'System & Collaboration', aliases: ['FIT System & Collaborations', 'FIT System & Colloboration', 'System & Colloboration', 'FIT System & Collaboration'] },
  { name: 'FIT Network Infrastructure', aliases: ['FIT Network Infastructure'] },
  { name: 'FIT VMware & Backup' },
  { name: 'Enexe Support' },
];

// Comparison key: lower-case, punctuation → space, honorific dropped.
// "Mr.DushaN  Hettiarachchi" → "dushan hettiarachchi"
const technicianKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .replace(/^(mr|ms|mrs|miss)\s+/, '');

const KEY_TO_NAME = new Map();
TECHNICIANS.forEach(({ name, aliases = [] }) => {
  [name, ...aliases].forEach((variant) => KEY_TO_NAME.set(technicianKey(variant), name));
});

const TECHNICIAN_NAMES = TECHNICIANS.map((t) => t.name);

// Returns the canonical name, or a tidied version of an unknown name
// (trimmed, single spaces, "Mr."/"Mr" → "Mr "). Empty stays empty.
const normalizeTechnician = (value) => {
  const raw = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!raw) return '';
  const known = KEY_TO_NAME.get(technicianKey(raw));
  if (known) return known;
  return raw.replace(/^(mr|ms|mrs)\.?\s*(?=[a-z])/i, (_m, h) => `${h[0].toUpperCase()}${h.slice(1).toLowerCase()} `);
};

module.exports = { TECHNICIAN_NAMES, technicianKey, normalizeTechnician };
