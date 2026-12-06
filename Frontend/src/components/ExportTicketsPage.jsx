import React, { useMemo, useState } from 'react';
import {
  Download,
  CalendarRange,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import api from '../api';

const STATUS_OPTIONS = [
  'All Status',
  'Assigned',
  'In Progress',
  'Resolved',
  'Closed',
];

const ENTITY_OPTIONS = [
  'ALL',
  'FIT',
  'HDFC BANK',
  "PEOPLE'S BANK",
];

const normalizeStatuses = (statuses) => {
  const selected = Array.isArray(statuses) ? statuses : [];

  if (!selected.length) {
    return ['All Status'];
  }

  if (selected.includes('All Status')) {
    return ['All Status'];
  }

  return [...new Set(selected.filter(Boolean))];
};

const ExportTicketsPage = ({ onBackToDashboard }) => {
  const [timePeriod, setTimePeriod] = useState('allTime');

  const [startDate, setStartDate] = useState('');

  const [endDate, setEndDate] = useState('');

  const [selectedStatuses, setSelectedStatuses] = useState([
    'All Status',
  ]);

  const [backEntity, setBackEntity] = useState('ALL');

  const [technicianWise, setTechnicianWise] = useState(false);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState({
    type: '',
    text: '',
  });

  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const selectedStatusLabel = useMemo(() => {
    const normalized = normalizeStatuses(selectedStatuses);

    if (normalized.includes('All Status')) {
      return 'All Status';
    }

    return normalized.join(', ');
  }, [selectedStatuses]);

  const validateForm = () => {
    if (timePeriod === 'custom') {
      if (!startDate || !endDate) {
        throw new Error(
          'Please select both a start date and an end date.'
        );
      }

      if (new Date(startDate) > new Date(endDate)) {
        throw new Error(
          'Start Date cannot be after End Date.'
        );
      }
    }
  };

  const handleStatusToggle = (status) => {
    if (status === 'All Status') {
      setSelectedStatuses(['All Status']);
      return;
    }

    const current = normalizeStatuses(selectedStatuses);

    if (current.includes('All Status')) {
      setSelectedStatuses([status]);
      return;
    }

    const next = current.includes(status)
      ? current.filter((item) => item !== status)
      : [...current, status];

    setSelectedStatuses(
      next.length ? next : ['All Status']
    );
  };

  const handleExport = async () => {
    try {
      validateForm();

      setLoading(true);

      setMessage({
        type: '',
        text: '',
      });

      const normalizedStatuses =
        normalizeStatuses(selectedStatuses);

      const payload = {
        timePeriod,

        startDate:
          timePeriod === 'custom'
            ? startDate
            : '',

        endDate:
          timePeriod === 'custom'
            ? endDate
            : '',

        statuses: normalizedStatuses,

        backEntity,

        technicianWise,
      };

      const response = await api.post(
        '/tickets/export',
        payload,
        {
          responseType: 'blob',
        }
      );

      const contentType =
        response.headers['content-type'] || '';

      if (
        contentType.includes(
          'application/json'
        )
      ) {
        const text =
          await response.data.text();

        const parsed = JSON.parse(text);

        throw new Error(
          parsed.message ||
            'No tickets found for the selected filters.'
        );
      }

      const blob = response.data;

      const fileName =
        response.headers[
          'x-export-file-name'
        ] ||
        `Ticket_Export_${new Date()
          .toISOString()
          .slice(0, 10)}.xlsx`;

      const url =
        window.URL.createObjectURL(blob);

      const link =
        document.createElement('a');

      link.href = url;

      link.download = fileName;

      document.body.appendChild(link);

      link.click();

      document.body.removeChild(link);

      window.URL.revokeObjectURL(url);

      setMessage({
        type: 'success',
        text: `Excel export completed successfully. ${
          response.headers['x-export-count'] || 0
        } tickets downloaded.`,
      });
    } catch (error) {
      let serverMessage =
        'Unable to export ticket data.';

      if (
        error?.response?.data instanceof Blob
      ) {
        try {
          const text =
            await error.response.data.text();

          const parsed = JSON.parse(text);

          serverMessage =
            parsed.message ||
            serverMessage;
        } catch {
          serverMessage =
            error.message ||
            serverMessage;
        }
      } else {
        serverMessage =
          error?.response?.data?.message ||
          error.message ||
          serverMessage;
      }

      setMessage({
        type: 'error',
        text: serverMessage,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[linear-gradient(180deg,var(--band-from)_0px,var(--band-to)_180px,var(--page-bg)_180px)] px-4 py-6 text-slate-800 sm:px-6 lg:px-8 xl:px-10">

      {/* Main Container */}
      <div className="mx-auto w-full max-w-7xl">

        {/* Page Header */}
        <div
          className="
            mb-6
            flex
            flex-col
            gap-4
            md:flex-row
            md:items-center
            md:justify-between
          "
        >

          {/* Title */}
          <div>

            <p
              className="
                text-[11px]
                font-black
                uppercase
                tracking-[0.25em]
                text-blue-300

                dark:text-blue-400
              "
            >
              Export Center
            </p>

            <h1
              className="
                mt-2
                text-2xl
                font-black
                tracking-tight
                text-white
                sm:text-3xl

                dark:text-white
              "
            >
              Export Ticket Data
            </h1>

            <p
              className="
                mt-1
                text-sm
                text-blue-200/80

                dark:text-blue-200/80
              "
            >
              Configure filters and export ticket information to Excel.
            </p>

          </div>

          {/* Back Button */}
          <button
            type="button"
            onClick={onBackToDashboard}
            className="
              inline-flex
              w-fit
              items-center
              justify-center
              gap-2
              rounded-xl
              border
              border-slate-300
              bg-white
              px-4
              py-2.5
              text-sm
              font-semibold
              text-slate-700
              shadow-sm
              transition-all
              duration-200
              hover:border-blue-300
              hover:bg-slate-50
              hover:text-blue-600
              focus:outline-none
              focus:ring-2
              focus:ring-blue-500/20

              dark:border-slate-700
              dark:bg-slate-900/80
              dark:text-slate-300
              dark:shadow-lg
              dark:shadow-black/10
              dark:hover:border-blue-500/50
              dark:hover:bg-slate-800
              dark:hover:text-white
              dark:focus:ring-blue-500/30
            "
          >
            <CalendarRange size={16} />

            <span>
              Back to Dashboard
            </span>
          </button>

        </div>

        {/* Export Card */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-200/50">

          {/* Card Header */}
          <div className="border-b border-slate-200 bg-[#061a2f] px-5 py-5 sm:px-6">

            <div className="flex items-center gap-3">

              {/* Icon */}
              <div
                className="
                  flex
                  h-10
                  w-10
                  shrink-0
                  items-center
                  justify-center
                  rounded-xl
                  border
                  border-blue-200
                  bg-blue-50
                  text-blue-600

                  dark:border-blue-500/20
                  dark:bg-blue-500/10
                  dark:text-blue-400
                "
              >
                <FileSpreadsheet size={20} />
              </div>

              {/* Header Text */}
              <div>

                <h2
                  className="
                    text-sm
                    font-bold
                    text-white
                    sm:text-base

                    dark:text-white
                  "
                >
                  Ticket Export Filters
                </h2>

                <p
                  className="
                    mt-0.5
                    text-xs
                    text-slate-500
                  "
                >
                  Configure the data before downloading an .xlsx file.
                </p>

              </div>

            </div>

          </div>

          {/* Card Body */}
          <div className="p-5 sm:p-6 lg:p-7">

            {/* Notification */}
            {message.text && (
              <div
                className={`
                  mb-6
                  flex
                  items-start
                  gap-3
                  rounded-xl
                  border
                  px-4
                  py-3
                  text-sm
                  font-medium

                  ${
                    message.type === 'success'
                      ? `
                        border-emerald-200
                        bg-emerald-50
                        text-emerald-700

                        dark:border-emerald-500/20
                        dark:bg-emerald-500/10
                        dark:text-emerald-400
                      `
                      : `
                        border-rose-200
                        bg-rose-50
                        text-rose-700

                        dark:border-rose-500/20
                        dark:bg-rose-500/10
                        dark:text-rose-400
                      `
                  }
                `}
              >

                <div className="mt-0.5 shrink-0">

                  {message.type === 'success' ? (
                    <CheckCircle2 size={18} />
                  ) : (
                    <AlertCircle size={18} />
                  )}

                </div>

                <span>
                  {message.text}
                </span>

              </div>
            )}

            {/* Primary Filters */}
            <div
              className="
                grid
                grid-cols-1
                gap-5
                lg:grid-cols-2
              "
            >

              {/* Time Period */}
              <div className="space-y-2">

                <label
                  htmlFor="time-period"
                  className="
                    block
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-500
                  "
                >
                  Time Period
                </label>

                <select
                  id="time-period"
                  value={timePeriod}
                  onChange={(e) => setTimePeriod(e.target.value)}
                  className="h-12 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 shadow-sm outline-none transition hover:border-blue-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                >

                  <option
                    value="yesterday"
                    className="
                      bg-white
                      text-slate-800

                      dark:bg-[#0b1629]
                      dark:text-slate-200
                    "
                  >
                    Yesterday
                  </option>

                  <option
                    value="lastWeek"
                    className="
                      bg-white
                      text-slate-800

                      dark:bg-[#0b1629]
                      dark:text-slate-200
                    "
                  >
                    Last Week
                  </option>

                  <option
                    value="lastMonth"
                    className="
                      bg-white
                      text-slate-800

                      dark:bg-[#0b1629]
                      dark:text-slate-200
                    "
                  >
                    Last Month
                  </option>

                  <option
                    value="allTime"
                    className="
                      bg-white
                      text-slate-800

                      dark:bg-[#0b1629]
                      dark:text-slate-200
                    "
                  >
                    All Time
                  </option>

                  <option
                    value="custom"
                    className="
                      bg-white
                      text-slate-800

                      dark:bg-[#0b1629]
                      dark:text-slate-200
                    "
                  >
                    Custom Date Range
                  </option>

                </select>

              </div>

              {/* BACK Entity */}
              <div className="space-y-2">

                <label
                  htmlFor="back-entity"
                  className="
                    block
                    text-[10px]
                    font-black
                    uppercase
                    tracking-[0.2em]
                    text-slate-500
                  "
                >
                  Bank / Entity
                </label>

                <select
                  id="back-entity"
                  value={backEntity}
                  onChange={(e) => setBackEntity(e.target.value)}
                  className="h-12 w-full cursor-pointer rounded-xl border border-slate-300 bg-white px-4 text-base font-semibold text-slate-800 shadow-sm outline-none transition hover:border-blue-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                >

                  {ENTITY_OPTIONS.map(
                    (entity) => (
                      <option
                        key={entity}
                        value={entity}
                        className="
                          bg-white
                          text-slate-800

                          dark:bg-[#0b1629]
                          dark:text-slate-200
                        "
                      >
                        {entity}
                      </option>
                    )
                  )}

                </select>

              </div>

            </div>

            {/* Custom Date Range */}
            {timePeriod === 'custom' && (
              <div
                className="
                  mt-5
                  grid
                  grid-cols-1
                  gap-5
                  md:grid-cols-2
                "
              >

                {/* Start Date */}
                <div className="space-y-2">

                  <label
                    htmlFor="start-date"
                    className="
                      block
                      text-[10px]
                      font-black
                      uppercase
                      tracking-[0.2em]
                      text-slate-500
                    "
                  >
                    Start Date
                  </label>

                  <input
                    id="start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) =>
                      setStartDate(e.target.value)
                    }
                    className="
                      h-11
                      w-full
                      rounded-xl
                      border
                      border-slate-300
                      bg-white
                      px-4
                      text-sm
                      font-medium
                      text-slate-700
                      outline-none
                      transition-all
                      hover:border-slate-400
                      focus:border-blue-500
                      focus:ring-4
                      focus:ring-blue-500/10

                      dark:border-slate-700
                      dark:bg-[#0b1629]
                      dark:text-slate-200
                      dark:hover:border-slate-600
                    "
                  />

                </div>

                {/* End Date */}
                <div className="space-y-2">

                  <label
                    htmlFor="end-date"
                    className="
                      block
                      text-[10px]
                      font-black
                      uppercase
                      tracking-[0.2em]
                      text-slate-500
                    "
                  >
                    End Date
                  </label>

                  <input
                    id="end-date"
                    type="date"
                    value={endDate}
                    onChange={(e) =>
                      setEndDate(e.target.value)
                    }
                    min={
                      startDate || undefined
                    }
                    className="
                      h-11
                      w-full
                      rounded-xl
                      border
                      border-slate-300
                      bg-white
                      px-4
                      text-sm
                      font-medium
                      text-slate-700
                      outline-none
                      transition-all
                      hover:border-slate-400
                      focus:border-blue-500
                      focus:ring-4
                      focus:ring-blue-500/10

                      dark:border-slate-700
                      dark:bg-[#0b1629]
                      dark:text-slate-200
                      dark:hover:border-slate-600
                    "
                  />

                </div>

              </div>
            )}

            {/* Status */}
            <div className="mt-5 space-y-2">

              <label
                className="
                  block
                  text-[10px]
                  font-black
                  uppercase
                  tracking-[0.2em]
                  text-slate-500
                "
              >
                Status
              </label>

              <div className="relative">

                {/* Status Selector */}
                <button
                  type="button"
                  onClick={() => setStatusMenuOpen((prev) => !prev)}
                  className="flex h-12 w-full items-center justify-between rounded-xl border border-slate-300 bg-white px-4 text-left text-base font-semibold text-slate-800 shadow-sm outline-none transition hover:border-blue-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
                >

                  <span className="truncate pr-4">
                    {selectedStatusLabel}
                  </span>

                  <ChevronDown
                    size={18}
                    className={`
                      shrink-0
                      text-slate-400
                      transition-transform
                      duration-200

                      dark:text-slate-400

                      ${
                        statusMenuOpen
                          ? 'rotate-180'
                          : ''
                      }
                    `}
                  />

                </button>

                {/* Status Dropdown */}
                {statusMenuOpen && (
                  <div className="relative z-20 mt-2 overflow-hidden rounded-xl border border-slate-200 bg-white p-2 shadow-xl shadow-slate-200/60">

                    {STATUS_OPTIONS.map(
                      (status) => {

                        const isChecked =
                          selectedStatuses.includes(
                            status
                          );

                        return (
                          <label
                            key={status}
                            className="
                              flex
                              cursor-pointer
                              items-center
                              justify-between
                              rounded-lg
                              px-3
                              py-2.5
                              text-sm
                              font-medium
                              text-slate-700
                              transition-colors
                              hover:bg-slate-100
                              hover:text-slate-900

                              dark:text-slate-300
                              dark:hover:bg-slate-800
                              dark:hover:text-white
                            "
                          >

                            <span>
                              {status}
                            </span>

                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() =>
                                handleStatusToggle(
                                  status
                                )
                              }
                              className="
                                h-4
                                w-4
                                cursor-pointer
                                rounded
                                border-slate-300
                                bg-white
                                text-blue-600
                                focus:ring-2
                                focus:ring-blue-500/30

                                dark:border-slate-600
                                dark:bg-slate-800
                                dark:text-blue-500
                              "
                            />

                          </label>
                        );
                      }
                    )}

                  </div>
                )}

              </div>

            </div>

            {/* Technician-wise export */}
            <label className="mt-5 flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50">
              <input
                type="checkbox"
                checked={technicianWise}
                onChange={(e) => setTechnicianWise(e.target.checked)}
                className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-2 focus:ring-blue-500/30"
              />
              <span>Export technician-wise (one worksheet per technician)</span>
            </label>

            {/* Action Area */}
            <div className="mt-7 flex flex-col-reverse gap-3 border-t border-slate-200 pt-6 sm:flex-row sm:items-center sm:justify-end">

              {/* Cancel */}
              <button
                type="button"
                onClick={onBackToDashboard}
                disabled={loading}
                className="
                  inline-flex
                  h-11
                  items-center
                  justify-center
                  rounded-xl
                  border
                  border-slate-300
                  bg-white
                  px-5
                  text-sm
                  font-semibold
                  text-slate-700
                  transition-all
                  hover:border-slate-400
                  hover:bg-slate-50
                  hover:text-slate-900
                  disabled:cursor-not-allowed
                  disabled:opacity-50

                  dark:border-slate-700
                  dark:bg-slate-900
                  dark:text-slate-300
                  dark:hover:border-slate-600
                  dark:hover:bg-slate-800
                  dark:hover:text-white
                "
              >
                Cancel
              </button>

              {/* Export Button */}
              <button
                type="button"
                onClick={handleExport}
                disabled={loading}
                className="
                  inline-flex
                  h-11
                  min-w-[170px]
                  items-center
                  justify-center
                  gap-2
                  rounded-xl
                  border
                  border-blue-600
                  bg-blue-600
                  px-5
                  text-sm
                  font-bold
                  text-white
                  shadow-lg
                  shadow-blue-200/50
                  transition-all
                  duration-200
                  hover:border-blue-700
                  hover:bg-blue-700
                  hover:shadow-blue-300/50
                  focus:outline-none
                  focus:ring-2
                  focus:ring-blue-500/30
                  disabled:cursor-not-allowed
                  disabled:opacity-60

                  dark:border-blue-500/30
                  dark:bg-blue-600
                  dark:shadow-blue-900/20
                  dark:hover:border-blue-400
                  dark:hover:bg-blue-500
                  dark:hover:shadow-blue-500/20
                "
              >

                {loading ? (
                  <>
                    <Loader2
                      size={18}
                      className="animate-spin"
                    />

                    <span>
                      Exporting...
                    </span>
                  </>
                ) : (
                  <>
                    <Download size={18} />

                    <span>
                      Export to Excel
                    </span>
                  </>
                )}

              </button>

            </div>

          </div>

        </div>

      </div>

    </div>
  );
};

export default ExportTicketsPage;