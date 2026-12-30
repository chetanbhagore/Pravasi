import React from 'react';
import { FileText, Mic, MicOff, Navigation, Route, SlidersHorizontal } from 'lucide-react';

export default function BottomNav({
  activeTab,
  onChange,
  hasRoute,
  hasCard,
  listening,
  onMicClick,
}) {
  const renderTab = (id, label, Icon) => {
    const isActive = activeTab === id;
    const showDot = (id === 'route' && hasRoute && !isActive) || (id === 'card' && hasCard && !isActive);
    return (
      <button
        key={id}
        type="button"
        className={`bottom-nav-btn ${isActive ? 'active' : ''}`}
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onChange(id)}
      >
        <span className="bottom-nav-icon-wrap">
          <Icon size={20} strokeWidth={isActive ? 2.4 : 1.8} />
          {showDot && <span className="nav-dot" aria-hidden="true" />}
        </span>
        <span className="bottom-nav-label">{label}</span>
      </button>
    );
  };

  return (
    <nav className="bottom-nav bottom-nav-5 no-print" aria-label="Primary navigation">
      {renderTab('plan', 'Plan', Navigation)}
      {renderTab('route', 'Route', Route)}

      <div className="nav-center-slot">
        <button
          type="button"
          className={`nav-fab-mic ${listening ? 'listening' : ''}`}
          aria-pressed={listening}
          aria-label={listening ? 'Stop listening' : 'Talk about your journey'}
          onClick={onMicClick}
        >
          {listening ? <MicOff size={24} /> : <Mic size={24} />}
        </button>
        <span className="nav-fab-label">{listening ? 'Stop' : 'बोलें'}</span>
      </div>

      {renderTab('card', 'Card', FileText)}
      {renderTab('more', 'More', SlidersHorizontal)}
    </nav>
  );
}
