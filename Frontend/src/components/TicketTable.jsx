import React, { useState, useEffect, useCallback, useMemo } from 'react';
import * as htmlToImage from 'html-to-image';
import api from '../api';
import NotesModal from './NotesModal';

// ── Date helpers ──────────────────────────────────────────────────────────────

const startOfDay = (d) => { const r = new Date(d); r.setHours(0,0,0,0);       return r; };
const endOfDay   = (d) => { const r = new Date(d); r.setHours(23,59,59,999);  return r; };

const parseTicketDate = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
};

// ── TicketTable ───────────────────────────────────────────────────────────────
const TicketTable = ({
  tickets    = [],
  onView     = () => {},
  onEdit     = () => {},
  onDelete   = () => {},
  ticketType = 'regular',    // 'regular' | 'rdb'
}) => {

  // ── Filter state ──────────────────────────────────────────────────────────
  const [showTodayOnly,  setShowTodayOnly]  = useState(false);
  const [fromDate,       setFromDate]       = useState('');
  const [toDate,         setToDate]         = useState('');
  const [showDateFilter, setShowDateFilter] = useState(false);

  // ── Notes state ───────────────────────────────────────────────────────────
  const [notesModal,  setNotesModal]  = useState(null); // ticket | null
  const [notesCounts, setNotesCounts] = useState({});   // { ticketKey: number }

  // ── Stable key per ticket ─────────────────────────────────────────────────
  const getTicketKey = (t) =>
    t?.ticketId ? String(t.ticketId).trim() : String(t?._id || '').trim();

  // ── Batch-fetch note counts for all visible tickets ───────────────────────
  const fetchCounts = useCallback(async (ticketList) => {
    if (!ticketList.length) return;

    const ids = ticketList.map(getTicketKey).filter(Boolean);
    if (!ids.length) return;

    try {
      // Use repeated `ticketIds[]` param — backend normalises both forms
      const params = new URLSearchParams();
      ids.forEach((id) => params.append('ticketIds[]', id));

      const res = await api.get(`/notes/counts?${params.toString()}`);

      if (res.data && typeof res.data === 'object') {
        setNotesCounts((prev) => ({ ...prev, ...res.data }));
      }
    } catch (err) {
      // Counts are cosmetic — fail silently; they'll be corrected when a
      // notes modal is opened (which triggers onCountChange).
      console.warn('[TicketTable] Note counts fetch failed:', err.message);
    }
  }, []);

  useEffect(() => {
    fetchCounts(tickets);
  }, [tickets, fetchCounts]);

  // ── Date filtering ────────────────────────────────────────────────────────
  const dateFilteredTickets = useMemo(() => {
    let result = tickets;

    if (showTodayOnly) {
      const todayStr = new Date().toDateString();
      result = result.filter((t) => {
        const d = parseTicketDate(t.dateCreated || t.date);
        return d && d.toDateString() === todayStr;
      });
    } else {
      if (fromDate) {
        const from = startOfDay(new Date(fromDate));
        result = result.filter((t) => {
          const d = parseTicketDate(t.dateCreated || t.date);
          return d && d >= from;
        });
      }
      if (toDate) {
        const to = endOfDay(new Date(toDate));
        result = result.filter((t) => {
          const d = parseTicketDate(t.dateCreated || t.date);
          return d && d <= to;
        });
      }
    }

    return result;
  }, [tickets, showTodayOnly, fromDate, toDate]);

  const handleTodayToggle = (val) => {
    setShowTodayOnly(val);
    if (val) { setFromDate(''); setToDate(''); }
  };

  const clearDateFilter = () => { setFromDate(''); setToDate(''); };
  const hasDateFilter = !!(fromDate || toDate);

  // ── Download ──────────────────────────────────────────────────────────────
  const downloadTableAsImage = async () => {
    const element = document.getElementById('tickets-table');
    if (!element) return;
    try {
      const dataUrl = await htmlToImage.toPng(element, {
        backgroundColor: '#ffffff',
        quality: 1.0,
        pixelRatio: 2,
        width:  element.scrollWidth,
        height: element.scrollHeight,
        style:  { transform: 'none', margin: '0', padding: '20px' },
        filter: (node) => !(node.classList && node.classList.contains('actions-column')),
      });
      const link = document.createElement('a');
      link.download = `Tickets-Report-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Image generation error:', err);
      alert('Image generate කිරීමේදී ගැටලුවක් මතු විය.');
    }
  };

  // ── Badge helpers ─────────────────────────────────────────────────────────
  const getStatusBadge = (status) => {
    const base = 'px-3 py-1 rounded-full text-[12px] font-bold inline-block shadow-sm whitespace-nowrap';
    const map = {
      Assigned:      `bg-red-500 text-white ${base}`,
      Resolved:      `bg-green-600 text-white ${base}`,
      'In Progress': `bg-blue-600 text-white ${base}`,
      Closed:        `bg-purple-600 text-white ${base}`,
    };
    const s = status === 'Open' ? 'Assigned' : status;
    return map[s] || map.Assigned;
  };

  const getSlaViolatedBadge = (value) => {
    const isV = value === true || String(value).toLowerCase() === 'true';
    const base = 'px-2.5 py-0.5 rounded-full text-[11px] font-bold inline-block whitespace-nowrap';
    return isV
      ? `${base} bg-red-100 text-red-700 border border-red-200`
      : `${base} bg-emerald-100 text-emerald-700 border border-emerald-200`;
  };

  const getSlaViolatedLabel = (value) => {
    const isV = value === true || String(value).toLowerCase() === 'true';
    return isV ? '⚠ True' : '✓ False';
  };

  const getRowStyle = (status) => {
    const s = status === 'Open' ? 'Assigned' : status;
    const map = {
      Resolved:      { backgroundColor: '#c6ffc6' },
      Assigned:      { backgroundColor: '#fcfca7' },
      'In Progress': { backgroundColor: '#bfe1f6' },
      Closed:        { backgroundColor: '#e9dcfc' },
    };
    return map[s] || { backgroundColor: '#ffffff' };
  };

  // ── Notes helpers ─────────────────────────────────────────────────────────
  const getNotesCount = (t) => notesCounts[getTicketKey(t)] ?? 0;

  const handleNotesCountChange = useCallback((key, count) => {
    setNotesCounts((prev) => ({ ...prev, [key]: count }));
  }, []);

  // ── Misc ──────────────────────────────────────────────────────────────────
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

  const getLatestUpdateTime = (list) => {
    if (!list?.length) return '—';
    const latest = list.reduce((a, b) => {
      const ta = new Date(a.lastUpdated || a.updatedAt || a.dateCreated || 0);
      const tb = new Date(b.lastUpdated || b.updatedAt || b.dateCreated || 0);
      return tb > ta ? b : a;
    }, list[0]);
    const d = new Date(latest.lastUpdated || latest.updatedAt || latest.dateCreated);
    return isNaN(d) ? '—' : d.toLocaleString('en-GB', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit', hour12: true,
    });
  };

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">

      {/* ── Filter & Controls Bar ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">

        <div className="flex flex-wrap items-center gap-3">
          {/* Today Only checkbox */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              className="w-5 h-5 accent-green-600 cursor-pointer"
              checked={showTodayOnly}
              onChange={(e) => handleTodayToggle(e.target.checked)}
            />
            <span className="font-semibold text-slate-700 text-sm">📅 Today Only</span>
            {showTodayOnly && (
              <span className="bg-green-100 text-green-700 text-[10px] px-2 py-0.5 rounded-full border border-green-200 uppercase font-bold">
                Active
              </span>
            )}
          </label>

          {/* Date range toggle button */}
          <button
            onClick={() => setShowDateFilter((v) => !v)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-semibold transition-all ${
              showDateFilter || hasDateFilter
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md shadow-indigo-100'
                : 'bg-white text-slate-600 border-slate-200 hover:border-indigo-300 hover:text-indigo-600'
            }`}
          >
            <span>📆</span>
            Date Range
            {hasDateFilter && (
              <span className="bg-white/30 text-white text-[10px] px-1.5 py-0.5 rounded-full font-bold ml-0.5">●</span>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 ml-auto">
          {dateFilteredTickets.length > 0 && (
            <div className="text-sm flex items-center gap-1.5 text-slate-600">
              <span>🔄</span>
              <span className="font-semibold text-slate-800">{getLatestUpdateTime(dateFilteredTickets)}</span>
            </div>
          )}
          <button
            onClick={downloadTableAsImage}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg shadow flex items-center gap-2 transition-all font-medium text-sm"
          >
            📸 Download PNG
          </button>
        </div>
      </div>

      {/* ── Date Range Picker ── */}
      {showDateFilter && !showTodayOnly && (
        <div className="flex flex-wrap items-end gap-4 bg-indigo-50 border border-indigo-100 rounded-xl p-4">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-bold text-indigo-700 uppercase tracking-wider">From Date</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-2 border border-indigo-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-400 bg-white cursor-pointer"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label className="text-xs font-bold text-indigo-700 uppercase tracking-wider">To Date</label>
            <input
              type="date"
              value={toDate}
              min={fromDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-2 border border-indigo-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-400 bg-white cursor-pointer"
            />
          </div>
          <div className="flex gap-2 pb-0.5">
            <button
              onClick={clearDateFilter}
              disabled={!hasDateFilter}
              className="px-4 py-2 rounded-lg border border-indigo-200 text-indigo-600 text-sm font-semibold hover:bg-indigo-100 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              ✕ Clear
            </button>
          </div>
          {hasDateFilter && (
            <div className="w-full mt-1">
              <span className="text-indigo-600 text-xs font-semibold">
                Showing {dateFilteredTickets.length} ticket{dateFilteredTickets.length !== 1 ? 's' : ''}
                {fromDate && ` from ${new Date(fromDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}`}
                {toDate   && ` to ${new Date(toDate).toLocaleDateString('en-GB', { day:'2-digit', month:'short', year:'numeric' })}`}
              </span>
            </div>
          )}
        </div>
      )}

      {/* ── Mobile Cards ── */}
      {isMobile ? (
        <div id="tickets-table" className="space-y-4 p-2 bg-white">
          {dateFilteredTickets.map((ticket) => {
            const count = getNotesCount(ticket);
            return (
              <div key={ticket._id} style={getRowStyle(ticket.status)} className="rounded-lg p-4 border border-slate-200">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-gray-900">{ticket.ticketId}</h3>
                    <p className="text-sm text-gray-600">{ticket.requester || '—'}</p>
                  </div>
                  <span className={getStatusBadge(ticket.status)}>
                    {ticket.status === 'Open' ? 'Assigned' : ticket.status}
                  </span>
                </div>
                <p className="text-sm text-gray-700 mb-3 leading-relaxed">{ticket.subject || 'No subject'}</p>
                <div className="mb-2">
                  <span className="text-xs text-gray-500 mr-1">SLA Violated:</span>
                  <span className={getSlaViolatedBadge(ticket.slaViolated)}>
                    {getSlaViolatedLabel(ticket.slaViolated ?? 'False')}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-gray-500">
                  <span>👤 {ticket.assignedTechnician}</span>
                  <span>📅 {new Date(ticket.dateCreated).toLocaleDateString()}</span>
                </div>
                <div className="mt-4 flex items-center gap-2 actions-column flex-wrap">
                  <button onClick={() => onView(ticket)}      className="flex-1 px-3 py-2 rounded-lg bg-indigo-500 text-white text-sm font-semibold shadow-md">View</button>
                  <button onClick={() => onEdit(ticket)}      className="px-3 py-2 rounded-lg bg-amber-400 text-white text-sm font-semibold shadow-md">Update</button>
                  <button onClick={() => onDelete(ticket._id)} className="px-3 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold shadow-md">Delete</button>
                  <button
                    onClick={() => setNotesModal(ticket)}
                    className="relative px-3 py-2 rounded-lg bg-violet-500 text-white text-sm font-semibold shadow-md flex items-center gap-1.5"
                  >
                    📝
                    {count > 0 && (
                      <span className="bg-yellow-400 text-slate-900 text-[10px] font-black px-1.5 py-0.5 rounded-full leading-none">
                        {count > 99 ? '99+' : count}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
          {dateFilteredTickets.length === 0 && (
            <div className="text-center py-10 text-gray-500">No tickets found for selected date range.</div>
          )}
        </div>
      ) : (
        /* ── Desktop Table ── */
        <div className="overflow-x-auto bg-white rounded-lg border border-slate-200 shadow-sm">
          <table id="tickets-table" className="w-full table-fixed min-w-[1200px] bg-white">
            <thead>
              <tr className="bg-[#2D3748] text-white">
                <th className="w-[9%]  px-4 py-4 text-left   font-bold text-[13px] uppercase tracking-wider">Ticket ID</th>
                <th className="w-[14%] px-4 py-4 text-left   font-bold text-[13px] uppercase tracking-wider hidden md:table-cell">Requester</th>
                <th className="w-[22%] px-4 py-4 text-left   font-bold text-[13px] uppercase tracking-wider">Subject</th>
                <th className="w-[13%] px-4 py-4 text-left   font-bold text-[13px] uppercase tracking-wider hidden lg:table-cell">Technician</th>
                <th className="w-[11%] px-4 py-4 text-left   font-bold text-[13px] uppercase tracking-wider hidden sm:table-cell whitespace-nowrap">Created Date</th>
                <th className="w-[9%]  px-4 py-4 text-center font-bold text-[13px] uppercase tracking-wider whitespace-nowrap">SLA Violated</th>
                <th className="w-[8%]  px-4 py-4 text-center font-bold text-[13px] uppercase tracking-wider">Status</th>
                <th className="w-[14%] px-4 py-4 text-center font-bold text-[13px] uppercase tracking-wider actions-column">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {dateFilteredTickets.map((ticket) => {
                const count = getNotesCount(ticket);
                return (
                  <tr key={ticket._id} style={getRowStyle(ticket.status)} className="transition-colors border-b border-slate-200">
                    <td className="px-4 py-4 font-bold text-slate-800 text-left align-top text-sm">{ticket.ticketId}</td>
                    <td className="px-4 py-4 text-slate-600 hidden md:table-cell text-left align-top whitespace-nowrap overflow-hidden text-ellipsis text-sm">{ticket.requester || '-'}</td>
                    <td className="px-4 py-4 text-slate-700 text-left align-top">
                      <div className="break-words whitespace-normal leading-normal text-sm">{ticket.subject || '-'}</div>
                    </td>
                    <td className="px-4 py-4 text-slate-600 hidden lg:table-cell text-left align-top text-sm whitespace-nowrap overflow-hidden text-ellipsis">{ticket.assignedTechnician || '-'}</td>
                    <td className="px-4 py-4 text-slate-600 hidden sm:table-cell text-left align-top text-sm">
                      {ticket.dateCreated ? (
                        <div className="flex flex-col">
                          <span className="text-slate-800">{new Date(ticket.dateCreated).toLocaleDateString('en-GB')}</span>
                          <span className="text-[11px] text-slate-500">
                            {new Date(ticket.dateCreated).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })}
                          </span>
                        </div>
                      ) : '-'}
                    </td>
                    <td className="px-4 py-4 text-center align-top">
                      <div className="flex justify-center">
                        <span className={getSlaViolatedBadge(ticket.slaViolated)}>
                          {getSlaViolatedLabel(ticket.slaViolated ?? 'False')}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-center align-top">
                      <div className="flex justify-center">
                        <span className={getStatusBadge(ticket.status)}>
                          {ticket.status === 'Open' ? 'Assigned' : ticket.status}
                        </span>
                      </div>
                    </td>

                    {/* ── Actions ── */}
                    <td className="px-4 py-4 align-top actions-column text-center">
                      <div className="flex gap-2 justify-center items-center">
                        <button onClick={() => onView(ticket)}       title="View"   className="hover:scale-125 transition-transform text-base opacity-70 hover:opacity-100">👁️</button>
                        <button onClick={() => onEdit(ticket)}       title="Edit"   className="hover:scale-125 transition-transform text-base opacity-70 hover:opacity-100">✏️</button>
                        <button onClick={() => onDelete(ticket._id)} title="Delete" className="hover:scale-125 transition-transform text-red-600 text-base opacity-70 hover:opacity-100">🗑️</button>

                        {/* Notes button + count badge */}
                        <button
                          onClick={() => setNotesModal(ticket)}
                          title={`Notes (${count})`}
                          className="relative hover:scale-110 transition-transform text-base opacity-80 hover:opacity-100 flex items-center justify-center"
                        >
                          📝
                          {count > 0 && (
                            <span className="absolute -top-2 -right-2.5 bg-violet-600 text-white text-[9px] font-black min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center leading-none shadow-sm">
                              {count > 99 ? '99+' : count}
                            </span>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {dateFilteredTickets.length === 0 && (
            <div className="text-center py-10 text-gray-500 bg-white">
              {hasDateFilter || showTodayOnly
                ? 'No tickets found for the selected date range.'
                : 'No tickets found.'}
            </div>
          )}
        </div>
      )}

      {/* ── Notes Modal ── */}
      {notesModal && (
        <NotesModal
          ticket={notesModal}
          ticketType={ticketType}
          onClose={() => setNotesModal(null)}
          onCountChange={handleNotesCountChange}
        />
      )}
    </div>
  );
};

export default TicketTable;