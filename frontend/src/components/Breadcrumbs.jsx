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
    pitch: 'My Lineup',
    transfers: 'Transfer Planner',
    rivals: 'Mini-Leagues & Rivals',
    fixtures: 'Fixture Ticker',
    market: 'Price Trends',
    math: 'Points Forecaster',
    vault: 'Historical Vault'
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

  const currentTabLabel = tabLabels[activeTab] || 'Matchday Starting XI';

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
