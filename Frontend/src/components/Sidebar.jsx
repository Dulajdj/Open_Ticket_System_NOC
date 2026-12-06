import React from 'react';
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Library,
  ChevronRight,
  ShieldCheck,
  CircleDot,
  Download,
  Users,
  Sun,
  Moon,
} from 'lucide-react';

import logo from '../assets/logo.png';
import { useTheme } from '../theme';

const Sidebar = ({
  setActiveCategory,
  activeCategory,
}) => {
  const [theme, setTheme] = useTheme();

  const menuItems = [
    {
      id: 'daily',
      label: 'FIT',
      icon: <LayoutDashboard size={20} />,
      color: 'text-blue-500',
    },
    {
      id: 'peoples',
      label: "People's Bank",
      icon: <Building2 size={20} />,
      color: 'text-emerald-500',
    },
    {
      id: 'hdfc',
      label: 'HDFC Bank',
      icon: <CreditCard size={20} />,
      color: 'text-orange-500',
    },
    {
      id: 'rdb',
      label: 'RDB Bank',
      icon: <Library size={20} />,
      color: 'text-purple-500',
    },
    {
      id: 'technicians',
      label: 'Technician Analytics',
      icon: <Users size={20} />,
      color: 'text-cyan-400',
    },
    {
      id: 'export',
      label: 'Export Tickets',
      icon: <Download size={20} />,
      color: 'text-indigo-400',
    },
  ];

  return (
    <aside
      className="
        h-full
        w-full
        bg-slate-900
        text-slate-300
        flex
        flex-col
        border-r
        border-slate-800
        shadow-2xl
      "
    >

      {/* Branding Section */}
      <div className="p-8">

        <div className="flex flex-col items-center group cursor-pointer">

          <div className="keep-light relative mb-5 rounded-2xl bg-white px-6 py-3 shadow-lg shadow-black/30 ring-1 ring-white/10">

            <img
              src={logo}
              alt="Fentons IT Logo"
              className="
                h-24
                w-auto
                object-contain
                transition-transform
                duration-500
                group-hover:scale-110
              "
            />

          </div>

          <h1
            className="
              text-sm
              font-black
              text-white
              tracking-[0.3em]
              uppercase
              opacity-80
              group-hover:opacity-100
              transition-opacity
              text-center
              whitespace-nowrap
            "
          >
            NOC Ticket System
          </h1>

        </div>

      </div>

      {/* Navigation */}
      <nav className="flex-1 px-4">

        <div className="mb-6 flex items-center px-4">

          <div className="h-px flex-1 bg-slate-800" />

          <span
            className="
              px-3
              text-[10px]
              font-bold
              text-slate-500
              uppercase
              tracking-widest
              whitespace-nowrap
            "
          >
            Main Console
          </span>

          <div className="h-px flex-1 bg-slate-800" />

        </div>

        <ul className="space-y-2">

          {menuItems.map((item) => {

            const isActive =
              activeCategory === item.id;

            return (
              <li
                key={item.id}
                className="w-full"
              >

                <button
                  type="button"
                  onClick={() =>
                    setActiveCategory(item.id)
                  }
                  className={`
                    relative
                    flex
                    w-full
                    min-h-[46px]
                    items-center
                    justify-between
                    overflow-hidden
                    rounded-xl
                    px-4
                    py-3
                    transition-all
                    duration-300
                    group

                    ${
                      isActive
                        ? `
                          border
                          border-blue-500/20
                          bg-blue-600/10
                          text-blue-400
                          shadow-[inset_0_0_20px_rgba(37,99,235,0.1)]
                        `
                        : `
                          border
                          border-transparent
                          text-slate-300
                          hover:bg-slate-800/50
                          hover:text-white
                        `
                    }
                  `}
                >

                  {/* Left Content */}
                  <div className="relative z-10 flex min-w-0 items-center gap-3.5">

                    <span
                      className={`
                        flex
                        h-5
                        w-5
                        shrink-0
                        items-center
                        justify-center
                        transition-colors
                        duration-300

                        ${
                          isActive
                            ? 'text-blue-400'
                            : 'text-slate-500 group-hover:text-slate-300'
                        }
                      `}
                    >
                      {item.icon}
                    </span>

                    <span
                      className="
                        truncate
                        text-left
                        text-[13px]
                        font-bold
                        tracking-wide
                      "
                    >
                      {item.label}
                    </span>

                  </div>

                  {/* Right Arrow */}
                  <span className="relative z-10 shrink-0">

                    {isActive ? (
                      <ChevronRight
                        size={16}
                        className="
                          text-blue-400
                          animate-pulse
                        "
                      />
                    ) : (
                      <ChevronRight
                        size={16}
                        className="
                          -translate-x-2
                          text-slate-700
                          opacity-0
                          transition-all
                          duration-200
                          group-hover:translate-x-0
                          group-hover:opacity-100
                        "
                      />
                    )}

                  </span>

                  {/* Active Indicator */}
                  {isActive && (
                    <div
                      className="
                        absolute
                        left-0
                        top-0
                        bottom-0
                        w-1
                        bg-blue-500
                        shadow-[0_0_15px_rgba(59,130,246,0.8)]
                      "
                    />
                  )}

                </button>

              </li>
            );
          })}

        </ul>

      </nav>

      {/* Light / Night mode */}
      <div className="px-6">
        <p className="mb-2 px-1 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">Appearance</p>
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-slate-700/50 bg-slate-800/40 p-1">
          {[
            { id: 'light', label: 'Light', Icon: Sun },
            { id: 'dark', label: 'Night', Icon: Moon },
          ].map((opt) => {
            const OptIcon = opt.Icon;
            const active = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                aria-pressed={active}
                className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-bold transition-all ${
                  active
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-900/40'
                    : 'text-slate-400 hover:bg-slate-700/60 hover:text-white'
                }`}
              >
                <OptIcon size={14} />
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Footer / System Info */}
      <div className="p-6">

        <div
          className="
            rounded-2xl
            border
            border-slate-700/50
            bg-slate-800/40
            p-4
          "
        >

          <div className="mb-3 flex items-center gap-3">

            <div
              className="
                rounded-lg
                bg-blue-500/10
                p-2
              "
            >
              <ShieldCheck
                size={18}
                className="text-blue-400"
              />
            </div>

            <div>

              <p
                className="
                  text-[10px]
                  font-bold
                  leading-none
                  tracking-tighter
                  text-slate-400
                  uppercase
                "
              >
                FIT-NOC
              </p>

              <p
                className="
                  text-[11px]
                  font-bold
                  text-emerald-500
                "
              >
                Ticketing System
              </p>

            </div>

          </div>

          <div
            className="
              border-t
              border-slate-700/50
              pt-3
            "
          >

            <div
              className="
                flex
                items-center
                justify-between
                text-[9px]
                font-black
                uppercase
                tracking-widest
                text-slate-500
              "
            >

              <span className="flex items-center gap-1">

                <CircleDot
                  size={8}
                  className="text-blue-500"
                />

                2026

              </span>

            </div>

          </div>

        </div>

      </div>

    </aside>
  );
};

export default Sidebar;