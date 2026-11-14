import React from 'react';
import { Key, ShieldAlert, Check, X } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspace.store';

export const StructureView: React.FC = () => {
  const { structure, indexes, foreignKeys, activeTable } = useWorkspaceStore();

  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-[#001e2b] text-xs">
      {/* Columns Section */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#889397] mb-2 flex items-center justify-between">
          <span>Columns ({structure.length})</span>
          <span className="text-[11px] font-mono text-[#00ed64] lowercase">
            table: {activeTable?.schema}.{activeTable?.name}
          </span>
        </h3>

        <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-lg overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0c1821] border-b border-[#3d4f58] text-[#889397] text-[11px] uppercase">
                <th className="py-2.5 px-3">PK</th>
                <th className="py-2.5 px-3">Column Name</th>
                <th className="py-2.5 px-3">Data Type</th>
                <th className="py-2.5 px-3">Nullable</th>
                <th className="py-2.5 px-3">Default Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#21313c] font-mono">
              {structure.map((col) => (
                <tr key={col.name} className="hover:bg-[#253746] transition-colors">
                  <td className="py-2 px-3">
                    {col.isPrimaryKey ? (
                      <span title="Primary Key">
                        <Key className="w-3.5 h-3.5 text-[#00ed64]" />
                      </span>
                    ) : null}
                  </td>
                  <td className="py-2 px-3 font-semibold text-white">{col.name}</td>
                  <td className="py-2 px-3 text-[#0498ec]">{col.dataType}</td>
                  <td className="py-2 px-3">
                    {col.nullable ? (
                      <span className="text-[#889397]">YES</span>
                    ) : (
                      <span className="text-[#db3030] font-semibold">NOT NULL</span>
                    )}
                  </td>
                  <td className="py-2 px-3 text-[#889397]">
                    {col.defaultValue || <span className="text-[#5c6c75] italic">none</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Indexes Section */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#889397] mb-2">
          Indexes ({indexes.length})
        </h3>
        <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-lg overflow-hidden shadow-sm">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#0c1821] border-b border-[#3d4f58] text-[#889397] text-[11px] uppercase">
                <th className="py-2.5 px-3">Index Name</th>
                <th className="py-2.5 px-3">Columns</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Unique</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#21313c] font-mono">
              {indexes.map((idx) => (
                <tr key={idx.name} className="hover:bg-[#253746] transition-colors">
                  <td className="py-2 px-3 text-white font-semibold">{idx.name}</td>
                  <td className="py-2 px-3 text-[#00ed64]">{idx.columns.join(', ')}</td>
                  <td className="py-2 px-3 text-[#889397]">{idx.type}</td>
                  <td className="py-2 px-3">
                    {idx.isUnique ? (
                      <span className="text-[#00ed64]">UNIQUE</span>
                    ) : (
                      <span className="text-[#889397]">NO</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Foreign Keys Section */}
      {foreignKeys.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#889397] mb-2">
            Foreign Keys ({foreignKeys.length})
          </h3>
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-lg overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#0c1821] border-b border-[#3d4f58] text-[#889397] text-[11px] uppercase">
                  <th className="py-2.5 px-3">Constraint</th>
                  <th className="py-2.5 px-3">Column</th>
                  <th className="py-2.5 px-3">References</th>
                  <th className="py-2.5 px-3">On Delete</th>
                  <th className="py-2.5 px-3">On Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#21313c] font-mono">
                {foreignKeys.map((fk) => (
                  <tr key={fk.name} className="hover:bg-[#253746] transition-colors">
                    <td className="py-2 px-3 text-white font-semibold">{fk.name}</td>
                    <td className="py-2 px-3 text-[#00ed64]">{fk.columns.join(', ')}</td>
                    <td className="py-2 px-3 text-[#0498ec]">
                      {fk.referencedTable} ({fk.referencedColumns.join(', ')})
                    </td>
                    <td className="py-2 px-3 text-[#889397]">{fk.onDelete}</td>
                    <td className="py-2 px-3 text-[#889397]">{fk.onUpdate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
