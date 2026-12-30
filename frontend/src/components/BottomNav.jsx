import React from 'react';
import { FileText, Navigation, Route, SlidersHorizontal } from 'lucide-react';

const TABS = [
  { id: 'plan', label: 'Plan', Icon: Navigation },
  { id: 'route', label: 'Route', Icon: Route },
  { id: 'card', label: 'Card', Icon: FileText },
  { id: 'more', label: 'More', Icon: SlidersHorizontal },
];

export default function BottomNav({ activeTab, onChange, hasRoute, hasCard }) {
  return (
    <nav className="bottom-nav no-print" aria-label="Primary navigation">
      {TABS.map(({ id, label, Icon }) => {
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
              <Icon size={21} strokeWidth={isActive ? 2.4 : 1.8} />
              {showDot && <span className="nav-dot" aria-hidden="true" />}
            </span>
            <span className="bottom-nav-label">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
