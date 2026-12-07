import React, { useState } from 'react';
import api from '../api';
import { useTechnicians } from '../technicians';
import { useOperators } from '../operators';
import { 
  User, Building2, Ticket, FileText, Activity, 
  Wrench, Calendar, Clock, CheckCircle2, UserCheck, PlusCircle, ShieldAlert, X, Pencil
} from 'lucide-react';
import ManageTechniciansModal from './ManageTechniciansModal';

const EMPTY_FORM = {
  ticketId: '',
  requester: '',
  bankName: '',
  subject: '',
  createdDate: '',
  status: 'Assigned',
  assignedTechnician: '',
  dueDate: '',
  resolvedDate: '',
  sla: '',
  slaViolated: 'False',
  fitOperator: '',
};

const AddTicketForm = ({ onTicketAdded, onCancel }) => {
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const { technicians, technicianList, addTechnician, renameTechnician, deleteTechnician } = useTechnicians();
  const [showManageTechnicians, setShowManageTechnicians] = useState(false);
  const [newTechnician, setNewTechnician] = useState('');
  const [technicianError, setTechnicianError] = useState('');
  const { operators, addOperator } = useOperators();
  const [newOperator, setNewOperator] = useState('');
  const [operatorError, setOperatorError] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState(null);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleAddTechnician = async () => {
    if (!newTechnician.trim()) return;
    const { name, existed, error } = await addTechnician(newTechnician);
    if (error) { setTechnicianError(error); return; }
    // Same person already listed (e.g. "Mr.Yohan" vs "Mr Yohan") → select the existing name
    setFormData((prev) => ({ ...prev, assignedTechnician: name }));
    setNewTechnician('');
    setTechnicianError(existed ? `Already in the list as "${name}" — selected it.` : '');
  };

  // Keep the form's selection in step with a rename / delete in the manage dialog
  const handleRenameTechnician = async (id, newName) => {
    const oldName = technicianList.find((t) => t._id === id)?.name;
    const res = await renameTechnician(id, newName);
    if (!res.error && oldName) {
      setFormData((prev) => (prev.assignedTechnician === oldName ? { ...prev, assignedTechnician: res.name } : prev));
    }
    return res;
  };

  const handleDeleteTechnician = async (id) => {
    const res = await deleteTechnician(id);
    if (!res.error) {
      setFormData((prev) => (prev.assignedTechnician === res.name ? { ...prev, assignedTechnician: '' } : prev));
    }
    return res;
  };

  const handleAddOperator = () => {
    if (!newOperator.trim()) return;
    const { name, existed } = addOperator(newOperator);
    setFormData({ ...formData, fitOperator: name });
    setNewOperator('');
    setOperatorError(existed ? `Already in the list as "${name}" — selected it.` : '');
  };

  // Wipe all fields and clear any status message
  const resetForm = () => {
    setFormData({ ...EMPTY_FORM });
    setMessage(null);
  };

  // Cancel: reset form state then signal the parent to close the panel
  const handleCancel = () => {
    resetForm();
    if (onCancel) onCancel();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const dataToSubmit = { ...formData };
    ['createdDate', 'dueDate', 'resolvedDate'].forEach(key => {
      if (!dataToSubmit[key]) delete dataToSubmit[key];
    });

    try {
      await api.post('/tickets', dataToSubmit);
      setMessage({ type: 'success', text: 'Ticket successfully initialized in the system.' });
      resetForm();
      if (onTicketAdded) onTicketAdded();
      setTimeout(() => setMessage(null), 5000);
    } catch (err) {
      const serverMsg = err?.response?.data?.message || 'Connection error. Please try again.';
      setMessage({ type: 'error', text: serverMsg });
    } finally {
      setLoading(false);
    }
  };

  const inputClass = "w-full pl-11 pr-4 py-2.5 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-slate-700 text-sm";
  const labelClass = "text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-2";
  const iconWrapper = "absolute left-3.5 top-9 text-slate-400 group-focus-within:text-blue-500 transition-colors";

  return (
    <div className="max-w-5xl mx-auto">
      <div className="bg-white rounded-2xl shadow-2xl shadow-slate-200/60 border border-slate-100 overflow-hidden">

        {/* Header */}
        <div className="bg-slate-50 border-b border-slate-100 px-8 py-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-3">
              <div className="p-2 bg-blue-600 rounded-lg">
                <PlusCircle className="w-6 h-6 text-white" />
              </div>
              Create New Support Ticket
            </h2>
            <p className="text-slate-500 text-sm mt-1">Log internal service requests and assign technical resources.</p>
          </div>

          {/* Quick-dismiss X in the header */}
          {onCancel && (
            <button
              type="button"
              onClick={handleCancel}
              title="Cancel and close"
              className="mt-1 p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-all flex-shrink-0"
            >
              <X size={20} />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-8">
          {message && (
            <div className={`p-4 rounded-xl flex items-center gap-3 animate-in fade-in slide-in-from-top-2 ${
              message.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-100'
                : 'bg-rose-50 text-rose-700 border border-rose-100'
            }`}>
              {message.type === 'success' ? <CheckCircle2 className="w-5 h-5" /> : <Activity className="w-5 h-5" />}
              <span className="font-medium">{message.text}</span>
            </div>
          )}

          {/* Section 1: Identity & Origin */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-blue-600 flex items-center gap-2 mb-4">
              <span className="w-8 h-[1px] bg-blue-200"></span> Primary Information
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="relative group">
                <label className={labelClass}><User size={14}/> Requester</label>
                <div className={iconWrapper}><User size={18}/></div>
                <input name="requester" value={formData.requester} onChange={handleChange} className={inputClass} required />
              </div>
              <div className="relative group">
                <label className={labelClass}><Building2 size={14}/> Bank Entity</label>
                <div className={iconWrapper}><Building2 size={18}/></div>
                <select name="bankName" value={formData.bankName} onChange={handleChange} className={inputClass} required>
                  <option value="">Select Option</option>
                  <option value="People's Bank">People's Bank</option>
                  <option value="HDFC Bank">HDFC Bank</option>
                  <option value="Other">FIT</option>
                </select>
              </div>
              <div className="relative group">
                <label className={labelClass}><Ticket size={14}/> Ticket ID</label>
                <div className={iconWrapper}><Ticket size={18}/></div>
                <input name="ticketId" value={formData.ticketId} onChange={handleChange} className={inputClass} required />
              </div>
            </div>
          </div>

          {/* Section 2: Technical Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-blue-600 flex items-center gap-2 mb-4">
              <span className="w-8 h-[1px] bg-blue-200"></span> Assignment & Details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-1 relative group">
                <label className={labelClass}><Activity size={14}/> Status</label>
                <div className={iconWrapper}><Activity size={18}/></div>
                <select name="status" value={formData.status} onChange={handleChange} className={inputClass} required>
                  <option value="Assigned">Assigned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
              <div className="md:col-span-2 relative group">
                <label className={labelClass}><FileText size={14}/> Subject</label>
                <div className={iconWrapper}><FileText size={18}/></div>
                <input name="subject" value={formData.subject} onChange={handleChange} className={inputClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="relative group">
                <label className={labelClass}><Wrench size={14}/> Assigned Technician</label>
                <div className={iconWrapper}><Wrench size={18}/></div>
                <select name="assignedTechnician" value={formData.assignedTechnician} onChange={handleChange} className={inputClass} required>
                  <option value="">Select Technician</option>
                  {technicians.map(technician => (
                    <option key={technician} value={technician}>{technician}</option>
                  ))}
                </select>
                <div className="mt-2 flex gap-2">
                  <input
                    value={newTechnician}
                    onChange={(e) => { setNewTechnician(e.target.value); setTechnicianError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTechnician(); } }}
                    placeholder="Add new technician"
                    className="min-w-0 flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-slate-700 text-xs"
                  />
                  <button type="button" onClick={handleAddTechnician} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors" title="Add technician">
                    <PlusCircle size={16} />
                  </button>
                  <button type="button" onClick={() => setShowManageTechnicians(true)} className="px-3 py-2 rounded-lg bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200 transition-colors" title="Edit / delete technicians">
                    <Pencil size={16} />
                  </button>
                </div>
                {technicianError && <p className="mt-1 text-xs text-rose-600">{technicianError}</p>}
              </div>
              <div className="relative group">
                <label className={labelClass}><UserCheck size={14}/> FIT Operator</label>
                <div className={iconWrapper}><UserCheck size={18}/></div>
                <select name="fitOperator" value={formData.fitOperator} onChange={handleChange} className={inputClass}>
                  <option value="">Unassigned</option>
                  {operators.map(op => (
                    <option key={op} value={op}>{op}</option>
                  ))}
                </select>
                <div className="mt-2 flex gap-2">
                  <input
                    value={newOperator}
                    onChange={(e) => { setNewOperator(e.target.value); setOperatorError(''); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddOperator(); } }}
                    placeholder="Add new operator"
                    className="min-w-0 flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none transition-all text-slate-700 text-xs"
                  />
                  <button type="button" onClick={handleAddOperator} className="px-3 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors" title="Add operator">
                    <PlusCircle size={16} />
                  </button>
                </div>
                {operatorError && <p className="mt-1 text-xs text-rose-600">{operatorError}</p>}
              </div>
              <div className="relative group">
                <label className={labelClass}><ShieldAlert size={14}/> SLA Violated</label>
                <div className={iconWrapper}><ShieldAlert size={18}/></div>
                <select name="slaViolated" value={formData.slaViolated} onChange={handleChange} className={inputClass} required>
                  <option value="False">False</option>
                  <option value="True">True</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: Timeline */}
          <div className="bg-slate-50 p-6 rounded-xl border border-slate-100">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="relative group">
                <label className={labelClass}><Calendar size={14}/> Created Date</label>
                <input type="datetime-local" name="createdDate" value={formData.createdDate} onChange={handleChange} className={`${inputClass} !pl-4`} />
              </div>
              <div className="relative group">
                <label className={labelClass}><Clock size={14}/> Due Date</label>
                <input type="datetime-local" name="dueDate" value={formData.dueDate} onChange={handleChange} className={`${inputClass} !pl-4`} />
              </div>
              <div className="relative group">
                <label className={labelClass}><CheckCircle2 size={14}/> Resolved Date</label>
                <input type="datetime-local" name="resolvedDate" value={formData.resolvedDate} onChange={handleChange} className={`${inputClass} !pl-4`} />
              </div>
            </div>
          </div>

          {/* ── Form Actions ── */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
            {/* Clear — wipes fields but keeps the form open */}
            <button
              type="button"
              onClick={resetForm}
              className="px-5 py-2.5 text-sm font-semibold text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
            >
              Clear
            </button>

            {/* Cancel — wipes fields AND closes the form panel */}
            <button
              type="button"
              onClick={handleCancel}
              className="px-5 py-2.5 text-sm font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 active:scale-95 rounded-lg transition-all flex items-center gap-1.5 border border-slate-200"
            >
              <X size={15} />
              Cancel
            </button>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className={`px-8 py-2.5 rounded-lg font-bold text-white shadow-lg transition-all flex items-center gap-2 ${
                loading
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-blue-600 hover:bg-blue-700 hover:-translate-y-0.5 active:scale-95 shadow-blue-200'
              }`}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Processing...
                </span>
              ) : (
                <>Submit Ticket</>
              )}
            </button>
          </div>
        </form>
      </div>

      {showManageTechnicians && (
        <ManageTechniciansModal
          technicianList={technicianList}
          renameTechnician={handleRenameTechnician}
          deleteTechnician={handleDeleteTechnician}
          onClose={() => setShowManageTechnicians(false)}
        />
      )}
    </div>
  );
};

export default AddTicketForm;