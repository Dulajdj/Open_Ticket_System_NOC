import React, { useState, useEffect, useRef, useCallback } from 'react';
import api from '../api';

// ── Request timeout (ms) — prevents infinite spinner if server is down ────────
const REQUEST_TIMEOUT = 12000;

// ── Date formatter ────────────────────────────────────────────────────────────
const formatNoteDate = (iso) => {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day:    '2-digit',
      month:  'short',
      year:   'numeric',
      hour:   '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '—';
  }
};

// ── Extract a user-friendly message from an axios error ───────────────────────
const extractErrorMessage = (err) => {
  if (!err) return 'An unexpected error occurred.';

  // Request was cancelled by AbortController
  if (err.name === 'CanceledError' || err.name === 'AbortError' || err.code === 'ERR_CANCELED') {
    return null; // Intentional cancellation — show nothing
  }

  // Timeout
  if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
    return 'Request timed out. Please check your connection and try again.';
  }

  // Network down (no response at all)
  if (!err.response) {
    return 'Cannot reach the server. Make sure the backend is running.';
  }

  // Server returned an error body
  const serverMsg = err.response?.data?.message;
  if (serverMsg) return serverMsg;

  // HTTP status fallback
  const status = err.response?.status;
  if (status === 404) return 'Notes endpoint not found. Please restart the backend server.';
  if (status === 400) return 'Invalid request. Please check the ticket data.';
  if (status === 500) return 'Server error. Check the backend logs for details.';

  return err.message || 'An unexpected error occurred.';
};

// ─────────────────────────────────────────────────────────────────────────────
// NotesModal
// ─────────────────────────────────────────────────────────────────────────────
/**
 * Props
 *   ticket        – ticket object  { _id, ticketId, subject, data?, ... }
 *   ticketType    – 'regular' | 'rdb'
 *   onClose       – () => void
 *   onCountChange – (ticketKey: string, count: number) => void  (optional)
 */
const NotesModal = ({ ticket, ticketType = 'regular', onClose, onCountChange }) => {
  const [notes,    setNotes]    = useState([]);
  const [text,     setText]     = useState('');
  const [author,   setAuthor]   = useState('NOC Operator');

  // Separate loading states for fetch vs save vs individual delete
  const [loadState, setLoadState] = useState('idle'); // 'idle' | 'loading' | 'error' | 'done'
  const [loadError, setLoadError] = useState(null);

  const [saving,   setSaving]   = useState(false);
  const [saveError,setSaveError]= useState(null);

  const [deletingId, setDeletingId] = useState(null);

  const textareaRef  = useRef(null);
  const abortRef     = useRef(null); // AbortController for the fetch request

  // ── Stable key used to link notes to this ticket ─────────────────────────
  const ticketKey = ticket?.ticketId
    ? String(ticket.ticketId).trim()
    : String(ticket?._id || '').trim();

  // ── Subject label for header ──────────────────────────────────────────────
  const subjectLabel =
    ticketType === 'rdb'
      ? (ticket?.data?.Problem || ticket?.data?.['Customer / Branch'] || 'RDB Ticket')
      : (ticket?.subject || ticketKey || 'Ticket');

  // ── Load notes with abort + timeout ──────────────────────────────────────
  const loadNotes = useCallback(async () => {
    if (!ticketKey) {
      setLoadState('error');
      setLoadError('Ticket has no valid ID — cannot load notes.');
      return;
    }

    // Cancel any previous in-flight request
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoadState('loading');
    setLoadError(null);

    // Safety timeout: if axios hangs, abort after REQUEST_TIMEOUT ms
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, REQUEST_TIMEOUT);

    try {
      const res = await api.get(
        `/notes?ticketId=${encodeURIComponent(ticketKey)}`,
        { signal: controller.signal }
      );

      clearTimeout(timeoutId);

      const fetched = Array.isArray(res.data) ? res.data : [];
      setNotes(fetched);
      setLoadState('done');
      onCountChange?.(ticketKey, fetched.length);
    } catch (err) {
      clearTimeout(timeoutId);

      const msg = extractErrorMessage(err);
      if (msg === null) return; // cancelled intentionally — don't update state

      setLoadState('error');
      setLoadError(msg);
    }
  }, [ticketKey, onCountChange]);

  // ── Mount: load notes + focus textarea ───────────────────────────────────
  useEffect(() => {
    loadNotes();
    const t = setTimeout(() => textareaRef.current?.focus(), 150);

    return () => {
      clearTimeout(t);
      // Cancel in-flight load when modal unmounts
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadNotes]);

  // ── Close on Escape ───────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // ── Add note ──────────────────────────────────────────────────────────────
  const handleAdd = async () => {
    const trimmedText   = text.trim();
    const trimmedAuthor = author.trim() || 'NOC Operator';

    if (!trimmedText) return;
    if (saving) return; // prevent double-click

    setSaving(true);
    setSaveError(null);

    const timeoutId = setTimeout(() => {
      setSaving(false);
      setSaveError('Request timed out. Please try again.');
    }, REQUEST_TIMEOUT);

    try {
      const res = await api.post('/notes', {
        ticketId:   ticketKey,
        ticketRef:  String(ticket?._id || ticketKey),
        ticketType: ticketType || 'regular',
        text:       trimmedText,
        createdBy:  trimmedAuthor,
      });

      clearTimeout(timeoutId);

      // Prepend new note at the top of the list
      const newNote  = res.data;
      const updated  = [newNote, ...notes];

      setNotes(updated);
      setText('');
      setSaving(false);
      onCountChange?.(ticketKey, updated.length);

      // Re-focus textarea for quick consecutive notes
      setTimeout(() => textareaRef.current?.focus(), 50);
    } catch (err) {
      clearTimeout(timeoutId);
      setSaving(false);

      const msg = extractErrorMessage(err);
      if (msg) setSaveError(msg);
    }
  };

  // ── Delete note ───────────────────────────────────────────────────────────
  const handleDelete = async (noteId) => {
    if (!window.confirm('Delete this note?')) return;
    if (deletingId) return;

    setDeletingId(noteId);

    try {
      await api.delete(`/notes/${noteId}`);
      const updated = notes.filter((n) => n._id !== noteId);
      setNotes(updated);
      onCountChange?.(ticketKey, updated.length);
    } catch (err) {
      const msg = extractErrorMessage(err);
      if (msg) setSaveError(msg); // reuse save-error area for delete errors
    } finally {
      setDeletingId(null);
    }
  };

  // ── Ctrl+Enter shortcut ───────────────────────────────────────────────────
  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAdd();
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden">

        {/* ── Header ── */}
        <div className="flex items-start justify-between p-5 border-b bg-gradient-to-r from-indigo-600 to-violet-600 rounded-t-2xl flex-shrink-0">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-2xl">📝</span>
              <h3 className="text-lg font-bold text-white">Notes</h3>
              <span className="bg-white/20 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                {loadState === 'loading' ? '…' : notes.length}
              </span>
            </div>
            <p className="text-indigo-200 text-xs mt-1 truncate">
              {ticketKey} — {subjectLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            className="ml-4 text-white/70 hover:text-white text-2xl leading-none transition-colors flex-shrink-0"
            aria-label="Close modal"
          >
            ✕
          </button>
        </div>

        {/* ── Add Note Form ── */}
        <div className="p-5 border-b bg-slate-50 flex-shrink-0">
          {/* Author */}
          <input
            type="text"
            placeholder="Your name (optional)"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full px-3 py-2 mb-3 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
          />

          {/* Note text */}
          <textarea
            ref={textareaRef}
            rows={3}
            placeholder="Type your note here… (Ctrl+Enter to save)"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={saving}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-300 bg-white resize-none disabled:opacity-60 disabled:cursor-not-allowed"
          />

          {/* Save-error banner */}
          {saveError && (
            <div className="mt-2 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-lg">
              <span className="text-base flex-shrink-0">⚠️</span>
              <span>{saveError}</span>
              <button
                onClick={() => setSaveError(null)}
                className="ml-auto text-red-400 hover:text-red-600 font-bold flex-shrink-0"
              >
                ✕
              </button>
            </div>
          )}

          {/* Actions row */}
          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-slate-400">
              {text.trim().length > 0 ? `${text.trim().length} chars` : 'Ctrl+Enter to save'}
            </span>
            <button
              onClick={handleAdd}
              disabled={saving || !text.trim()}
              className="bg-indigo-600 hover:bg-indigo-700 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2 rounded-lg text-sm font-semibold transition-all flex items-center gap-2 select-none"
            >
              {saving ? (
                <>
                  <span className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                  Saving…
                </>
              ) : (
                <>➕ Add Note</>
              )}
            </button>
          </div>
        </div>

        {/* ── Notes List ── */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3 min-h-[120px]">

          {/* Loading state */}
          {loadState === 'loading' && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="w-9 h-9 border-4 border-indigo-100 border-t-indigo-500 rounded-full animate-spin" />
              <p className="text-slate-400 text-xs font-bold uppercase tracking-widest">
                Loading notes…
              </p>
            </div>
          )}

          {/* Error state */}
          {loadState === 'error' && (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-center">
              <span className="text-4xl">⚠️</span>
              <p className="text-red-600 font-semibold text-sm">{loadError}</p>
              <button
                onClick={loadNotes}
                className="mt-1 px-4 py-2 bg-indigo-600 text-white text-sm rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
              >
                🔄 Retry
              </button>
            </div>
          )}

          {/* Empty state */}
          {loadState === 'done' && notes.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-slate-400">
              <span className="text-5xl mb-3">🗒️</span>
              <p className="font-semibold text-sm">No notes yet</p>
              <p className="text-xs mt-1">Add the first note for this ticket above.</p>
            </div>
          )}

          {/* Notes list */}
          {loadState === 'done' && notes.length > 0 && notes.map((note) => (
            <div
              key={note._id}
              className="bg-white border border-slate-100 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow group"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="flex-1 text-slate-800 text-sm leading-relaxed whitespace-pre-wrap break-words min-w-0">
                  {note.text}
                </p>
                <button
                  onClick={() => handleDelete(note._id)}
                  disabled={deletingId === note._id}
                  className="opacity-0 group-hover:opacity-100 text-red-400 hover:text-red-600 transition-all text-lg flex-shrink-0 disabled:opacity-40"
                  title="Delete note"
                >
                  {deletingId === note._id ? (
                    <span className="w-4 h-4 border-2 border-red-300 border-t-red-500 rounded-full animate-spin inline-block" />
                  ) : '🗑️'}
                </button>
              </div>

              <div className="flex items-center gap-2 mt-2.5 pt-2.5 border-t border-slate-50 flex-wrap">
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                  👤 {note.createdBy || 'NOC Operator'}
                </span>
                <span className="text-xs text-slate-400">
                  🕐 {formatNoteDate(note.createdAt)}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* ── Footer ── */}
        <div className="px-5 py-3 border-t bg-slate-50 rounded-b-2xl flex justify-between items-center flex-shrink-0">
          <span className="text-xs text-slate-400">
            {loadState === 'done'
              ? `${notes.length} note${notes.length !== 1 ? 's' : ''} for this ticket`
              : loadState === 'error'
                ? 'Could not load notes'
                : 'Loading…'}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-medium transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default NotesModal;