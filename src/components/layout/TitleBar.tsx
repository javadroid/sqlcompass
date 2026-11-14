import React from 'react';
import { Compass, Database, Shuffle, RefreshCw } from 'lucide-react';
import { useConnectionStore } from '../../stores/connection.store';
import { useTransferStore } from '../../stores/transfer.store';

export const TitleBar: React.FC = () => {
  const { status, disconnect } = useConnectionStore();
  const { openTransfer } = useTransferStore();

  return (
    <div
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      className="h-10 bg-[#001e2b] border-b border-[#21313c] flex items-center justify-between px-3 select-none text-xs text-[#889397] z-50 flex-shrink-0"
    >
      {/* Brand / Logo */}
      <div className="flex items-center gap-2">
        <div className="w-5 h-5 rounded-full bg-[#00684a] flex items-center justify-center text-[#00ed64]">
          <Compass className="w-3.5 h-3.5" />
        </div>
        <span className="font-semibold text-white tracking-wide text-sm">SQLCompass</span>
        <span className="text-[10px] bg-[#1c2d38] border border-[#3d4f58] text-[#00ed64] px-1.5 py-0.5 rounded font-mono">
          v1.0
        </span>
      </div>

      {/* Center: Connected Host Indicator */}
      {status.isConnected && status.activeConnection && (
        <div className="flex items-center gap-2 px-3 py-1 bg-[#1c2d38] rounded-full border border-[#3d4f58] text-[#e8edeb]">
          <span
            className="w-2.5 h-2.5 rounded-full animate-pulse"
            style={{ backgroundColor: status.activeConnection.color || '#00ed64' }}
          ></span>
          {status.activeConnection.tag && (
            <span
              className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded font-sans tracking-wider"
              style={{
                backgroundColor: `${status.activeConnection.color || '#00ed64'}25`,
                color: status.activeConnection.color || '#00ed64',
                border: `1px solid ${status.activeConnection.color || '#00ed64'}60`
              }}
            >
              {status.activeConnection.tag}
            </span>
          )}
          <span className="font-semibold text-xs text-white">{status.activeConnection.name}</span>
          <span className="text-[10px] text-[#889397] font-mono">
            ({status.serverVersion?.split(' ')[0] || status.activeConnection.type})
          </span>
          {status.latencyMs !== undefined && (
            <span className="text-[10px] text-[#00ed64] font-mono">{status.latencyMs}ms</span>
          )}
        </div>
      )}

      {/* Right Actions (No-drag area for buttons) */}
      <div
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        className="flex items-center gap-2 pr-28" // pr-28 preserves space for native titleBarOverlay buttons
      >
        {status.isConnected && (
          <>
            <button
              onClick={() => openTransfer(status.activeConnection?.connectionString)}
              className="flex items-center gap-1.5 px-2.5 py-1 bg-[#00684a] hover:bg-[#00a35c] text-white rounded text-xs transition-colors font-medium"
              title="Database Dump & Sync"
            >
              <Shuffle className="w-3.5 h-3.5 text-[#00ed64]" />
              <span>Dump & Sync</span>
            </button>
            <button
              onClick={() => disconnect()}
              className="px-2.5 py-1 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded text-xs transition-colors"
            >
              Disconnect
            </button>
          </>
        )}
      </div>
    </div>
  );
};
