import React, { useState, useEffect } from 'react';
import {
  X,
  Plus,
  ClipboardPaste,
  Code2,
  ListFilter,
  Check,
  AlertCircle,
  Sparkles,
  FileText,
  ChevronDown
} from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { validateAndCoerceValue, isEnumType, isMultiSelectType } from '../../lib/type-enforcer';
import { EnumDropdown } from './EnumDropdown';

export const InsertDataModal: React.FC = () => {
  const {
    isInsertModalOpen,
    closeInsertModal,
    insertInitialData,
    activeTable,
    structure,
    insertRow,
    insertRows
  } = useWorkspaceStore();

  const [mode, setMode] = useState<'form' | 'json'>('json');
  const [formData, setFormData] = useState<Record<string, string>>({});
  const [jsonText, setJsonText] = useState<string>('{}');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [omitPk, setOmitPk] = useState<boolean>(true);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError?: boolean } | null>(null);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // When modal opens or initialData changes (e.g. from Clone Row / Clone Document)
  useEffect(() => {
    if (!isInsertModalOpen) return;

    if (insertInitialData) {
      // Clean initial data if omitPk is true
      const draft: Record<string, unknown> = { ...insertInitialData };
      const pkCols = structure.filter((c) => c.isPrimaryKey).map((c) => c.name);

      if (omitPk) {
        pkCols.forEach((pk) => {
          delete draft[pk];
        });
      }

      setJsonText(JSON.stringify(draft, null, 2));
      const strDraft: Record<string, string> = {};
      Object.entries(draft).forEach(([k, v]) => {
        strDraft[k] = v === null || v === undefined ? '' : String(v);
      });
      setFormData(strDraft);
    } else {
      // Default empty template
      const emptyObj: Record<string, unknown> = {};
      structure.forEach((col) => {
        if (!col.isPrimaryKey) {
          emptyObj[col.name] = col.enumValues ? col.enumValues[0] : '';
        }
      });
      setJsonText(JSON.stringify(emptyObj, null, 2));
      setFormData({});
    }
    setJsonError(null);
  }, [isInsertModalOpen, insertInitialData, structure, omitPk]);

  if (!isInsertModalOpen || !activeTable) {
    return null;
  }

  // Handle "Paste from Clipboard"
  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text || !text.trim()) {
        setStatusMessage({ text: 'Clipboard is empty', isError: true });
        setTimeout(() => setStatusMessage(null), 2500);
        return;
      }

      // Try parsing as JSON
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        // If not standard JSON, check if it's key-value or raw text
        setJsonText(text);
        setMode('json');
        setJsonError('Pasted text is not valid JSON. Please check format.');
        return;
      }

      if (typeof parsed === 'object' && parsed !== null) {
        // Handle single or multiple records
        if (!Array.isArray(parsed) && omitPk) {
          const pkCols = structure.filter((c) => c.isPrimaryKey).map((c) => c.name);
          pkCols.forEach((pk) => {
            delete (parsed as Record<string, unknown>)[pk];
          });
        }

        const formatted = JSON.stringify(parsed, null, 2);
        setJsonText(formatted);
        setJsonError(null);

        // Also sync to form view if it's a single object
        if (!Array.isArray(parsed)) {
          const strMap: Record<string, string> = {};
          Object.entries(parsed as Record<string, unknown>).forEach(([k, v]) => {
            strMap[k] = v === null || v === undefined ? '' : String(v);
          });
          setFormData(strMap);
        }

        setStatusMessage({ text: 'Data pasted from clipboard successfully!' });
        setTimeout(() => setStatusMessage(null), 2500);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setStatusMessage({ text: `Paste failed: ${msg}`, isError: true });
      setTimeout(() => setStatusMessage(null), 3000);
    }
  };

  // Sync JSON text when user edits Form
  const handleFormChange = (field: string, val: string) => {
    const updated = { ...formData, [field]: val };
    setFormData(updated);

    // Update JSON text
    const obj: Record<string, unknown> = {};
    Object.entries(updated).forEach(([k, v]) => {
      if (v.trim() !== '') {
        obj[k] = v;
      }
    });
    setJsonText(JSON.stringify(obj, null, 2));
    setJsonError(null);
  };

  // Sync Form when user edits JSON text
  const handleJsonChange = (text: string) => {
    setJsonText(text);
    try {
      const parsed = JSON.parse(text);
      setJsonError(null);
      if (!Array.isArray(parsed) && typeof parsed === 'object' && parsed !== null) {
        const strMap: Record<string, string> = {};
        Object.entries(parsed).forEach(([k, v]) => {
          strMap[k] = v === null || v === undefined ? '' : String(v);
        });
        setFormData(strMap);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      setJsonError(msg);
    }
  };

  // Submit and Insert
  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      let dataToInsert: unknown;

      if (mode === 'form') {
        const obj: Record<string, unknown> = {};
        for (const col of structure) {
          if (col.isPrimaryKey && omitPk) continue;
          const rawVal = formData[col.name];
          if (rawVal !== undefined && rawVal.trim() !== '') {
            const validation = validateAndCoerceValue(rawVal, col);
            if (!validation.valid) {
              setStatusMessage({
                text: `Validation Error for "${col.name}": ${validation.error}`,
                isError: true
              });
              setIsSubmitting(false);
              return;
            }
            obj[col.name] = validation.value;
          } else if (!col.nullable && !col.defaultValue && !col.isPrimaryKey) {
            setStatusMessage({
              text: `Field "${col.name}" is required and cannot be empty.`,
              isError: true
            });
            setIsSubmitting(false);
            return;
          }
        }
        dataToInsert = obj;
      } else {
        try {
          dataToInsert = JSON.parse(jsonText);
        } catch {
          setStatusMessage({ text: 'Cannot insert: Invalid JSON syntax', isError: true });
          setIsSubmitting(false);
          return;
        }
      }

      if (Array.isArray(dataToInsert)) {
        // Multi-row batch insert
        const res = await insertRows(dataToInsert);
        if (!res.success) {
          setStatusMessage({ text: `Batch insert failed: ${res.error}`, isError: true });
        } else {
          setStatusMessage({ text: `Successfully inserted ${res.count} documents!` });
          setTimeout(() => {
            closeInsertModal();
          }, 1200);
        }
      } else if (typeof dataToInsert === 'object' && dataToInsert !== null) {
        // Single row insert
        const res = await insertRow(dataToInsert as Record<string, unknown>);
        if (!res.success) {
          setStatusMessage({ text: `Insert failed: ${res.error}`, isError: true });
        } else {
          setStatusMessage({ text: 'Document inserted successfully!' });
          setTimeout(() => {
            closeInsertModal();
          }, 1200);
        }
      } else {
        setStatusMessage({ text: 'Please provide a valid JSON object or array of objects', isError: true });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none">
      <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-2xl w-full flex flex-col max-h-[85vh] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-4 bg-[#0c1821] border-b border-[#21313c] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#00684a]/40 border border-[#00ed64]/40 flex items-center justify-center text-[#00ed64]">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <span>Insert Document into</span>
                <span className="text-[#00ed64] font-mono">
                  {activeTable.schema}.{activeTable.name}
                </span>
              </h3>
              <p className="text-[11px] text-[#889397]">
                Paste copied data directly or fill in the field values below
              </p>
            </div>
          </div>

          <button
            onClick={closeInsertModal}
            className="p-1 hover:bg-[#253746] text-[#889397] hover:text-white rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Action Toolbar: View Mode & Paste Button */}
        <div className="px-4 py-2.5 bg-[#16232d] border-b border-[#21313c] flex items-center justify-between flex-wrap gap-2">
          {/* Mode Switcher */}
          <div className="flex items-center gap-1 bg-[#0c1821] p-0.5 rounded-lg border border-[#3d4f58]">
            <button
              onClick={() => setMode('json')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-colors ${
                mode === 'json'
                  ? 'bg-[#00684a] text-[#00ed64]'
                  : 'text-[#889397] hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{`{ } JSON View`}</span>
            </button>
            <button
              onClick={() => setMode('form')}
              className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold transition-colors ${
                mode === 'form'
                  ? 'bg-[#00684a] text-[#00ed64]'
                  : 'text-[#889397] hover:text-white'
              }`}
            >
              <ListFilter className="w-3.5 h-3.5" />
              <span>Form View</span>
            </button>
          </div>

          {/* Right Toolbar Actions */}
          <div className="flex items-center gap-3">
            {/* Omit PK Checkbox */}
            <label className="flex items-center gap-1.5 text-xs text-[#889397] cursor-pointer hover:text-white">
              <input
                type="checkbox"
                checked={omitPk}
                onChange={(e) => setOmitPk(e.target.checked)}
                className="accent-[#00ed64] cursor-pointer"
              />
              <span>Omit Primary Key (Auto-generate)</span>
            </label>

            {/* Paste from Clipboard Button */}
            <button
              onClick={handlePasteFromClipboard}
              className="flex items-center gap-1.5 px-3 py-1 bg-[#253746] hover:bg-[#2f4354] text-[#00ed64] border border-[#00ed64]/40 rounded text-xs font-medium transition-colors shadow-sm"
              title="Paste JSON or document copied from clipboard"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              <span>Paste from Clipboard</span>
            </button>
          </div>
        </div>

        {/* Toast / Status banner */}
        {statusMessage && (
          <div
            className={`px-4 py-2 text-xs font-mono border-b flex items-center gap-2 ${
              statusMessage.isError
                ? 'bg-[#5b0000] border-[#db3030] text-[#ffcdc7]'
                : 'bg-[#00684a] border-[#00ed64] text-white'
            }`}
          >
            {statusMessage.isError ? (
              <AlertCircle className="w-4 h-4 text-[#ffcdc7]" />
            ) : (
              <Check className="w-4 h-4 text-[#00ed64]" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 font-mono text-xs">
          {mode === 'json' ? (
            <div className="flex flex-col h-full space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#889397]">
                <span>Paste or edit JSON (Single document or array of documents):</span>
                {jsonError ? (
                  <span className="text-[#db3030] flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" />
                    {jsonError}
                  </span>
                ) : (
                  <span className="text-[#00ed64] flex items-center gap-1">
                    <Check className="w-3.5 h-3.5" />
                    Valid JSON format
                  </span>
                )}
              </div>

              <textarea
                value={jsonText}
                onChange={(e) => handleJsonChange(e.target.value)}
                placeholder='{\n  "name": "example",\n  "status": "active"\n}'
                className="w-full h-72 bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg p-3 text-xs text-[#00ed64] font-mono outline-none resize-none leading-relaxed"
                spellCheck={false}
              />
            </div>
          ) : (
            <div className="space-y-3">
              {structure.map((col) => {
                if (col.isPrimaryKey && omitPk) {
                  return (
                    <div
                      key={col.name}
                      className="p-2 bg-[#0c1821]/60 rounded border border-[#21313c] flex items-center justify-between opacity-50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-white font-semibold">{col.name}</span>
                        <span className="text-[10px] text-[#00ed64] bg-[#00684a]/40 px-1.5 py-0.2 rounded">
                          PRIMARY KEY
                        </span>
                      </div>
                      <span className="text-[11px] text-[#889397] italic">
                        (Auto-generated by database sequence)
                      </span>
                    </div>
                  );
                }

                const isBool =
                  col.dataType.toLowerCase() === 'boolean' ||
                  col.dataType.toLowerCase() === 'bool';
                const hasEnum = Array.isArray(col.enumValues) && col.enumValues.length > 0;
                const isMulti = isMultiSelectType(col);
                const enumOptions = isBool ? ['true', 'false'] : col.enumValues || [];

                return (
                  <div key={col.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-semibold text-[#e8edeb] flex items-center gap-2">
                        <span>{col.name}</span>
                        {col.isPrimaryKey && (
                          <span className="text-[10px] text-[#00ed64] bg-[#00684a]/40 px-1.5 py-0.2 rounded font-sans">
                            PK
                          </span>
                        )}
                        {!col.nullable && !col.defaultValue && (
                          <span className="text-[10px] text-[#db3030] font-sans">*required</span>
                        )}
                      </label>
                      <span className="text-[10px] text-[#5c6c75]">
                        {col.dataType} {col.defaultValue ? `(default: ${col.defaultValue})` : ''}
                      </span>
                    </div>

                    {isMulti && (hasEnum || isBool) ? (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveDropdown(activeDropdown === col.name ? null : col.name)
                          }
                          className="w-full bg-[#0c1821] border border-[#3d4f58] hover:border-[#00ed64] text-xs text-white rounded px-3 py-2 outline-none flex items-center justify-between cursor-pointer"
                        >
                          <span className="truncate">
                            {formData[col.name] ? formData[col.name] : '(Select multi-values...)'}
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-[#889397]" />
                        </button>
                        {activeDropdown === col.name && (
                          <div className="absolute top-full left-0 mt-1 z-50">
                            <EnumDropdown
                              options={enumOptions}
                              value={formData[col.name] ? formData[col.name].split(',') : []}
                              isMultiSelect={true}
                              nullable={col.nullable !== false}
                              onChange={(val) => {
                                const strVal = Array.isArray(val)
                                  ? val.join(',')
                                  : val === null
                                  ? ''
                                  : String(val);
                                handleFormChange(col.name, strVal);
                                setActiveDropdown(null);
                              }}
                              onClose={() => setActiveDropdown(null)}
                            />
                          </div>
                        )}
                      </div>
                    ) : hasEnum || isBool ? (
                      <select
                        value={formData[col.name] || ''}
                        onChange={(e) => handleFormChange(col.name, e.target.value)}
                        className="bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-3 py-2 outline-none cursor-pointer"
                      >
                        <option value="">(null / default)</option>
                        {enumOptions.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        placeholder={col.defaultValue ? `default: ${col.defaultValue}` : 'value'}
                        value={formData[col.name] || ''}
                        onChange={(e) => handleFormChange(col.name, e.target.value)}
                        className="bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] text-xs text-white rounded px-3 py-2 outline-none font-mono"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3 bg-[#0c1821] border-t border-[#21313c] flex items-center justify-between">
          <div className="text-[11px] text-[#889397]">
            {mode === 'json' ? (
              <span>Supports pasting single object or multiple rows `[...]`</span>
            ) : (
              <span>Leave blank to use table column defaults</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={closeInsertModal}
              disabled={isSubmitting}
              className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={isSubmitting || (mode === 'json' && !!jsonError)}
              className="flex items-center gap-1.5 px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-xs transition-colors shadow-md disabled:opacity-50 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isSubmitting ? 'Inserting...' : 'Insert Document'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
