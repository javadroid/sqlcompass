import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Hash, Edit2, Check, X } from 'lucide-react';
import { QueryResult } from '../../types/query.types';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { validateAndCoerceValue, isEnumType, isMultiSelectType } from '../../lib/type-enforcer';
import { EnumDropdown } from './EnumDropdown';

interface RecordCardViewProps {
  data: QueryResult | null;
  isLoading: boolean;
}

export const RecordCardView: React.FC<RecordCardViewProps> = ({ data, isLoading }) => {
  const { structure, updateCell } = useWorkspaceStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [editingField, setEditingField] = useState<string | null>(null);
  const [draftValue, setDraftValue] = useState<unknown>('');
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

  const handleStartEdit = (key: string, val: unknown) => {
    setEditingField(key);
    setDraftValue(val === null || val === undefined ? '' : val);
  };

  const handleSaveEdit = async (row: Record<string, unknown>, key: string, overrideVal?: unknown) => {
    const pk = getPrimaryKey(row);
    if (Object.keys(pk).length === 0) {
      setStatusMessage({ text: 'Cannot update: No primary key detected for this table.', isError: true });
      setTimeout(() => setStatusMessage(null), 3000);
      setEditingField(null);
      return;
    }

    const colStruct = structure.find((s) => s.name === key);
    const valToValidate = overrideVal !== undefined ? overrideVal : draftValue;

    const validation = validateAndCoerceValue(valToValidate, colStruct);
    if (!validation.valid) {
      setStatusMessage({ text: `Validation Error: ${validation.error}`, isError: true });
      setTimeout(() => setStatusMessage(null), 4500);
      return;
    }

    const res = await updateCell(pk, key, validation.value);
    if (!res.success) {
      setStatusMessage({ text: `Update failed: ${res.error}`, isError: true });
    } else {
      setStatusMessage({ text: `Updated ${key} successfully!` });
      setEditingField(null);
    }
    setTimeout(() => setStatusMessage(null), 3000);
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        <span className="w-5 h-5 border-2 border-[#00ed64] border-t-transparent rounded-full animate-spin mr-2"></span>
        Loading record...
      </div>
    );
  }

  if (!data || data.rows.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center text-sm text-[#889397] bg-[#001e2b]">
        No records found
      </div>
    );
  }

  const currentRow = data.rows[currentIndex] || {};
  const total = data.rows.length;

  return (
    <div className="flex-1 flex flex-col bg-[#001e2b] p-4 overflow-hidden relative select-none">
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

      {/* Pagination controls */}
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#21313c]">
        <div className="flex items-center gap-2">
          <Hash className="w-4 h-4 text-[#00ed64]" />
          <span className="text-xs font-semibold text-white">
            Record {currentIndex + 1} of {total}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => {
              setCurrentIndex((prev) => Math.max(0, prev - 1));
              setEditingField(null);
            }}
            disabled={currentIndex === 0}
            className="p-1.5 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded disabled:opacity-30 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              setCurrentIndex((prev) => Math.min(total - 1, prev + 1));
              setEditingField(null);
            }}
            disabled={currentIndex === total - 1}
            className="p-1.5 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded disabled:opacity-30 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Field List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {Object.entries(currentRow).map(([key, val]) => {
          const isEditing = editingField === key;
          const colStruct = structure.find((s) => s.name === key);
          const isEnum = isEnumType(colStruct);
          const isMulti = isMultiSelectType(colStruct);
          const isBool =
            colStruct?.dataType.toLowerCase() === 'boolean' ||
            colStruct?.dataType.toLowerCase() === 'bool';
          const enumOptions = isBool ? ['true', 'false'] : colStruct?.enumValues || [];

          return (
            <div
              key={key}
              className={`p-3 bg-[#1c2d38] border rounded-lg transition-all group ${
                isEditing
                  ? 'border-[#00ed64] ring-1 ring-[#00ed64]/30'
                  : 'border-[#3d4f58] hover:border-[#889397]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-[#889397] font-mono">{key}</span>
                  <span className="text-[10px] text-[#5c6c75] font-sans px-1 bg-[#0c1821] rounded border border-[#21313c]">
                    {colStruct?.dataType || typeof val}
                  </span>
                </div>

                {!isEditing && (
                  <button
                    onClick={() => handleStartEdit(key, val)}
                    className="opacity-0 group-hover:opacity-100 p-1 hover:bg-[#253746] text-[#889397] hover:text-[#00ed64] rounded transition-all cursor-pointer"
                    title="Edit field"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {isEditing ? (
                <div className="relative mt-2">
                  {isEnum ? (
                    <div>
                      <EnumDropdown
                        options={enumOptions}
                        value={draftValue}
                        isMultiSelect={isMulti}
                        nullable={colStruct?.nullable !== false}
                        onChange={(newVal) => handleSaveEdit(currentRow, key, newVal)}
                        onClose={() => setEditingField(null)}
                      />
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={String(draftValue ?? '')}
                        onChange={(e) => setDraftValue(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveEdit(currentRow, key);
                          if (e.key === 'Escape') setEditingField(null);
                        }}
                        className="bg-[#0c1821] border border-[#00ed64] text-xs text-white rounded px-2.5 py-1.5 outline-none flex-1 font-mono"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSaveEdit(currentRow, key)}
                        className="p-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] rounded transition-colors"
                        title="Save"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setEditingField(null)}
                        className="p-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#889397] rounded transition-colors"
                        title="Cancel"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onDoubleClick={() => handleStartEdit(key, val)}
                  className="text-xs font-mono text-white cursor-pointer hover:text-[#00ed64] transition-colors py-0.5"
                  title="Double-click to edit"
                >
                  {val === null || val === undefined ? (
                    <span className="text-[#5c6c75] italic">null</span>
                  ) : Array.isArray(val) ? (
                    <span className="flex items-center gap-1">
                      {val.map((v, i) => (
                        <span
                          key={i}
                          className="bg-[#00684a]/40 text-[#00ed64] px-1 py-0.2 rounded text-[10px] border border-[#00ed64]/30"
                        >
                          {String(v)}
                        </span>
                      ))}
                    </span>
                  ) : typeof val === 'object' ? (
                    JSON.stringify(val)
                  ) : typeof val === 'boolean' ? (
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] ${
                        val ? 'bg-[#00684a] text-[#00ed64]' : 'bg-[#5b0000] text-[#ffcdc7]'
                      }`}
                    >
                      {String(val)}
                    </span>
                  ) : (
                    String(val)
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
