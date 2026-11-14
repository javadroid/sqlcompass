import React from 'react';
import { Play, RotateCcw, Terminal, Filter, ArrowUpDown, Hash, Columns, Plus } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspace.store';

export const QueryBar: React.FC = () => {
  const { filterParams, updateFilter, runFilterQuery, toggleConsole, isConsoleOpen, isLoadingData, openInsertModal } =
    useWorkspaceStore();

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      runFilterQuery();
    }
  };

  const handleReset = () => {
    updateFilter({
      where: '',
      select: '*',
      orderBy: '',
      limit: 50,
      offset: 0
    });
    runFilterQuery();
  };

  return (
    <div className="bg-[#1c2d38] border-b border-[#3d4f58] p-2.5 flex flex-col gap-2 select-none shadow-sm">
      {/* Compass Visual Filter Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* WHERE Filter */}
        <div className="flex-1 min-w-[200px] flex items-center bg-[#0c1821] border border-[#3d4f58] focus-within:border-[#00ed64] rounded px-2.5 py-1.5 transition-all">
          <span className="text-[11px] font-semibold text-[#00ed64] font-mono mr-2 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            WHERE
          </span>
          <input
            type="text"
            placeholder="e.g. status = 'active' AND id > 10"
            value={filterParams.where || ''}
            onChange={(e) => updateFilter({ where: e.target.value })}
            onKeyDown={handleKeyDown}
            className="bg-transparent text-xs text-white placeholder-[#5c6c75] font-mono outline-none w-full"
          />
        </div>

        {/* SELECT / PROJECT */}
        <div className="w-48 flex items-center bg-[#0c1821] border border-[#3d4f58] focus-within:border-[#00ed64] rounded px-2.5 py-1.5 transition-all">
          <span className="text-[11px] font-semibold text-[#0498ec] font-mono mr-2 flex items-center gap-1">
            <Columns className="w-3 h-3" />
            SELECT
          </span>
          <input
            type="text"
            placeholder="*"
            value={filterParams.select || '*'}
            onChange={(e) => updateFilter({ select: e.target.value })}
            onKeyDown={handleKeyDown}
            className="bg-transparent text-xs text-white placeholder-[#5c6c75] font-mono outline-none w-full"
          />
        </div>

        {/* ORDER BY / SORT */}
        <div className="w-44 flex items-center bg-[#0c1821] border border-[#3d4f58] focus-within:border-[#00ed64] rounded px-2.5 py-1.5 transition-all">
          <span className="text-[11px] font-semibold text-[#889397] font-mono mr-2 flex items-center gap-1">
            <ArrowUpDown className="w-3 h-3" />
            ORDER
          </span>
          <input
            type="text"
            placeholder="id DESC"
            value={filterParams.orderBy || ''}
            onChange={(e) => updateFilter({ orderBy: e.target.value })}
            onKeyDown={handleKeyDown}
            className="bg-transparent text-xs text-white placeholder-[#5c6c75] font-mono outline-none w-full"
          />
        </div>

        {/* LIMIT */}
        <div className="w-24 flex items-center bg-[#0c1821] border border-[#3d4f58] focus-within:border-[#00ed64] rounded px-2.5 py-1.5 transition-all">
          <span className="text-[11px] font-semibold text-[#889397] font-mono mr-1 flex items-center gap-0.5">
            <Hash className="w-3 h-3" />
            LIMIT
          </span>
          <input
            type="number"
            value={filterParams.limit || 50}
            onChange={(e) => updateFilter({ limit: parseInt(e.target.value, 10) || 50 })}
            onKeyDown={handleKeyDown}
            className="bg-transparent text-xs text-white font-mono outline-none w-full"
          />
        </div>

        {/* Buttons: Run & Reset */}
        <button
          onClick={runFilterQuery}
          disabled={isLoadingData}
          className="flex items-center gap-1.5 px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-semibold text-xs rounded transition-colors shadow-sm disabled:opacity-50"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{isLoadingData ? 'Finding...' : 'Find'}</span>
        </button>

        <button
          onClick={handleReset}
          className="flex items-center gap-1 px-2.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#889397] hover:text-white border border-[#3d4f58] rounded text-xs transition-colors"
          title="Reset filters"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Reset</span>
        </button>

        <button
          onClick={() => openInsertModal()}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-[#00684a] hover:bg-[#00a35c] text-white border border-[#00ed64]/30 rounded text-xs font-semibold transition-colors shadow-sm cursor-pointer"
          title="Insert document or paste copied data"
        >
          <Plus className="w-3.5 h-3.5 text-[#00ed64]" />
          <span>Add Data</span>
        </button>

        {/* Open Full SQL Console Drawer Toggle */}
        <button
          onClick={toggleConsole}
          className={`flex items-center gap-1.5 px-3 py-1.5 border rounded text-xs transition-colors ml-auto ${
            isConsoleOpen
              ? 'bg-[#00684a] text-white border-[#00a35c]'
              : 'bg-[#253746] text-[#e8edeb] border-[#3d4f58] hover:bg-[#2f4354]'
          }`}
        >
          <Terminal className="w-3.5 h-3.5 text-[#00ed64]" />
          <span>SQL Console</span>
        </button>
      </div>
    </div>
  );
};
