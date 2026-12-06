import React, { useState } from 'react';
import Dashboard from './components/Dashboard';
import Sidebar from './components/Sidebar';
import ExportTicketsPage from './components/ExportTicketsPage';
import TechnicianAnalyticsPage from './components/TechnicianAnalyticsPage';

// Sidebar items that open their own page instead of the dashboard
const PAGE_VIEWS = ['export', 'technicians'];

function App() {
  const [activeCategory, setActiveCategory] = useState('daily');
  const [currentView, setCurrentView] = useState('dashboard');

  const handleSidebarSelect = (categoryId) => {
    setActiveCategory(categoryId);
    setCurrentView(PAGE_VIEWS.includes(categoryId) ? categoryId : 'dashboard');
  };

  const handleBackToDashboard = () => {
    setCurrentView('dashboard');
    setActiveCategory('daily');
  };

  return (
    <div className="w-full h-screen flex bg-[var(--page-bg)]">
      <div className="w-80 hidden lg:block border-r border-gray-200 lg:sticky lg:top-0 lg:h-screen">
        <Sidebar activeCategory={activeCategory} setActiveCategory={handleSidebarSelect} />
      </div>

      <div className="flex-1 overflow-auto">
        {currentView === 'export' ? (
          <ExportTicketsPage onBackToDashboard={handleBackToDashboard} />
        ) : currentView === 'technicians' ? (
          <TechnicianAnalyticsPage onBackToDashboard={handleBackToDashboard} />
        ) : (
          <Dashboard activeCategory={activeCategory} setActiveCategory={handleSidebarSelect} />
        )}
      </div>
    </div>
  );
}

export default App;