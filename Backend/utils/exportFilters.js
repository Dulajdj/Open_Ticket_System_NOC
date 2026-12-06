const SUPPORTED_STATUSES = ['Assigned', 'In Progress', 'Resolved', 'Closed'];

const toDateOnly = (value) => {
  if (!value) return null;
  const asDate = new Date(value);
  if (Number.isNaN(asDate.getTime())) return null;
  return asDate;
};

const startOfDay = (date) => {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
};

const endOfDay = (date) => {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
};

const resolveEntityFilter = (entity) => {
  if (!entity || entity === 'ALL') return null;
  const normalized = String(entity).trim().toUpperCase();

  if (normalized === 'FIT') return 'Other';
  if (normalized === 'HDFC BANK') return 'HDFC Bank';
  if (normalized === "PEOPLE'S BANK" || normalized === 'PEOPLES BANK') return "People's Bank";
  if (normalized === 'ALL') return null;

  return entity;
};

const normalizeStatusSelection = (rawStatuses = []) => {
  const values = Array.isArray(rawStatuses) ? rawStatuses : [rawStatuses];
  const cleaned = values
    .flatMap((entry) => String(entry || '').split(',').map((part) => part.trim()))
    .filter(Boolean);

  if (!cleaned.length) return [];
  if (cleaned.includes('All Status')) return ['All Status'];

  const unique = [...new Set(cleaned.filter((status) => SUPPORTED_STATUSES.includes(status)))];
  return unique;
};

const buildTicketExportFilter = ({ timePeriod = 'allTime', startDate = '', endDate = '', selectedStatuses = [], backEntity = 'ALL' }) => {
  const filter = {};
  const statuses = normalizeStatusSelection(selectedStatuses);

  if (statuses.length && !statuses.includes('All Status')) {
    filter.status = { $in: statuses };
  }

  const entityFilter = resolveEntityFilter(backEntity);
  if (entityFilter) {
    filter.bankName = entityFilter;
  }

  let periodStart = null;
  let periodEnd = null;
  const now = new Date();

  if (timePeriod === 'yesterday') {
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    periodStart = startOfDay(yesterday);
    periodEnd = endOfDay(yesterday);
  } else if (timePeriod === 'lastWeek') {
    const today = new Date(now);
    periodStart = startOfDay(new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6));
    periodEnd = endOfDay(today);
  } else if (timePeriod === 'lastMonth') {
    const today = new Date(now);
    periodStart = startOfDay(new Date(today.getFullYear(), today.getMonth() - 1, today.getDate()));
    periodEnd = endOfDay(today);
  } else if (timePeriod === 'custom') {
    const start = toDateOnly(startDate);
    const end = toDateOnly(endDate);

    if (!start || !end) {
      const err = new Error('Please select both a start and end date.');
      err.code = 'INVALID_DATE_RANGE';
      throw err;
    }

    if (start > end) {
      const err = new Error('Start Date cannot be after End Date.');
      err.code = 'INVALID_DATE_RANGE';
      throw err;
    }

    periodStart = startOfDay(start);
    periodEnd = endOfDay(end);
  } else if (timePeriod === 'allTime') {
    // Leave dateCreated unrestricted for the full database history.
    return filter;
  } else {
    const err = new Error('Invalid time period selected.');
    err.code = 'INVALID_TIME_PERIOD';
    throw err;
  }

  filter.dateCreated = { $gte: periodStart, $lte: periodEnd };

  return filter;
};

const buildExportFileName = (timePeriod = 'lastMonth', startDate = '', endDate = '') => {
  const today = new Date();
  const stamp = new Date(today).toISOString().slice(0, 10);

  const formatDateToken = (value) => {
    if (!value) return stamp;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return stamp;
    return parsed.toISOString().slice(0, 10);
  };

  if (timePeriod === 'custom' && startDate && endDate) {
    return `Ticket_Export_${formatDateToken(startDate)}_to_${formatDateToken(endDate)}.xlsx`;
  }

  return `Ticket_Export_${stamp}.xlsx`;
};

module.exports = {
  SUPPORTED_STATUSES,
  resolveEntityFilter,
  normalizeStatusSelection,
  buildTicketExportFilter,
  buildExportFileName,
};
