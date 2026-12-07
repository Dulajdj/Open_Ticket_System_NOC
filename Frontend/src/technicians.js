import { useCallback, useEffect, useMemo, useState } from 'react';
import api from './api';

// Same comparison rule as Backend/utils/technicians.js: case, punctuation,
// extra spaces and a leading Mr/Ms are ignored when checking for duplicates.
export const technicianKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .replace(/^(mr|ms|mrs|miss)\s+/, '');

// Names added before the list moved to the server were kept in this browser.
const LEGACY_STORAGE_KEY = 'assignedTechnicians';

const readLegacy = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(LEGACY_STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((n) => typeof n === 'string') : [];
  } catch {
    return [];
  }
};

// Push old browser-only names to the server once, then forget them
const migrateLegacy = async (serverList) => {
  const legacy = readLegacy();
  if (!legacy.length) return false;
  const known = new Set(serverList.map((t) => technicianKey(t.name)));
  const missing = legacy.filter((n) => technicianKey(n) && !known.has(technicianKey(n)));
  for (const name of missing) {
    try { await api.post('/tickets/technicians', { name }); } catch { /* duplicate or offline */ }
  }
  try { localStorage.removeItem(LEGACY_STORAGE_KEY); } catch { /* ignore */ }
  return missing.length > 0;
};

const errorText = (err, fallback) => err?.response?.data?.message || fallback;

// Technician list for dropdowns, stored on the server.
// `technicians` = names; `technicianList` = [{ _id, name }] for editing.
export const useTechnicians = () => {
  const [technicianList, setTechnicianList] = useState([]);

  const reload = useCallback(async () => {
    try {
      const res = await api.get('/tickets/technicians');
      if (Array.isArray(res.data)) setTechnicianList(res.data);
      return res.data;
    } catch (err) {
      console.error('Failed to load technicians', err);
      return null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const list = await reload();
      if (!cancelled && Array.isArray(list) && await migrateLegacy(list) && !cancelled) reload();
    })();
    return () => { cancelled = true; };
  }, [reload]);

  // Returns the existing spelling if this person is already listed, else adds them
  const addTechnician = async (rawName) => {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!name) return { name: '', existed: false };
    const existing = technicianList.find((t) => technicianKey(t.name) === technicianKey(name));
    if (existing) return { name: existing.name, existed: true };
    try {
      const res = await api.post('/tickets/technicians', { name });
      setTechnicianList((list) => [...list, res.data]);
      return { name: res.data.name, existed: false };
    } catch (err) {
      const dup = err?.response?.status === 409 && err.response.data?.technician;
      if (dup) return { name: dup.name, existed: true };
      return { name: '', existed: false, error: errorText(err, 'Could not add technician.') };
    }
  };

  const renameTechnician = async (id, rawName) => {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!name) return { error: 'Name cannot be empty.' };
    try {
      const res = await api.put(`/tickets/technicians/${id}`, { name });
      setTechnicianList((list) => list.map((t) => (t._id === id ? { ...t, name: res.data.name } : t)));
      return res.data;
    } catch (err) {
      return { error: errorText(err, 'Could not rename technician.') };
    }
  };

  const deleteTechnician = async (id) => {
    try {
      const res = await api.delete(`/tickets/technicians/${id}`);
      setTechnicianList((list) => list.filter((t) => t._id !== id));
      return res.data;
    } catch (err) {
      return { error: errorText(err, 'Could not delete technician.') };
    }
  };

  const technicians = useMemo(() => technicianList.map((t) => t.name), [technicianList]);

  return {
    technicians,
    technicianList,
    addTechnician,
    renameTechnician,
    deleteTechnician,
    reload,
  };
};
