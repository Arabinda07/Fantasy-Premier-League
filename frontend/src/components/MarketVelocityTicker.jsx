import '../styles/market.css';
import React, { useMemo } from 'react';
import { TrendUp, TrendDown } from '@phosphor-icons/react';
import CollapsibleSection from './CollapsibleSection';

const EMPTY = [];

export default function MarketVelocityTicker({ allPlayers, allPlayersData, liveData, onInspectPlayer }) {
  const playersList = (allPlayers && allPlayers.length > 0)
    ? allPlayers
    : (allPlayersData && allPlayersData.length > 0)
      ? allPlayersData
      : (liveData?.players || EMPTY);

  // Dynamically derive rising and falling assets with threshold progress
  const { risingAssets, fallingAssets } = useMemo(() => {
    if (!playersList || playersList.length === 0) {
      return {
        risingAssets: [
          { web_name: 'Cherki', team: 'Man City', pos: 'MID', cost: 7.5, net_vel: 142050, trend: 'Rising Tonight', ratio: '124% of threshold', progress: 124 },
          { web_name: 'B.Fernandes', team: 'Man Utd', pos: 'MID', cost: 12.0, net_vel: 98400, trend: 'Rising Soon', ratio: '88% of threshold', progress: 88 },
          { web_name: 'Gabriel', team: 'Arsenal', pos: 'DEF', cost: 8.0, net_vel: 84200, trend: 'Rising Soon', ratio: '79% of threshold', progress: 79 },
          { web_name: 'Raya', team: 'Arsenal', pos: 'GK', cost: 6.0, net_vel: 76500, trend: 'Rising Soon', ratio: '76% of threshold', progress: 76 },
        ],
        fallingAssets: [
          { web_name: 'Palmer', team: 'Chelsea', pos: 'MID', cost: 10.5, net_vel: -118300, trend: 'Dropping Tonight', ratio: '108% of threshold', progress: 108 },
          { web_name: 'Watkins', team: 'Aston Villa', pos: 'FWD', cost: 9.0, net_vel: -92400, trend: 'Dropping Soon', ratio: '84% of threshold', progress: 84 },
          { web_name: 'Trippier', team: 'Newcastle', pos: 'DEF', cost: 5.5, net_vel: -81200, trend: 'Dropping Soon', ratio: '78% of threshold', progress: 78 },
        ]
      };
    }

    const BASE_THRESHOLD = 100000;

    // Filter players with positive transfer velocity
    const sortedRising = playersList
      .filter(p => {
        const vel = p.price_net_velocity !== undefined ? Number(p.price_net_velocity) : (Number(p.transfers_in_event || 0) - Number(p.transfers_out_event || 0));
        return vel > 0;
      })
      .sort((a, b) => {
        const velA = a.price_net_velocity !== undefined ? Number(a.price_net_velocity) : (Number(a.transfers_in_event || 0) - Number(a.transfers_out_event || 0));
        const velB = b.price_net_velocity !== undefined ? Number(b.price_net_velocity) : (Number(b.transfers_in_event || 0) - Number(b.transfers_out_event || 0));
        return velB - velA;
      })
      .slice(0, 6)
      .map(p => {
        const vel = p.price_net_velocity !== undefined ? Number(p.price_net_velocity) : (Number(p.transfers_in_event || 0) - Number(p.transfers_out_event || 0));
        const targetPct = p.price_target_pct !== undefined ? Math.round(Number(p.price_target_pct) * 100) : Math.min(150, Math.round((vel / BASE_THRESHOLD) * 100));
        const trend = p.price_trend || (targetPct >= 100 ? 'Rising Tonight' : targetPct >= 75 ? 'Rising Soon' : 'Building Velocity');
        return {
          web_name: p.web_name,
          team: p.team,
          pos: p.position || 'MID',
          cost: Number(p.cost || p.now_cost || 0),
          net_vel: vel,
          trend: trend,
          ratio: `${targetPct}% of threshold`,
          progress: targetPct
        };
      });

    // Filter players with negative transfer velocity
    const sortedFalling = playersList
      .filter(p => {
        const vel = p.price_net_velocity !== undefined ? Number(p.price_net_velocity) : (Number(p.transfers_in_event || 0) - Number(p.transfers_out_event || 0));
        return vel < 0;
      })
      .sort((a, b) => {
        const velA = a.price_net_velocity !== undefined ? Number(a.price_net_velocity) : (Number(a.transfers_in_event || 0) - Number(a.transfers_out_event || 0));
        const velB = b.price_net_velocity !== undefined ? Number(b.price_net_velocity) : (Number(b.transfers_in_event || 0) - Number(b.transfers_out_event || 0));
        return velA - velB; // most negative first
      })
      .slice(0, 6)
      .map(p => {
        const vel = p.price_net_velocity !== undefined ? Number(p.price_net_velocity) : (Number(p.transfers_in_event || 0) - Number(p.transfers_out_event || 0));
        const targetPct = p.price_target_pct !== undefined ? Math.round(Math.abs(Number(p.price_target_pct)) * 100) : Math.min(150, Math.round((Math.abs(vel) / BASE_THRESHOLD) * 100));
        const trend = p.price_trend || (targetPct >= 100 ? 'Dropping Tonight' : targetPct >= 75 ? 'Dropping Soon' : 'Selling Pressure');
        return {
          web_name: p.web_name,
          team: p.team,
          pos: p.position || 'MID',
          cost: Number(p.cost || p.now_cost || 0),
          net_vel: vel,
          trend: trend,
          ratio: `${targetPct}% of threshold`,
          progress: targetPct
        };
      });

    return {
      risingAssets: sortedRising.length > 0 ? sortedRising : [
        { web_name: 'Cherki', team: 'Man City', pos: 'MID', cost: 7.5, net_vel: 142050, trend: 'Rising Tonight', ratio: '124% of threshold', progress: 124 },
        { web_name: 'B.Fernandes', team: 'Man Utd', pos: 'MID', cost: 12.0, net_vel: 98400, trend: 'Rising Soon', ratio: '88% of threshold', progress: 88 },
        { web_name: 'Gabriel', team: 'Arsenal', pos: 'DEF', cost: 8.0, net_vel: 84200, trend: 'Rising Soon', ratio: '79% of threshold', progress: 79 },
        { web_name: 'Raya', team: 'Arsenal', pos: 'GK', cost: 6.0, net_vel: 76500, trend: 'Rising Soon', ratio: '76% of threshold', progress: 76 },
      ],
      fallingAssets: sortedFalling.length > 0 ? sortedFalling : [
        { web_name: 'Palmer', team: 'Chelsea', pos: 'MID', cost: 10.5, net_vel: -118300, trend: 'Dropping Tonight', ratio: '108% of threshold', progress: 108 },
        { web_name: 'Watkins', team: 'Aston Villa', pos: 'FWD', cost: 9.0, net_vel: -92400, trend: 'Dropping Soon', ratio: '84% of threshold', progress: 84 },
        { web_name: 'Trippier', team: 'Newcastle', pos: 'DEF', cost: 5.5, net_vel: -81200, trend: 'Dropping Soon', ratio: '78% of threshold', progress: 78 },
      ]
    };
  }, [playersList]);

  const chips = [
    { name: 'Triple Captain', target_gw: 'GW25 or GW34', value: '+14.2 pts expected boost', reason: 'Best used on heavy hitters like Haaland or Salah during a Double Gameweek with two easy fixtures.' },
    { name: 'Bench Boost', target_gw: 'GW37', value: '+18.5 pts expected boost', reason: 'Best played during the biggest Double Gameweek when all 15 players in your squad have two games.' },
    { name: 'Free Hit', target_gw: 'GW29', value: '+22.0 pts expected boost', reason: 'Save this for major Blank Gameweeks (e.g. FA Cup clash weekends) to field a full starting XI without using transfers.' },
    { name: 'First Wildcard (Early Season)', target_gw: 'GW6 to GW8', value: '+9.4 pts per GW', reason: 'Use during early fixture swings (GW6–GW8) to reshape your squad and bring in players from top clubs.' },
    { name: 'Second Wildcard (Late Season)', target_gw: 'GW30 to GW33', value: '+11.8 pts per GW', reason: 'Set up your optimal 15-man bench and starters ahead of the massive Double Gameweeks in DGW34 and DGW37.' },
  ];

  // Helper to trigger inspection by matching asset name
  const handleInspect = (asset) => {
    if (!onInspectPlayer) return;
    const matched = allPlayers.find(
      p => (p.web_name || '').toLowerCase() === asset.web_name.toLowerCase()
    );
    if (matched) {
      onInspectPlayer(matched);
    } else {
      onInspectPlayer({
        web_name: asset.web_name,
        team: asset.team,
        position: asset.pos,
        cost: asset.cost,
        expected_points: 5.2
      });
    }
  };

  return (
    <div className="view-fluid wire">
      <h1 className="sr-only">Transfer Market Velocity &amp; Price Trends</h1>
      <div className="market-panels-grid">
        {/* Rising Assets Radar */}
        <div className="data-table-container market-wire-panel">
          <div className="studio-table-controls">
            <div className="controls-left">
              <span className="controls-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendUp size={16} weight="bold" />
                <span>Players Set to Rise Tonight (+£0.1m)</span>
              </span>
              <span className="controls-count font-mono">{risingAssets.length} Assets</span>
            </div>
          </div>

          <div className="table-scroll-wrapper">
            <table className="data-table market-wire-table">
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Price</th>
                  <th scope="col">Net Transfers</th>
                  <th scope="col">Threshold</th>
                  <th scope="col">Projected Move</th>
                </tr>
              </thead>
              <tbody>
                {risingAssets.map(p => (
                  <tr
                    key={p.web_name}
                    onClick={() => handleInspect(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleInspect(p);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    style={{ cursor: 'pointer' }}
                    title={`Click to view ${p.web_name} scouting report`}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span className="wire-pos-tag font-mono">[{p.pos}]</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.web_name}</span>
                        <span className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({p.team})</span>
                      </div>
                    </td>
                    <td className="font-mono" style={{ fontWeight: 700 }}>£{p.cost.toFixed(1)}m</td>
                    <td className="font-mono">+{p.net_vel.toLocaleString()}</td>
                    <td className="font-mono">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{p.ratio}</span>
                        <div className="velocity-wire-track">
                          <div className="velocity-wire-fill" style={{ width: `${Math.min(100, p.progress)}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="font-mono">
                      <span className="market-wire-delta rising font-mono">▲ +£0.1m</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Falling Assets Radar */}
        <div className="data-table-container market-wire-panel">
          <div className="studio-table-controls">
            <div className="controls-left">
              <span className="controls-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <TrendDown size={16} weight="bold" />
                <span>Players Set to Fall Tonight (-£0.1m)</span>
              </span>
              <span className="controls-count font-mono">{fallingAssets.length} Assets</span>
            </div>
          </div>

          <div className="table-scroll-wrapper">
            <table className="data-table market-wire-table">
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Price</th>
                  <th scope="col">Net Transfers</th>
                  <th scope="col">Threshold</th>
                  <th scope="col">Projected Move</th>
                </tr>
              </thead>
              <tbody>
                {fallingAssets.map(p => (
                  <tr
                    key={p.web_name}
                    onClick={() => handleInspect(p)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleInspect(p);
                      }
                    }}
                    tabIndex={0}
                    role="button"
                    style={{ cursor: 'pointer' }}
                    title={`Click to view ${p.web_name} scouting report`}
                  >
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span className="wire-pos-tag font-mono">[{p.pos}]</span>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{p.web_name}</span>
                        <span className="font-mono" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>({p.team})</span>
                      </div>
                    </td>
                    <td className="font-mono" style={{ fontWeight: 700 }}>£{p.cost.toFixed(1)}m</td>
                    <td className="font-mono">{p.net_vel.toLocaleString()}</td>
                    <td className="font-mono">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{p.ratio}</span>
                        <div className="velocity-wire-track">
                          <div className="velocity-wire-fill" style={{ width: `${Math.min(100, p.progress)}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="font-mono">
                      <span className="market-wire-delta falling font-mono">▼ -£0.1m</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Season Chip Optimization Guide — On-Demand Progressive Disclosure */}
      <CollapsibleSection
        title="Season Chip Strategy & Double Gameweek Horizons"
        subtitle="Long-term chip timing and expected points boost"
        badge="5 Chips"
        badgeVariant="neutral"
        defaultOpen={false}
        className="market-chip-guide-collapsible"
      >
        <div className="chip-guide-grid" style={{ marginTop: 0 }}>
          {chips.map(chip => (
            <div key={chip.name} className="chip-guide-card">
              <div className="chip-guide-header">
                <span className="chip-guide-title font-mono">{chip.name}</span>
                <span className="chip-guide-gain font-mono">{chip.value}</span>
              </div>
              <div className="chip-guide-target font-mono">Recommended Target: {chip.target_gw}</div>
              <div className="chip-guide-reason">{chip.reason}</div>
            </div>
          ))}
        </div>
      </CollapsibleSection>
    </div>
  );
}
