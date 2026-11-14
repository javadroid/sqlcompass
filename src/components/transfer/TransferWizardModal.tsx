import React, { useState, useEffect } from 'react';
import {
  X,
  Shuffle,
  Database,
  ArrowRight,
  Trash2,
  PlusCircle,
  RefreshCw,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Play
} from 'lucide-react';
import { useTransferStore } from '../../stores/transfer.store';
import { useConnectionStore } from '../../stores/connection.store';
import { TransferMode, TableMapping } from '../../types/transfer.types';
import { TableInfo } from '../../types/schema.types';
import { sqlCompass } from '../../lib/electron-api';

export const TransferWizardModal: React.FC = () => {
  const {
    isOpen,
    step,
    config,
    progress,
    isExecuting,
    closeTransfer,
    setStep,
    updateConfig,
    updateOptions,
    toggleTableMapping,
    setTableMappings,
    executeTransfer
  } = useTransferStore();

  const { savedConnections, status } = useConnectionStore();

  // Load available tables from source when entering Step 3
  useEffect(() => {
    if (step === 3 && config.mappings.length === 0 && status.activeConnection) {
      sqlCompass
        .getTables('public')
        .then((tables: TableInfo[]) => {
          const initialMappings: TableMapping[] = tables.map((t: TableInfo) => ({
            sourceTable: t.name,
            sourceSchema: t.schema || 'public',
            targetTable: t.name,
            targetSchema: 'public',
            selected: true
          }));
          setTableMappings(initialMappings);
        })
        .catch(() => {});
    }
  }, [step, config.mappings.length, status.activeConnection, setTableMappings]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-6 select-none animate-in fade-in duration-150">
      <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl w-full max-w-3xl shadow-2xl flex flex-col max-h-[85vh] overflow-hidden">
        {/* Wizard Header */}
        <div className="h-12 bg-[#0c1821] border-b border-[#3d4f58] px-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shuffle className="w-4 h-4 text-[#00ed64]" />
            <h2 className="text-sm font-bold text-white tracking-wide">
              Database Dump & Sync Wizard
            </h2>
          </div>
          {!isExecuting && (
            <button
              onClick={closeTransfer}
              className="p-1 text-[#889397] hover:text-white rounded hover:bg-[#253746] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Wizard Stepper Bar */}
        <div className="bg-[#001e2b] px-6 py-2.5 border-b border-[#21313c] flex items-center justify-between text-xs text-[#889397]">
          <span className={step === 1 ? 'text-[#00ed64] font-semibold' : ''}>
            1. Source & Target
          </span>
          <span>→</span>
          <span className={step === 2 ? 'text-[#00ed64] font-semibold' : ''}>
            2. Mode & FK Options
          </span>
          <span>→</span>
          <span className={step === 3 ? 'text-[#00ed64] font-semibold' : ''}>
            3. Table Mapping
          </span>
          <span>→</span>
          <span className={step === 4 ? 'text-[#00ed64] font-semibold' : ''}>
            4. Execution
          </span>
        </div>

        {/* Step 1: Source & Target Database */}
        {step === 1 && (
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#889397] mb-1">
                Source Database Connection String
              </label>
              <input
                type="text"
                placeholder="postgresql://user:pass@source-host:5432/sourcedb"
                value={config.sourceConnectionString}
                onChange={(e) => updateConfig({ sourceConnectionString: e.target.value })}
                className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#889397] mb-1">
                Target Database Connection String
              </label>
              <input
                type="text"
                placeholder="postgresql://user:pass@target-host:5432/targetdb"
                value={config.targetConnectionString}
                onChange={(e) => updateConfig({ targetConnectionString: e.target.value })}
                className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg px-3 py-2 text-xs font-mono text-white outline-none"
              />
            </div>

            {savedConnections.length > 0 && (
              <div className="pt-2">
                <span className="text-[11px] text-[#889397] mb-2 block">Quick Pick from Saved:</span>
                <div className="flex flex-wrap gap-2">
                  {savedConnections.map((conn) => (
                    <button
                      key={conn.id}
                      onClick={() => updateConfig({ targetConnectionString: conn.connectionString })}
                      className="text-xs px-2.5 py-1 bg-[#0c1821] hover:bg-[#253746] border border-[#3d4f58] rounded text-[#e8edeb] transition-colors"
                    >
                      Set Target: {conn.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step 2: Mode & Foreign Key Options */}
        {step === 2 && (
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#889397] mb-2">
                Choose Transfer Mode
              </label>

              <div className="grid grid-cols-2 gap-3">
                <div
                  onClick={() => updateConfig({ mode: 'full-replace' })}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    config.mode === 'full-replace'
                      ? 'bg-[#00684a]/30 border-[#00ed64] text-white'
                      : 'bg-[#0c1821] border-[#3d4f58] text-[#889397] hover:border-[#889397]'
                  }`}
                >
                  <div className="font-semibold text-xs text-white mb-1">🗑️ Full Replace</div>
                  <div className="text-[11px] leading-relaxed">
                    Clears (TRUNCATE) target tables first, then copies all source rows. Target becomes a clean clone.
                  </div>
                </div>

                <div
                  onClick={() => updateConfig({ mode: 'append' })}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    config.mode === 'append'
                      ? 'bg-[#00684a]/30 border-[#00ed64] text-white'
                      : 'bg-[#0c1821] border-[#3d4f58] text-[#889397] hover:border-[#889397]'
                  }`}
                >
                  <div className="font-semibold text-xs text-white mb-1">➕ Append (No Clear)</div>
                  <div className="text-[11px] leading-relaxed">
                    Inserts rows from source without clearing target. Skips duplicates on conflict.
                  </div>
                </div>

                <div
                  onClick={() => updateConfig({ mode: 'sync-source-head' })}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    config.mode === 'sync-source-head'
                      ? 'bg-[#00684a]/30 border-[#00ed64] text-white'
                      : 'bg-[#0c1821] border-[#3d4f58] text-[#889397] hover:border-[#889397]'
                  }`}
                >
                  <div className="font-semibold text-xs text-white mb-1">🔄 Sync (Source as Head)</div>
                  <div className="text-[11px] leading-relaxed">
                    Synchronizes target to mirror source. Inserts new rows and updates existing rows based on Primary Key.
                  </div>
                </div>

                <div
                  onClick={() => updateConfig({ mode: 'schema-only' })}
                  className={`p-3 rounded-lg border cursor-pointer transition-all ${
                    config.mode === 'schema-only'
                      ? 'bg-[#00684a]/30 border-[#00ed64] text-white'
                      : 'bg-[#0c1821] border-[#3d4f58] text-[#889397] hover:border-[#889397]'
                  }`}
                >
                  <div className="font-semibold text-xs text-white mb-1">📋 Schema Only</div>
                  <div className="text-[11px] leading-relaxed">
                    Creates tables and indexes in target without copying row data.
                  </div>
                </div>
              </div>
            </div>

            {/* FOREIGN KEY CONSTRAINT TOGGLE (User Requirement) */}
            <div className="bg-[#0c1821] border border-[#3d4f58] rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-[#00ed64]" />
                    <span className="text-xs font-bold text-white">
                      Foreign Key Constraint Management
                    </span>
                  </div>
                  <p className="text-[11px] text-[#889397] mt-1 max-w-lg">
                    Disabling foreign keys temporarily during transfer prevents circular dependency deadlocks and
                    avoids strict child-before-parent ordering errors.
                  </p>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={config.options.disableForeignKeyConstraints}
                    onChange={(e) =>
                      updateOptions({ disableForeignKeyConstraints: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-[#3d4f58] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#00ed64]"></div>
                </label>
              </div>

              <div className="mt-3 pt-3 border-t border-[#21313c] flex items-center justify-between text-[11px] text-[#889397]">
                <span>Status:</span>
                <span className={config.options.disableForeignKeyConstraints ? 'text-[#00ed64] font-semibold' : 'text-white'}>
                  {config.options.disableForeignKeyConstraints
                    ? '✓ Bypassing FK checks during bulk transfer (Recommended)'
                    : '⚠ Enforcing all FK checks (May fail on cyclic relations)'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Table Mapping */}
        {step === 3 && (
          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            <div className="flex items-center justify-between text-xs text-[#889397] mb-2">
              <span>Select tables to include in transfer ({config.mappings.filter((m) => m.selected).length} selected):</span>
              <button
                onClick={() =>
                  setTableMappings(config.mappings.map((m) => ({ ...m, selected: true })))
                }
                className="text-[#0498ec] hover:underline"
              >
                Select All
              </button>
            </div>

            <div className="space-y-1.5 max-h-72 overflow-y-auto">
              {config.mappings.map((m) => (
                <div
                  key={m.sourceTable}
                  onClick={() => toggleTableMapping(m.sourceTable)}
                  className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer text-xs transition-colors ${
                    m.selected
                      ? 'bg-[#0c1821] border-[#00ed64] text-white'
                      : 'bg-[#0c1821]/50 border-[#21313c] text-[#5c6c75]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={m.selected} readOnly className="accent-[#00ed64]" />
                    <span className="font-mono font-semibold">{m.sourceTable}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#889397] font-mono text-[11px]">
                    <span>→</span>
                    <span>{m.targetTable}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 4: Live Execution Progress */}
        {step === 4 && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            {isExecuting ? (
              <>
                <div className="w-12 h-12 rounded-full border-4 border-[#00ed64] border-t-transparent animate-spin mb-2"></div>
                <h3 className="text-sm font-bold text-white">Transfer in Progress...</h3>
                <p className="text-xs text-[#889397] font-mono">
                  Currently syncing table: <span className="text-[#00ed64]">{progress?.currentTable || 'initializing'}</span>
                </p>

                {progress && (
                  <div className="w-full max-w-md bg-[#0c1821] border border-[#3d4f58] rounded-lg p-3 text-xs font-mono space-y-1.5 text-left">
                    <div className="flex justify-between">
                      <span className="text-[#889397]">Table Progress:</span>
                      <span className="text-white">
                        {progress.tableIndex} / {progress.totalTables}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#889397]">Rows Inserted:</span>
                      <span className="text-[#00ed64] font-semibold">{progress.rowsInserted}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#889397]">Rows Updated:</span>
                      <span className="text-[#0498ec] font-semibold">{progress.rowsUpdated}</span>
                    </div>
                  </div>
                )}
              </>
            ) : progress?.status === 'completed' ? (
              <>
                <div className="w-12 h-12 rounded-full bg-[#00684a] flex items-center justify-center text-[#00ed64] mb-2">
                  <CheckCircle2 className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-white">Transfer Completed Successfully!</h3>
                <p className="text-xs text-[#889397]">
                  {progress.rowsInserted} rows inserted, {progress.rowsUpdated} rows updated in{' '}
                  {(progress.elapsedMs / 1000).toFixed(1)}s.
                </p>
              </>
            ) : (
              <>
                <div className="w-12 h-12 rounded-full bg-[#5b0000] flex items-center justify-center text-[#db3030] mb-2">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <h3 className="text-sm font-bold text-white">Transfer Failed</h3>
                <p className="text-xs text-[#ffcdc7] max-w-md">
                  {progress?.errorMessage || 'An error occurred during transfer'}
                </p>
              </>
            )}
          </div>
        )}

        {/* Wizard Footer Buttons */}
        <div className="h-14 bg-[#0c1821] border-t border-[#3d4f58] px-6 flex items-center justify-between">
          {step > 1 && step < 4 && !isExecuting ? (
            <button
              onClick={() => setStep(step - 1)}
              className="px-4 py-2 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] text-xs font-semibold rounded-lg transition-colors border border-[#3d4f58]"
            >
              Back
            </button>
          ) : (
            <div></div>
          )}

          {step < 3 && (
            <button
              onClick={() => setStep(step + 1)}
              disabled={!config.sourceConnectionString.trim() || !config.targetConnectionString.trim()}
              className="px-5 py-2 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] text-xs font-bold rounded-lg transition-colors shadow-md disabled:opacity-40"
            >
              Next: {step === 1 ? 'Mode & Options' : 'Table Mapping'}
            </button>
          )}

          {step === 3 && (
            <button
              onClick={executeTransfer}
              disabled={config.mappings.filter((m) => m.selected).length === 0}
              className="flex items-center gap-2 px-6 py-2 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] text-xs font-bold rounded-lg transition-colors shadow-md disabled:opacity-40"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Transfer</span>
            </button>
          )}

          {step === 4 && !isExecuting && (
            <button
              onClick={closeTransfer}
              className="px-5 py-2 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] text-xs font-bold rounded-lg transition-colors shadow-md"
            >
              Close
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
