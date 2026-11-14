import React from 'react';
import {
  Table as TableIcon,
  AlignJustify,
  Braces,
  LayoutGrid,
  CreditCard,
  Layers,
  Database
} from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { QueryBar } from './QueryBar';
import { TableView } from './TableView';
import { JsonDocumentView } from './JsonDocumentView';
import { RecordCardView } from './RecordCardView';
import { StructureView } from './StructureView';
import { SqlConsole } from './SqlConsole';
import { InsertDataModal } from './InsertDataModal';

export const Workspace: React.FC = () => {
  const {
    activeTable,
    activeTab,
    selectTab,
    viewMode,
    setViewMode,
    tableData,
    isLoadingData,
    structure,
    indexes,
    foreignKeys
  } = useWorkspaceStore();

  if (!activeTable) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#001e2b] text-[#889397] p-8 text-center">
        <TableIcon className="w-12 h-12 text-[#3d4f58] mb-3" />
        <h3 className="text-base font-semibold text-white">Select a table from the sidebar</h3>
        <p className="text-xs text-[#5c6c75] max-w-sm mt-1">
          Explore table data, inspect schemas, write SQL queries, or dump/sync data to another database.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#001e2b] overflow-hidden">
      {/* Table Navigation Header */}
      <div className="h-12 bg-[#1c2d38] border-b border-[#21313c] px-4 flex items-center justify-between select-none flex-shrink-0">
        <div className="flex items-center gap-2">
          <TableIcon className="w-4 h-4 text-[#00ed64]" />
          <span className="text-sm font-bold text-white tracking-wide">
            {activeTable.schema}.{activeTable.name}
          </span>
          {activeTable.rowCount !== undefined && (
            <span className="text-[11px] text-[#889397] font-mono bg-[#0c1821] px-2 py-0.5 rounded border border-[#3d4f58]">
              {activeTable.rowCount.toLocaleString()} rows
            </span>
          )}
          {activeTable.totalSize && (
            <span className="text-[11px] text-[#889397] font-mono bg-[#0c1821] px-2 py-0.5 rounded border border-[#3d4f58]">
              {activeTable.totalSize}
            </span>
          )}
        </div>

        {/* Tab Buttons (Data, Structure, Indexes, Foreign Keys) */}
        <div className="flex items-center gap-1 bg-[#0c1821] p-1 rounded-lg border border-[#3d4f58]">
          <button
            onClick={() => selectTab('data')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
              activeTab === 'data'
                ? 'bg-[#00684a] text-[#00ed64]'
                : 'text-[#889397] hover:text-white'
            }`}
          >
            Data ({tableData?.rowCount || 0})
          </button>
          <button
            onClick={() => selectTab('structure')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
              activeTab === 'structure'
                ? 'bg-[#00684a] text-[#00ed64]'
                : 'text-[#889397] hover:text-white'
            }`}
          >
            Structure ({structure.length})
          </button>
          <button
            onClick={() => selectTab('indexes')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
              activeTab === 'indexes'
                ? 'bg-[#00684a] text-[#00ed64]'
                : 'text-[#889397] hover:text-white'
            }`}
          >
            Indexes ({indexes.length})
          </button>
          <button
            onClick={() => selectTab('foreign-keys')}
            className={`px-3 py-1 rounded text-xs font-semibold transition-colors ${
              activeTab === 'foreign-keys'
                ? 'bg-[#00684a] text-[#00ed64]'
                : 'text-[#889397] hover:text-white'
            }`}
          >
            Foreign Keys ({foreignKeys.length})
          </button>
        </div>

        {/* Right: Compass 3-Way Result View Switcher (List/Document, JSON, Table Grid) */}
        {activeTab === 'data' && (
          <div className="flex items-center gap-1 bg-[#0c1821] p-1 rounded-lg border border-[#3d4f58]">
            <button
              onClick={() => setViewMode('table')}
              className={`p-1.5 rounded transition-colors ${
                viewMode === 'table' ? 'bg-[#253746] text-[#00ed64]' : 'text-[#889397] hover:text-white'
              }`}
              title="Table View (Grid)"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`p-1.5 rounded transition-colors ${
                viewMode === 'json' ? 'bg-[#253746] text-[#00ed64]' : 'text-[#889397] hover:text-white'
              }`}
              title="Document / List View"
            >
              <AlignJustify className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('card')}
              className={`p-1.5 rounded transition-colors ${
                viewMode === 'card' ? 'bg-[#253746] text-[#00ed64]' : 'text-[#889397] hover:text-white'
              }`}
              title="Record Inspector View"
            >
              <Braces className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* MongoDB Compass-Style Visual Query Filter Bar (only on Data tab) */}
      {activeTab === 'data' && <QueryBar />}

      {/* Main Workspace Body */}
      <div className="flex-1 flex flex-col overflow-hidden relative">
        {activeTab === 'data' && (
          <>
            {viewMode === 'table' && <TableView data={tableData} isLoading={isLoadingData} />}
            {viewMode === 'json' && <JsonDocumentView data={tableData} isLoading={isLoadingData} />}
            {viewMode === 'card' && <RecordCardView data={tableData} isLoading={isLoadingData} />}
          </>
        )}

        {(activeTab === 'structure' || activeTab === 'indexes' || activeTab === 'foreign-keys') && (
          <StructureView />
        )}

        {/* Embedded Monaco SQL Console Drawer */}
        <SqlConsole />

        {/* Global Insert / Add Data Modal */}
        <InsertDataModal />
      </div>
    </div>
  );
};
