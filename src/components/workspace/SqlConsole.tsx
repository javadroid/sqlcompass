import React, { useState } from 'react';
import Editor from '@monaco-editor/react';
import { Play, X, Terminal, CheckCircle2, AlertCircle } from 'lucide-react';
import { useWorkspaceStore } from '../../stores/workspace.store';
import { QueryResult } from '../../types/query.types';
import { TableView } from './TableView';

export const SqlConsole: React.FC = () => {
  const { isConsoleOpen, toggleConsole, runRawQuery, activeTable } = useWorkspaceStore();
  const [sql, setSql] = useState<string>(
    `SELECT * FROM "${activeTable?.schema || 'public'}"."${activeTable?.name || 'users'}" LIMIT 50;`
  );
  const [result, setResult] = useState<QueryResult | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  if (!isConsoleOpen) return null;

  const handleExecute = async () => {
    setIsRunning(true);
    try {
      const res = await runRawQuery(sql);
      setResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setResult({
        columns: [],
        rows: [],
        rowCount: 0,
        executionTimeMs: 0,
        query: sql,
        error: msg
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="h-80 bg-[#1c2d38] border-t-2 border-[#00ed64] flex flex-col shadow-2xl z-20 flex-shrink-0">
      {/* Console Header */}
      <div className="h-9 bg-[#0c1821] border-b border-[#3d4f58] flex items-center justify-between px-3 select-none">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#00ed64]" />
          <span className="text-xs font-semibold text-white font-mono">SQL Query Console</span>
          {result && !result.error && (
            <span className="text-[11px] text-[#889397] font-mono flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#00ed64]" />
              {result.rowCount} rows ({result.executionTimeMs}ms)
            </span>
          )}
          {result?.error && (
            <span className="text-[11px] text-[#db3030] font-mono flex items-center gap-1">
              <AlertCircle className="w-3 h-3 text-[#db3030]" />
              Error
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleExecute}
            disabled={isRunning || !sql.trim()}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-semibold text-xs rounded transition-colors shadow-sm disabled:opacity-50"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{isRunning ? 'Running...' : 'Run Query (Ctrl+Enter)'}</span>
          </button>
          <button
            onClick={toggleConsole}
            className="p-1 text-[#889397] hover:text-white rounded hover:bg-[#253746] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Editor & Output Split */}
      <div className="flex-1 flex overflow-hidden">
        {/* Editor Area */}
        <div className="w-1/2 border-r border-[#3d4f58] h-full">
          <Editor
            height="100%"
            defaultLanguage="sql"
            theme="vs-dark"
            value={sql}
            onChange={(val) => setSql(val || '')}
            options={{
              minimap: { enabled: false },
              fontSize: 13,
              fontFamily: '"Source Code Pro", Menlo, Monaco, monospace',
              lineNumbers: 'on',
              scrollBeyondLastLine: false,
              automaticLayout: true
            }}
          />
        </div>

        {/* Query Result Grid Area */}
        <div className="w-1/2 h-full flex flex-col bg-[#001e2b] overflow-hidden">
          {result?.error ? (
            <div className="p-4 text-xs font-mono text-[#ffcdc7] bg-[#5b0000] border-l-4 border-[#db3030] m-3 rounded">
              <strong>Query Error:</strong>
              <pre className="mt-1 whitespace-pre-wrap">{result.error}</pre>
            </div>
          ) : result ? (
            <TableView data={result} isLoading={isRunning} />
          ) : (
            <div className="flex-1 flex items-center justify-center text-xs text-[#5c6c75] font-mono">
              Press "Run Query" or Ctrl+Enter to see results
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
