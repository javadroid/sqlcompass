import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Hash } from 'lucide-react';
import { QueryResult } from '../../types/query.types';

interface RecordCardViewProps {
  data: QueryResult | null;
  isLoading: boolean;
}

export const RecordCardView: React.FC<RecordCardViewProps> = ({ data, isLoading }) => {
  const [currentIndex, setCurrentIndex] = useState(0);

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
    <div className="flex-1 flex flex-col bg-[#001e2b] p-4 overflow-hidden">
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
            onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
            disabled={currentIndex === 0}
            className="p-1.5 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded disabled:opacity-30"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCurrentIndex((prev) => Math.min(total - 1, prev + 1))}
            disabled={currentIndex === total - 1}
            className="p-1.5 bg-[#1c2d38] hover:bg-[#253746] text-[#e8edeb] border border-[#3d4f58] rounded disabled:opacity-30"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Field List */}
      <div className="flex-1 overflow-y-auto space-y-2">
        {Object.entries(currentRow).map(([key, val]) => (
          <div
            key={key}
            className="flex items-center justify-between p-2.5 bg-[#1c2d38] border border-[#3d4f58] rounded-lg"
          >
            <span className="text-xs font-semibold text-[#889397] font-mono">{key}</span>
            <span className="text-xs font-mono text-white max-w-xl truncate">
              {val === null || val === undefined ? (
                <span className="text-[#5c6c75] italic">null</span>
              ) : typeof val === 'object' ? (
                JSON.stringify(val)
              ) : (
                String(val)
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
