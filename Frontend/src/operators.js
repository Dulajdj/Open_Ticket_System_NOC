import { useState } from 'react';
import { technicianKey } from './technicians';

// Default FIT operators shown in the dropdown
export const DEFAULT_OPERATORS = [
  'Induwara', 'Navod', 'Viraj', 'Hansa', 'Dilina', 'Pasindu',
  'Bashitha', 'Prageeth', 'Shashith', 'Tharuka',
];

const STORAGE_KEY = 'fitOperators';

const readStored = () => {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(stored) ? stored.filter((n) => typeof n === 'string') : [];
  } catch {
    return [];
  }
};

const dedupe = (names) => {
  const seen = new Set();
  return names.filter((name) => {
    const key = technicianKey(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

// Operator list for dropdowns: defaults first, then names added in this browser
export const useOperators = () => {
  const [operators, setOperators] = useState(() => dedupe([...DEFAULT_OPERATORS, ...readStored()]));

  // Returns the existing spelling if this person is already listed, else adds them
  const addOperator = (rawName) => {
    const name = String(rawName || '').replace(/\s+/g, ' ').trim();
    if (!name) return { name: '', existed: false };
    const existing = operators.find((o) => technicianKey(o) === technicianKey(name));
    if (existing) return { name: existing, existed: true };
    setOperators([...operators, name]);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dedupe([...readStored(), name])));
    } catch { /* storage unavailable — list still updated for this session */ }
    return { name, existed: false };
  };

  return { operators, addOperator };
};
