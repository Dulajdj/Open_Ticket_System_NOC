const test = require('node:test');
const assert = require('node:assert/strict');

const {
  normalizeStatusSelection,
  buildTicketExportFilter,
  resolveEntityFilter,
  buildExportFileName,
} = require('../utils/exportFilters');

test('normalizeStatusSelection treats all-status as a wildcard', () => {
  assert.deepEqual(normalizeStatusSelection(['All Status']), ['All Status']);
  assert.deepEqual(normalizeStatusSelection(['Assigned', 'In Progress']), ['Assigned', 'In Progress']);
});

test('buildTicketExportFilter applies custom range and bank mapping', () => {
  const filter = buildTicketExportFilter({
    timePeriod: 'custom',
    startDate: '2026-07-01',
    endDate: '2026-07-31',
    selectedStatuses: ['Assigned', 'Resolved'],
    backEntity: 'HDFC BANK',
  });

  assert.equal(filter.status.$in.length, 2);
  assert.deepEqual(filter.status.$in, ['Assigned', 'Resolved']);
  assert.equal(filter.bankName, 'HDFC Bank');
  assert.ok(filter.dateCreated.$gte instanceof Date);
  assert.ok(filter.dateCreated.$lte instanceof Date);
});

test('resolveEntityFilter maps FIT to the app-specific bankName value', () => {
  assert.equal(resolveEntityFilter('FIT'), 'Other');
  assert.equal(resolveEntityFilter('PEOPLE\'S BANK'), "People's Bank");
  assert.equal(resolveEntityFilter('HDFC BANK'), 'HDFC Bank');
  assert.equal(resolveEntityFilter('ALL'), null);
});

test('buildExportFileName includes date range when custom selected', () => {
  assert.match(buildExportFileName('custom', '2026-07-01', '2026-07-31'), /Ticket_Export_\d{4}-\d{2}-\d{2}_to_\d{4}-\d{2}-\d{2}\.xlsx/);
  assert.match(buildExportFileName('yesterday'), /Ticket_Export_\d{4}-\d{2}-\d{2}\.xlsx/);
});
