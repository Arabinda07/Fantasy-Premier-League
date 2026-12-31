import React from 'react';
import { CaretRight, House } from '@phosphor-icons/react';

export default function Breadcrumbs({
  activeTab,
  activeChip = 'none',
  inspectedPlayer = null,
  activeFixture = null,
  onNavigateTab,
  onClearChip,
  onClearPlayer,
  onClearFixture,
  subItem,
  onClearSubItem
}) {
  const tabLabels = {
    pitch: 'Lineup',
    transfers: 'Planner',
    rivals: 'Rivals',
    fixtures: 'Fixtures',
    market: 'Prices',
    math: 'Forecasts',
    vault: 'History'
  };

  const resolvedSubItem = subItem || (
    inspectedPlayer
      ? inspectedPlayer.web_name || inspectedPlayer.name
      : activeFixture
        ? `${activeFixture.home_team || 'Home'} vs ${activeFixture.away_team || 'Away'}`
        : activeChip && activeChip !== 'none'
          ? `Chip: ${activeChip.toUpperCase()}`
          : null
  );

  const handleClear = () => {
    if (onClearSubItem) onClearSubItem();
    if (inspectedPlayer && onClearPlayer) onClearPlayer();
    else if (activeFixture && onClearFixture) onClearFixture();
    else if (activeChip && activeChip !== 'none' && onClearChip) onClearChip();
  };

  if (!resolvedSubItem) {
    return null;
  }

  const currentTabLabel = tabLabels[activeTab] || 'Lineup';

  return (
    <div className="breadcrumbs-bar">
      <nav className="breadcrumbs-container" aria-label="Breadcrumbs">
        <button type="button" className="breadcrumb-item breadcrumb-link"
          onClick={() => { onNavigateTab('pitch'); handleClear(); }}>
          <House size={14} weight="bold" /> Home
        </button>
        <CaretRight size={12} className="breadcrumb-separator" />
        <button type="button" className="breadcrumb-item breadcrumb-link" onClick={handleClear}>
          {currentTabLabel}
        </button>
        <CaretRight size={12} className="breadcrumb-separator" />
        <span aria-current="page" className="breadcrumb-item active">{resolvedSubItem}</span>
      </nav>
    </div>
  );
}
