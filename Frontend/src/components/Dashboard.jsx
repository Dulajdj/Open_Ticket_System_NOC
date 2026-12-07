import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../api';
import TicketTable from './TicketTable';
import TicketModal from './TicketModal';
import AddTicketForm from './AddTicketForm';
import RDBBankTickets from './RDBBankTickets';

// Assets
import peoplesLogo from '../assets/Peoples bank logo.png';
import hdfcLogo from '../assets/hdfc bank logo.png';
import mainLogo from '../assets/logo.png';
import rdbLogo from '../assets/RDBLogo.jpg'; 

// Icons & Charts
import { 
  LayoutDashboard, Plus, RefreshCw, Search, Filter, 
  CheckCircle2, Clock3, AlertCircle, Activity, Lock,
  Calendar as CalendarIcon, BarChart3
} from 'lucide-react';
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
import { chartGrid } from '../theme';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale, LinearScale, BarElement, LineElement,
  PointElement, ArcElement, Title, Tooltip, Legend, Filler
);

// ─── Utility Helpers ─────────────────────────────────────────────────────────

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const parseDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val) ? null : val;
  const s = String(val).trim();
  const dmyMatch = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (dmyMatch) {
    return new Date(`${dmyMatch[3]}-${dmyMatch[2].padStart(2,'0')}-${dmyMatch[1].padStart(2,'0')}`);
  }
  const d = new Date(s);
  return isNaN(d) ? null : d;
};

const formatDate = (val) => {
  const d = parseDate(val);
  return d ? `${String(d.getDate()).padStart(2,'0')} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : '—';
};

const CATEGORY_NAMES = {
  daily: 'FIT',
  FIT: 'FIT',
  peoples: "People's Bank",
  hdfc: 'HDFC Bank',
  rdb: 'RDB Bank',
};

// Banks that have their own tab, so their tickets are not shown under FIT
const BANK_TAB_NAMES = ["People's Bank", 'HDFC Bank'];

const STATUS_COLORS = {
  // "Classic" set
  Assigned: '#dc2626',      // red    — new / waiting
  'In Progress': '#2563eb', // blue   — being worked on
  Resolved: '#16a34a',      // green  — fixed
  Closed: '#9333ea',        // purple — finished (matches ticket table)
  'On Hold': '#ca8a04',     // yellow — paused
  Other: '#94a3b8',
};

// ─── Styled Sub-Components ───────────────────────────────────────────────────

const StatCard = ({ label, value, icon, colorClass, trend, onClick, isActive }) => {
  const CardIcon = icon;
  return (
    <div
      onClick={onClick}
      className={`bg-white p-5 rounded-2xl border shadow-sm group transition-all w-full
        ${onClick ? 'cursor-pointer hover:shadow-md active:scale-95' : ''}
        ${isActive ? 'border-indigo-400 ring-2 ring-indigo-100 shadow-md' : 'border-slate-200/80 hover:border-indigo-100 hover:shadow-md'}
      `}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-bold text-slate-500 uppercase tracking-widest whitespace-nowrap">{label}</p>
        <div className={`p-2.5 rounded-xl ${colorClass} group-hover:scale-110 transition-transform`}>
          <CardIcon size={20} />
        </div>
      </div>
      <h3 className={`text-3xl font-black mt-2 transition-colors ${isActive ? 'text-indigo-600' : 'text-slate-800'}`}>{value}</h3>
      <p className="text-xs font-medium text-slate-400 mt-1 whitespace-nowrap">{trend}</p>
    </div>
  );
};

const SectionHeader = ({ title, subtitle, icon: Icon }) => (
  <div className="flex items-center gap-3 mb-6">
    {Icon && <div className="p-2 bg-indigo-50 text-indigo-600 rounded-lg"><Icon size={20} /></div>}
    <div>
      <h2 className="text-lg font-bold text-slate-800">{title}</h2>
      <p className="text-xs text-slate-400 font-medium">{subtitle}</p>
    </div>
  </div>
);

// ─── Dashboard Component ─────────────────────────────────────────────────────

const Dashboard = ({ activeCategory, setActiveCategory }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [modalEditing, setModalEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // ── RDB-specific state ────────────────────────────────────────────────────
  // activeRdbStatusTab: which stat card is "selected" for RDB
  // 'All' | 'Assigned' | 'In Progress' | 'Resolved'
  const [activeRdbStatusTab, setActiveRdbStatusTab] = useState('All');

  // Live counts pushed up from RDBBankTickets via onStatusCountsChange
  const [rdbCounts, setRdbCounts] = useState({
    total: 0,
    Assigned: 0,
    'In Progress': 0,
    Resolved: 0,
  });

  // Stable callback so RDBBankTickets doesn't re-render unnecessarily
  const handleRdbCountsChange = useCallback((counts) => {
    setRdbCounts(counts);
  }, []);

  // Toggle tab: clicking the active tab resets to 'All'
  const handleRdbStatCardClick = (tab) => {
    setActiveRdbStatusTab((prev) => (prev === tab ? 'All' : tab));
  };

  // Reset RDB tab when leaving RDB section
  useEffect(() => {
    if (activeCategory !== 'rdb') {
      setActiveRdbStatusTab('All');
    }
  }, [activeCategory]);

  const categories = [
    { id: 'daily', label: 'FIT', icon: <img src={mainLogo} className="w-4 h-4 object-contain" alt="FIT"/>, color: 'bg-slate-800' },
    { id: 'peoples', label: "People's Bank", icon: <img src={peoplesLogo} className="w-4 h-4 object-contain" alt="Peoples"/>, color: 'bg-orange-500' },
    { id: 'hdfc', label: 'HDFC Bank', icon: <img src={hdfcLogo} className="w-4 h-4 object-contain" alt="HDFC"/>, color: 'bg-blue-600' },
    { id: 'rdb', label: 'RDB Bank', icon: <img src={rdbLogo} className="w-4 h-4 object-contain" alt="RDB"/>, color: 'bg-slate-700' },
  ];

  useEffect(() => {
    if (activeCategory !== 'rdb') fetchTickets();
  }, [activeCategory]);

  const fetchTickets = async () => {
    setLoading(true);
    let url = '/tickets';
    if (activeCategory === 'peoples') url += `/bank/${encodeURIComponent("People's Bank")}`;
    else if (activeCategory === 'hdfc') url += `/bank/${encodeURIComponent('HDFC Bank')}`;
    try {
      const res = await api.get(url);
      let list = Array.isArray(res.data) ? res.data : [];
      // FIT tab: leave out bank tickets — they have their own tabs
      if (activeCategory === 'daily' || activeCategory === 'FIT') {
        list = list.filter((t) => !BANK_TAB_NAMES.includes(t.bankName));
      }
      setTickets(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filteredTickets = useMemo(() => tickets.filter((t) => {
    const query = searchQuery.toLowerCase();
    const matchesQuery = !query || `${t.ticketId} ${t.subject} ${t.requester} ${t.assignedTechnician}`.toLowerCase().includes(query);
    const matchesStatus = statusFilter === 'All' || (t.status === 'Open' ? 'Assigned' : t.status) === statusFilter;
    return matchesQuery && matchesStatus;
  }), [tickets, searchQuery, statusFilter]);

  // Derived Metrics
  const assigned = filteredTickets.filter(t => t.status === 'Assigned' || t.status === 'Open').length;
  const inProgress = filteredTickets.filter(t => t.status === 'In Progress').length;
  const resolved = filteredTickets.filter(t => t.status === 'Resolved').length;
  const closed = filteredTickets.filter(t => t.status === 'Closed').length;

  const timelineData = useMemo(() => {
    const countsByDate = {};
    filteredTickets.forEach(t => {
      const dateObj = parseDate(t.createdDate || t.date); 
      if (dateObj) {
        const dateKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
        countsByDate[dateKey] = (countsByDate[dateKey] || 0) + 1;
      }
    });
    const sortedDates = Object.keys(countsByDate).sort((a, b) => new Date(a) - new Date(b));
    return {
      labels: sortedDates.map((k) => { const [y, m, d] = k.split('-'); return `${d} ${MONTHS[Number(m) - 1]} ${y.slice(2)}`; }),
      datasets: [{
        label: 'Ticket Volume',
        data: sortedDates.map(date => countsByDate[date]),
        backgroundColor: '#6366f1',
        hoverBackgroundColor: '#4f46e5',
        borderRadius: 8,
        barThickness: sortedDates.length > 10 ? 'flex' : 40,
      }]
    };
  }, [filteredTickets]);

  const statusDonutData = {
    labels: ['Assigned', 'In Progress', 'Resolved', 'Closed'],
    datasets: [{
      data: [assigned, inProgress, resolved, closed],
      backgroundColor: [STATUS_COLORS.Assigned, STATUS_COLORS['In Progress'], STATUS_COLORS.Resolved, STATUS_COLORS.Closed],
      hoverOffset: 10,
      borderWidth: 0,
      cutout: '75%',
    }]
  };

  // ─── Stat card helpers ────────────────────────────────────────────────────

  // For RDB: values come from rdbCounts; clicking filters the table
  // For other banks: values come from filteredTickets; no click interaction
  const isRdb = activeCategory === 'rdb';

  const statAll        = isRdb ? rdbCounts.total       : filteredTickets.length;
  const statAssigned   = isRdb ? (rdbCounts.Assigned ?? 0) : assigned;
  const statInProgress = isRdb ? (rdbCounts['In Progress'] ?? 0) : inProgress;
  const statResolved   = isRdb ? (rdbCounts.Resolved ?? 0) : resolved;

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,var(--band-from)_0px,var(--band-to)_285px,var(--page-bg)_285px)] text-slate-900 pb-12 w-full">
      <div className="w-full px-4 md:px-10 py-8 space-y-8">
        
        {/* Header Bar */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 w-full">
          <div>
            <h1 className="text-3xl font-black tracking-tight text-white uppercase leading-none">NOC Ticketing Dashboard</h1>
            <p className="text-blue-200/80 text-sm font-medium mt-1">{CATEGORY_NAMES[activeCategory] || activeCategory} • Ticket Overview</p>
          </div>
          
          <div className="flex items-center gap-3 w-full md:w-auto">
            <div className="relative flex-1 md:w-96 group">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-300 group-focus-within:text-indigo-500 transition-colors" size={18} />
              <input 
                type="text" 
                placeholder="Search ticket, technician, or bank..." 
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 transition-all text-sm shadow-sm"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Category Navigation */}
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-2 w-full">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-2 px-6 py-3 rounded-full text-sm font-bold transition-all whitespace-nowrap border shadow-sm ${
                activeCategory === cat.id 
                ? 'bg-white text-slate-900 border-indigo-200 ring-2 ring-indigo-50 scale-105' 
                : 'bg-white text-slate-400 border-slate-200/80 hover:bg-slate-50'
              }`}
            >
              <span className={activeCategory === cat.id ? 'opacity-100' : 'opacity-60'}>{cat.icon}</span>
              {cat.label}
            </button>
          ))}
        </div>

        {/* Stats Row */}
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-6 w-full ${isRdb ? 'lg:grid-cols-4' : 'lg:grid-cols-5'}`}>
          <StatCard
            label="All Tickets"
            value={statAll}
            icon={Activity}
            colorClass="bg-indigo-50 text-indigo-600"
            trend="All tickets in view"
            onClick={isRdb ? () => handleRdbStatCardClick('All') : undefined}
            isActive={isRdb && activeRdbStatusTab === 'All'}
          />
          <StatCard
            label="Assigned"
            value={statAssigned}
            icon={AlertCircle}
            colorClass="bg-red-50 text-red-600"
            trend="Waiting to start"
            onClick={isRdb ? () => handleRdbStatCardClick('Assigned') : undefined}
            isActive={isRdb && activeRdbStatusTab === 'Assigned'}
          />
          <StatCard
            label="In Progress"
            value={statInProgress}
            icon={Clock3}
            colorClass="bg-blue-50 text-blue-600"
            trend="Being worked on"
            onClick={isRdb ? () => handleRdbStatCardClick('In Progress') : undefined}
            isActive={isRdb && activeRdbStatusTab === 'In Progress'}
          />
          <StatCard
            label="Resolved"
            value={statResolved}
            icon={CheckCircle2}
            colorClass="bg-green-50 text-green-600"
            trend="Fixed"
            onClick={isRdb ? () => handleRdbStatCardClick('Resolved') : undefined}
            isActive={isRdb && activeRdbStatusTab === 'Resolved'}
          />
          {!isRdb && (
            <StatCard
              label="Closed"
              value={closed}
              icon={Lock}
              colorClass="bg-purple-50 text-purple-600"
              trend="Completed & closed"
            />
          )}
        </div>

        {/* Analytics Section — non-RDB only */}
        {activeCategory !== 'rdb' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 w-full">
            {/* Timeline Bar Chart */}
            <div className="lg:col-span-2 bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm">
              <SectionHeader title="Ticket Timeline" subtitle="Tickets created per day" icon={BarChart3} />
              <div className="h-[350px]">
                <Bar 
                  data={timelineData} 
                  options={{ 
                    responsive: true, 
                    maintainAspectRatio: false, 
                    plugins: { 
                      legend: { display: false },
                      tooltip: {
                        callbacks: {
                          label: (context) => `Tickets: ${context.parsed.y}`
                        }
                      }
                    },
                    scales: { 
                      y: { 
                        beginAtZero: true, 
                        border: { dash: [4,4] }, 
                        grid: { color: chartGrid },
                        ticks: { stepSize: 1 } 
                      }, 
                      x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkipPadding: 18, color: '#94a3b8' } } 
                    } 
                  }} 
                />
              </div>
            </div>

            {/* Status Donut */}
            <div className="bg-white p-8 rounded-3xl border border-slate-200/80 shadow-sm flex flex-col">
              <SectionHeader title="Health Status" subtitle="Breakdown of ticket states" icon={Activity} />
              <div className="flex-1 relative flex items-center justify-center">
                  <Doughnut data={statusDonutData} options={{ maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 16 } } } }} />
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-4xl font-black text-slate-800">{Math.round((resolved / (filteredTickets.length || 1)) * 100)}%</span>
                      <span className="text-xs font-bold text-slate-400 uppercase tracking-tighter">Resolved</span>
                  </div>
              </div>
            </div>
          </div>
        )}

        {/* Form Logic */}
        {showAddForm && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-4 duration-300 w-full">
            <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
              <div>
                <h2 className="text-xl font-bold">Initialize Support Ticket</h2>
                <p className="text-slate-400 text-xs">Enter detailed information to log the incident</p>
              </div>
              <button onClick={() => setShowAddForm(false)} className="text-slate-400 hover:text-white"><AlertCircle size={20}/></button>
            </div>
            <div className="p-8">
              <AddTicketForm
                onTicketAdded={() => { fetchTickets(); setShowAddForm(false); }}
                onCancel={() => setShowAddForm(false)}
              />
            </div>
          </div>
        )}

        {/* Main Data Table Area */}
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden w-full">
          <div className="px-8 py-6 border-b border-slate-50 flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-slate-100 rounded-2xl text-slate-600">
                {activeCategory === 'rdb' ? <img src={rdbLogo} className="w-6 h-6 object-contain" alt="RDB Logo" /> : <LayoutDashboard size={20}/>}
              </div>
              <div>
                <h3 className="font-bold text-slate-800 uppercase tracking-tight">Ticket Summary</h3>
                <p className="text-xs text-slate-400">
                  {activeCategory === 'rdb'
                    ? activeRdbStatusTab === 'All'
                      ? 'Remote Data Bank Access'
                      : `Showing ${activeRdbStatusTab} tickets`
                    : `Showing ${filteredTickets.length} results`}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-2 flex-wrap justify-end">
              {activeCategory !== 'rdb' && (
                <>
                  <select 
                    className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-xs font-bold text-slate-600 outline-none focus:ring-2 focus:ring-indigo-500/20"
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                  >
                    <option value="All">All Status</option>
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                  <button onClick={fetchTickets} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all border border-slate-200/80">
                    <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
                  </button>
                </>
              )}
              <button
                onClick={() => setShowAddForm(!showAddForm)}
                className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl shadow-md shadow-indigo-100 transition-all active:scale-95 text-sm font-bold"
              >
                <Plus size={16} />
                Add Ticket
              </button>
            </div>
          </div>

          <div className="p-4 w-full">
            {activeCategory === 'rdb' ? (
              <RDBBankTickets
                onStatusCountsChange={handleRdbCountsChange}
                activeStatusTab={activeRdbStatusTab}
              />
            ) : loading ? (
              <div className="py-20 flex flex-col items-center">
                <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin"></div>
                <p className="text-xs font-bold text-slate-400 mt-4 uppercase tracking-widest">Syncing with DB...</p>
              </div>
            ) : (
              <div className="w-full overflow-hidden">
                <TicketTable 
                  tickets={filteredTickets} 
                  formatDate={formatDate}
                  onView={(t) => { setSelectedTicket(t); setModalEditing(false); setShowModal(true); }}
                  onEdit={(t) => { setSelectedTicket(t); setModalEditing(true); setShowModal(true); }}
                  onDelete={async (id) => { if(window.confirm('Delete?')) { await api.delete(`/tickets/${id}`); fetchTickets(); }}}
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {showModal && selectedTicket && (
        <TicketModal 
          ticket={selectedTicket} 
          initialEditing={modalEditing} 
          onClose={() => setShowModal(false)}
          onUpdate={async (id, data) => { await api.put(`/tickets/${id}`, data); fetchTickets(); }}
        />
      )}
    </div>
  );
};

export default Dashboard;