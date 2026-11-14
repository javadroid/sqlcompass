import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Check, X, Search, ChevronDown, ListFilter } from 'lucide-react';

export interface EnumDropdownProps {
  options: string[];
  value: unknown;
  isMultiSelect?: boolean;
  nullable?: boolean;
  placeholder?: string;
  onChange: (val: string | string[] | null) => void;
  onClose?: () => void;
  className?: string;
  autoFocus?: boolean;
}

export const EnumDropdown: React.FC<EnumDropdownProps> = ({
  options,
  value,
  isMultiSelect = false,
  nullable = true,
  placeholder = 'Select value...',
  onChange,
  onClose,
  className = '',
  autoFocus = true
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>(() => {
    if (isMultiSelect) {
      if (Array.isArray(value)) return value.map(String);
      if (typeof value === 'string' && value.trim() !== '') {
        if (value.startsWith('{') && value.endsWith('}')) {
          return value.slice(1, -1).split(',').map((s) => s.replace(/^["']|["']$/g, '').trim()).filter(Boolean);
        }
        return value.split(',').map((s) => s.trim()).filter(Boolean);
      }
      return [];
    }
    return [];
  });

  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (autoFocus && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [autoFocus]);

  // Filter options by search term
  const filteredOptions = useMemo(() => {
    if (!searchTerm.trim()) return options;
    const lower = searchTerm.toLowerCase();
    return options.filter((opt) => opt.toLowerCase().includes(lower));
  }, [options, searchTerm]);

  // Single select click
  const handleSingleSelect = (opt: string | null) => {
    onChange(opt);
    if (onClose) onClose();
  };

  // Multi select toggle
  const handleToggleMulti = (opt: string) => {
    const next = selectedItems.includes(opt)
      ? selectedItems.filter((i) => i !== opt)
      : [...selectedItems, opt];
    setSelectedItems(next);
  };

  const handleSelectAll = () => {
    setSelectedItems([...options]);
  };

  const handleClearAll = () => {
    setSelectedItems([]);
  };

  const handleApplyMulti = () => {
    onChange(selectedItems.length === 0 && nullable ? null : selectedItems);
    if (onClose) onClose();
  };

  return (
    <div
      ref={containerRef}
      className={`bg-[#1c2d38] border border-[#3d4f58] rounded-lg shadow-2xl p-2 min-w-[220px] max-w-sm text-xs font-mono select-none z-50 animate-in fade-in zoom-in-95 duration-100 ${className}`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Search Input */}
      <div className="relative mb-2">
        <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-[#889397]" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search enum options..."
          className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded pl-7 pr-2 py-1 text-xs text-white outline-none"
        />
        {searchTerm && (
          <button
            onClick={() => setSearchTerm('')}
            className="absolute right-2 top-2 text-[#889397] hover:text-white"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Multi-Select Toolbar */}
      {isMultiSelect && (
        <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#21313c] text-[11px]">
          <span className="text-[#00ed64] font-semibold">
            {selectedItems.length} of {options.length} selected
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleSelectAll}
              className="px-1.5 py-0.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-[10px]"
            >
              All
            </button>
            <button
              onClick={handleClearAll}
              className="px-1.5 py-0.5 bg-[#253746] hover:bg-[#2f4354] text-[#889397] hover:text-white rounded text-[10px]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Selected Items Badges (for Multi-Select) */}
      {isMultiSelect && selectedItems.length > 0 && (
        <div className="flex flex-wrap gap-1 mb-2 max-h-20 overflow-y-auto p-1 bg-[#0c1821] rounded border border-[#21313c]">
          {selectedItems.map((item) => (
            <span
              key={item}
              className="flex items-center gap-1 bg-[#00684a]/60 text-[#00ed64] px-1.5 py-0.5 rounded text-[10px] border border-[#00ed64]/30"
            >
              <span className="truncate max-w-[120px]">{item}</span>
              <button
                onClick={() => handleToggleMulti(item)}
                className="hover:text-white"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Options List */}
      <div className="max-h-48 overflow-y-auto space-y-0.5">
        {/* Null option (for single select when nullable) */}
        {!isMultiSelect && nullable && !searchTerm && (
          <div
            onClick={() => handleSingleSelect(null)}
            className={`flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer transition-colors ${
              value === null || value === undefined
                ? 'bg-[#00684a] text-white font-bold'
                : 'hover:bg-[#253746] text-[#889397] italic'
            }`}
          >
            <span>(null)</span>
            {(value === null || value === undefined) && <Check className="w-3.5 h-3.5 text-[#00ed64]" />}
          </div>
        )}

        {filteredOptions.length === 0 ? (
          <div className="px-2 py-3 text-center text-[#5c6c75] text-xs">
            No matching options
          </div>
        ) : (
          filteredOptions.map((opt) => {
            const isChecked = isMultiSelect
              ? selectedItems.includes(opt)
              : String(value) === String(opt);

            return (
              <div
                key={opt}
                onClick={() => (isMultiSelect ? handleToggleMulti(opt) : handleSingleSelect(opt))}
                className={`flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer transition-colors ${
                  isChecked
                    ? 'bg-[#00684a]/50 text-white font-medium border border-[#00ed64]/40'
                    : 'hover:bg-[#253746] text-[#e8edeb]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  {isMultiSelect ? (
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {}} // handled by parent div onClick
                      className="accent-[#00ed64] cursor-pointer"
                    />
                  ) : (
                    <span className="w-2 h-2 rounded-full border border-[#889397] flex items-center justify-center">
                      {isChecked && <span className="w-1.5 h-1.5 rounded-full bg-[#00ed64]" />}
                    </span>
                  )}
                  <span className="truncate">{opt}</span>
                </div>

                {!isMultiSelect && isChecked && (
                  <Check className="w-3.5 h-3.5 text-[#00ed64] flex-shrink-0" />
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Multi-Select Action Footer */}
      {isMultiSelect && (
        <div className="flex items-center justify-end gap-2 pt-2 mt-2 border-t border-[#21313c]">
          {onClose && (
            <button
              onClick={onClose}
              className="px-2.5 py-1 bg-[#253746] hover:bg-[#2f4354] text-[#889397] hover:text-white rounded text-[11px]"
            >
              Cancel
            </button>
          )}
          <button
            onClick={handleApplyMulti}
            className="flex items-center gap-1 px-3 py-1 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-[11px] shadow-sm transition-colors"
          >
            <Check className="w-3 h-3" />
            <span>Apply ({selectedItems.length})</span>
          </button>
        </div>
      )}
    </div>
  );
};
