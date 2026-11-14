import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Edit2,
  Trash2,
  Plus,
  X,
  AlertTriangle,
  Save,
  CopyPlus
} from 'lucide-react';
import { QueryResult } from '../../types/query.types';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { validateAndCoerceValue, isEnumType, isMultiSelectType } from '../../lib/type-enforcer';
import { EnumDropdown } from './EnumDropdown';

interface JsonDocumentViewProps {
  data: QueryResult | null;
  isLoading: boolean;
}

export const JsonDocumentView: React.FC<JsonDocumentViewProps> = ({ data, isLoading }) => {
  const { structure, updateCell, deleteRow, activeTable, openInsertModal } =
    useWorkspaceStore();

  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [editingDocIndex, setEditingDocIndex] = useState<number | null>(null);
  const [editingField, setEditingField] = useState<{ rowIndex: number; field: string } | null>(null);
  const [activeDropdownField, setActiveDropdownField] = useState<string | null>(null);
  const [fieldDraftValue, setFieldDraftValue] = useState<string>('');
  const [docDraftValues, setDocDraftValues] = useState<Record<string, unknown>>({});
  const [docToDelete, setDocToDelete] = useState<Record<string, unknown> | null>(null);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);

  const getPrimaryKey = (row: Record<string, unknown>): Record<string, unknown> => {
    const pkCols = structure.filter((c) => c.isPrimaryKey);
    const pk: Record<string, unknown> = {};

    if (pkCols.length > 0) {
      pkCols.forEach((c) => {
        pk[c.name] = row[c.name];
      });
    } else {
      const idCol = structure.find((c) => c.name.toLowerCase() === 'id') || structure[0];
      if (idCol && row[idCol.name] !== undefined) {
        pk[idCol.name] = row[idCol.name];
      }
    }
    return pk;
  };

  const handleCopy = (row: Record<string, unknown>, index: number) => {
    navigator.clipboard.writeText(JSON.stringify(row, null, 2));
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 1500);
  };

  // Start single-field inline edit on double click
  const handleStartFieldEdit = (rowIndex: number, field: string, initialVal: unknown) => {
    setEditingDocIndex(null);
    setEditingField({ rowIndex, field });
    setFieldDraftValue(initialVal === null || initialVal === undefined ? '' : String(initialVal));
  };

  // Save single field inline edit
  const handleSaveFieldEdit = async (row: Record<string, unknown>, field: string, overrideValue?: unknown) => {
    const pk = getPrimaryKey(row);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot update: No primary key detected for this table.', isError: true });
      setTimeout(() => setStatusMessage(null), 3000);
      setEditingField(null);
      return;
    }

    const colStruct = structure.find((s) => s.name === field);
    const valueToValidate = overrideValue !== undefined ? overrideValue : fieldDraftValue;
    const validation = validateAndCoerceValue(valueToValidate, colStruct);
    if (!validation.valid) {
      setStatusMessage({ text: `Validation Error: ${validation.error}`, isError: true });
      setTimeout(() => setStatusMessage(null), 4500);
      return;
    }

    const res = await updateCell(pk, field, validation.value);
    if (!res.success) {
      setStatusMessage({ text: `Update failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: `Updated ${field} successfully!` });
      setEditingField(null);
    }
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // Start full document edit mode
  const handleStartDocEdit = (row: Record<string, unknown>, idx: number) => {
    setEditingField(null);
    setEditingDocIndex(idx);
    setDocDraftValues({ ...row });
  };

  // Save full document edit
  const handleSaveDocEdit = async (originalRow: Record<string, unknown>) => {
    const pk = getPrimaryKey(originalRow);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot update: No primary key found for this table.', isError: true });
      setTimeout(() => setStatusMessage(null), 3000);
      setEditingDocIndex(null);
      return;
    }

    // Pre-validate all changes
    const validatedUpdates: { col: string; value: unknown }[] = [];
    for (const [col, newVal] of Object.entries(docDraftValues)) {
      if (newVal !== originalRow[col]) {
        const colStruct = structure.find((s) => s.name === col);
        const validation = validateAndCoerceValue(newVal, colStruct);
        if (!validation.valid) {
          setStatusMessage({ text: `Validation failed on "${col}": ${validation.error}`, isError: true });
          setTimeout(() => setStatusMessage(null), 4500);
          return;
        }
        validatedUpdates.push({ col, value: validation.value });
      }
    }

    let hasError = false;
    for (const update of validatedUpdates) {
      const res = await updateCell(pk, update.col, update.value);
      if (!res.success) {
        setStatusMessage({ text: `Update failed on ${update.col}: ${res.error}`, isError: true });
        hasError = true;
        break;
      }
    }

    if (!hasError) {
      setStatusMessage({ text: 'Document updated successfully!' });
      setEditingDocIndex(null);
    }
    setTimeout(() => setStatusMessage(null), 3000);
  };

  // Confirm Delete
  const handleDeleteConfirm = async () => {
    if (!docToDelete) return;
    const pk = getPrimaryKey(docToDelete);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot delete: No primary key found.', isError: true });
      setDocToDelete(null);
      return;
    }

    const res = await deleteRow(pk);
    if (!res.success) {
      setStatusMessage({ text: `Delete failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: 'Document deleted successfully!' });
    }
    setDocToDelete(null);
    setTimeout(() => setStatusMessage(null), 3000);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        <span className="w-5 h-5 border-2 border-[#00ed64] border-t-transparent rounded-full animate-spin mr-2"></span>
        Loading documents...
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        <p>No documents found</p>
        <p className="text-xs text-[#5c6c75] mt-1">Try resetting the filter or inserting a document</p>
        <button
          onClick={() => openInsertModal()}
          className="mt-3 flex items-center gap-1.5 px-3 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-semibold text-xs rounded transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Insert Document</span>
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#001e2b] overflow-hidden select-none">
      {/* Top MongoDB Compass Document Toolbar */}
      <div className="bg-[#1c2d38] border-b border-[#21313c] px-4 py-2 flex items-center justify-between text-xs flex-shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => openInsertModal()}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-semibold rounded transition-colors shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Data</span>
          </button>
          <span className="text-xs text-[#889397] ml-2">
            Showing <strong className="text-white">1 - {data.rows.length}</strong> of{' '}
            <strong className="text-white">{data.rowCount || data.rows.length}</strong> documents
          </span>
        </div>
        <div className="text-[11px] text-[#5c6c75]">
          Double-click any field value to edit inline
        </div>
      </div>

      {/* Toast Notification */}
      {statusMessage && (
        <div
          className={`fixed top-4 right-5 z-50 px-3.5 py-2 rounded-lg text-xs font-mono shadow-2xl border animate-in fade-in duration-200 ${
            statusMessage.isError
              ? 'bg-[#5b0000] border-[#db3030] text-[#ffcdc7]'
              : 'bg-[#00684a] border-[#00ed64] text-white'
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {/* Document List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 font-mono text-xs">
        {data.rows.map((row, idx) => {
          const isDocEditing = editingDocIndex === idx;
          const pk = getPrimaryKey(row);
          const pkLabel = Object.entries(pk)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');

          return (
            <div
              key={idx}
              className={`bg-[#1c2d38] border rounded-lg p-3.5 transition-all shadow-sm relative group ${
                isDocEditing ? 'border-[#00ed64] ring-1 ring-[#00ed64]/30' : 'border-[#3d4f58] hover:border-[#889397]'
              }`}
            >
              {/* Document Header */}
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#21313c]">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[#00ed64] font-bold tracking-wide">
                    Document #{idx + 1}
                  </span>
                  {pkLabel && (
                    <span className="text-[10px] text-[#889397] bg-[#0c1821] px-2 py-0.5 rounded border border-[#21313c]">
                      {pkLabel}
                    </span>
                  )}
                </div>

                {/* Compass Action Icons */}
                <div className="flex items-center gap-1">
                  {isDocEditing ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleSaveDocEdit(row)}
                        className="flex items-center gap-1 px-2.5 py-1 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-[11px] transition-colors"
                      >
                        <Save className="w-3 h-3" />
                        <span>Update</span>
                      </button>
                      <button
                        onClick={() => setEditingDocIndex(null)}
                        className="px-2.5 py-1 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-[11px] transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => handleStartDocEdit(row, idx)}
                        className="p-1.5 hover:bg-[#253746] text-[#889397] hover:text-[#00ed64] rounded transition-colors"
                        title="Edit entire document"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleCopy(row, idx)}
                        className="p-1.5 hover:bg-[#253746] text-[#889397] hover:text-white rounded transition-colors"
                        title="Copy JSON document"
                      >
                        {copiedIndex === idx ? (
                          <Check className="w-3.5 h-3.5 text-[#00ed64]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        onClick={() => openInsertModal(row)}
                        className="p-1.5 hover:bg-[#253746] text-[#889397] hover:text-[#00ed64] rounded transition-colors"
                        title="Clone Document (Add Data)"
                      >
                        <CopyPlus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setDocToDelete(row)}
                        className="p-1.5 hover:bg-[#5b0000] text-[#889397] hover:text-[#db3030] rounded transition-colors"
                        title="Delete document"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Document Fields */}
              <div className="space-y-1.5 pl-1">
                {Object.entries(row).map(([key, val]) => {
                  const isFieldEditing =
                    editingField?.rowIndex === idx && editingField?.field === key;
                  const colStruct = structure.find((s) => s.name === key);
                  const isBool =
                    colStruct?.dataType.toLowerCase() === 'boolean' ||
                    colStruct?.dataType.toLowerCase() === 'bool';
                  const hasEnum =
                    colStruct?.enumValues && colStruct.enumValues.length > 0;
                  const enumOptions = isBool
                    ? ['true', 'false']
                    : colStruct?.enumValues || [];

                  const isMulti = isMultiSelectType(colStruct);

                  return (
                    <div
                      key={key}
                      className="flex items-center gap-2 py-0.5 hover:bg-[#253746]/40 px-1 rounded transition-colors"
                    >
                      {/* Field Key */}
                      <span className="text-[#e8edeb] font-semibold min-w-[120px] truncate">
                        {key}:
                      </span>

                      {/* Field Type Badge */}
                      <span className="text-[10px] text-[#5c6c75] font-sans px-1 bg-[#0c1821] rounded border border-[#21313c]">
                        {colStruct?.dataType || typeof val}
                      </span>

                      {/* Value Display or Edit */}
                      {isDocEditing ? (
                        // Document Edit Mode
                        <div className="flex-1 max-w-md relative">
                          {hasEnum || isBool ? (
                            <div>
                              <button
                                type="button"
                                onClick={() =>
                                  setActiveDropdownField(
                                    activeDropdownField === `${idx}-${key}` ? null : `${idx}-${key}`
                                  )
                                }
                                className="bg-[#0c1821] border border-[#3d4f58] hover:border-[#00ed64] text-xs text-white rounded px-2.5 py-1.5 outline-none w-full text-left flex items-center justify-between cursor-pointer"
                              >
                                <span className="truncate">
                                  {docDraftValues[key] === null || docDraftValues[key] === undefined ? (
                                    <span className="text-[#5c6c75] italic">null</span>
                                  ) : Array.isArray(docDraftValues[key]) ? (
                                    (docDraftValues[key] as string[]).join(', ') || '(empty)'
                                  ) : (
                                    String(docDraftValues[key])
                                  )}
                                </span>
                                <ChevronDown className="w-3.5 h-3.5 text-[#889397] flex-shrink-0" />
                              </button>

                              {activeDropdownField === `${idx}-${key}` && (
                                <div className="absolute top-full left-0 mt-1 z-50">
                                  <EnumDropdown
                                    options={enumOptions}
                                    value={docDraftValues[key]}
                                    isMultiSelect={isMulti}
                                    nullable={colStruct?.nullable !== false}
                                    onChange={(newVal) => {
                                      setDocDraftValues({
                                        ...docDraftValues,
                                        [key]: newVal
                                      });
                                      setActiveDropdownField(null);
                                    }}
                                    onClose={() => setActiveDropdownField(null)}
                                  />
                                </div>
                              )}
                            </div>
                          ) : (
                            <input
                              type="text"
                              value={String(docDraftValues[key] ?? '')}
                              onChange={(e) =>
                                setDocDraftValues({
                                  ...docDraftValues,
                                  [key]: e.target.value
                                })
                              }
                              className="bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-2 py-1 outline-none w-full font-mono"
                            />
                          )}
                        </div>
                      ) : isFieldEditing ? (
                        // Single-Field Inline Edit Mode
                        <div className="flex items-center gap-1.5 flex-1 max-w-md relative">
                          {hasEnum || isBool ? (
                            <div className="flex-1">
                              <EnumDropdown
                                options={enumOptions}
                                value={fieldDraftValue}
                                isMultiSelect={isMulti}
                                nullable={colStruct?.nullable !== false}
                                onChange={(selectedVal) => {
                                  handleSaveFieldEdit(row, key, selectedVal);
                                }}
                                onClose={() => setEditingField(null)}
                              />
                            </div>
                          ) : (
                            <>
                              <input
                                type="text"
                                value={fieldDraftValue}
                                onChange={(e) => setFieldDraftValue(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') handleSaveFieldEdit(row, key);
                                  if (e.key === 'Escape') setEditingField(null);
                                }}
                                className="bg-[#0c1821] border border-[#00ed64] text-xs text-white rounded px-2 py-1 outline-none flex-1 font-mono"
                                autoFocus
                              />
                              <button
                                onClick={() => handleSaveFieldEdit(row, key)}
                                className="p-1 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] rounded transition-colors"
                                title="Save"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => setEditingField(null)}
                                className="p-1 bg-[#253746] hover:bg-[#2f4354] text-[#889397] rounded transition-colors"
                                title="Cancel"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        // Normal Field Display (Double-click to edit)
                        <div
                          onDoubleClick={() => handleStartFieldEdit(idx, key, val)}
                          className="flex-1 cursor-pointer hover:bg-[#0c1821] px-1.5 py-0.5 rounded border border-transparent hover:border-[#3d4f58] transition-colors truncate"
                          title="Double-click to edit"
                        >
                          {renderValue(val)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation Modal */}
      {docToDelete && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-[#db3030]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-white uppercase">
                Delete Document
              </h3>
            </div>

            <p className="text-xs text-[#889397]">
              Are you sure you want to permanently delete this document/row from{' '}
              <strong className="text-white font-mono">
                {activeTable?.schema}.{activeTable?.name}
              </strong>
              ? This action cannot be reversed.
            </p>

            <div className="bg-[#0c1821] p-3 rounded border border-[#3d4f58] text-xs font-mono text-[#00ed64] max-h-36 overflow-y-auto">
              {JSON.stringify(getPrimaryKey(docToDelete), null, 2)}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setDocToDelete(null)}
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

function renderValue(val: unknown): React.ReactNode {
  if (val === null || val === undefined) {
    return <span className="text-[#5c6c75] italic">null</span>;
  }
  if (typeof val === 'string') {
    return <span className="text-[#00ed64]">"{val}"</span>;
  }
  if (typeof val === 'number') {
    return <span className="text-[#0498ec]">{val}</span>;
  }
  if (typeof val === 'boolean') {
    return (
      <span
        className={`px-1.5 py-0.5 rounded text-[10px] ${
          val ? 'bg-[#00684a] text-[#00ed64]' : 'bg-[#5b0000] text-[#ffcdc7]'
        }`}
      >
        {String(val)}
      </span>
    );
  }
  if (typeof val === 'object') {
    return <span className="text-[#c1c7c6]">{JSON.stringify(val)}</span>;
  }
  return <span className="text-white">{String(val)}</span>;
}
