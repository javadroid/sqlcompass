import React, { useState, useEffect, useRef } from 'react';
import {
  Database,
  Table as TableIcon,
  Layers,
  Search,
  Plus,
  Shuffle,
  RefreshCw,
  Terminal,
  Copy,
  Trash2,
  AlertOctagon,
  Eye,
  Sliders,
  ExternalLink
} from 'lucide-react';
import { useConnectionStore } from '../../stores/connection.store';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { useTabStore } from '../../stores/tab.store';
import { useTransferStore } from '../../stores/transfer.store';
import { TableInfo } from '../../types/schema.types';

interface SidebarContextMenu {
  x: number;
  y: number;
  table: TableInfo;
}

export const Sidebar: React.FC = () => {
  const { status, activeSchema, schemas, setActiveSchema, disconnect } = useConnectionStore();
  const { tables, activeTable, selectTable, selectTab, toggleConsole, loadTables, runRawQuery } =
    useWorkspaceStore();
  const { openTableInNewTab } = useTabStore();
  const { openTransfer } = useTransferStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [contextMenu, setContextMenu] = useState<SidebarContextMenu | null>(null);
  const [confirmDrop, setConfirmDrop] = useState<{ table: TableInfo; action: 'drop' | 'truncate' } | null>(null);
  const [renameModal, setRenameModal] = useState<{ table: TableInfo; newName: string } | null>(null);
  const [tableInfoModal, setTableInfoModal] = useState<TableInfo | null>(null);
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (activeSchema) {
      loadTables(activeSchema);
    }
  }, [activeSchema, loadTables]);

  const filteredTables = tables.filter((t) =>
    t.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleTableClick = (tbl: TableInfo) => {
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    clickTimerRef.current = setTimeout(() => {
      selectTable(tbl);
      clickTimerRef.current = null;
    }, 200);
  };

  const handleTableDoubleClick = (tbl: TableInfo, e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    openTableInNewTab(tbl);
  };

  const handleContextMenu = (e: React.MouseEvent, table: TableInfo) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      table
    });
  };

  const executeAction = async () => {
    if (!confirmDrop) return;
    const { table, action } = confirmDrop;
    const sql =
      action === 'truncate'
        ? `TRUNCATE TABLE "${table.schema}"."${table.name}" CASCADE;`
        : `DROP TABLE "${table.schema}"."${table.name}" CASCADE;`;

    await runRawQuery(sql);
    loadTables(activeSchema);
    setConfirmDrop(null);
  };

  const executeRename = async () => {
    if (!renameModal || !renameModal.newName.trim()) return;
    const { table, newName } = renameModal;
    const sql = `ALTER TABLE "${table.schema}"."${table.name}" RENAME TO "${newName.trim()}";`;
    await runRawQuery(sql);
    loadTables(activeSchema);
    setRenameModal(null);
  };

  return (
    <aside
      className="w-64 bg-[#001e2b] border-r border-[#21313c] flex flex-col h-full select-none flex-shrink-0 relative"
      onClick={() => setContextMenu(null)}
    >
      {/* Cluster / Database Header Card */}
      <div className="p-3 border-b border-[#21313c] bg-[#0c1821]">
        <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2 truncate">
            <span
              className="w-2.5 h-2.5 rounded-full flex-shrink-0"
              style={{ backgroundColor: status.activeConnection?.color || '#00ed64' }}
            ></span>
            <span className="text-xs font-bold text-white uppercase tracking-wider truncate max-w-[110px]">
              {status.activeConnection?.name || 'Database'}
            </span>
            {status.activeConnection?.tag && (
              <span
                className="text-[9px] uppercase font-bold px-1 py-0.5 rounded font-sans flex-shrink-0"
                style={{
                  backgroundColor: `${status.activeConnection.color || '#00ed64'}25`,
                  color: status.activeConnection.color || '#00ed64',
                  border: `1px solid ${status.activeConnection.color || '#00ed64'}60`
                }}
              >
                {status.activeConnection.tag}
              </span>
            )}
          </div>
          <button
            onClick={() => loadTables(activeSchema)}
            className="p-1 hover:bg-[#1c2d38] rounded text-[#889397] hover:text-[#00ed64] transition-colors"
            title="Refresh tables"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Schema Selector */}
        <div className="mt-2 flex items-center gap-1.5 bg-[#1c2d38] border border-[#3d4f58] rounded px-2 py-1">
          <Layers className="w-3.5 h-3.5 text-[#889397]" />
          <select
            value={activeSchema}
            onChange={(e) => setActiveSchema(e.target.value)}
            className="bg-transparent text-xs text-white outline-none w-full cursor-pointer"
          >
            {schemas.map((s) => (
              <option key={s} value={s} className="bg-[#1c2d38] text-white">
                schema: {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Action Buttons: New Connection & Dump & Sync */}
      <div className="p-2 border-b border-[#21313c] flex items-center gap-1.5">
        <button
          onClick={() => disconnect()}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded text-xs transition-colors"
        >
          <Plus className="w-3.5 h-3.5 text-[#00ed64]" />
          <span>New Conn</span>
        </button>
        <button
          onClick={() => openTransfer(status.activeConnection?.connectionString)}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 bg-[#00684a] hover:bg-[#00a35c] text-white rounded text-xs transition-colors font-medium shadow-sm"
        >
          <Shuffle className="w-3.5 h-3.5 text-[#00ed64]" />
          <span>Transfer</span>
        </button>
      </div>

      {/* Table Filter Search */}
      <div className="p-2 border-b border-[#21313c]">
        <div className="flex items-center gap-1.5 bg-[#0c1821] border border-[#3d4f58] rounded px-2 py-1">
          <Search className="w-3.5 h-3.5 text-[#889397]" />
          <input
            type="text"
            placeholder="Filter tables..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="bg-transparent text-xs text-white placeholder-[#5c6c75] outline-none w-full"
          />
        </div>
      </div>

      {/* Table Tree Navigation */}
      <div className="flex-1 overflow-y-auto p-2">
        <div className="text-[11px] font-semibold text-[#889397] uppercase tracking-wider px-2 py-1 mb-1 flex items-center justify-between">
          <span>Tables ({filteredTables.length})</span>
        </div>

        {filteredTables.length === 0 ? (
          <div className="text-center py-6 text-xs text-[#5c6c75]">
            No tables found in '{activeSchema}'
          </div>
        ) : (
          <div className="space-y-0.5">
            {filteredTables.map((tbl) => {
              const isSelected = activeTable?.name === tbl.name;
              return (
                <button
                  key={tbl.name}
                  onClick={() => handleTableClick(tbl)}
                  onDoubleClick={(e) => handleTableDoubleClick(tbl, e)}
                  onContextMenu={(e) => handleContextMenu(e, tbl)}
                  title="Click to view, double-click to open in new tab"
                  className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-left transition-colors ${
                    isSelected
                      ? 'bg-[#1c2d38] text-white font-medium border-l-2 border-[#00ed64]'
                      : 'text-[#e8edeb] hover:bg-[#1c2d38] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 truncate">
                    <TableIcon
                      className={`w-3.5 h-3.5 flex-shrink-0 ${
                        isSelected ? 'text-[#00ed64]' : 'text-[#889397]'
                      }`}
                    />
                    <span className="truncate">{tbl.name}</span>
                  </div>

                  {tbl.rowCount !== undefined && (
                    <span className="text-[10px] text-[#889397] font-mono bg-[#0c1821] px-1.5 py-0.5 rounded border border-[#21313c] flex-shrink-0">
                      {tbl.rowCount.toLocaleString()}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Right-Click Context Menu on Tables */}
      {contextMenu && (
        <div
          style={{ top: Math.min(contextMenu.y, window.innerHeight - 250), left: contextMenu.x }}
          className="fixed z-50 bg-[#1c2d38] border border-[#3d4f58] rounded-lg shadow-2xl py-1 w-52 text-xs select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-3 py-1.5 text-[11px] font-bold text-[#00ed64] font-mono border-b border-[#21313c] truncate">
            {contextMenu.table.schema}.{contextMenu.table.name}
          </div>

          <button
            onClick={() => {
              openTableInNewTab(contextMenu.table);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Open in New Tab</span>
          </button>

          <button
            onClick={() => {
              selectTable(contextMenu.table);
              selectTab('data');
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Eye className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>View Data</span>
          </button>

          <button
            onClick={() => {
              selectTable(contextMenu.table);
              selectTab('structure');
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Sliders className="w-3.5 h-3.5 text-[#0498ec]" />
            <span>View Structure</span>
          </button>

          <button
            onClick={() => {
              setRenameModal({ table: contextMenu.table, newName: contextMenu.table.name });
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Sliders className="w-3.5 h-3.5 text-[#ff9800]" />
            <span>Rename Table...</span>
          </button>

          <button
            onClick={() => {
              navigator.clipboard.writeText(contextMenu.table.name);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5 text-[#889397]" />
            <span>Copy Table Name</span>
          </button>

          <button
            onClick={() => {
              setTableInfoModal(contextMenu.table);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Database className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Show Table Info</span>
          </button>

          <button
            onClick={() => {
              selectTable(contextMenu.table);
              toggleConsole();
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Terminal className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Open in SQL Console</span>
          </button>

          <button
            onClick={() => {
              openTransfer(status.activeConnection?.connectionString);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Shuffle className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Dump / Sync Table...</span>
          </button>

          <div className="border-t border-[#21313c] my-1"></div>

          <button
            onClick={() => {
              setConfirmDrop({ table: contextMenu.table, action: 'truncate' });
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#5b0000] text-[#ffcdc7] flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5 text-[#ffcdc7]" />
            <span>Truncate Table</span>
          </button>

          <button
            onClick={() => {
              setConfirmDrop({ table: contextMenu.table, action: 'drop' });
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#5b0000] text-[#db3030] flex items-center gap-2"
          >
            <AlertOctagon className="w-3.5 h-3.5 text-[#db3030]" />
            <span>Drop Table</span>
          </button>
        </div>
      )}

      {/* Confirmation Modal for Drop / Truncate */}
      {confirmDrop && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#db3030]">
              <AlertOctagon className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white uppercase">
                Confirm {confirmDrop.action}
              </h3>
            </div>

            <p className="text-xs text-[#889397]">
              Are you sure you want to {confirmDrop.action.toUpperCase()} table{' '}
              <strong className="text-white font-mono">
                {confirmDrop.table.schema}.{confirmDrop.table.name}
              </strong>
              ? This action cannot be reversed.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setConfirmDrop(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={executeAction}
                className="px-4 py-1.5 bg-[#db3030] hover:bg-[#b91c1c] text-white font-semibold rounded text-xs transition-colors shadow-md"
              >
                Confirm {confirmDrop.action}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Table Modal */}
      {renameModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#00ed64]">
              <Sliders className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Rename Table</h3>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs text-[#889397]">New table name:</label>
              <input
                type="text"
                value={renameModal.newName}
                onChange={(e) => setRenameModal({ ...renameModal, newName: e.target.value })}
                className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-2.5 py-1.5 outline-none font-mono"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRenameModal(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={executeRename}
                className="px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-semibold rounded text-xs transition-colors shadow-md"
              >
                Rename
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Show Table Info Modal */}
      {tableInfoModal && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-sm w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#00ed64]">
              <Database className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Table Information</h3>
            </div>

            <div className="space-y-2 text-xs font-mono bg-[#0c1821] p-3 rounded border border-[#3d4f58]">
              <div className="flex justify-between">
                <span className="text-[#889397]">Table Name:</span>
                <span className="text-white font-bold">{tableInfoModal.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#889397]">Schema:</span>
                <span className="text-white">{tableInfoModal.schema}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#889397]">Estimated Rows:</span>
                <span className="text-[#00ed64]">
                  {tableInfoModal.rowCount !== undefined
                    ? tableInfoModal.rowCount.toLocaleString()
                    : 'Unknown'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#889397]">Total Disk Size:</span>
                <span className="text-[#0498ec]">{tableInfoModal.totalSize || 'N/A'}</span>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                onClick={() => setTableInfoModal(null)}
                className="px-4 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Status Info */}
      <div className="p-2 border-t border-[#21313c] text-[10px] text-[#889397] flex items-center justify-between bg-[#0c1821]">
        <span>PostgreSQL Client</span>
        <span className="font-mono text-[#00ed64]">Ready</span>
      </div>
    </aside>
  );
};
