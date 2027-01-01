import { useRef, useState } from 'react';
import { SoccerBall } from '@phosphor-icons/react';
import { Choice, ChoiceGroup } from './Controls';

const tabs = { pitch: 'Lineup', transfers: 'Planner', rivals: 'Rivals', fixtures: 'Fixtures', market: 'Prices', math: 'Forecasts', vault: 'History' };
const research = ['fixtures', 'market', 'math'];

export function MastheadBrand() {
  return <span className="masthead-brand"><SoccerBall weight="fill" size={22} /> FPL Dugout</span>;
}

export default function Header({ activeTab, setActiveTab, liveData, selectedGw, availableGameweeks, onSelectGw, onOpenSyncModal, latestGw }) {
  const [now] = useState(Date.now);
  const menuButton = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const manager = liveData.synced && liveData.manager_profile;
  const inResearch = research.includes(activeTab);
  const timestamp = liveData.timestamp ?? liveData.guardrail_audit?.timestamp;
  const updated = Date.parse(timestamp);
  const archive = liveData.gameweek < latestGw;
  const stale = Number.isFinite(updated) && now - updated > 172800000;
  const mobileLink = (id, label = tabs[id]) => (
    <button type="button" key={id} aria-current={activeTab === id ? 'page' : undefined}
      onClick={() => setActiveTab(id)}>{label}</button>
  );
  return (
    <header className="masthead">
      <div className="masthead-row">
        <MastheadBrand />
        <select aria-label="Select Gameweek" className="font-mono" value={selectedGw}
          onChange={e => onSelectGw(Number(e.target.value))}>
          {availableGameweeks.map(gw => <option key={gw} value={gw}>GW{gw}</option>)}
        </select>
        <ChoiceGroup role="tablist" label="Main navigation" value={activeTab} onChange={setActiveTab} className="desktop-links">
          {Object.entries(tabs).map(([id, label]) =>
            <Choice key={id} id={`tab-${id}`} value={id} panelId={`panel-${id}`} label={label} />)}
        </ChoiceGroup>
        <button type="button" className="team-settings" onClick={onOpenSyncModal}>
          {manager ? 'Team settings' : 'Sync team'}
        </button>
      </div>
      <nav className="mobile-links" aria-label="Main navigation">
        {mobileLink('pitch')}{mobileLink('transfers', 'Plan')}
        <button type="button" aria-current={inResearch ? 'location' : undefined}
          onClick={() => setActiveTab(inResearch ? activeTab : 'fixtures')}>Research</button>
        {mobileLink('rivals')}
        <button type="button" ref={menuButton} className="mobile-menu" popoverTarget="main-menu"
          aria-current={activeTab === 'vault' ? 'location' : undefined}
          aria-expanded={menuOpen} aria-controls="main-menu" aria-label="More, Main menu">More</button>
      </nav>
      <nav id="main-menu" popover="auto" aria-label="More destinations"
        onToggle={e => {
          const open = e.newState === 'open';
          setMenuOpen(open);
          if (open) e.currentTarget.querySelector('button').focus();
        }}
        onClickCapture={e => {
          if (!e.target.closest('button')) return;
          e.currentTarget.hidePopover();
          menuButton.current.focus();
        }}>
        {mobileLink('vault', 'Past seasons')}
        <button type="button" onClick={onOpenSyncModal}>Team settings</button>
      </nav>
      {activeTab !== 'vault' && <div className="squad-source">
        <span>{manager ? manager.manager_name : 'Demo squad'}
          {manager && liveData.source_gameweek != null && liveData.source_gameweek !== liveData.gameweek &&
            <strong> · Squad GW{liveData.source_gameweek}</strong>}
          {archive && <strong> · Archive {liveData.season}</strong>}
        </span>
        <span className="font-mono">{Number.isFinite(updated)
          ? <>{stale && <strong>Older snapshot · </strong>}{manager ? 'Synced' : 'Checked'} {new Date(updated).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })} IST</>
          : 'Update time unavailable'}</span>
      </div>}
      {inResearch && <nav className="research-links" aria-label="Research">{research.map(id => mobileLink(id))}</nav>}
    </header>
  );
}
