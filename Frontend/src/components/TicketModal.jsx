import React, { useState, useEffect } from 'react';
import { useTechnicians, technicianKey } from '../technicians';

const TicketModal = ({ ticket, onClose, onUpdate, onDelete, initialEditing = false }) => {
  const [editing, setEditing] = useState(initialEditing);
  const { technicians } = useTechnicians();
  const [form, setForm] = useState({
    ticketId:            ticket.ticketId || '',
    requester:           ticket.requester || '',
    subject:             ticket.subject || '',
    createdDate:         ticket.createdDate || ticket.dateCreated || '',
    dueDate:             ticket.dueDate || '',
    resolvedDate:        ticket.resolvedDate || '',
    sla:                 ticket.sla || '',
    slaViolated:         ticket.slaViolated || 'False',   // ← new
    fitOperator:         ticket.fitOperator || '',
    status:              ticket.status || 'Open',
    assignedTechnician:  ticket.assignedTechnician || ''
  });

  useEffect(() => {
    setForm({
      ticketId:           ticket.ticketId || '',
      requester:          ticket.requester || '',
      subject:            ticket.subject || '',
      createdDate:        ticket.createdDate || ticket.dateCreated || '',
      dueDate:            ticket.dueDate || '',
      resolvedDate:       ticket.resolvedDate || '',
      sla:                ticket.sla || '',
      slaViolated:        ticket.slaViolated || 'False',
      fitOperator:        ticket.fitOperator || '',
      status:             ticket.status || 'Open',
      assignedTechnician: ticket.assignedTechnician || ''
    });
    setEditing(initialEditing);
  }, [ticket, initialEditing]);

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSave = async () => {
    setLoading(true);
    try {
      await onUpdate(ticket._id, form);
      setMessage({ type: 'success', text: 'Ticket updated successfully!' });
      setTimeout(() => { onClose(); }, 1000);
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Failed to update' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this ticket?')) return;
    setLoading(true);
    try {
      await onDelete(ticket._id);
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Failed to delete' });
    } finally {
      setLoading(false);
    }
  };

  // Helper for the read-only SLA Violated display
  const slaViolatedValue = ticket.slaViolated || 'False';
  const isViolated = slaViolatedValue === true || String(slaViolatedValue).toLowerCase() === 'true';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-slate-50">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-indigo-500">Ticket Details</p>
            <h3 className="text-xl font-black text-slate-800">#{ticket.ticketId}</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => { setEditing(!editing); setForm({ ...form, ticketId: ticket.ticketId }); }}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm transition-colors"
            >
              {editing ? 'Cancel' : 'Edit'}
            </button>
            <button onClick={onClose} className="px-4 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors">Close</button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          {message && (
            <div className={`p-3 rounded-md ${message.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
              {message.text}
            </div>
          )}

          {/* ── View Mode ── */}
          {!editing ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Ticket ID</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.ticketId}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Requester</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.requester || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Subject</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.subject || '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Status</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.status}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Technician</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.assignedTechnician}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Due Date</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.dueDate ? new Date(ticket.dueDate).toLocaleString() : '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Resolved Date</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.resolvedDate ? new Date(ticket.resolvedDate).toLocaleString() : '-'}</p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">SLA</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.sla || '-'}</p>
              </div>

              {/* ── NEW: SLA Violated (view) ── */}
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">SLA Violated</p>
                <span className={`inline-block mt-1 px-3 py-0.5 rounded-full text-xs font-bold border ${
                  isViolated
                    ? 'bg-red-100 text-red-700 border-red-200'
                    : 'bg-emerald-100 text-emerald-700 border-emerald-200'
                }`}>
                  {isViolated ? '⚠ True' : '✓ False'}
                </span>
              </div>

              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">FIT Operator</p>
                <p className="font-semibold text-slate-800 mt-0.5">{ticket.fitOperator || '-'}</p>
              </div>
              <div className="md:col-span-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Date Created</p>
                <p className="font-semibold text-slate-800 mt-0.5">{new Date(ticket.dateCreated).toLocaleString()}</p>
              </div>
              <div className="md:col-span-2 flex justify-end">
                <button onClick={handleDelete} disabled={loading} className="px-4 py-2 rounded-lg bg-gradient-to-r from-red-500 to-pink-600 text-white font-semibold">Delete</button>
              </div>
            </div>
          ) : (
            /* ── Edit Mode ── */
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-600">Ticket ID</label>
                  <input name="ticketId" value={form.ticketId} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Requester</label>
                  <input name="requester" value={form.requester} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Subject</label>
                  <input name="subject" value={form.subject} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Created Date</label>
                  <input type="datetime-local" name="createdDate" value={form.createdDate} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Due Date</label>
                  <input type="date" name="dueDate" value={form.dueDate} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Resolved Date</label>
                  <input type="date" name="resolvedDate" value={form.resolvedDate} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">SLA</label>
                  <select name="sla" value={form.sla} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg">
                    <option value="">Select SLA status (optional)</option>
                    <option value="SLA Violated">SLA Violated</option>
                    <option value="SLA Not Violated">SLA Not Violated</option>
                  </select>
                </div>

                {/* ── NEW: SLA Violated (edit) ── */}
                <div>
                  <label className="block text-sm text-gray-600">SLA Violated</label>
                  <select name="slaViolated" value={form.slaViolated} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg">
                    <option value="False">False</option>
                    <option value="True">True</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm text-gray-600">FIT Operator</label>
                  <input name="fitOperator" value={form.fitOperator} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg" />
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Status</label>
                  <select name="status" value={form.status} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg">
                    <option value="Assigned">Assigned</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-600">Technician</label>
                  <select name="assignedTechnician" value={form.assignedTechnician} onChange={handleChange} className="w-full px-4 py-2 border rounded-lg bg-white">
                    <option value="">Select Technician</option>
                    {/* Keep an old spelling selectable so opening the editor doesn't silently change it */}
                    {form.assignedTechnician && !technicians.includes(form.assignedTechnician) && (
                      <option value={form.assignedTechnician}>
                        {form.assignedTechnician}
                        {technicians.some((t) => technicianKey(t) === technicianKey(form.assignedTechnician)) ? ' (old spelling)' : ''}
                      </option>
                    )}
                    {technicians.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button onClick={handleSave} disabled={loading} className="px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold">
                  {loading ? 'Saving...' : 'Save Changes'}
                </button>
                <button onClick={() => setEditing(false)} className="px-4 py-2 rounded-lg bg-gray-200">Cancel</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TicketModal;