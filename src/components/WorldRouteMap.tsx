import { ORIGIN_NODE, type RegionProfile, type TunnelState } from '../utils/androidRuntime';

interface WorldRouteMapProps {
  target: RegionProfile;
  tunnelState: TunnelState;
  warpColo: string;
}

/**
 * Stylized low-noise vector world silhouette inspired by Proton VPN Android's
 * home map canvas. Zero external tile dependencies so it renders cleanly offline.
 */
const CONTINENT_PATHS = [
  // North America
  'M84,96 L140,72 L248,68 L302,102 L292,150 L256,184 L218,214 L182,226 L156,192 L124,158 L82,134 Z',
  // Greenland
  'M338,44 L394,38 L412,68 L374,94 L334,76 Z',
  // South America
  'M228,236 L278,242 L316,284 L302,340 L264,394 L240,382 L236,326 L218,274 Z',
  // Europe
  'M452,118 L482,86 L536,78 L586,98 L576,144 L532,162 L486,158 L458,144 Z',
  // Africa
  'M466,178 L528,174 L584,202 L596,262 L564,332 L528,368 L494,330 L482,272 L456,226 Z',
  // Asia
  'M584,88 L674,64 L796,74 L896,104 L916,146 L878,194 L832,228 L792,262 L738,254 L678,224 L616,196 L582,148 Z',
  // Japan / Taiwan arcs
  'M862,146 L882,144 L878,176 L858,174 Z',
  // Indonesia / SG cluster
  'M768,266 L812,268 L848,280 L842,294 L792,286 L760,276 Z',
  // Australia
  'M818,302 L898,296 L928,334 L902,374 L836,368 L808,338 Z',
];

const WARP_RELAY = { x: 642, y: 186 };

export function WorldRouteMap({ target, tunnelState, warpColo }: WorldRouteMapProps) {
  const isConnected = tunnelState === 'connected';
  const isBusy = tunnelState === 'connecting' || tunnelState === 'switching';

  const leg1 = `M ${ORIGIN_NODE.x} ${ORIGIN_NODE.y} Q ${(ORIGIN_NODE.x + WARP_RELAY.x) / 2} ${ORIGIN_NODE.y - 44} ${WARP_RELAY.x} ${WARP_RELAY.y}`;
  const midX = (WARP_RELAY.x + target.mapX) / 2;
  const arcLift = Math.abs(WARP_RELAY.x - target.mapX) > 220 ? 96 : 48;
  const midY = Math.min(WARP_RELAY.y, target.mapY) - arcLift;
  const leg2 = `M ${WARP_RELAY.x} ${WARP_RELAY.y} Q ${midX} ${midY} ${target.mapX} ${target.mapY}`;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--pg-border)] bg-[var(--pg-elevated)]/60">
      <svg
        viewBox="0 0 1000 420"
        className="h-[190px] w-full sm:h-[220px] lg:h-[248px]"
        role="img"
        aria-label={`路由拓扑图：本机 Pixel 经 WARP ${warpColo} 连接至 ${target.name} (${target.code})`}
      >
        <defs>
          <pattern id="pg-map-grid" width="32" height="32" patternUnits="userSpaceOnUse">
            <circle cx="1.5" cy="1.5" r="1" fill="currentColor" className="text-[var(--pg-text-muted)] opacity-20" />
          </pattern>
        </defs>

        <rect width="1000" height="420" fill="url(#pg-map-grid)" />

        {/* Subtle continent silhouettes */}
        <g className="fill-[var(--pg-surface)] stroke-[var(--pg-border)]" strokeWidth="1.2">
          {CONTINENT_PATHS.map((d, idx) => (
            <path key={idx} d={d} />
          ))}
        </g>

        {/* Dual-hop arcs: Origin -> WARP -> Psiphon Exit */}
        <path
          d={leg1}
          fill="none"
          stroke={isConnected ? 'var(--pg-accent)' : 'var(--pg-text-muted)'}
          strokeWidth={isConnected ? 2.5 : 1.5}
          strokeDasharray={isBusy ? '6 6' : '4 5'}
          strokeOpacity={isConnected ? 0.9 : 0.45}
        />
        <path
          d={leg2}
          fill="none"
          stroke={isConnected ? 'var(--pg-secure)' : isBusy ? 'var(--pg-accent)' : 'var(--pg-text-muted)'}
          strokeWidth={isConnected ? 3 : 1.8}
          strokeDasharray={isConnected ? undefined : '6 6'}
          strokeOpacity={isConnected ? 0.95 : 0.55}
        />

        {/* Origin Node */}
        <g transform={`translate(${ORIGIN_NODE.x}, ${ORIGIN_NODE.y})`}>
          <circle r="6" className="fill-[var(--pg-text)]" />
          <circle r="11" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.5" className="text-[var(--pg-text)]" />
          <rect
            x="-28"
            y="14"
            width="56"
            height="22"
            rx="7"
            className="fill-[var(--pg-surface)] stroke-[var(--pg-border)]"
            strokeWidth="1"
          />
          <text
            x="0"
            y="29"
            textAnchor="middle"
            className="fill-[var(--pg-text-secondary)] text-[12px] font-semibold"
          >
            Pixel
          </text>
        </g>

        {/* WARP Hop 1 */}
        <g transform={`translate(${WARP_RELAY.x}, ${WARP_RELAY.y})`}>
          <circle r="6.5" fill={isConnected ? 'var(--pg-accent)' : 'var(--pg-text-muted)'} />
          <circle
            r="14"
            fill="none"
            stroke={isConnected ? 'var(--pg-accent)' : 'var(--pg-text-muted)'}
            strokeOpacity="0.35"
            strokeWidth="1.5"
          />
          <rect
            x="-46"
            y="16"
            width="92"
            height="22"
            rx="7"
            className="fill-[var(--pg-surface)] stroke-[var(--pg-border)]"
            strokeWidth="1"
          />
          <text
            x="0"
            y="31"
            textAnchor="middle"
            className="fill-[var(--pg-text)] font-mono text-[11px] font-semibold"
          >
            WARP · {warpColo}
          </text>
        </g>

        {/* Psiphon Exit Hop 2 */}
        <g transform={`translate(${target.mapX}, ${target.mapY})`}>
          {(isConnected || isBusy) && (
            <circle
              r="20"
              fill={isConnected ? 'var(--pg-secure)' : 'var(--pg-accent)'}
              fillOpacity="0.18"
              className="pg-breathe"
            />
          )}
          <circle
            r="8.5"
            fill={isConnected ? 'var(--pg-secure)' : 'var(--pg-accent)'}
          />
          <circle r="3.5" className="fill-[var(--pg-surface)]" />
          <rect
            x="-44"
            y="15"
            width="88"
            height="24"
            rx="8"
            className="fill-[var(--pg-surface)] stroke-[var(--pg-border)]"
            strokeWidth="1"
          />
          <text
            x="0"
            y="31"
            textAnchor="middle"
            className="fill-[var(--pg-text)] font-mono text-[12px] font-semibold"
          >
            {target.code} · {target.sampleColo}
          </text>
        </g>
      </svg>

      {/* Bottom concise unboxed route strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--pg-border)] bg-[var(--pg-surface)]/80 px-4 py-2.5 text-xs text-[var(--pg-text-secondary)]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-[var(--pg-text)]">两段式链路</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">Pixel</span>
          <span aria-hidden="true">→</span>
          <span className="font-mono">gate-warp ({warpColo})</span>
          <span aria-hidden="true">→</span>
          <span className="font-mono text-[var(--pg-text)]">gate-exit ({target.code})</span>
        </div>
        <span className="font-mono tabular-nums text-[var(--pg-text-muted)]">
          {isConnected ? `实测基准 ~${target.baseRttMs} ms` : '待连接'}
        </span>
      </div>
    </div>
  );
}
