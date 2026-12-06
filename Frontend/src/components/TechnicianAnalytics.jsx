import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users, CalendarRange, BarChart3, X, Clock3, ChevronRight,
} from 'lucide-react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  ArcElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { chartSurface, chartGrid, chartTick } from '../theme';
import { Bar, Doughnut } from 'react-chartjs-2';
import { useTechnicians, technicianKey } from '../technicians';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

// ─── Config ──────────────────────────────────────────────────────────────────

const STATUSES = ['Assigned', 'In Progress', 'Resolved', 'Closed', 'On Hold'];

const STATUS_COLORS = {
  // "Classic" set
  Assigned: '#dc2626',      // red    — new / waiting
  'In Progress': '#2563eb', // blue   — being worked on
  Resolved: '#16a34a',      // green  — fixed
  Closed: '#9333ea',        // purple — finished (matches ticket table)
  'On Hold': '#ca8a04',     // yellow — paused
};

const PRESETS = [
  { id: 'today', label: 'Today' },
  { id: '7d', label: 'Last 7 Days' },
  { id: '30d', label: 'Last 30 Days' },
  { id: 'month', label: 'This Month' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom' },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const UNASSIGNED = 'Unassigned';

// ─── Helpers ─────────────────────────────────────────────────────────────────

const normalizeStatus = (status) => {
  if (status === 'Open') return 'Assigned';
  return STATUSES.includes(status) ? status : 'Assigned';
};

const getTicketDate = (t) => {
  const raw = t.dateCreated || t.createdDate;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const toInputValue = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromInputValue = (s) => {
  if (!s) return null;
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const dayKey = (d) => toInputValue(d);
const dayLabel = (d) => `${String(d.getDate()).padStart(2, '0')} ${MONTHS[d.getMonth()]}`;
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const monthLabel = (d) => `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;

// Returns [from, toExclusive] — either may be null (unbounded)
const resolveRange = (preset, customFrom, customTo) => {
  const today = startOfDay(new Date());
  switch (preset) {
    case 'today': return [today, addDays(today, 1)];
    case '7d': return [addDays(today, -6), addDays(today, 1)];
    case '30d': return [addDays(today, -29), addDays(today, 1)];
    case 'month': return [new Date(today.getFullYear(), today.getMonth(), 1), addDays(today, 1)];
    case 'custom': {
      const f = fromInputValue(customFrom);
      const t = fromInputValue(customTo);
      return [f, t ? addDays(t, 1) : null];
    }
    default: return [null, null];
  }
};

const emptyCounts = () => Object.fromEntries(STATUSES.map((s) => [s, 0]));
// _tech is set once per ticket in the component (spelling variants merged)
const techOf = (t) => t._tech || UNASSIGNED;
const fullDate = (d) => (d ? `${dayLabel(d)} ${d.getFullYear()}` : '—');

const DONE_STATUSES = ['Resolved', 'Closed'];
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const AVATAR_COLORS = ['#6366f1', '#0ea5e9', '#14b8a6', '#f59e0b', '#ec4899', '#8b5cf6', '#10b981', '#f97316'];
const shortName = (name) => name.replace(/^(Mr|Ms|Mrs|Miss)\.?\s+/i, '');
const initials = (name) => {
  const parts = shortName(name).replace(/[^A-Za-z ]/g, ' ').split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] || '?') + (parts[1]?.[0] || '')).toUpperCase();
};
const avatarColor = (name) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
};

const setPointer = (evt, elements) => {
  if (evt.native?.target) evt.native.target.style.cursor = elements.length ? 'pointer' : 'default';
};

// ─── Drill-down list: tickets behind a clicked bar segment ───────────────────

const DrillList = ({ title, tickets, status, onClose, onViewTicket }) => (
  <div className="mt-6 rounded-2xl border border-slate-200 overflow-hidden">
    <div className="flex items-center justify-between gap-3 px-5 py-3 bg-slate-50 border-b border-slate-200">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: STATUS_COLORS[status] }} />
        <h3 className="text-sm font-bold text-slate-700 truncate">{title}</h3>
        <span className="text-xs font-bold text-slate-400 shrink-0">({tickets.length})</span>
      </div>
      <button type="button" onClick={onClose} title="Close"
        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg">
        <X size={14} />
      </button>
    </div>
    {tickets.length ? (
      <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-white">
            <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/80">
              <th className="py-2.5 px-4">Ticket ID</th>
              <th className="py-2.5 px-4">Subject</th>
              <th className="py-2.5 px-4">Technician</th>
              <th className="py-2.5 px-4">Requester</th>
              <th className="py-2.5 px-4">Created</th>
              <th className="py-2.5 px-4">Resolved</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((t) => (
              <tr key={t._id || t.ticketId}
                onClick={onViewTicket ? () => onViewTicket(t) : undefined}
                className={`border-b border-slate-50 ${onViewTicket ? 'cursor-pointer hover:bg-indigo-50/60' : ''}`}>
                <td className="py-2.5 px-4 font-bold text-indigo-600 whitespace-nowrap">{t.ticketId || '—'}</td>
                <td className="py-2.5 px-4 text-slate-700 max-w-[320px] truncate" title={t.subject}>{t.subject || '—'}</td>
                <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{techOf(t)}</td>
                <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">{t.requester || '—'}</td>
                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">{fullDate(getTicketDate(t))}</td>
                <td className="py-2.5 px-4 text-slate-500 whitespace-nowrap">
                  {t.resolvedDate ? fullDate(new Date(t.resolvedDate)) : '—'}
                </td>
                <td className="py-2.5 px-4 whitespace-nowrap">
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
                    style={{ backgroundColor: STATUS_COLORS[normalizeStatus(t.status)] }}>
                    {normalizeStatus(t.status)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    ) : (
      <p className="px-5 py-6 text-sm font-semibold text-slate-400">No matching tickets.</p>
    )}
  </div>
);

// ─── Small UI pieces ─────────────────────────────────────────────────────────

const Card = ({ title, subtitle, icon, right, children }) => (
  <div className="bg-white p-6 md:p-8 rounded-3xl border border-slate-200/80 shadow-sm w-full">
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
      <div className="flex items-center gap-3">
        <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg">{icon}</div>
        <div>
          <h2 className="text-lg font-bold text-slate-800">{title}</h2>
          <p className="text-xs text-slate-400 font-medium">{subtitle}</p>
        </div>
      </div>
      {right}
    </div>
    {children}
  </div>
);

const Empty = () => (
  <div className="h-48 flex items-center justify-center text-sm font-semibold text-slate-400">
    No tickets in the selected date range
  </div>
);

// ─── Single-technician profile (shown when one technician is selected) ──────

const TechnicianProfile = ({
  name, stats, rangeText, recent,
  onClose, onStatusClick, onViewTicket, drill, children,
}) => {
  const total = stats?.total || 0;
  const done = stats ? DONE_STATUSES.reduce((n, s) => n + stats.counts[s], 0) : 0;
  const rate = pct(done, total);
  const open = total - done;
  const color = avatarColor(name);

  const donutData = {
    labels: STATUSES,
    datasets: [{
      data: STATUSES.map((s) => stats?.counts[s] || 0),
      backgroundColor: STATUSES.map((s) => STATUS_COLORS[s]),
      borderWidth: 3,
      borderColor: chartSurface,
      hoverOffset: 8,
    }],
  };
  const donutOptions = {
    maintainAspectRatio: false,
    cutout: '70%',
    onClick: (_evt, elements) => { if (elements.length) onStatusClick(STATUSES[elements[0].index]); },
    onHover: setPointer,
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: { label: (c) => ` ${c.label}: ${c.parsed} (${pct(c.parsed, total)}%)` } },
    },
  };

  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm w-full overflow-hidden">
      {/* Header band */}
      <div className="relative px-6 md:px-8 py-6 text-white overflow-hidden"
        style={{ background: `linear-gradient(120deg, ${color}, #4f46e5)` }}>
        <div className="absolute -right-10 -top-16 w-56 h-56 rounded-full bg-white/10" />
        <div className="absolute right-24 -bottom-20 w-40 h-40 rounded-full bg-white/10" />
        <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-white/20 ring-2 ring-white/40 flex items-center justify-center text-2xl font-black shrink-0">
              {initials(name)}
            </div>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-white/70">Technician Profile</p>
              <h2 className="text-2xl font-black leading-tight">{name}</h2>
              <p className="text-xs font-semibold text-white/80 mt-0.5">{rangeText}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button type="button" onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-slate-700 text-xs font-bold hover:bg-slate-100">
              <X size={14} /> Show all technicians
            </button>
          </div>
        </div>
      </div>

      {total ? (
        <div className="p-6 md:p-8 space-y-6">
          {/* Status tiles — click to list tickets */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="rounded-2xl bg-slate-900 text-white p-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Total</p>
              <p className="text-3xl font-black mt-1">{total}</p>
              <p className="text-[11px] font-semibold text-slate-400">{open} still open</p>
            </div>
            {STATUSES.map((s) => {
              const n = stats.counts[s];
              const active = drill?.source === 'profile' && drill.status === s;
              return (
                <button key={s} type="button" disabled={!n} onClick={() => onStatusClick(s)}
                  className={`text-left rounded-2xl p-4 border transition-all disabled:opacity-40 disabled:cursor-default ${
                    active ? 'shadow-md -translate-y-0.5' : 'border-slate-200/80 hover:shadow-md hover:-translate-y-0.5'}`}
                  style={{ backgroundColor: `${STATUS_COLORS[s]}10`, borderColor: active ? STATUS_COLORS[s] : undefined }}>
                  <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: STATUS_COLORS[s] }}>{s}</p>
                  <p className="text-3xl font-black text-slate-800 mt-1">{n}</p>
                  <p className="text-[11px] font-semibold text-slate-400">{pct(n, total)}% of their tickets</p>
                </button>
              );
            })}
          </div>

          {children}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Doughnut */}
            <div className="rounded-2xl border border-slate-200/80 p-5">
              <p className="text-sm font-bold text-slate-700">Status Mix</p>
              <p className="text-xs text-slate-400 font-medium">Click a slice to list those tickets</p>
              <div className="relative h-56 mt-3">
                <Doughnut data={donutData} options={donutOptions} />
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-3xl font-black text-slate-800">{rate}%</span>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">completed</span>
                </div>
              </div>
              <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 mt-3">
                {STATUSES.filter((s) => stats.counts[s]).map((s) => (
                  <span key={s} className="flex items-center gap-1 text-[11px] font-bold text-slate-500">
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[s] }} />{s}
                  </span>
                ))}
              </div>
            </div>

            {/* Latest tickets */}
            <div className="rounded-2xl border border-slate-200/80 p-5">
              <p className="text-sm font-bold text-slate-700 flex items-center gap-1.5"><Clock3 size={14} /> Latest Tickets</p>
              <p className="text-xs text-slate-400 font-medium">Most recent first{onViewTicket ? ' • click to open' : ''}</p>
              <div className="mt-3 space-y-1">
                {recent.map((t) => {
                  const st = normalizeStatus(t.status);
                  return (
                    <button key={t._id || t.ticketId} type="button"
                      onClick={onViewTicket ? () => onViewTicket(t) : undefined}
                      className="w-full text-left flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-50 group">
                      <span className="w-1.5 h-9 rounded-full shrink-0" style={{ backgroundColor: STATUS_COLORS[st] }} title={st} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black text-indigo-600">{t.ticketId || '—'}
                          <span className="ml-2 font-semibold text-slate-400">{fullDate(getTicketDate(t))}</span></p>
                        <p className="text-xs font-semibold text-slate-600 truncate" title={t.subject}>{t.subject || 'No subject'}</p>
                      </div>
                      <ChevronRight size={14} className="text-slate-300 group-hover:text-indigo-500 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-10 text-center text-sm font-semibold text-slate-400">
          {shortName(name)} has no tickets in this period. Try a longer date range.
        </div>
      )}
    </div>
  );
};

// ─── Component ───────────────────────────────────────────────────────────────

const TechnicianAnalytics = ({ tickets = [], onViewTicket }) => {
  const [preset, setPreset] = useState('30d');
  const [customFrom, setCustomFrom] = useState(toInputValue(addDays(new Date(), -29)));
  const [customTo, setCustomTo] = useState(toInputValue(new Date()));
  const [technician, setTechnician] = useState('All');
  // Clicked bar segment: { source: 'tech' | 'daily', status, tech?, bucketKey?, byMonth?, label }
  const [drill, setDrill] = useState(null);

  const toggleDrill = (next) => setDrill((prev) => (
    prev && prev.source === next.source && prev.status === next.status
      && prev.tech === next.tech && prev.bucketKey === next.bucketKey ? null : next
  ));

  // Changing the date-chart technician makes an open date-chart list stale, so close it
  const changeTechnician = (name) => {
    setTechnician(name);
    setDrill((prev) => (prev?.source === 'daily' || prev?.source === 'profile' ? null : prev));
  };

  // Merge spelling variants ("Mr.Yohan Bashitha" / "Yohan Bashitha") into one name
  const { technicians: knownTechnicians } = useTechnicians();
  const namedTickets = useMemo(() => {
    const byKey = new Map(knownTechnicians.map((n) => [technicianKey(n), n]));
    return tickets.map((t) => {
      const raw = String(t.assignedTechnician || '').replace(/\s+/g, ' ').trim();
      return { ...t, _tech: raw ? (byKey.get(technicianKey(raw)) || raw) : UNASSIGNED };
    });
  }, [tickets, knownTechnicians]);

  const [rangeFrom, rangeTo] = useMemo(
    () => resolveRange(preset, customFrom, customTo),
    [preset, customFrom, customTo]
  );

  // Tickets inside the date range
  const rangeTickets = useMemo(() => namedTickets.filter((t) => {
    const d = getTicketDate(t);
    if (!d) return false;
    if (rangeFrom && d < rangeFrom) return false;
    if (rangeTo && d >= rangeTo) return false;
    return true;
  }), [namedTickets, rangeFrom, rangeTo]);

  // Per-technician status counts
  const techStats = useMemo(() => {
    const map = new Map();
    rangeTickets.forEach((t) => {
      const name = techOf(t);
      if (!map.has(name)) map.set(name, emptyCounts());
      map.get(name)[normalizeStatus(t.status)] += 1;
    });
    return [...map.entries()]
      .map(([name, counts]) => ({
        name,
        counts,
        total: STATUSES.reduce((sum, s) => sum + counts[s], 0),
      }))
      .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
  }, [rangeTickets]);

  const allTechnicians = useMemo(() => {
    const names = new Set(namedTickets.map(techOf));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [namedTickets]);

  const totals = useMemo(() => {
    const c = emptyCounts();
    techStats.forEach((t) => STATUSES.forEach((s) => { c[s] += t.counts[s]; }));
    return c;
  }, [techStats]);

  // Chart 1: technician × status (horizontal stacked bar)
  const techChartData = useMemo(() => ({
    labels: techStats.map((t) => t.name),
    datasets: STATUSES.map((s) => ({
      label: s,
      data: techStats.map((t) => t.counts[s]),
      // Selected technician stays bright, others fade
      backgroundColor: techStats.map((t) => (
        technician === 'All' || t.name === technician ? STATUS_COLORS[s] : `${STATUS_COLORS[s]}40`
      )),
      borderRadius: 4,
      borderColor: chartSurface,
      borderWidth: { right: 2 },
      barThickness: 18,
    })),
  }), [techStats, technician]);

  const techChartOptions = useMemo(() => ({
    indexAxis: 'y',
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (!elements.length) return;
      const { index, datasetIndex } = elements[0];
      const name = techStats[index]?.name;
      const status = STATUSES[datasetIndex];
      if (!name || !status) return;
      setTechnician(name);
      toggleDrill({ source: 'tech', status, tech: name, label: `${name} — ${status} tickets` });
    },
    onHover: setPointer,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          usePointStyle: true,
          boxWidth: 8,
          // Bars use per-technician colours (faded when another is selected);
          // keep the legend in full colour
          generateLabels: (chart) => chart.data.datasets.map((ds, i) => ({
            text: ds.label,
            fillStyle: STATUS_COLORS[ds.label],
            strokeStyle: STATUS_COLORS[ds.label],
            fontColor: chartTick(),
            pointStyle: 'circle',
            hidden: !chart.isDatasetVisible(i),
            datasetIndex: i,
          })),
        },
      },
      tooltip: {
        callbacks: {
          footer: (items) => `Total: ${techStats[items[0].dataIndex]?.total ?? 0}`,
        },
      },
    },
    scales: {
      x: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: chartGrid } },
      y: { stacked: true, grid: { display: false }, ticks: { font: { weight: 'bold' } } },
    },
  }), [techStats]);

  // Profile data for the selected technician
  const profileRef = useRef(null);
  const selectedStats = technician === 'All' ? null : techStats.find((t) => t.name === technician);
  const recentTickets = useMemo(() => (
    technician === 'All' ? [] : rangeTickets
      .filter((t) => techOf(t) === technician)
      .sort((a, b) => getTicketDate(b) - getTicketDate(a))
      .slice(0, 5)
  ), [rangeTickets, technician]);

  // Bring the profile into view whenever a technician is picked
  useEffect(() => {
    if (technician !== 'All') profileRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [technician]);

  // Chart 2: date × status for the selected technician (or all)
  const dailyChart = useMemo(() => {
    const source = technician === 'All'
      ? rangeTickets
      : rangeTickets.filter((t) => techOf(t) === technician);

    const dates = source.map(getTicketDate);
    if (!dates.length) return { data: null, byMonth: false };

    const minDate = rangeFrom || startOfDay(new Date(Math.min(...dates)));
    const maxDate = rangeTo ? addDays(rangeTo, -1) : startOfDay(new Date(Math.max(...dates)));
    const spanDays = Math.round((maxDate - minDate) / 86400000) + 1;
    const byMonth = spanDays > 62;

    // Build continuous buckets so empty days/months still show
    const buckets = [];
    if (byMonth) {
      let cur = new Date(minDate.getFullYear(), minDate.getMonth(), 1);
      while (cur <= maxDate) {
        buckets.push({ key: monthKey(cur), label: monthLabel(cur), counts: emptyCounts() });
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      }
    } else {
      for (let cur = minDate; cur <= maxDate; cur = addDays(cur, 1)) {
        buckets.push({ key: dayKey(cur), label: dayLabel(cur), counts: emptyCounts() });
      }
    }
    const index = new Map(buckets.map((b) => [b.key, b]));
    source.forEach((t, i) => {
      const d = dates[i];
      const b = index.get(byMonth ? monthKey(d) : dayKey(d));
      if (b) b.counts[normalizeStatus(t.status)] += 1;
    });

    return {
      byMonth,
      keys: buckets.map((b) => b.key),
      data: {
        labels: buckets.map((b) => b.label),
        datasets: STATUSES.map((s) => ({
          label: s,
          data: buckets.map((b) => b.counts[s]),
          backgroundColor: STATUS_COLORS[s],
          borderRadius: 4,
          borderColor: chartSurface,
          borderWidth: { top: 2 },
          maxBarThickness: 36,
        })),
      },
    };
  }, [rangeTickets, technician, rangeFrom, rangeTo]);

  // Tickets behind the clicked segment — recomputed live so it follows filter changes
  const drillTickets = useMemo(() => {
    if (!drill) return [];
    return rangeTickets
      .filter((t) => {
        if (normalizeStatus(t.status) !== drill.status) return false;
        if (drill.tech && techOf(t) !== drill.tech) return false;
        if (drill.bucketKey) {
          const d = getTicketDate(t);
          if ((drill.byMonth ? monthKey(d) : dayKey(d)) !== drill.bucketKey) return false;
        }
        return true;
      })
      .sort((a, b) => getTicketDate(b) - getTicketDate(a));
  }, [drill, rangeTickets]);

  const dailyOptions = {
    responsive: true,
    maintainAspectRatio: false,
    onClick: (_evt, elements) => {
      if (!elements.length) return;
      const { index, datasetIndex } = elements[0];
      const status = STATUSES[datasetIndex];
      const bucketKey = dailyChart.keys?.[index];
      if (!status || !bucketKey) return;
      const tech = technician === 'All' ? undefined : technician;
      const when = dailyChart.data.labels[index];
      toggleDrill({
        source: 'daily', status, tech, bucketKey, byMonth: dailyChart.byMonth,
        label: `${when} — ${status} tickets${tech ? ` (${tech})` : ''}`,
      });
    },
    onHover: setPointer,
    plugins: {
      legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 8 } },
      tooltip: {
        mode: 'index',
        intersect: false,
        callbacks: {
          footer: (items) => `Total: ${items.reduce((sum, i) => sum + i.parsed.y, 0)}`,
        },
      },
    },
    scales: {
      x: { stacked: true, grid: { display: false } },
      y: { stacked: true, beginAtZero: true, ticks: { precision: 0 }, grid: { color: chartGrid } },
    },
  };

  const rangeText = (() => {
    if (!rangeFrom && !rangeTo) return 'All time';
    const f = rangeFrom ? `${dayLabel(rangeFrom)} ${rangeFrom.getFullYear()}` : '…';
    const lastDay = rangeTo ? addDays(rangeTo, -1) : null;
    const t = lastDay ? `${dayLabel(lastDay)} ${lastDay.getFullYear()}` : '…';
    return f === t ? f : `${f} – ${t}`;
  })();

  const inputClass = 'bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-indigo-500/20';

  return (
    <div className="space-y-8 w-full">
      {/* Filter bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm w-full">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><CalendarRange size={20} /></div>
            <div>
              <h2 className="text-lg font-bold text-slate-800">Date Range</h2>
              <p className="text-xs text-slate-400 font-medium">
                {rangeText} • {rangeTickets.length} tickets • {techStats.length} technicians
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                  preset === p.id
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100'
                    : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {p.label}
              </button>
            ))}
            {preset === 'custom' && (
              <div className="flex items-center gap-2">
                <input type="date" className={inputClass} value={customFrom} max={customTo || undefined}
                  onChange={(e) => setCustomFrom(e.target.value)} />
                <span className="text-xs font-bold text-slate-400">to</span>
                <input type="date" className={inputClass} value={customTo} min={customFrom || undefined}
                  onChange={(e) => setCustomTo(e.target.value)} />
              </div>
            )}
          </div>
        </div>

        {/* Status totals */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-6">
          {STATUSES.map((s) => {
            const active = drill?.source === 'total' && drill.status === s;
            const empty = !totals[s];
            return (
              <button
                key={s}
                type="button"
                disabled={empty}
                onClick={() => toggleDrill({ source: 'total', status: s })}
                title={empty ? `No ${s} tickets in this range` : `Show ${s} tickets`}
                aria-pressed={active}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-left transition-all ${
                  active
                    ? 'bg-white shadow-md ring-2'
                    : 'border-slate-200/80 bg-slate-50/60'
                } ${empty ? 'cursor-default opacity-70' : 'cursor-pointer hover:-translate-y-0.5 hover:shadow-md'}`}
                style={active ? { borderColor: STATUS_COLORS[s], '--tw-ring-color': `${STATUS_COLORS[s]}33` } : undefined}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: STATUS_COLORS[s] }} />
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">{s}</span>
                <span className="ml-auto text-xl font-black text-slate-800">{totals[s]}</span>
              </button>
            );
          })}
        </div>
        {drill?.source === 'total' && (
          <DrillList title={`All ${drill.status} tickets — ${rangeText}`} status={drill.status} tickets={drillTickets}
            onClose={() => setDrill(null)} onViewTicket={onViewTicket} />
        )}
      </div>

      {/* Chart 1: per technician */}
      <Card
        title="Tickets by Technician"
        subtitle="Status breakdown per technician — click a bar to see that technician day by day"
        icon={<Users size={20} />}
      >
        {techStats.length ? (
          <div style={{ height: Math.max(220, techStats.length * 34 + 60) }}>
            <Bar data={techChartData} options={techChartOptions} />
          </div>
        ) : <Empty />}
        {drill?.source === 'tech' && (
          <DrillList title={drill.label} status={drill.status} tickets={drillTickets}
            onClose={() => setDrill(null)} onViewTicket={onViewTicket} />
        )}
      </Card>

      {/* Single technician profile */}
      {technician !== 'All' && (
        <div ref={profileRef} className="scroll-mt-6">
          <TechnicianProfile
            name={technician}
            stats={selectedStats}
            rangeText={rangeText}
            recent={recentTickets}
            drill={drill}
            onClose={() => changeTechnician('All')}
            onViewTicket={onViewTicket}
            onStatusClick={(status) => toggleDrill({
              source: 'profile', status, tech: technician, label: `${technician} — ${status} tickets`,
            })}
          >
            {drill?.source === 'profile' && (
              <DrillList title={drill.label} status={drill.status} tickets={drillTickets}
                onClose={() => setDrill(null)} onViewTicket={onViewTicket} />
            )}
          </TechnicianProfile>
        </div>
      )}

      {/* Chart 2: per date */}
      <Card
        title={technician === 'All' ? 'Tickets by Date — All Technicians' : `Tickets by Date — ${technician}`}
        subtitle={dailyChart.byMonth ? 'Monthly status breakdown (range longer than 2 months)' : 'Daily status breakdown'}
        icon={<BarChart3 size={20} />}
        right={(
          <div className="flex items-center gap-2">
            <select className={inputClass} value={technician} onChange={(e) => changeTechnician(e.target.value)}>
              <option value="All">All Technicians</option>
              {allTechnicians.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            {technician !== 'All' && (
              <button type="button" onClick={() => changeTechnician('All')}
                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-slate-200/80"
                title="Clear technician">
                <X size={14} />
              </button>
            )}
          </div>
        )}
      >
        {dailyChart.data ? (
          <div className="h-[340px]">
            <Bar data={dailyChart.data} options={dailyOptions} />
          </div>
        ) : <Empty />}
        {drill?.source === 'daily' && (
          <DrillList title={drill.label} status={drill.status} tickets={drillTickets}
            onClose={() => setDrill(null)} onViewTicket={onViewTicket} />
        )}
      </Card>

      {/* Summary table */}
      <Card title="Technician Summary" subtitle={rangeText} icon={<Users size={20} />}>
        {techStats.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-200/80">
                  <th className="py-3 pr-4">Technician</th>
                  {STATUSES.map((s) => <th key={s} className="py-3 px-3 text-center">{s}</th>)}
                  <th className="py-3 px-3 text-center">Total</th>
                  <th className="py-3 pl-3 text-center">Resolved %</th>
                </tr>
              </thead>
              <tbody>
                {techStats.map((t) => (
                  <tr
                    key={t.name}
                    onClick={() => changeTechnician(technician === t.name ? 'All' : t.name)}
                    className={`border-b border-slate-50 cursor-pointer transition-colors ${
                      technician === t.name ? 'bg-indigo-50/70' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 pr-4 font-bold text-slate-700">{t.name}</td>
                    {STATUSES.map((s) => (
                      <td key={s} className="py-3 px-3 text-center font-semibold"
                        style={{ color: t.counts[s] ? STATUS_COLORS[s] : '#cbd5e1' }}>
                        {t.counts[s]}
                      </td>
                    ))}
                    <td className="py-3 px-3 text-center font-black text-slate-800">{t.total}</td>
                    <td className="py-3 pl-3 text-center font-bold text-slate-500">
                      {Math.round((t.counts.Resolved / (t.total || 1)) * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <Empty />}
      </Card>
    </div>
  );
};

export default TechnicianAnalytics;
