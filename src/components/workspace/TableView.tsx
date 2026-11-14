import React, { useMemo, useState } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, NewValueParams, CellContextMenuEvent } from 'ag-grid-community';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import { Trash2, Copy, Edit2, AlertTriangle, X, CopyPlus } from 'lucide-react';
import { QueryResult } from '../../types/query.types';
import { useWorkspaceStore } from '../../stores/workspace.store';

interface TableViewProps {
  data: QueryResult | null;
  isLoading: boolean;
}

interface ContextMenuState {
  x: number;
  y: number;
  field: string;
  value: unknown;
  rowData: Record<string, unknown>;
}

export const TableView: React.FC<TableViewProps> = ({ data, isLoading }) => {
  const { structure, updateCell, deleteRow, updateFilter, runFilterQuery, openInsertModal } =
    useWorkspaceStore();
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [rowToDelete, setRowToDelete] = useState<Record<string, unknown> | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const getPrimaryKey = (row: Record<string, unknown>): Record<string, unknown> => {
    const pkCols = structure.filter((c) => c.isPrimaryKey);
    const pk: Record<string, unknown> = {};

    if (pkCols.length > 0) {
      pkCols.forEach((c) => {
        pk[c.name] = row[c.name];
      });
    } else {
      // If table has no explicit PK, fallback to first column or id
      const idCol = structure.find((c) => c.name.toLowerCase() === 'id') || structure[0];
      if (idCol && row[idCol.name] !== undefined) {
        pk[idCol.name] = row[idCol.name];
      }
    }
    return pk;
  };

  const handleCellValueChanged = async (params: NewValueParams) => {
    const colName = params.colDef.field;
    if (!colName) return;

    const pk = getPrimaryKey(params.data);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot update: No primary key detected for this table.', isError: true });
      setTimeout(() => setStatusMessage(null), 3000);
      return;
    }

    let valToSave = params.newValue;
    const colStruct = structure.find((s) => s.name === colName);
    const isBool =
      colStruct?.dataType.toLowerCase() === 'boolean' ||
      colStruct?.dataType.toLowerCase() === 'bool';
    if (isBool) {
      valToSave = valToSave === 'true' || valToSave === true;
    }

    const res = await updateCell(pk, colName, valToSave);
    if (!res.success) {
      setStatusMessage({ text: `Update failed: ${res.error}`, isError: true });
      setTimeout(() => setStatusMessage(null), 4000);
    } else {
      setStatusMessage({ text: `Updated ${colName} successfully!` });
      setTimeout(() => setStatusMessage(null), 2500);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!rowToDelete) return;
    const pk = getPrimaryKey(rowToDelete);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot delete: No primary key found for this table.', isError: true });
      setRowToDelete(null);
      return;
    }

    const res = await deleteRow(pk);
    if (!res.success) {
      setStatusMessage({ text: `Delete failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: 'Row deleted successfully!' });
    }
    setRowToDelete(null);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const columnDefs: ColDef[] = useMemo(() => {
    if (!data || !data.columns || data.columns.length === 0) {
      return [];
    }

    const cols: ColDef[] = data.columns.map((col) => {
      const colStruct = structure.find((s) => s.name === col.name);
      const isBool =
        colStruct?.dataType.toLowerCase() === 'boolean' ||
        colStruct?.dataType.toLowerCase() === 'bool';
      const hasEnum = !!(colStruct?.enumValues && colStruct.enumValues.length > 0);
      const isEnum = hasEnum || isBool;
      const enumValues = isBool ? ['true', 'false'] : colStruct?.enumValues;

      return {
        field: col.name,
        headerName: col.name,
        sortable: true,
        filter: true,
        resizable: true,
        editable: true, // Double-click to edit!
        cellEditor: isEnum ? 'agSelectCellEditor' : undefined,
        cellEditorParams: isEnum ? { values: enumValues } : undefined,
        cellRenderer: (params: { value: unknown }) => {
          if (params.value === null || params.value === undefined) {
            return <span className="text-[#5c6c75] italic font-mono text-[11px]">null</span>;
          }
          if (typeof params.value === 'object') {
            return (
              <span className="text-[#0498ec] font-mono text-xs">
                {JSON.stringify(params.value)}
              </span>
            );
          }
          if (typeof params.value === 'boolean') {
            return (
              <span
                className={`font-mono text-xs px-1.5 py-0.5 rounded text-[10px] ${
                  params.value ? 'bg-[#00684a] text-[#00ed64]' : 'bg-[#5b0000] text-[#ffcdc7]'
                }`}
              >
                {String(params.value)}
              </span>
            );
          }
          return <span className="font-mono text-xs">{String(params.value)}</span>;
        }
      };
    });

    // Append Actions Column for easy deletion
    cols.push({
      headerName: 'Actions',
      field: '__actions',
      width: 80,
      sortable: false,
      filter: false,
      pinned: 'right',
      cellRenderer: (params: { data: Record<string, unknown> }) => {
        return (
          <div className="flex items-center justify-center h-full">
            <button
              onClick={() => setRowToDelete(params.data)}
              className="p-1 hover:bg-[#5b0000] text-[#889397] hover:text-[#db3030] rounded transition-colors"
              title="Delete row"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      }
    });

    return cols;
  }, [data, structure]);

  const onCellContextMenu = (e: CellContextMenuEvent) => {
    e.event?.preventDefault();
    if (!e.event) return;
    setContextMenu({
      x: (e.event as MouseEvent).clientX,
      y: (e.event as MouseEvent).clientY,
      field: e.colDef.field || '',
      value: e.value,
      rowData: e.data
    });
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        <span className="w-5 h-5 border-2 border-[#00ed64] border-t-transparent rounded-full animate-spin mr-2"></span>
        Loading table data...
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        <p>No rows returned</p>
        <p className="text-xs text-[#5c6c75] mt-1">Try adjusting the WHERE filter or run Find</p>
      </div>
    );
  }

  return (
    <div
      className="flex-1 w-full h-full ag-theme-quartz-dark overflow-hidden relative"
      onClick={() => setContextMenu(null)}
    >
      {/* Toast Notification */}
      {statusMessage && (
        <div
          className={`absolute top-3 right-5 z-40 px-3.5 py-2 rounded-lg text-xs font-mono shadow-xl border animate-in fade-in duration-200 ${
            statusMessage.isError
              ? 'bg-[#5b0000] border-[#db3030] text-[#ffcdc7]'
              : 'bg-[#00684a] border-[#00ed64] text-white'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Grid */}
      <AgGridReact
        rowData={data.rows}
        columnDefs={columnDefs}
        defaultColDef={{
          resizable: true,
          sortable: true,
          filter: true,
          minWidth: 100
        }}
        rowSelection="single"
        animateRows={true}
        enableCellTextSelection={true}
        onCellValueChanged={handleCellValueChanged}
        onCellContextMenu={onCellContextMenu}
      />

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 bg-[#1c2d38] border border-[#3d4f58] rounded-lg shadow-2xl py-1 w-48 text-xs select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              navigator.clipboard.writeText(String(contextMenu.value ?? ''));
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Copy Cell Value</span>
          </button>

          <button
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(contextMenu.rowData, null, 2));
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5 text-[#0498ec]" />
            <span>Copy Row as JSON</span>
          </button>

          <button
            onClick={() => {
              openInsertModal(contextMenu.rowData);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <CopyPlus className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Clone / Duplicate Row</span>
          </button>

          <button
            onClick={() => {
              if (contextMenu.field && contextMenu.value !== undefined) {
                const filterVal =
                  typeof contextMenu.value === 'string'
                    ? `"${contextMenu.field}" = '${contextMenu.value}'`
                    : `"${contextMenu.field}" = ${contextMenu.value}`;
                updateFilter({ where: filterVal });
                runFilterQuery();
              }
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#e8edeb] flex items-center gap-2"
          >
            <Edit2 className="w-3.5 h-3.5 text-[#00ed64]" />
            <span>Filter by this value</span>
          </button>

          <div className="border-t border-[#21313c] my-1"></div>

          <button
            onClick={() => {
              setRowToDelete(contextMenu.rowData);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#5b0000] text-[#db3030] flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Row</span>
          </button>
        </div>
      )}

      {/* Delete Row Confirmation Modal */}
      {rowToDelete && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#db3030]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Delete Row</h3>
            </div>

            <p className="text-xs text-[#889397]">
              Are you sure you want to permanently delete this row? This operation cannot be undone.
            </p>

            <div className="bg-[#0c1821] p-2.5 rounded border border-[#3d4f58] text-xs font-mono text-[#00ed64] max-h-32 overflow-y-auto">
              {JSON.stringify(getPrimaryKey(rowToDelete), null, 2)}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRowToDelete(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="px-4 py-1.5 bg-[#db3030] hover:bg-[#b91c1c] text-white font-semibold rounded text-xs transition-colors shadow-md"
              >
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
