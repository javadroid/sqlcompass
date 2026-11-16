import React, { useMemo, useState, useRef } from 'react';
import { AgGridReact } from 'ag-grid-react';
import { ColDef, NewValueParams, CellContextMenuEvent, SelectionChangedEvent } from 'ag-grid-community';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import {
  Trash2,
  Copy,
  Edit2,
  AlertTriangle,
  X,
  CopyPlus,
  CheckSquare,
  Sliders,
  Check
} from 'lucide-react';
import { QueryResult } from '../../types/query.types';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { validateAndCoerceValue, isEnumType, isMultiSelectType } from '../../lib/type-enforcer';
import { EnumCellEditor } from './EnumCellEditor';
import { EnumDropdown } from './EnumDropdown';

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
  const {
    structure,
    updateCell,
    deleteRow,
    deleteRows,
    batchUpdateCell,
    updateFilter,
    runFilterQuery,
    openInsertModal
  } = useWorkspaceStore();

  const gridRef = useRef<AgGridReact>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [rowToDelete, setRowToDelete] = useState<Record<string, unknown> | null>(null);
  const [rowsToDelete, setRowsToDelete] = useState<Record<string, unknown>[] | null>(null);
  const [selectedRows, setSelectedRows] = useState<Record<string, unknown>[]>([]);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  // Batch Edit Modal State
  const [isBatchEditOpen, setIsBatchEditOpen] = useState(false);
  const [batchEditCol, setBatchEditCol] = useState<string>('');
  const [batchEditVal, setBatchEditVal] = useState<unknown>('');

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

    const colStruct = structure.find((s) => s.name === colName);

    // Enforce type validation
    const validation = validateAndCoerceValue(params.newValue, colStruct);
    if (!validation.valid) {
      // Revert cell in UI
      params.node?.setDataValue(colName, params.oldValue);
      setStatusMessage({ text: `Validation Error: ${validation.error}`, isError: true });
      setTimeout(() => setStatusMessage(null), 4500);
      return;
    }

    const valToSave = validation.value;
    if (valToSave !== params.newValue) {
      params.node?.setDataValue(colName, valToSave);
    }

    const res = await updateCell(pk, colName, valToSave);
    if (!res.success) {
      params.node?.setDataValue(colName, params.oldValue);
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

  const handleBatchDeleteConfirm = async () => {
    if (!rowsToDelete || rowsToDelete.length === 0) return;
    const pks = rowsToDelete.map(getPrimaryKey).filter((pk) => Object.keys(pk).length > 0);

    if (pks.length === 0) {
      setStatusMessage({ text: 'Cannot delete: No primary keys found for selected rows.', isError: true });
      setRowsToDelete(null);
      return;
    }

    const res = await deleteRows(pks);
    if (!res.success) {
      setStatusMessage({ text: `Batch delete failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: `Successfully deleted ${pks.length} rows!` });
      setSelectedRows([]);
      gridRef.current?.api.deselectAll();
    }
    setRowsToDelete(null);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const handleApplyBatchEdit = async () => {
    if (!batchEditCol || selectedRows.length === 0) return;
    const colStruct = structure.find((s) => s.name === batchEditCol);

    const validation = validateAndCoerceValue(batchEditVal, colStruct);
    if (!validation.valid) {
      setStatusMessage({ text: `Validation Error: ${validation.error}`, isError: true });
      setTimeout(() => setStatusMessage(null), 4000);
      return;
    }

    const pks = selectedRows.map(getPrimaryKey).filter((pk) => Object.keys(pk).length > 0);
    if (pks.length === 0) {
      setStatusMessage({ text: 'Cannot update: No primary keys found.', isError: true });
      return;
    }

    const res = await batchUpdateCell(pks, batchEditCol, validation.value);
    if (!res.success) {
      setStatusMessage({ text: `Batch update failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: `Successfully updated ${pks.length} rows!` });
      setIsBatchEditOpen(false);
      setSelectedRows([]);
      gridRef.current?.api.deselectAll();
    }
    setTimeout(() => setStatusMessage(null), 3000);
  };

  const columnDefs: ColDef[] = useMemo(() => {
    if (!data || !data.columns || data.columns.length === 0) {
      return [];
    }

    const cols: ColDef[] = [];

    // Checkbox selection column for multi-select
    cols.push({
      headerName: '',
      field: '__select',
      width: 44,
      maxWidth: 44,
      minWidth: 44,
      checkboxSelection: true,
      headerCheckboxSelection: true,
      headerCheckboxSelectionFilteredOnly: true,
      pinned: 'left',
      resizable: false,
      sortable: false,
      filter: false
    });

    data.columns.forEach((col) => {
      const colStruct = structure.find((s) => s.name === col.name);
      const isEnum = isEnumType(colStruct);
      const isMulti = isMultiSelectType(colStruct);
      const isBool =
        colStruct?.dataType.toLowerCase() === 'boolean' ||
        colStruct?.dataType.toLowerCase() === 'bool';
      const enumValues = isBool ? ['true', 'false'] : colStruct?.enumValues || [];

      cols.push({
        field: col.name,
        headerName: col.name,
        sortable: true,
        filter: true,
        resizable: true,
        editable: true, // Double-click to edit!
        cellEditor: isEnum ? EnumCellEditor : undefined,
        cellEditorPopup: isEnum ? true : undefined,
        cellEditorPopupPosition: isEnum ? 'under' : undefined,
        cellEditorParams: isEnum
          ? {
              values: enumValues,
              isMultiSelect: isMulti,
              nullable: colStruct?.nullable !== false
            }
          : undefined,
        cellRenderer: (params: { value: unknown }) => {
          if (params.value === null || params.value === undefined) {
            return <span className="text-[#5c6c75] italic font-mono text-[11px]">null</span>;
          }
          if (Array.isArray(params.value)) {
            return (
              <span className="flex items-center gap-1 font-mono text-xs truncate">
                {params.value.map((v, i) => (
                  <span
                    key={i}
                    className="bg-[#00684a]/40 text-[#00ed64] px-1 py-0.5 rounded text-[10px] border border-[#00ed64]/30"
                  >
                    {String(v)}
                  </span>
                ))}
              </span>
            );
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
      });
    });

    // Actions Column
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

  const onSelectionChanged = (event: SelectionChangedEvent) => {
    setSelectedRows(event.api.getSelectedRows());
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
      className="flex-1 w-full h-full ag-theme-quartz-dark overflow-hidden relative flex flex-col"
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
      <div className="flex-1 w-full h-full">
        <AgGridReact
          ref={gridRef}
          rowData={data.rows}
          columnDefs={columnDefs}
          defaultColDef={{
            resizable: true,
            sortable: true,
            filter: true,
            minWidth: 100
          }}
          rowSelection="multiple"
          suppressRowClickSelection={false}
          animateRows={true}
          enableCellTextSelection={true}
          onCellValueChanged={handleCellValueChanged}
          onCellContextMenu={onCellContextMenu}
          onSelectionChanged={onSelectionChanged}
        />
      </div>

      {/* Multi-Select Floating Toolbar */}
      {selectedRows.length > 0 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 bg-[#1c2d38] border border-[#00ed64]/40 rounded-xl px-4 py-2 shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div className="flex items-center gap-2 pr-2 border-r border-[#3d4f58]">
            <CheckSquare className="w-4 h-4 text-[#00ed64]" />
            <span className="text-xs font-bold text-white">
              {selectedRows.length} {selectedRows.length === 1 ? 'row' : 'rows'} selected
            </span>
          </div>

          <button
            onClick={() => {
              const col = structure[0]?.name || '';
              setBatchEditCol(col);
              setBatchEditVal('');
              setIsBatchEditOpen(true);
            }}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#253746] hover:bg-[#2f4354] text-[#00ed64] rounded text-xs font-semibold transition-colors shadow-sm"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>Batch Edit Field</span>
          </button>

          <button
            onClick={() => {
              navigator.clipboard.writeText(JSON.stringify(selectedRows, null, 2));
              setStatusMessage({ text: `Copied ${selectedRows.length} rows as JSON!` });
              setTimeout(() => setStatusMessage(null), 2500);
            }}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-[#0498ec]" />
            <span>Copy as JSON</span>
          </button>

          <button
            onClick={() => setRowsToDelete(selectedRows)}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#5b0000] hover:bg-[#7a0000] text-[#ffcdc7] rounded text-xs transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Selected</span>
          </button>

          <button
            onClick={() => {
              gridRef.current?.api.deselectAll();
              setSelectedRows([]);
            }}
            className="p-1 hover:bg-[#253746] text-[#889397] hover:text-white rounded ml-1"
            title="Deselect all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Right-Click Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 bg-[#1c2d38] border border-[#3d4f58] rounded-lg shadow-2xl py-1 w-52 text-xs select-none"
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

          {selectedRows.length > 1 && (
            <>
              <div className="border-t border-[#21313c] my-1"></div>
              <button
                onClick={() => {
                  setBatchEditCol(contextMenu.field || structure[0]?.name || '');
                  setBatchEditVal('');
                  setIsBatchEditOpen(true);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-1.5 hover:bg-[#253746] text-[#00ed64] flex items-center gap-2"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span>Batch Edit ({selectedRows.length} rows)</span>
              </button>
            </>
          )}

          <div className="border-t border-[#21313c] my-1"></div>

          <button
            onClick={() => {
              if (selectedRows.length > 1) {
                setRowsToDelete(selectedRows);
              } else {
                setRowToDelete(contextMenu.rowData);
              }
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#5b0000] text-[#db3030] flex items-center gap-2"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>
              {selectedRows.length > 1
                ? `Delete ${selectedRows.length} Selected Rows`
                : 'Delete Row'}
            </span>
          </button>
        </div>
      )}

      {/* Delete Single Row Confirmation Modal */}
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

      {/* Delete Multiple Rows Confirmation Modal */}
      {rowsToDelete && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#db3030] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#db3030]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white">Delete {rowsToDelete.length} Rows</h3>
            </div>

            <p className="text-xs text-[#889397]">
              Are you sure you want to permanently delete these <strong>{rowsToDelete.length}</strong> selected rows? This action cannot be undone.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setRowsToDelete(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleBatchDeleteConfirm}
                className="px-4 py-1.5 bg-[#db3030] hover:bg-[#b91c1c] text-white font-semibold rounded text-xs transition-colors shadow-md"
              >
                Delete {rowsToDelete.length} Rows
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Edit Field Modal */}
      {isBatchEditOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-lg w-full p-5 shadow-2xl space-y-4 font-mono">
            <div className="flex items-center justify-between pb-2 border-b border-[#21313c]">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#00ed64]" />
                <h3 className="text-sm font-bold text-white">
                  Batch Edit ({selectedRows.length} rows)
                </h3>
              </div>
              <button
                onClick={() => setIsBatchEditOpen(false)}
                className="p-1 hover:bg-[#253746] text-[#889397] hover:text-white rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Field Picker */}
            <div className="space-y-1">
              <label className="text-xs text-[#889397]">Select Field to Edit:</label>
              <select
                value={batchEditCol}
                onChange={(e) => {
                  setBatchEditCol(e.target.value);
                  setBatchEditVal('');
                }}
                className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-3 py-2 outline-none cursor-pointer"
              >
                {structure.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name} ({col.dataType})
                  </option>
                ))}
              </select>
            </div>

            {/* Value Input with Enum / Type enforcement */}
            {(() => {
              const selectedColStruct = structure.find((s) => s.name === batchEditCol);
              const isEnum = isEnumType(selectedColStruct);
              const isMulti = isMultiSelectType(selectedColStruct);
              const isBool =
                selectedColStruct?.dataType.toLowerCase() === 'boolean' ||
                selectedColStruct?.dataType.toLowerCase() === 'bool';
              const enumOptions = isBool ? ['true', 'false'] : selectedColStruct?.enumValues || [];

              return (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-[#889397]">New Value:</label>
                    <span className="text-[10px] text-[#5c6c75]">
                      Type: {selectedColStruct?.dataType}
                    </span>
                  </div>

                  {isEnum ? (
                    <div className="border border-[#3d4f58] rounded-lg p-2 bg-[#0c1821]">
                      <EnumDropdown
                        options={enumOptions}
                        value={batchEditVal}
                        isMultiSelect={isMulti}
                        nullable={selectedColStruct?.nullable !== false}
                        onChange={(val) => setBatchEditVal(val)}
                        autoFocus={false}
                      />
                    </div>
                  ) : (
                    <input
                      type="text"
                      value={String(batchEditVal ?? '')}
                      onChange={(e) => setBatchEditVal(e.target.value)}
                      placeholder={`Enter ${selectedColStruct?.dataType} value...`}
                      className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-3 py-2 outline-none"
                    />
                  )}
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#21313c]">
              <button
                onClick={() => setIsBatchEditOpen(false)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleApplyBatchEdit}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-xs transition-colors shadow-md"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Apply to {selectedRows.length} rows</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
