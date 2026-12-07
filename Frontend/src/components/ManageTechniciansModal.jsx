import React, { useState } from 'react';
import { Pencil, Trash2, Check, X, Wrench, Search } from 'lucide-react';

// List of technicians with rename / delete per row.
// Rename also updates the name on existing tickets (server side);
// delete only removes the name from the dropdown list.
const ManageTechniciansModal = ({ technicianList, renameTechnician, deleteTechnician, onClose }) => {
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [confirmId, setConfirmId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState(null);

  const startEdit = (tech) => {
    setEditingId(tech._id);
    setEditValue(tech.name);
    setConfirmId(null);
    setNotice(null);
  };

  const saveEdit = async (tech) => {
    if (editValue.replace(/\s+/g, ' ').trim() === tech.name) { setEditingId(null); return; }
    setBusyId(tech._id);
    const res = await renameTechnician(tech._id, editValue);
    setBusyId(null);
    if (res.error) { setNotice({ type: 'error', text: res.error }); return; }
    setEditingId(null);
    setNotice({
      type: 'success',
      text: `Renamed "${res.oldName}" to "${res.name}"${res.ticketsUpdated ? ` and updated ${res.ticketsUpdated} ticket(s)` : ''}.`,
    });
  };

  const confirmDelete = async (tech) => {
    setBusyId(tech._id);
    const res = await deleteTechnician(tech._id);
    setBusyId(null);
    setConfirmId(null);
    if (res.error) { setNotice({ type: 'error', text: res.error }); return; }
    setNotice({
      type: 'success',
      text: `Removed "${res.name}" from the list${res.ticketCount ? ` (${res.ticketCount} existing ticket(s) keep the name)` : ''}.`,
    });
  };

  const query = search.trim().toLowerCase();
  const visible = query ? technicianList.filter((t) => t.name.toLowerCase().includes(query)) : technicianList;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Wrench size={18} className="text-blue-600" /> Manage Technicians
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100" title="Close">
            <X size={18} />
          </button>
        </div>

        <div className="px-6 pt-4 space-y-3">
          <div className="relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search technicians"
              className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>
          {notice && (
            <p className={`text-xs px-3 py-2 rounded-lg ${notice.type === 'error' ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
              {notice.text}
            </p>
          )}
        </div>

        <ul className="flex-1 overflow-y-auto px-6 py-3 divide-y divide-slate-100">
          {visible.length === 0 && <li className="py-6 text-center text-sm text-slate-400">No technicians found.</li>}
          {visible.map((tech) => {
            const busy = busyId === tech._id;
            return (
              <li key={tech._id} className="py-2 flex items-center gap-2">
                {editingId === tech._id ? (
                  <>
                    <input
                      autoFocus
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') { e.preventDefault(); saveEdit(tech); }
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="flex-1 min-w-0 px-3 py-1.5 border border-blue-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500/20"
                    />
                    <button type="button" disabled={busy} onClick={() => saveEdit(tech)} className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 disabled:opacity-50" title="Save">
                      <Check size={16} />
                    </button>
                    <button type="button" disabled={busy} onClick={() => setEditingId(null)} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100" title="Cancel">
                      <X size={16} />
                    </button>
                  </>
                ) : confirmId === tech._id ? (
                  <>
                    <span className="flex-1 min-w-0 text-sm text-rose-700 truncate">Delete "{tech.name}"?</span>
                    <button type="button" disabled={busy} onClick={() => confirmDelete(tech)} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 disabled:opacity-50">
                      Delete
                    </button>
                    <button type="button" disabled={busy} onClick={() => setConfirmId(null)} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-600 text-xs font-semibold hover:bg-slate-200">
                      Cancel
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 min-w-0 text-sm text-slate-700 truncate">{tech.name}</span>
                    <button type="button" onClick={() => startEdit(tech)} className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50" title="Edit name">
                      <Pencil size={15} />
                    </button>
                    <button type="button" onClick={() => { setConfirmId(tech._id); setEditingId(null); setNotice(null); }} className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50" title="Delete">
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>

        <p className="px-6 py-3 border-t border-slate-100 text-[11px] text-slate-400">
          Renaming also updates existing tickets. Deleting only removes the name from this list.
        </p>
      </div>
    </div>
  );
};

export default ManageTechniciansModal;
