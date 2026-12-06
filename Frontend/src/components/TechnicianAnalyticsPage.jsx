import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Users } from 'lucide-react';
import api from '../api';
import TechnicianAnalytics from './TechnicianAnalytics';
import TicketModal from './TicketModal';

// Stand-alone page (sidebar → "Technician Analytics") for technician-wise charts.
const TechnicianAnalyticsPage = ({ onBackToDashboard }) => {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedTicket, setSelectedTicket] = useState(null);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/tickets');
      setTickets(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error(err);
      setError('Could not load tickets. Check that the backend is running.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchTickets(); }, [fetchTickets]);

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,var(--band-from)_0px,var(--band-to)_225px,var(--page-bg)_225px)] text-slate-900 pb-12 w-full">
      <div className="w-full px-4 md:px-10 py-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 w-full">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600 text-white rounded-2xl shadow-md shadow-black/20">
              <Users size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-white uppercase leading-none">Technician Analytics</h1>
              <p className="text-blue-200/80 text-sm font-medium mt-1">Technician-wise ticket status by date</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchTickets}
              className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-slate-500 bg-white hover:text-indigo-600 hover:bg-indigo-50 rounded-xl border border-slate-200 shadow-sm transition-all"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
            {onBackToDashboard && (
              <button
                type="button"
                onClick={onBackToDashboard}
                className="flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm transition-all"
              >
                <ArrowLeft size={16} />
                Dashboard
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-700">{error}</div>
        )}

        {loading && !tickets.length ? (
          <div className="py-24 flex flex-col items-center">
            <div className="w-10 h-10 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin" />
            <p className="text-xs font-bold text-slate-400 mt-4 uppercase tracking-widest">Syncing with DB...</p>
          </div>
        ) : (
          <TechnicianAnalytics tickets={tickets} onViewTicket={setSelectedTicket} />
        )}
      </div>

      {selectedTicket && (
        <TicketModal
          ticket={selectedTicket}
          initialEditing={false}
          onClose={() => setSelectedTicket(null)}
          onUpdate={async (id, data) => { await api.put(`/tickets/${id}`, data); fetchTickets(); }}
        />
      )}
    </div>
  );
};

export default TechnicianAnalyticsPage;
