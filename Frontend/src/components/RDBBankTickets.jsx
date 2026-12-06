import React, { useEffect, useMemo, useState } from 'react';
import api from '../api';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  LineElement,
  PointElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { chartSurface, chartGrid, chartTick } from '../theme';
import { Line, Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler
);

// ─── Constants ────────────────────────────────────────────────────────────────

const fixedColumns = [
  'Date',
  'Customer / Branch',
  'Problem',
  'Caller / User Name',
  'Telephone Number',
  'Status',
  'SLA Violated',
  'M.E Ticket Number',
];

const statusOptions = ['Assigned', 'Resolved', 'Onhold', 'Send to Quotation', 'In Progress'];
const slaOptions    = ['True', 'False'];

// ─── Date helpers ─────────────────────────────────────────────────────────────

const parseAnyDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  const raw = String(value).trim();
  if (!raw || raw === '—') return null;

  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) {
    const d = new Date(raw + 'T00:00:00Z');
    return isNaN(d.getTime()) ? null : d;
  }

  const mdy = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (mdy) {
    let [, monthStr, dayStr, yearStr] = mdy;
    if (yearStr.length === 2) {
      const y2 = parseInt(yearStr, 10);
      yearStr = String(y2 < 50 ? 2000 + y2 : 1900 + y2);
    }
    const month = parseInt(monthStr, 10);
    const day   = parseInt(dayStr,   10);
    const year  = parseInt(yearStr,  10);
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const iso = `${yearStr}-${monthStr.padStart(2,'0')}-${dayStr.padStart(2,'0')}`;
      const d = new Date(iso + 'T00:00:00Z');
      return isNaN(d.getTime()) ? null : d;
    }
    if (day >= 1 && day <= 12 && month >= 1 && month <= 31) {
      const iso = `${yearStr}-${dayStr.padStart(2,'0')}-${monthStr.padStart(2,'0')}`;
      const d = new Date(iso + 'T00:00:00Z');
      return isNaN(d.getTime()) ? null : d;
    }
    return null;
  }

  const dmon = raw.match(/^(\d{1,2})[\/\- ]([A-Za-z]{3,9})[\/\- ](\d{2,4})$/);
  if (dmon) {
    const d = new Date(`${dmon[2]} ${dmon[1]}, ${dmon[3]}`);
    return isNaN(d.getTime()) ? null : d;
  }

  const fb = new Date(raw);
  return isNaN(fb.getTime()) ? null : fb;
};

const formatDateDisplay = (value) => {
  if (!value) return '—';
  const d = parseAnyDate(String(value).trim());
  if (!d) return String(value).trim();
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}/${d.getUTCFullYear()}`;
};

const formatForInput = (value) => {
  if (!value) return '';
  const d = parseAnyDate(String(value).trim());
  if (!d) return '';
  return [
    d.getUTCFullYear(),
    String(d.getUTCMonth() + 1).padStart(2, '0'),
    String(d.getUTCDate()).padStart(2, '0'),
  ].join('-');
};

// ─── Misc helpers ─────────────────────────────────────────────────────────────

const buildEmptyRow = () =>
  fixedColumns.reduce((acc, col) => {
    if (col === 'Status')       acc[col] = 'Assigned';
    else if (col === 'SLA Violated') acc[col] = 'False';
    else acc[col] = '';
    return acc;
  }, {});

const STATUS_COLORS = ['#F43F5E', '#22C55E', '#0EA5E9', '#F97316', '#A855F7'];
const SLA_COLORS    = ['#22C55E', '#EF4444', '#94A3B8'];

const chartBaseOptions = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: {
    legend: { position: 'bottom', labels: { boxWidth: 12, padding: 12, font: { size: 11 } } },
    tooltip: { mode: 'index', intersect: false },
  },
  scales: {
    x: { grid: { display: false }, ticks: { color: chartTick, font: { size: 11 } } },
    y: { grid: { color: chartGrid }, ticks: { color: chartTick, beginAtZero: true, font: { size: 11 } } },
  },
};

const EmptyChart = ({ msg }) => (
  <div className="flex items-center justify-center h-full text-slate-400 text-sm">{msg}</div>
);

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Props:
 *   onStatusCountsChange(counts) — called whenever the status counts change.
 *   activeStatusTab — 'All' | 'Assigned' | 'In Progress' | 'Resolved'
 *                     Controlled from the parent (Dashboard) so that clicking
 *                     the stat-cards up top filters the table down here.
 */
const RDBBankTickets = ({ onStatusCountsChange, activeStatusTab = 'All' }) => {
  const [file,         setFile]         = useState(null);
  const [rows,         setRows]         = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [uploading,    setUploading]    = useState(false);
  const [message,      setMessage]      = useState('');
  const [error,        setError]        = useState('');
  const [refreshKey,   setRefreshKey]   = useState(0);
  const [searchQuery,  setSearchQuery]  = useState('');
  const [filterStart,  setFilterStart]  = useState('');
  const [filterEnd,    setFilterEnd]    = useState('');
  const [editRowId,    setEditRowId]    = useState(null);
  const [editData,     setEditData]     = useState(buildEmptyRow());
  const [addingRow,    setAddingRow]    = useState(false);
  const [newRowData,   setNewRowData]   = useState(buildEmptyRow());
  const [selectedFile, setSelectedFile] = useState('');

  // ── Derived ──────────────────────────────────────────────────────────────

  const fileNames = useMemo(
    () => Array.from(new Set(rows.map((r) => r.sourceFileName).filter(Boolean))),
    [rows]
  );

  // Base filtered rows (search + date range) — no status filter yet
  const baseFilteredRows = useMemo(() => rows.filter((row) => {
    const text = fixedColumns.map((c) => String(row.data?.[c] ?? '')).join(' ').toLowerCase();
    if (searchQuery && !text.includes(searchQuery.toLowerCase())) return false;

    const rowDate = parseAnyDate(row.data?.['Date'] || '');
    if (filterStart) {
      const s = new Date(filterStart + 'T00:00:00Z');
      if (!rowDate || rowDate < s) return false;
    }
    if (filterEnd) {
      const e = new Date(filterEnd + 'T23:59:59Z');
      if (!rowDate || rowDate > e) return false;
    }
    return true;
  }), [rows, searchQuery, filterStart, filterEnd]);

  // Status counts (computed from baseFilteredRows, not further status-filtered)
  const statusCounts = useMemo(() => {
    const c = { Assigned: 0, 'In Progress': 0, Resolved: 0, Onhold: 0, 'Send to Quotation': 0 };
    baseFilteredRows.forEach((r) => {
      const s = String(r.data?.Status || 'Assigned').trim();
      if (c[s] !== undefined) c[s]++;
      else c[s] = (c[s] || 0) + 1; // catch unexpected statuses
    });
    return c;
  }, [baseFilteredRows]);

  // Notify parent whenever counts change
  useEffect(() => {
    if (onStatusCountsChange) {
      onStatusCountsChange({
        total: baseFilteredRows.length,
        ...statusCounts,
      });
    }
  }, [statusCounts, baseFilteredRows.length, onStatusCountsChange]);

  // Final rows shown in the table — apply status tab filter on top
  const filteredRows = useMemo(() => {
    if (!activeStatusTab || activeStatusTab === 'All') return baseFilteredRows;
    return baseFilteredRows.filter((row) => {
      const s = String(row.data?.Status || 'Assigned').trim();
      return s === activeStatusTab;
    });
  }, [baseFilteredRows, activeStatusTab]);

  const slaCounts = useMemo(() => {
    const c = { True: 0, False: 0, Unknown: 0 };
    filteredRows.forEach((r) => {
      const v = String(r.data?.['SLA Violated'] ?? '').trim();
      c[v === 'True' || v === 'False' ? v : 'Unknown']++;
    });
    return c;
  }, [filteredRows]);

  // Group by date → display as M/D/YYYY on chart axis
  const dateSeries = useMemo(() => {
    const counts = {};
    filteredRows.forEach((r) => {
      const d = parseAnyDate(r.data?.['Date']);
      if (!d) return;
      const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;
      counts[key] = (counts[key] || 0) + 1;
    });
    const sorted = Object.keys(counts).sort();
    return {
      labels: sorted.map((k) => {
        const [y, m, dd] = k.split('-');
        return `${parseInt(m)}/${parseInt(dd)}/${y}`;
      }),
      values: sorted.map((k) => counts[k]),
    };
  }, [filteredRows]);

  const branchCounts = useMemo(() => {
    const c = {};
    filteredRows.forEach((r) => {
      const b = String(r.data?.['Customer / Branch'] || 'Unknown').trim();
      c[b] = (c[b] || 0) + 1;
    });
    return Object.fromEntries(Object.entries(c).sort(([,a],[,b]) => b - a).slice(0, 8));
  }, [filteredRows]);

  // ── Chart data ────────────────────────────────────────────────────────────

  const statusChartData = {
    labels: Object.keys(statusCounts),
    datasets: [{ data: Object.values(statusCounts), backgroundColor: STATUS_COLORS, borderColor: chartSurface, borderWidth: 2, hoverOffset: 18 }],
  };
  const slaChartData = {
    labels: Object.keys(slaCounts),
    datasets: [{ data: Object.values(slaCounts), backgroundColor: SLA_COLORS, borderColor: chartSurface, borderWidth: 2, hoverOffset: 18 }],
  };
  const dateChartData = {
    labels: dateSeries.labels,
    datasets: [{ label: 'Tickets', data: dateSeries.values, backgroundColor: 'rgba(59,130,246,0.35)', borderColor: '#3B82F6', borderWidth: 2, borderRadius: 8, barPercentage: 0.8 }],
  };
  const branchChartData = {
    labels: Object.keys(branchCounts),
    datasets: [{ label: 'Tickets', data: Object.values(branchCounts), backgroundColor: 'rgba(234,88,12,0.55)', borderRadius: 10, borderSkipped: false }],
  };

  // ── API calls ─────────────────────────────────────────────────────────────

  const fetchRDBTickets = async () => {
    setLoading(true); setError('');
    try {
      const res = await api.get('/rdb-tickets');
      setRows(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Failed to load RDB tickets');
      setRows([]);
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchRDBTickets(); }, [refreshKey]);

  const handleUpload = async () => {
    if (!file) { setError('Please select an Excel file first.'); return; }
    setUploading(true); setError(''); setMessage('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post('/rdb-tickets/upload', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessage(`${res.data.count || 0} row(s) imported successfully.`);
      setFile(null);
      const inp = document.getElementById('rdb-file-input');
      if (inp) inp.value = '';
      setRefreshKey((p) => p + 1);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || 'Upload failed');
    } finally { setUploading(false); }
  };

  const startEdit  = (row) => { setEditRowId(row._id); setEditData({ ...buildEmptyRow(), ...row.data }); setAddingRow(false); setMessage(''); setError(''); };
  const cancelEdit = ()    => { setEditRowId(null); setEditData(buildEmptyRow()); };

  const saveEdit = async () => {
    if (!editRowId) return;
    setError(''); setMessage('');
    try {
      const res = await api.put(`/rdb-tickets/${editRowId}`, { data: editData });
      setRows((prev) => prev.map((r) => (r._id === editRowId ? res.data : r)));
      setMessage('Row updated successfully.');
      cancelEdit();
    } catch (err) { setError(err?.response?.data?.message || err.message || 'Save failed'); }
  };

  const deleteRow = async (id) => {
    if (!window.confirm('Delete this RDB row?')) return;
    setError(''); setMessage('');
    try {
      await api.delete(`/rdb-tickets/${id}`);
      setRows((prev) => prev.filter((r) => r._id !== id));
      setMessage('Row deleted.');
    } catch (err) { setError(err?.response?.data?.message || err.message || 'Delete failed'); }
  };

  const deleteFile = async () => {
    if (!selectedFile) { setError('Please select a file to remove.'); return; }
    if (!window.confirm(`Delete all rows from "${selectedFile}"?`)) return;
    try {
      await api.delete(`/rdb-tickets/file/${encodeURIComponent(selectedFile)}`);
      setMessage(`Deleted rows for ${selectedFile}.`);
      setSelectedFile('');
      setRefreshKey((p) => p + 1);
    } catch (err) { setError(err?.response?.data?.message || err.message || 'File cleanup failed'); }
  };

  const startAddRow = () => { setAddingRow(true); setEditRowId(null); setNewRowData(buildEmptyRow()); setMessage(''); setError(''); };

  const saveNewRow = async () => {
    setError(''); setMessage('');
    try {
      const res = await api.post('/rdb-tickets', { data: newRowData, sourceFileName: selectedFile || 'manual' });
      setRows((prev) => [...prev, res.data]);
      setMessage('New row added.');
      setAddingRow(false);
      setNewRowData(buildEmptyRow());
    } catch (err) { setError(err?.response?.data?.message || err.message || 'Create failed'); }
  };

  const updateValue = (col, val, isNew = false) => {
    if (isNew) setNewRowData((p) => ({ ...p, [col]: val }));
    else       setEditData((p)   => ({ ...p, [col]: val }));
  };

  // ── Cell / field renderers ────────────────────────────────────────────────

  const renderCell = (col, value) => {
    if (col === 'Date') return (
      <span className="font-mono tabular-nums whitespace-nowrap">{formatDateDisplay(value)}</span>
    );
    if (col === 'Status') {
      const pal = {
        Assigned:            'bg-red-100 text-red-700',
        'In Progress':       'bg-blue-100 text-blue-700',
        Resolved:            'bg-green-100 text-green-700',
        Onhold:              'bg-purple-100 text-purple-700',
        'Send to Quotation': 'bg-amber-100 text-amber-700',
      };
      return <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${pal[value] || 'bg-slate-100 text-slate-600'}`}>{value || '—'}</span>;
    }
    if (col === 'SLA Violated') return (
      <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${value === 'True' ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{value || '—'}</span>
    );
    return value || '—';
  };

  const cls = 'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-300 outline-none';
  const renderEditField = (col, cur, isNew = false) => {
    if (col === 'Status')       return <select value={cur ?? 'Assigned'} onChange={(e) => updateValue(col, e.target.value, isNew)} className={cls}>{statusOptions.map((o) => <option key={o}>{o}</option>)}</select>;
    if (col === 'SLA Violated') return <select value={cur ?? 'False'}    onChange={(e) => updateValue(col, e.target.value, isNew)} className={cls}>{slaOptions.map((o)    => <option key={o}>{o}</option>)}</select>;
    if (col === 'Date')         return <input type="date" value={formatForInput(cur)} onChange={(e) => updateValue(col, e.target.value, isNew)} className={cls} />;
    return <input type="text" value={cur ?? ''} onChange={(e) => updateValue(col, e.target.value, isNew)} className={cls} />;
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-8">

      {/* Upload panel */}
      <div className="bg-white rounded-3xl shadow-xl p-6 md:p-8 border border-slate-100">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">RDB Bank Tickets</h2>
            <p className="mt-1 text-slate-500 text-sm">Upload Excel data and manage rows with a fixed structure.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
            <label className="flex items-center gap-3 px-4 py-3 rounded-2xl border border-slate-300 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-all">
              <span className="text-xl">📂</span>
              <span className="font-semibold text-slate-700 text-sm">{file ? file.name : 'Select Excel file'}</span>
              <input id="rdb-file-input" type="file" accept=".xlsx,.xls" onChange={(e) => { setMessage(''); setError(''); setFile(e.target.files[0] || null); }} className="hidden" />
            </label>
            <button onClick={handleUpload} disabled={uploading} className="px-6 py-3 rounded-2xl bg-indigo-600 text-white font-semibold shadow hover:bg-indigo-700 transition-all disabled:opacity-50">
              {uploading ? 'Uploading…' : '⬆ Upload Excel'}
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 items-center text-sm text-slate-500">
          <span>Columns: {fixedColumns.join(' · ')}</span>
          <button onClick={() => setRefreshKey((p) => p + 1)} className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 transition-all">↻ Refresh</button>
          <button onClick={startAddRow}                        className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-all">+ Add Row</button>
        </div>

        {/* Active status filter indicator */}
        {activeStatusTab && activeStatusTab !== 'All' && (
          <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-xl text-sm text-indigo-700 font-semibold">
            <span>🔍</span>
            Filtering by status: <span className="font-bold">{activeStatusTab}</span>
            <span className="text-indigo-400 text-xs">({filteredRows.length} rows)</span>
          </div>
        )}

        {(message || error) && (
          <div className={`mt-4 rounded-2xl px-4 py-3 text-sm ${error ? 'bg-rose-50 text-rose-800 border border-rose-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
            {error || message}
          </div>
        )}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="bg-white rounded-3xl shadow-xl p-6 border border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Status distribution</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Breakdown by ticket status</p>
          <div className="h-64">{baseFilteredRows.length ? <Doughnut data={statusChartData} options={{ ...chartBaseOptions, cutout: '62%', scales: {} }} /> : <EmptyChart msg="Upload data to see status chart." />}</div>
        </div>
        <div className="bg-white rounded-3xl shadow-xl p-6 border border-slate-100">
          <h3 className="text-base font-bold text-slate-900">SLA compliance</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Violated vs not violated</p>
          <div className="h-64">{filteredRows.length ? <Doughnut data={slaChartData} options={{ ...chartBaseOptions, cutout: '62%', scales: {} }} /> : <EmptyChart msg="Upload data to see SLA chart." />}</div>
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="bg-white rounded-3xl shadow-xl p-6 border border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Date timeline</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Ticket volume by date (M/D/YYYY)</p>
          <div className="h-64">{dateSeries.labels.length ? <Bar data={dateChartData} options={chartBaseOptions} /> : <EmptyChart msg="No date data yet." />}</div>
        </div>
        <div className="bg-white rounded-3xl shadow-xl p-6 border border-slate-100">
          <h3 className="text-base font-bold text-slate-900">Top branches</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">Most frequent Customer / Branch values</p>
          <div className="h-64">{Object.keys(branchCounts).length ? <Bar data={branchChartData} options={chartBaseOptions} /> : <EmptyChart msg="Upload branch data to populate chart." />}</div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-3xl shadow-xl p-6 md:p-8 border border-slate-100">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-bold text-slate-900">Stored RDB Ticket Rows</h3>
            <p className="text-slate-500 text-sm mt-0.5">{filteredRows.length} of {rows.length} rows shown
              {activeStatusTab && activeStatusTab !== 'All' && (
                <span className="ml-2 text-indigo-600 font-semibold">({activeStatusTab})</span>
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <input type="search" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Search all columns…" className="px-4 py-2 rounded-xl border border-slate-200 shadow-sm text-sm w-60" />
            <input type="date" value={filterStart} onChange={(e) => setFilterStart(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-200 shadow-sm text-sm" />
            <span className="text-slate-400 text-sm">to</span>
            <input type="date" value={filterEnd}   onChange={(e) => setFilterEnd(e.target.value)}   className="px-3 py-2 rounded-xl border border-slate-200 shadow-sm text-sm" />
            <button onClick={() => { setSearchQuery(''); setFilterStart(''); setFilterEnd(''); }} className="px-3 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 text-sm">Clear</button>
          </div>
        </div>

        {/* File delete */}
        <div className="flex flex-col sm:flex-row items-center gap-3 mb-6">
          <select value={selectedFile} onChange={(e) => setSelectedFile(e.target.value)} className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl border border-slate-200 shadow-sm text-sm">
            <option value="">Choose uploaded file to remove…</option>
            {fileNames.map((fn) => <option key={fn} value={fn}>{fn}</option>)}
          </select>
          <button onClick={deleteFile} className="px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm hover:bg-rose-700 transition-all">🗑 Delete File Data</button>
        </div>

        {/* Add row form */}
        {addingRow && (
          <div className="mb-6 border border-slate-200 rounded-2xl p-5 bg-slate-50">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-bold text-slate-900">Add New RDB Ticket Row</h4>
              <div className="flex gap-2">
                <button onClick={() => setAddingRow(false)} className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-sm">Cancel</button>
                <button onClick={saveNewRow}                className="px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 text-sm">Save Row</button>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {fixedColumns.map((col) => (
                <label key={`new-${col}`} className="block">
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">{col}</span>
                  <div className="mt-1">{renderEditField(col, newRowData[col], true)}</div>
                </label>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="text-center py-16 text-slate-500">Loading RDB tickets…</div>
        ) : filteredRows.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <div className="text-4xl mb-3">📭</div>
            <p>
              {activeStatusTab && activeStatusTab !== 'All'
                ? `No "${activeStatusTab}" tickets found.`
                : 'No rows match the current filters.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-800 text-white">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">#</th>
                  {fixedColumns.map((col) => (
                    <th key={col} className={`px-4 py-3 text-xs font-semibold uppercase tracking-wider whitespace-nowrap ${col === 'Date' ? 'text-center' : 'text-left'}`}>
                      {col}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredRows.map((row, idx) => (
                  <tr key={row._id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 text-slate-400 text-xs">{idx + 1}</td>
                    {fixedColumns.map((col) => {
                      const value     = row.data?.[col] ?? '';
                      const isEditing = editRowId === row._id;
                      return (
                        <td key={`${row._id}-${col}`} className={`px-4 py-3 align-top text-slate-700 ${col === 'Date' ? 'text-center w-28' : 'text-left'}`}>
                          {isEditing ? renderEditField(col, editData[col]) : renderCell(col, value)}
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-center align-top">
                      {editRowId === row._id ? (
                        <div className="flex justify-center gap-2">
                          <button onClick={saveEdit}   className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs hover:bg-emerald-700">Save</button>
                          <button onClick={cancelEdit} className="px-3 py-1.5 rounded-xl bg-slate-200 text-xs hover:bg-slate-300">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex justify-center gap-2">
                          <button onClick={() => startEdit(row)}   className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs hover:bg-sky-700">Edit</button>
                          <button onClick={() => deleteRow(row._id)} className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs hover:bg-rose-700">Delete</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default RDBBankTickets;