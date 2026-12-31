import React, { useState, useEffect, lazy, Suspense } from 'react';
import Header, { MastheadBrand } from './components/Header';
import { Loading } from './components/Controls';
import PlayerDNAInspector from './components/PlayerDNAInspector';
import Breadcrumbs from './components/Breadcrumbs';
import TacticalPitch from './components/TacticalPitch';
import LiveTeamSyncModal from './components/LiveTeamSyncModal';
import OnboardingModal from './components/OnboardingModal';
import FixtureProbabilityDrawer from './components/FixtureProbabilityDrawer';
import ErrorBoundary from './components/ErrorBoundary';
import Footer from './components/Footer';

import { getMatchdayData, loadJson } from './utils/loadLatestMatchday';
import useDataLoader from './utils/useDataLoader';
import { hasWeekForecasts, transferPlan, reviewKey } from './utils/transferPlan';
import { currentLineup } from './utils/lineup';
import { linkedPlayer } from './utils/playerComparison';
import { optimize } from './utils/optimizer';

const MultiGwPlanner = lazy(() => import('./components/MultiGwPlanner'));
const RivalThreatMatrix = lazy(() => import('./components/RivalThreatMatrix'));
const FixtureHeatmap = lazy(() => import('./components/FixtureHeatmap'));
const MarketVelocityTicker = lazy(() => import('./components/MarketVelocityTicker'));
const ComponentStudio = lazy(() => import('./components/ComponentStudio'));
const HistoricalVault = lazy(() => import('./components/HistoricalVault'));

const emptyPlayers = [];

function LoadError({ retry }) {
  return (
    <div className="error-boundary-container" role="alert">
      <p>Unable to load data.</p>
      <button type="button" className="btn btn-secondary error-retry-btn" onClick={retry}>Retry</button>
      <a className="wire-link" href="#vault">Historical Vault</a>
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

function subscribe(listener) {
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
}

function AppContent({ initialMatchday, activeTab, params }) {
  const { availableGameweeks } = initialMatchday;
  const [notices, setNotices] = useState([]);
  const toast = React.useCallback(notice => {
    setNotices(items => [...items.slice(-2), notice]);
    setTimeout(() => setNotices(items => items.filter(item => item !== notice)), 4000);
  }, []);
  const requestedGw = Number(params.get('gw'));
  const targetGw = availableGameweeks.includes(requestedGw) ? requestedGw : initialMatchday.gameweek;
  const activeChip = params.get('chip') || 'none';
  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const vault = activeTab === 'vault';
  const loading = <Loading split={activeTab === 'pitch' || activeTab === 'transfers'} />;
  const { data, isLoading, error, retry } = useDataLoader(activeTab);
  const allPlayersData = data?.players_full ?? emptyPlayers;
  const request = React.useRef({ id: 0 });
  const [pendingGw, setPendingGw] = useState(null);
  const [failedGw, setFailedGw] = useState(null);
  useEffect(() => () => request.current.controller?.abort(), []);

  // Modals & Drawers
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(() => {
    try {
      return !window.location.hash && !localStorage.getItem('fpl_has_onboarded') && !localStorage.getItem('fpl_synced_entry_id');
    } catch {
      return false;
    }
  });
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);
  const [activeDrawerFixture, setActiveDrawerFixture] = useState(null);

  // Dynamic Live Matchday State (defaults automatically to latest available GW)
  const [selectedGw, setSelectedGw] = useState(initialMatchday.gameweek || 1);
  const [liveData, setLiveData] = useState(initialMatchday.data || {});
  const [lineup, setLineup] = useState({});
  const roadmap = React.useMemo(() => transferPlan(liveData), [liveData]);
  const [connection, setConnection] = useState(() => {
    try {
      const entry = localStorage.getItem('fpl_synced_entry_id');
      return entry ? { entry, league: localStorage.getItem('fpl_synced_league_id') } : null;
    } catch { return null; }
  });

  // A newer selection cancels both the manager fetch and any running solve.
  const selectMatchday = async (gw, submitted = null) => {
    request.current.controller?.abort();
    const controller = new AbortController();
    const id = request.current.id + 1;
    request.current = { id, controller, submitted };
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30000)]);
    if (!submitted) {
      setPendingGw(gw);
      setFailedGw(null);
    } else if (pendingGw !== null) {
      setFailedGw(pendingGw);
      setPendingGw(null);
    }
    try {
      const team = submitted ?? connection;
      let sync;
      if (team) {
        const params = new URLSearchParams({ entry_id: team.entry, gw });
        if (team.league) params.set('league_id', team.league);
        const response = await fetch(`/api/sync?${params}`, { signal });
        if (!response.headers.get('content-type')?.includes('application/json')) {
          throw new Error('FPL is unavailable. Try again in a few minutes.');
        }
        sync = await response.json();
        if (!response.ok || !sync.success || Number(sync.manager_profile?.entry_id) !== Number(team.entry)) {
          throw new Error(sync.error === 'ENTRY_NOT_FOUND' ? 'Team not found. Check your FPL Team ID.' : 'Unable to load your squad. Try again.');
        }
        if (sync.manager_profile.squad_picks?.length !== 15) throw new Error('No full squad available for this week. Try another gameweek.');
        sync.source_gameweek ??= sync.gameweek;
        sync.gameweek = gw;
        sync.is_completed = gw < initialMatchday.gameweek && sync.source_gameweek === gw;
      }
      const [snapshot, players] = await Promise.all([
        availableGameweeks.includes(gw) ? getMatchdayData(gw) : null,
        sync ? loadJson('players_full') : null,
      ]);
      signal.throwIfAborted();
      const payload = sync ? await optimize({
        id, sync, players, strategy: 'pure_xp', fixtures: snapshot?.dixon_coles_fixtures || [],
      }, signal) : snapshot;
      if (id !== request.current.id) return false;
      if (sync) {
        payload.synced = true;
        payload.source_gameweek = sync.source_gameweek;
        payload.timestamp = sync.timestamp;
        payload.season = snapshot?.season ?? initialMatchday.data.season;
        setConnection(team);
      }
      setFailedGw(null);
      setLineup({});
      setNotices([]);
      setSelectedPlayer(null);
      setActiveDrawerFixture(null);
      setSelectedGw(gw);
      setLiveData(payload);
      if (submitted) {
        window.location.hash = route('pitch', { chip: 'none' });
        const name = payload.manager_profile?.manager_name;
        toast({ body: `Squad synced${name ? ` for ${name}` : ''}` });
      }
      return true;
    } catch (err) {
      if (controller.signal.aborted) return false;
      if (submitted) throw err;
      setFailedGw(gw);
      return false;
    } finally {
      if (id === request.current.id) setPendingGw(null);
    }
  };

  const loadWeek = React.useEffectEvent(() => {
    if (targetGw !== selectedGw || (connection && !liveData.synced)) selectMatchday(targetGw);
    else {
      request.current.controller?.abort();
      setPendingGw(null);
      setFailedGw(null);
    }
  });
  useEffect(() => {
    const timer = setTimeout(loadWeek, 0);
    return () => clearTimeout(timer);
  }, [targetGw]);

  function cancelSubmittedSync() {
    if (request.current.submitted) request.current.controller.abort();
  }

  const handleLiveSyncSuccess = async (entry, league) => {
    if (!await selectMatchday(selectedGw, { entry, league })) return false;
    try {
      localStorage.setItem('fpl_has_onboarded', 'true');
      localStorage.setItem('fpl_synced_entry_id', entry);
      if (league) localStorage.setItem('fpl_synced_league_id', league);
      else localStorage.removeItem('fpl_synced_league_id');
    } catch { toast({ body: 'Team connected for this visit only.' }); }
    return true;
  };
  const handleExploreDemo = () => {
    setIsOnboardingOpen(false);
    handleTabChange('pitch');
  };

  const playerName = params.get('player');
  const playerId = params.get('code');
  const inspecting = playerName && !vault && targetGw === selectedGw && (!connection || liveData.synced);
  const stale = selectedGw < initialMatchday.gameweek || (liveData.synced && liveData.forecast_gameweek !== selectedGw);
  const scout = useDataLoader(inspecting && !stale ? 'scout' : null);
  const fixtureList = useDataLoader(inspecting && !stale ? 'fixtures' : null);
  let inspectedPlayer = null;
  if (inspecting) {
    const matches = p => playerId ? String(p.player_code) === playerId : p.web_name === playerName;
    const squad = currentLineup(liveData);
    const pick = selectedPlayer?.selectedGw === selectedGw && matches(selectedPlayer) ? selectedPlayer : [...squad.starters, ...squad.bench].find(matches);
    const players = scout.data?.players_full;
    const match = hasWeekForecasts(players, selectedGw)
      ? playerId ? players.find(matches) : linkedPlayer(players, playerName) : null;
    if (match) inspectedPlayer = { ...match, ...pick };
    else if (pick) inspectedPlayer = { ...pick, forecastUnavailable: !scout.isLoading };
  }

  function route(tab, { gw = targetGw, chip = activeChip, player, compare, from } = {}) {
    const query = new URLSearchParams();
    if (gw !== initialMatchday.gameweek) query.set('gw', gw);
    if (chip !== 'none') query.set('chip', chip);
    if (player) {
      query.set('player', player.web_name);
      if (player.player_code) query.set('code', player.player_code);
    }
    if (compare) {
      query.set('compare', compare);
      query.set('from', from);
    }
    return '#' + TAB_TO_HASH[tab] + (query.size ? '?' + query : '');
  }

  function handleTabChange(tab) {
    window.location.hash = route(tab);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  function handleChipChange(chip) {
    window.location.hash = route(activeTab, { chip });
  }
  function handleInspectPlayer(player) {
    if (!player) return;
    setSelectedPlayer({ ...player, selectedGw });
    window.location.hash = route(activeTab, { player });
  }
  function handleCloseInspect() {
    setSelectedPlayer(null);
    window.location.replace(route(activeTab));
  }
  const comparisonCode = params.get('compare');
  const comparePlayer = comparisonCode && allPlayersData.find(p => p.gw === selectedGw && String(p.player_code) === comparisonCode);
  const origin = params.get('from');

  const handleCloseFixtureDrawer = () => {
    setActiveDrawerFixture(null);
  };

  return (
    <div className="app-layout">
      {/* Accessible Skip-to-Content Link (WCAG 2.4.1) */}
      <a href="#main-content" className="skip-to-content" onClick={event => {
        event.preventDefault();
        document.getElementById('main-content').focus();
      }}>
        Skip to main content
      </a>

      {/* Institutional Top Navigation */}
      <Header
        activeTab={activeTab}
        setActiveTab={handleTabChange}
        liveData={liveData}
        selectedGw={pendingGw ?? selectedGw}
        availableGameweeks={availableGameweeks.includes(selectedGw) ? availableGameweeks : [...availableGameweeks, selectedGw]}
        onSelectGw={gw => { window.location.hash = route(activeTab, { gw, chip: 'none' }); }}
        onOpenSyncModal={() => setIsSyncModalOpen(true)}
        latestGw={initialMatchday.gameweek}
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
        {!vault && failedGw !== null ? (
          <div role="alert" className="view-fluid wire">
            <p>Couldn’t load {connection ? `team #${connection.entry} for ` : ''}GW{failedGw}.</p>
            <button type="button" className="wire-link" onClick={() => selectMatchday(failedGw)}>Retry</button>
            {(!connection || liveData.synced) && <button type="button" className="wire-link" onClick={() => {
              setFailedGw(null);
              window.location.hash = route(activeTab, { gw: selectedGw });
            }}>Return to GW{selectedGw}</button>}
          </div>
        ) : error ? (
          <LoadError retry={retry} />
        ) : isLoading || (!vault && (pendingGw !== null || targetGw !== selectedGw || (connection && !liveData.synced))) ? (
          loading
        ) : (
          <Suspense fallback={loading}>
            {/* View 1: Tactical Pitch & Matchday Projections */}
            {activeTab === 'pitch' && (
              <ErrorBoundary componentName="Tactical Pitch">
                <div className="surface-scope-pitch" role="tabpanel" id="panel-pitch" aria-labelledby="tab-pitch">
                  <TacticalPitch
                    liveData={liveData}
                    lineup={lineup}
                    setLineup={setLineup}
                    onInspectPlayer={handleInspectPlayer}
                    onOpenFixture={setActiveDrawerFixture}
                    activeChip={activeChip}
                    onSelectChip={handleChipChange}
                    onNavigateTab={tab => {
                      handleTabChange(tab);
                      document.getElementById('main-content').focus();
                    }}
                    archive={selectedGw < initialMatchday.gameweek}
                    key={reviewKey(liveData)}
                    week={roadmap[0]}
                  />
                </div>
              </ErrorBoundary>
            )}

            {/* Transfer planner */}
            {activeTab === 'transfers' && (
              <ErrorBoundary componentName="Multi-GW Planner">
                <div className="surface-scope-planner" role="tabpanel" id="panel-transfers" aria-labelledby="tab-transfers">
                  {comparePlayer && Object.hasOwn(TAB_TO_HASH, origin) && (
                    <a href={route(origin, { player: comparePlayer })} className="wire-link">Back to {comparePlayer.web_name}’s report</a>
                  )}
                  <MultiGwPlanner
                    key={selectedGw + '-' + comparePlayer?.player_code}
                    comparePlayer={comparePlayer}
                    roadmap={roadmap}
                    onRetry={() => connection ? selectMatchday(selectedGw) : window.location.reload()}
                    archive={selectedGw < initialMatchday.gameweek}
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
                  <RivalThreatMatrix onRetry={() => connection ? selectMatchday(selectedGw) : retry()}
                    onConnect={() => setIsSyncModalOpen(true)}
                    allPlayers={allPlayersData.filter(p => p.gw === selectedGw)}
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
                  <FixtureHeatmap onRetry={retry}
                    fixturesData={data.fixtures_all}
                    teamsData={data.teams_all}
                    squad={currentLineup(liveData)}
                    onOpenFixture={setActiveDrawerFixture}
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
                    week={selectedGw === initialMatchday.gameweek ? roadmap[0] : null}
                    onRetry={retry}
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
                  <ComponentStudio onRetry={retry}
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
                  <HistoricalVault onRetry={retry} vaultData={data.historical_vault} />
                </div>
              </ErrorBoundary>
            )}
          </Suspense>
        )}
      </main>

      {/* Onboarding Gateway Modal for First-Time Visitors */}
      <ErrorBoundary componentName="Onboarding">
        <OnboardingModal
          isOpen={isOnboardingOpen && !vault && !playerName}
          onDismissStart={cancelSubmittedSync}
          onClose={() => setIsOnboardingOpen(false)}
          onSyncSuccess={handleLiveSyncSuccess}
          onExploreDemo={handleExploreDemo}
        />
      </ErrorBoundary>

      {/* 1-Click Live Team Sync Modal */}
      <ErrorBoundary componentName="Team Sync">
        <LiveTeamSyncModal
          isOpen={isSyncModalOpen}
          onDismissStart={cancelSubmittedSync}
          onClose={() => setIsSyncModalOpen(false)}
          key={String(isSyncModalOpen)}
          currentProfile={liveData.synced ? liveData.manager_profile : null}
          connection={connection}
          sourceGw={liveData.source_gameweek}
          targetGw={selectedGw}
          timestamp={liveData.timestamp}
          onSyncSuccess={handleLiveSyncSuccess}
        />
      </ErrorBoundary>

      {/* Dixon-Coles Fixture Probability Drawer */}
      <ErrorBoundary componentName="Fixture Probability">
        <FixtureProbabilityDrawer
          isOpen={!!activeDrawerFixture}
          onClose={handleCloseFixtureDrawer}
          fixtureData={activeDrawerFixture}
          dixonColesList={liveData.dixon_coles_fixtures || []}
        />
      </ErrorBoundary>

      {/* Keep the same native dialog while lazy player data arrives. */}
      {inspectedPlayer && (
        <ErrorBoundary componentName="Player DNA">
          <PlayerDNAInspector
            player={inspectedPlayer}
            gameweek={selectedGw}
            fixtures={liveData.dixon_coles_fixtures}
            fixturesData={fixtureList.data?.fixtures_all}
            loading={scout.isLoading}
            onCompare={!inspectedPlayer.forecastUnavailable && inspectedPlayer.player_code && selectedGw === initialMatchday.gameweek
              ? player => { window.location.hash = route('transfers', { compare: player.player_code, from: activeTab }); }
              : undefined}
            onClose={handleCloseInspect}
          />
        </ErrorBoundary>
      )}

      <div className="matchday-notices" role="status">
        {inspecting && !inspectedPlayer && !scout.isLoading && (
          <div>Player report unavailable for GW{selectedGw}. <button className="wire-link" onClick={handleCloseInspect}>Dismiss</button></div>
        )}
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
  const hash = React.useSyncExternalStore(subscribe, () => window.location.hash);
  const [path, query] = hash.replace(/^#\/?/, '').split('?');
  const activeTab = Object.hasOwn(HASH_TO_TAB, path) ? HASH_TO_TAB[path] : 'pitch';
  const { data, error, retry } = useDataLoader('initial');
  const archive = useDataLoader(!data && activeTab === 'vault' ? 'vault' : null);
  if (!data && activeTab === 'vault') return (
    <main className="main-content surface-scope-vault">
      <a href="#lineup" className="wire-link">Back to Lineup</a>
      <ErrorBoundary componentName="Historical Vault">
        <Suspense fallback={<Loading />}>
          {archive.error ? <LoadError retry={archive.retry} /> : archive.isLoading ? <Loading /> :
            <HistoricalVault vaultData={archive.data.historical_vault} onRetry={archive.retry} />}
        </Suspense>
      </ErrorBoundary>
    </main>
  );
  if (error) return <LoadError retry={retry} />;
  if (!data) return <>
    <div className="masthead loading-masthead" aria-hidden="true">
      <MastheadBrand />
      <div className="squad-source"><span className="skeleton" /><span className="skeleton" /></div>
    </div>
    <main className="main-content"><Loading split={activeTab === 'pitch' || activeTab === 'transfers'} /></main>
  </>;
  return <AppContent initialMatchday={data} activeTab={activeTab} params={new URLSearchParams(query)} />;
}
