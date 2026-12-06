import { useEffect, useState } from 'react';
import api from './api';

// Same comparison rule as Backend/utils/technicians.js: case, punctuation,
// extra spaces and a leading Mr/Ms are ignored when checking for duplicates.
export const technicianKey = (value) => String(value || '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim()
  .replace(/^(mr|ms|mrs|miss)\s+/, '');

const STORAGE_KEY = 'assignedTechnicians';

const readStored = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((n) => typeof n === 'string') : [];
  } catch {
    return [];
  }
};

// Keeps the first spelling of each person, drops later duplicates
export const dedupeTechnicians = (names) => {
  const seen = new Set();
  return names.filter((name) => {
    const key = technicianKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Technician list for dropdowns: server list (canonical names) first, then any
// names added locally that the server doesn't know yet.
export const useTechnicians = () => {
  const [technicians, setTechnicians] = useState(() => dedupeTechnicians(readStored()));

  useEffect(() => {
    let cancelled = false;
    api.get('/tickets/technicians')
      .then((res) => {
        if (cancelled || !Array.isArray(res.data)) return;
        setTechnicians(dedupeTechnicians([...res.data, ...readStored()]));
      })
      .catch((err) => console.error('Failed to load technicians', err));
    return () => { cancelled = true; };
  }, []);

  // Returns the existing spelling if this person is already listed, else adds them
  const addTechnician = (rawName) => {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!name) return { name: '', existed: false };
    const existing = technicians.find((t) => technicianKey(t) === technicianKey(name));
    if (existing) return { name: existing, existed: true };
    const updated = [...technicians, name];
    setTechnicians(updated);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dedupeTechnicians([...readStored(), name])));
    } catch { /* storage unavailable — list still updated for this session */ }
    return { name, existed: false };
  };

  return { technicians, addTechnician };
};
