import React from 'react';
import { Sidebar } from '../sidebar/Sidebar';
import { Workspace } from '../workspace/Workspace';
import { useConnectionStore } from '../../stores/connection.store';
import { useWorkspaceStore } from '../../stores/workspace.store';

export const AppShell: React.FC = () => {
  const { status, activeSchema, activeDatabase } = useConnectionStore();
  const { activeTable, tableData } = useWorkspaceStore();

  return (
    <div className="flex-1 flex flex-col h-full w-full overflow-hidden bg-[#001e2b] text-[#e8edeb]">
      {/* Main Workspace Split (Sidebar + Content) */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <Workspace />
      </div>

      {/* Bottom Status Bar */}
      <div className="h-6 bg-[#0c1821] border-t border-[#21313c] px-3 flex items-center justify-between text-[11px] text-[#889397] select-none flex-shrink-0">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: status.activeConnection?.color || '#00ed64' }}
            ></span>
            <span>Connected:</span>
            <span className="text-white font-mono">{activeDatabase}</span>
          </span>
          <span>
            Schema: <span className="text-white font-mono">{activeSchema}</span>
          </span>
          {activeTable && (
            <span>
              Active Table: <span className="text-[#00ed64] font-mono">{activeTable.name}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-4 font-mono">
          {tableData && (
            <span>
              Returned: <span className="text-white">{tableData.rowCount} rows</span> (
              {tableData.executionTimeMs}ms)
            </span>
          )}
          <span>SQLCompass v1.0</span>
        </div>
      </div>
    </div>
  );
};
