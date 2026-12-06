const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeTechnician, TECHNICIAN_NAMES } = require('../utils/technicians');

// Every variant found in the live database (Nov 2026) → expected canonical name
const CASES = {
  'Buddima Sri': 'Mr Buddhima Sri',
  'Mr Buddhima Sri': 'Mr Buddhima Sri',
  'Mr. Buddhima Sri': 'Mr Buddhima Sri',
  'Mr.Buddhima Sri': 'Mr Buddhima Sri',
  'Chamindu Geevinda': 'Mr Chamindu Geevinda',
  'Mr Chamindu Geevinda': 'Mr Chamindu Geevinda',
  'Mr. Chamindu': 'Mr Chamindu Geevinda',
  'Dineth Pathirana': 'Mr Dineth Pathirana',
  'Mr Dineth Pathirana': 'Mr Dineth Pathirana',
  'Dushan Hettiarachchi': 'Mr Dushan Hettiarachchi',
  'Mr Dushan Hettiarachchi': 'Mr Dushan Hettiarachchi',
  'Mr. DushaN Hettiarachchi': 'Mr Dushan Hettiarachchi',
  'Mr.Dushan Hettiarachchi': 'Mr Dushan Hettiarachchi',
  'Enexe Support': 'Enexe Support',
  'FIT Cyber Security': 'FIT Cyber Security',
  'FIT Network Infastructure': 'FIT Network Infrastructure',
  'FIT System & Collaborations': 'System & Collaboration',
  'FIT System & Colloboration': 'System & Collaboration',
  'System & Collaboration': 'System & Collaboration',
  'System & Colloboration': 'System & Collaboration',
  'FIT Vmware & Backup': 'FIT VMware & Backup',
  'Janith Madhushan': 'Mr Janith Madushan',
  'Mr Janith Madhushan': 'Mr Janith Madushan',
  'Mr Janith Madushan': 'Mr Janith Madushan',
  'Mr.Janith Madushanka': 'Mr Janith Madushan',
  'janith Madushanka': 'Mr Janith Madushan',
  'Kavindu Chathuranga': 'Mr Kavindu Chathuranga',
  'Madusha Dilshan': 'Mr Madhusha Dilshan',
  'Mr Madhusha Dilshan': 'Mr Madhusha Dilshan',
  'Minindu Thiranjaya': 'Mr Minindu Thiranjaya',
  'Mr. Minindu Thiranjaya': 'Mr Minindu Thiranjaya',
  'Mr Anura Silva': 'Mr Anura Silva',
  'Mr Isuru Madushanka': 'Mr Isuru Madushanka',
  'Mr Kantha Wijesekara': 'Mr Kantha Wijesekara',
  'Mr.Kantha Wijesekara': 'Mr Kantha Wijesekara',
  'Mr Mahesh Gunasekara': 'Mr Mahesh Gunasekara',
  'Mr. Mahesh Gunasekara': 'Mr Mahesh Gunasekara',
  'Mr Nadeera Madusanka': 'Mr Nadeera Madusanka',
  'Mr Ndeera  madusanka': 'Mr Nadeera Madusanka',
  'Mr. Nadeera Madhusanka': 'Mr Nadeera Madusanka',
  'Nadeera Madusanka': 'Mr Nadeera Madusanka',
  'Mr Naveen Viduranga': 'Mr Naveen Viduranga',
  'Mr.Naveen Viduranga': 'Mr Naveen Viduranga',
  'Naveen Viduranga': 'Mr Naveen Viduranga',
  'Mr Ramya peiris': 'Mr Ramya Peiris',
  'Mr. Ramya peiris': 'Mr Ramya Peiris',
  'Mr.Ramya': 'Mr Ramya Peiris',
  'Ramya Peiris': 'Mr Ramya Peiris',
  'Mr Reahan Siriwardene': 'Mr Reshan Siriwardhana',
  'Mr Reshan Siriwardhana': 'Mr Reshan Siriwardhana',
  'Mr. Reshan Siriwardhena': 'Mr Reshan Siriwardhana',
  'Mr.Reshan Siriwardhana': 'Mr Reshan Siriwardhana',
  'Reshan Siriwardhane': 'Mr Reshan Siriwardhana',
  'Mr Samitha Indika': 'Mr Samitha Indika',
  'Mr. Samitha Indika': 'Mr Samitha Indika',
  'Samith Indika': 'Mr Samitha Indika',
  'Samitha Indika': 'Mr Samitha Indika',
  'Mr Samitha Rajakaruna': 'Mr Samitha Rajakaruna',
  'Mr. Samitha Rajakaruna': 'Mr Samitha Rajakaruna',
  'Mr Sandaru Udayanga': 'Mr Sandaru Udayanga',
  'Mr. Sandaru Udayanga': 'Mr Sandaru Udayanga',
  'Mr. sandaru': 'Mr Sandaru Udayanga',
  'Sandaru Udayanga': 'Mr Sandaru Udayanga',
  'Mr Saumya Sangeeth': 'Mr Saumya Sangeeth',
  'Mr. Saumya Sangeeth': 'Mr Saumya Sangeeth',
  'Mr.Saumya Sangeeth': 'Mr Saumya Sangeeth',
  'Saumya Sangeeth': 'Mr Saumya Sangeeth',
  'Mr Yohan Bashitha': 'Mr Yohan Bashitha',
  'Mr.Yohan Bashitha': 'Mr Yohan Bashitha',
  'Yohan Bashitha': 'Mr Yohan Bashitha',
  'Mr. Chandima Janakantha': 'Mr Chandima Janakantha',
  'Mr. Dimuthu Weerasinghe': 'Mr Dimuthu Weerasinghe',
  'Mr. Supun Weerasighe': 'Mr Supun Weerasinghe',
  'Supun Weerasinghe': 'Mr Supun Weerasinghe',
  'Mr. Yasiru Fernando': 'Mr Yasiru Fernando',
  'Ms Parindi Uthpala': 'Ms Parindi Uthpala',
  'Ms. Parindi Uthpala': 'Ms Parindi Uthpala',
  'Parindi Uthpala': 'Ms Parindi Uthpala',
};

test('every known database variant maps to its canonical name', () => {
  for (const [input, expected] of Object.entries(CASES)) {
    assert.equal(normalizeTechnician(input), expected, `"${input}"`);
  }
});

test('different people with similar names stay separate', () => {
  assert.notEqual(normalizeTechnician('Samitha Indika'), normalizeTechnician('Samitha Rajakaruna'));
  assert.notEqual(normalizeTechnician('Isuru Madushanka'), normalizeTechnician('Janith Madushan'));
  assert.notEqual(normalizeTechnician('Supun Weerasinghe'), normalizeTechnician('Dimuthu Weerasinghe'));
});

test('unknown names are tidied but kept', () => {
  assert.equal(normalizeTechnician('  Mr.New   Person '), 'Mr New Person');
  assert.equal(normalizeTechnician('NOC Team - techsupport@fentons.com'), 'NOC Team - techsupport@fentons.com');
  assert.equal(normalizeTechnician(''), '');
  assert.equal(normalizeTechnician(null), '');
});

test('canonical names are unique and map to themselves', () => {
  assert.equal(new Set(TECHNICIAN_NAMES).size, TECHNICIAN_NAMES.length);
  TECHNICIAN_NAMES.forEach((n) => assert.equal(normalizeTechnician(n), n));
});
