import React, { useState, useEffect, lazy, Suspense } from 'react';
import Header from './components/Header';
import Breadcrumbs from './components/Breadcrumbs';
import TacticalPitch from './components/TacticalPitch';
import LiveTeamSyncModal from './components/LiveTeamSyncModal';
import OnboardingModal from './components/OnboardingModal';
import FixtureProbabilityDrawer from './components/FixtureProbabilityDrawer';
import ErrorBoundary from './components/ErrorBoundary';
import Footer from './components/Footer';

import { getMatchdayData, loadJson } from './utils/loadLatestMatchday';
import useDataLoader from './utils/useDataLoader';
import { optimize } from './utils/optimizer';
import { VALIDATION_MESSAGES } from './constants/copyTokens';

const MultiGwPlanner = lazy(() => import('./components/MultiGwPlanner'));
const RivalThreatMatrix = lazy(() => import('./components/RivalThreatMatrix'));
const FixtureHeatmap = lazy(() => import('./components/FixtureHeatmap'));
const MarketVelocityTicker = lazy(() => import('./components/MarketVelocityTicker'));
const ComponentStudio = lazy(() => import('./components/ComponentStudio'));
const HistoricalVault = lazy(() => import('./components/HistoricalVault'));
const PlayerDNAInspector = lazy(() => import('./components/PlayerDNAInspector'));

const emptyPlayers = [];

function LoadError({ retry }) {
  return (
    <div className="error-boundary-container" role="alert">
      <p>Unable to load data.</p>
      <button type="button" className="btn btn-secondary error-retry-btn" onClick={retry}>Retry</button>
    </div>
  );
}

// Helper to map tab IDs to hash routes
const TAB_TO_HASH = {
  pitch: 'lineup',
  transfers: 'planner',
  rivals: 'rivals',
  fixtures: 'fixtures',
  market: 'market',
  math: 'studio',
  vault: 'vault'
};

const HASH_TO_TAB = {
  lineup: 'pitch',
  pitch: 'pitch',
  planner: 'transfers',
  strategy: 'transfers',
  transfers: 'transfers',
  rivals: 'rivals',
  fixtures: 'fixtures',
  market: 'market',
  studio: 'math',
  methodology: 'math',
  math: 'math',
  vault: 'vault',
  history: 'vault',
  archive: 'vault',
  timemachine: 'vault'
};

function AppContent({ initialMatchday }) {
  const { availableGameweeks } = initialMatchday;
  const [notices, setNotices] = useState([]);
  const toast = React.useCallback(notice => {
    setNotices(items => [...items.slice(-2), notice]);
    setTimeout(() => setNotices(items => items.filter(item => item !== notice)), 4000);
  }, []);
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const hashStr = window.location.hash.replace(/^#\/?/, '').split('?')[0];
      if (hashStr && HASH_TO_TAB[hashStr]) {
        return HASH_TO_TAB[hashStr];
      }
      const savedEntryId = localStorage.getItem('fpl_synced_entry_id');
      if (savedEntryId) {
        return 'pitch';
      }
    } catch (e) {
      console.warn('Initial tab determination error:', e);
    }
    return 'vault';
  });
  const [inspectedPlayer, setInspectedPlayer] = useState(null);
  const [activeChip, setActiveChip] = useState('none');

  const { data, isLoading, error, retry } = useDataLoader(activeTab);
  const allPlayersData = data?.players_full ?? emptyPlayers;
  const request = React.useRef({ id: 0 });
  const [pendingGw, setPendingGw] = useState(null);
  const [failedGw, setFailedGw] = useState(null);
  useEffect(() => () => request.current.controller?.abort(), []);

  // Modals & Drawers
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    try {
      return !localStorage.getItem('fpl_has_onboarded') && !localStorage.getItem('fpl_synced_entry_id');
    } catch {
      return false;
    }
  });
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [isFixtureDrawerOpen, setIsFixtureDrawerOpen] = useState(false);
  const [activeDrawerFixture, setActiveDrawerFixture] = useState(null);

  // Dynamic Live Matchday State (defaults automatically to latest available GW)
  const [selectedGw, setSelectedGw] = useState(initialMatchday.gameweek || 1);
  const [liveData, setLiveData] = useState(initialMatchday.data || {});
  const [starters, setStarters] = useState(initialMatchday.data?.starters || []);
  const [bench, setBench] = useState(initialMatchday.data?.bench || []);
  const [selectedSwapPlayer, setSelectedSwapPlayer] = useState(null);
  const [swapNotice, setSwapNotice] = useState(null);
  const [activeStrategy, setActiveStrategy] = useState(initialMatchday.data?.strategy || 'pure_xp');
  const [isSimulating, setIsSimulating] = useState(false);
  const [isLineupLocked, setIsLineupLocked] = useState(() => {
    try {
      const gw = initialMatchday.gameweek || 6;
      return typeof window !== 'undefined' && localStorage.getItem(`fpl_lineup_locked_gw_${gw}`) === 'true';
    } catch {
      return false;
    }
  });
  const [freeTransfers, setFreeTransfers] = useState(() => {
    try {
      const gw = initialMatchday.gameweek || 6;
      const locked = typeof window !== 'undefined' && localStorage.getItem(`fpl_lineup_locked_gw_${gw}`) === 'true';
      if (locked) return 0;
      const savedFt = typeof window !== 'undefined' && localStorage.getItem(`fpl_free_transfers_gw_${gw}`);
      if (savedFt !== null) return Number(savedFt);
      return initialMatchday.data?.manager_profile?.free_transfers ?? 1;
    } catch {
      return 1;
    }
  });

  const handleConfirmLockLineup = () => {
    setIsLineupLocked(true);
    setFreeTransfers(0);
    try {
      localStorage.setItem(`fpl_lineup_locked_gw_${selectedGw}`, 'true');
      localStorage.setItem(`fpl_free_transfers_gw_${selectedGw}`, '0');
    } catch (e) {
      console.warn('Storage error:', e);
    }
    toast({ body: `Lineup locked for GW${selectedGw}` });
  };

  const handleResetToSuggested = () => {
    const data = liveData;
    if (data) {
      setStarters(data.starters || []);
      setBench(data.bench || []);
      setSelectedSwapPlayer(null);
    }
    setIsSimulating(false);
  };

  // A newer selection cancels both the manager fetch and any running solve.
  const selectMatchday = async (gw, synced = null) => {
    request.current.controller?.abort();
    const controller = new AbortController();
    const id = request.current.id + 1;
    request.current = { id, controller };
    const { signal } = controller;
    setPendingGw(gw);
    setFailedGw(null);
    try {
      const entry = localStorage.getItem('fpl_synced_entry_id');
      let sync = synced;
      if (!sync && entry && entry !== '9500404') {
        const params = new URLSearchParams({ entry_id: entry, gw });
        const league = localStorage.getItem('fpl_synced_league_id');
        if (league) params.set('league_id', league);
        const response = await fetch(`/api/sync?${params}`, { signal });
        if (!response.ok) throw new Error('Unable to load your squad.');
        sync = await response.json();
        if (!sync.success) throw new Error('Unable to load your squad.');
      }
      const snapshot = availableGameweeks.includes(gw) ? await getMatchdayData(gw) : null;
      if (signal.aborted) return false;
      const payload = sync ? await optimize({
        id, sync, strategy: activeStrategy, fixtures: snapshot?.dixon_coles_fixtures || [],
      }, signal) : snapshot;
      if (id !== request.current.id) return false;
      const locked = localStorage.getItem(`fpl_lineup_locked_gw_${gw}`) === 'true';
      const savedFt = localStorage.getItem(`fpl_free_transfers_gw_${gw}`);
      setIsLineupLocked(locked);
      setFreeTransfers(locked ? 0 : Number(savedFt ?? payload.manager_profile?.free_transfers ?? 1));
      setSelectedGw(gw);
      setLiveData(payload);
      setStarters(payload.starters || []);
      setBench(payload.bench || []);
      setSelectedSwapPlayer(null);
      setActiveStrategy(payload.strategy || 'pure_xp');
      if (sync) {
        setActiveTab('pitch');
        window.location.hash = 'lineup';
        const name = payload.manager_profile?.manager_name;
        toast({ body: `Squad synced${name ? ` for ${name}` : ''}` });
      }
      return true;
    } catch (err) {
      if (signal.aborted) return false;
      if (synced) throw err;
      setFailedGw(gw);
      return false;
    } finally {
      if (id === request.current.id) setPendingGw(null);
    }
  };

  const handleLiveSyncSuccess = sync => selectMatchday(sync.gameweek || selectedGw, sync);
  const handleExploreDemo = () => setIsOnboardingOpen(false);

  // Parse URL Hash on initial load and handle back/forward navigation
  useEffect(() => {
    const parseHash = () => {
      const hashStr = window.location.hash.replace(/^#\/?/, '');
      if (!hashStr) return;

      const [routePart, queryPart] = hashStr.split('?');
      const targetTab = HASH_TO_TAB[routePart];
      if (targetTab) {
        setActiveTab(prev => {
          if (prev !== targetTab) {
            window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
          }
          return targetTab;
        });
      }

      if (queryPart) {
        const params = new URLSearchParams(queryPart);
        const chip = params.get('chip');
        if (chip) setActiveChip(chip);

        const playerName = params.get('player');
        if (playerName) {
          loadJson('players_full').then(players => {
            if (window.location.hash.slice(1).replace(/^\//, '') !== hashStr) return;
            const matched = players.find(p => p.web_name?.toLowerCase() === playerName.toLowerCase());
            if (matched) setInspectedPlayer(matched);
          }).catch(() => toast({ body: 'Unable to load player data.', type: 'warning' }));
        }
      }
    };

    parseHash();
    window.addEventListener('hashchange', parseHash);
    return () => window.removeEventListener('hashchange', parseHash);
  }, [toast]);

  // Sync state changes to URL Hash
  const handleTabChange = (newTab) => {
    setFailedGw(null);
    setActiveTab(newTab);
    const hashRoute = TAB_TO_HASH[newTab] || 'lineup';
    const chipQuery = activeChip !== 'none' ? `?chip=${activeChip}` : '';
    window.location.hash = `${hashRoute}${chipQuery}`;
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };

  const handleChipChange = (newChip) => {
    setActiveChip(newChip);
    const hashRoute = TAB_TO_HASH[activeTab] || 'lineup';
    const chipQuery = newChip !== 'none' ? `?chip=${newChip}` : '';
    window.location.hash = `${hashRoute}${chipQuery}`;
  };

  const handleInspectPlayer = (player) => {
    if (!player) return;
    setInspectedPlayer(player);
    const hashRoute = TAB_TO_HASH[activeTab] || 'lineup';
    const chipQuery = activeChip !== 'none' ? `chip=${activeChip}` : '';
    const playerQuery = `player=${encodeURIComponent(player.web_name || '')}`;
    const fullQuery = [chipQuery, playerQuery].filter(Boolean).join('&');
    window.location.hash = `${hashRoute}${fullQuery ? `?${fullQuery}` : ''}`;
  };

  const handleCloseInspect = () => {
    setInspectedPlayer(null);
    const hashRoute = TAB_TO_HASH[activeTab] || 'lineup';
    const chipQuery = activeChip !== 'none' ? `?chip=${activeChip}` : '';
    window.location.hash = `${hashRoute}${chipQuery}`;
  };

  const handleOpenFixtureDrawer = (fixture) => {
    setActiveDrawerFixture(fixture);
    setIsFixtureDrawerOpen(true);
  };

  const handleCloseFixtureDrawer = () => {
    setIsFixtureDrawerOpen(false);
    setActiveDrawerFixture(null);
  };

  // Strategy Mode change handler
  const handleStrategyChange = (newStrategy) => {
    setActiveStrategy(newStrategy);
    if (liveData?.strategies && liveData.strategies[newStrategy]) {
      const s = liveData.strategies[newStrategy];
      setStarters(s.starters || []);
      setBench(s.bench || []);
      setSelectedSwapPlayer(null);
    }
  };

  // Formation Legality Validator
  const validateFormation = (currentStarters) => {
    const counts = { GK: 0, DEF: 0, MID: 0, FWD: 0 };
    currentStarters.forEach(p => {
      if (p && p.position) counts[p.position] = (counts[p.position] || 0) + 1;
    });
    return counts.GK === 1 && counts.DEF >= 3 && counts.DEF <= 5 && counts.MID >= 2 && counts.MID <= 5 && counts.FWD >= 1 && counts.FWD <= 3;
  };

  // Pitch Starter <-> Bench Swap Handler
  const handleSwapPlayers = (p1, p2) => {
    setSwapNotice(null);
    const isP1Starter = starters.some(s => (s.player_code || s.code) === (p1.player_code || p1.code));
    const isP2Starter = starters.some(s => (s.player_code || s.code) === (p2.player_code || p2.code));

    if (isP1Starter && !isP2Starter) {
      const p1WasCapt = Boolean(p1.is_captain);
      const p1WasVc = Boolean(p1.is_vice_captain);
      const outgoingBench = { ...p1, is_starter: false, is_captain: false, is_vice_captain: false };
      const incomingStarter = { ...p2, is_starter: true, is_captain: p1WasCapt, is_vice_captain: p1WasVc };

      const newStarters = starters.map(s => (s.player_code || s.code) === (p1.player_code || p1.code) ? incomingStarter : s);
      const newBench = bench.map(b => (b.player_code || b.code) === (p2.player_code || p2.code) ? outgoingBench : b);
      if (validateFormation(newStarters)) {
        setStarters(newStarters);
        setBench(newBench);
        setSelectedSwapPlayer(null);
      } else {
        setSwapNotice(VALIDATION_MESSAGES.formation.invalid);
        toast({ body: VALIDATION_MESSAGES.formation.invalid, type: 'warning' });
        setSelectedSwapPlayer(null);
      }
    } else if (!isP1Starter && isP2Starter) {
      const p2WasCapt = Boolean(p2.is_captain);
      const p2WasVc = Boolean(p2.is_vice_captain);
      const outgoingBench = { ...p2, is_starter: false, is_captain: false, is_vice_captain: false };
      const incomingStarter = { ...p1, is_starter: true, is_captain: p2WasCapt, is_vice_captain: p2WasVc };

      const newStarters = starters.map(s => (s.player_code || s.code) === (p2.player_code || p2.code) ? incomingStarter : s);
      const newBench = bench.map(b => (b.player_code || b.code) === (p1.player_code || p1.code) ? outgoingBench : b);
      if (validateFormation(newStarters)) {
        setStarters(newStarters);
        setBench(newBench);
        setSelectedSwapPlayer(null);
      } else {
        setSwapNotice(VALIDATION_MESSAGES.formation.invalid);
        toast({ body: VALIDATION_MESSAGES.formation.invalid, type: 'warning' });
        setSelectedSwapPlayer(null);
      }
    } else {
      setSelectedSwapPlayer(null);
    }
  };

  // Interactive Captain / Vice-Captain Designation Handler
  const handleToggleCaptain = (player) => {
    if (!player) return;
    const targetCode = player.player_code || player.code;

    setStarters(prev => {
      const currentCapt = prev.find(p => p.is_captain);
      const isTargetCapt = currentCapt && (currentCapt.player_code || currentCapt.code) === targetCode;

      if (isTargetCapt) {
        // If target is already captain, promote vice-captain to captain and make target vice-captain
        const currentVc = prev.find(p => p.is_vice_captain) || prev.find(p => (p.player_code || p.code) !== targetCode);
        const vcCode = currentVc ? (currentVc.player_code || currentVc.code) : null;
        return prev.map(p => {
          const c = p.player_code || p.code;
          return {
            ...p,
            is_captain: c === vcCode,
            is_vice_captain: c === targetCode
          };
        });
      } else {
        // Promote target to Captain; previous Captain becomes the only Vice-Captain
        const oldCaptCode = currentCapt ? (currentCapt.player_code || currentCapt.code) : null;
        return prev.map(p => {
          const c = p.player_code || p.code;
          return {
            ...p,
            is_captain: c === targetCode,
            is_vice_captain: oldCaptCode ? c === oldCaptCode : (c !== targetCode && Boolean(p.is_vice_captain))
          };
        });
      }
    });
  };

  return (
    <div className="app-layout">
      {/* Accessible Skip-to-Content Link (WCAG 2.4.1) */}
      <a href="#main-content" className="skip-to-content">
        Skip to main content
      </a>

      {/* Institutional Top Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        liveData={liveData}
        selectedGw={pendingGw ?? selectedGw}
        availableGameweeks={availableGameweeks.includes(selectedGw) ? availableGameweeks : [...availableGameweeks, selectedGw]}
        onSelectGw={selectMatchday}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        activeChip={activeChip}
        freeTransfers={freeTransfers}
      />

      {/* Semantic Breadcrumbs Navigation Bar */}
      <Breadcrumbs
        activeTab={activeTab}
        activeChip={activeChip}
        inspectedPlayer={inspectedPlayer}
        activeFixture={activeDrawerFixture}
        onNavigateTab={handleTabChange}
        onClearChip={() => handleChipChange('none')}
        onClearPlayer={handleCloseInspect}
        onClearFixture={handleCloseFixtureDrawer}
      />

      {/* Main Analytical Viewports */}
      <main id="main-content" className="main-content" tabIndex={-1}>
        {failedGw !== null ? (
          <LoadError retry={() => selectMatchday(failedGw)} />
        ) : error ? (
          <LoadError retry={retry} />
        ) : isLoading || pendingGw !== null ? (
          <div style={{ padding: '32px', maxWidth: '1200px', margin: '0 auto' }}>
            <div className="skeleton" aria-busy="true" style={{ height: 300 }} />
          </div>
        ) : (
          <Suspense fallback={<div className="skeleton" aria-busy="true" style={{ height: 300 }} />}>
            {/* View 1: Tactical Pitch & Matchday Projections */}
            {activeTab === 'pitch' && (
              <ErrorBoundary componentName="Tactical Pitch">
                <div className="surface-scope-pitch" role="tabpanel" id="panel-pitch" aria-labelledby="tab-pitch">
                  <TacticalPitch
                    liveData={liveData}
                    starters={starters}
                    bench={bench}
                    selectedSwapPlayer={selectedSwapPlayer}
                    setSelectedSwapPlayer={setSelectedSwapPlayer}
                    onSwapPlayers={handleSwapPlayers}
                    onInspectPlayer={handleInspectPlayer}
                    onOpenFixture={handleOpenFixtureDrawer}
                    activeChip={activeChip}
                    onSelectChip={handleChipChange}
                    strategy={activeStrategy}
                    onSelectStrategy={handleStrategyChange}
                    onNavigateTab={handleTabChange}
                    onOpenSyncModal={() => setIsSyncModalOpen(true)}
                    onToggleCaptain={handleToggleCaptain}
                    isSimulating={isSimulating}
                    onToggleSimulate={() => setIsSimulating(prev => !prev)}
                    onResetToSuggested={handleResetToSuggested}
                    isLineupLocked={isLineupLocked}
                    onConfirmLockLineup={handleConfirmLockLineup}
                    freeTransfers={freeTransfers}
                    swapNotice={swapNotice}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 2: Unified Transfer Studio & 5-Week Strategic Planner */}
            {activeTab === 'transfers' && (
              <ErrorBoundary componentName="Multi-GW Planner">
                <div className="surface-scope-planner" role="tabpanel" id="panel-transfers" aria-labelledby="tab-transfers">
                  <MultiGwPlanner
                    roadmap={liveData?.multi_horizon_roadmap || liveData?.multi_horizon_plan || liveData?.transfer_roadmap || []}
                    squadPlayers={[...(starters || []), ...(bench || [])]}
                    allPlayers={allPlayersData}
                    liveData={liveData}
                    onInspectPlayer={handleInspectPlayer}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 3: Rival Threat Matrix & Game Theory View */}
            {activeTab === 'rivals' && (
              <ErrorBoundary componentName="Rival Radar">
                <div className="surface-scope-rivals" role="tabpanel" id="panel-rivals" aria-labelledby="tab-rivals">
                  <RivalThreatMatrix
                    managerProfile={liveData?.manager_profile || liveData?.manager}
                    starters={starters.length ? starters : (liveData?.starters || [])}
                    allPlayers={allPlayersData}
                    liveData={liveData}
                    onInspectPlayer={handleInspectPlayer}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 4: Fixture Heatmap & Schedule Dynamics */}
            {activeTab === 'fixtures' && (
              <ErrorBoundary componentName="Fixture Heatmap">
                <div className="surface-scope-fixtures" role="tabpanel" id="panel-fixtures" aria-labelledby="tab-fixtures">
                  <FixtureHeatmap
                    fixturesData={data.fixtures_all}
                    teamsData={data.teams_all}
                    onOpenFixture={handleOpenFixtureDrawer}
                    selectedGw={selectedGw}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 5: Market Price Velocity Ticker */}
            {activeTab === 'market' && (
              <ErrorBoundary componentName="Market Velocity Ticker">
                <div className="surface-scope-market" role="tabpanel" id="panel-market" aria-labelledby="tab-market">
                  <MarketVelocityTicker
                    allPlayers={allPlayersData}
                    onInspectPlayer={handleInspectPlayer}
                    liveData={liveData}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 6: 11-Component Mathematical Studio */}
            {activeTab === 'math' && (
              <ErrorBoundary componentName="Mathematical Studio">
                <div className="surface-scope-studio" role="tabpanel" id="panel-math" aria-labelledby="tab-math">
                  <ComponentStudio
                    accuracy={data.accuracy_metrics}
                    players={allPlayersData}
                    onInspectPlayer={handleInspectPlayer}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* View 7: 10-Season Historical Vault & Time Machine */}
            {activeTab === 'vault' && (
              <ErrorBoundary componentName="Historical Vault">
                <div className="surface-scope-vault" role="tabpanel" id="panel-vault" aria-labelledby="tab-vault">
                  <HistoricalVault vaultData={data.historical_vault} />
                </div>
              </ErrorBoundary>
            )}
          </Suspense>
        )}
      </main>

      {/* Onboarding Gateway Modal for First-Time Visitors */}
      <ErrorBoundary componentName="Onboarding">
        <OnboardingModal
          isOpen={isOnboardingOpen}
          onClose={() => setIsOnboardingOpen(false)}
          onSyncSuccess={handleLiveSyncSuccess}
          onExploreDemo={handleExploreDemo}
        />
      </ErrorBoundary>

      {/* 1-Click Live Team Sync Modal */}
      <ErrorBoundary componentName="Team Sync">
        <LiveTeamSyncModal
          isOpen={isSyncModalOpen}
          onClose={() => setIsSyncModalOpen(false)}
          currentProfile={liveData.manager_profile}
          onSyncSuccess={handleLiveSyncSuccess}
        />
      </ErrorBoundary>

      {/* Dixon-Coles Fixture Probability Drawer */}
      <ErrorBoundary componentName="Fixture Probability">
        <FixtureProbabilityDrawer
          isOpen={isFixtureDrawerOpen}
          onClose={handleCloseFixtureDrawer}
          fixtureData={activeDrawerFixture}
          dixonColesList={liveData.dixon_coles_fixtures || []}
        />
      </ErrorBoundary>

      {/* 11-Component Player DNA Modal with Lazy-Load Suspense */}
      {inspectedPlayer && (
        <Suspense fallback={<div className="modal-overlay"><div className="modal-content"><div className="skeleton" aria-busy="true" style={{ height: 400 }} /></div></div>}>
          <ErrorBoundary componentName="Player DNA">
            <PlayerDNAInspector
              player={inspectedPlayer}
              onClose={handleCloseInspect}
            />
          </ErrorBoundary>
        </Suspense>
      )}

      <div className="matchday-notices" role="status">
        {notices.map(({ body }, index) => <div key={index}>{body}</div>)}
      </div>

      {/* Institutional Footer Navigation */}
      <Footer
        onNavigateTab={handleTabChange}
      />
    </div>
  );
}

export default function App() {
  const { data, error, retry } = useDataLoader('initial');
  if (error) return <LoadError retry={retry} />;
  if (!data) return <div className="skeleton" aria-busy="true" style={{ height: 300 }} />;
  return <AppContent initialMatchday={data} />;
}
