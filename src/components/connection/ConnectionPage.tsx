import React, { useState, useEffect } from 'react';
import {
  Compass,
  Star,
  Trash2,
  ArrowRight,
  Database,
  ChevronDown,
  ChevronUp,
  Tag,
  Palette,
  Edit2,
  X,
  Check,
  ShieldAlert
} from 'lucide-react';
import { useConnectionStore } from '../../stores/connection.store';
import { SavedConnection, EnvironmentTag } from '../../types/connection.types';
import { sqlCompass } from '../../lib/electron-api';

const PRESET_COLORS = [
  { name: 'Green', hex: '#00ed64' },
  { name: 'Red', hex: '#db3030' },
  { name: 'Orange', hex: '#f59e0b' },
  { name: 'Blue', hex: '#0498ec' },
  { name: 'Purple', hex: '#a855f7' },
  { name: 'Pink', hex: '#ec4899' },
  { name: 'Slate', hex: '#64748b' }
];

const PRESET_TAGS: { id: EnvironmentTag; label: string; color: string }[] = [
  { id: 'development', label: 'Development', color: '#00ed64' },
  { id: 'staging', label: 'Staging', color: '#f59e0b' },
  { id: 'production', label: 'Production', color: '#db3030' },
  { id: 'testing', label: 'Testing', color: '#a855f7' }
];

export const ConnectionPage: React.FC = () => {
  const {
    connect,
    loadSavedConnections,
    savedConnections,
    deleteConnection,
    saveConnection,
    isLoading,
    status
  } = useConnectionStore();

  const [uri, setUri] = useState('postgresql://postgres:postgres@localhost:5432/postgres');
  const [connectionName, setConnectionName] = useState('Local PostgreSQL');
  const [selectedTag, setSelectedTag] = useState<EnvironmentTag>('development');
  const [selectedColor, setSelectedColor] = useState<string>('#00ed64');

  const [showAdvanced, setShowAdvanced] = useState(false);
  const [testResult, setTestResult] = useState<{ success?: boolean; latencyMs?: number; error?: string } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Edit Saved Connection Modal State
  const [editingConn, setEditingConn] = useState<SavedConnection | null>(null);

  useEffect(() => {
    loadSavedConnections();
  }, [loadSavedConnections]);

  const handleSelectTag = (tag: EnvironmentTag) => {
    setSelectedTag(tag);
    const found = PRESET_TAGS.find((t) => t.id === tag);
    if (found) {
      setSelectedColor(found.color);
    }
  };

  const handleConnect = async (targetConn?: SavedConnection) => {
    setTestResult(null);

    if (targetConn) {
      await connect(targetConn.connectionString, {
        name: targetConn.name,
        tag: targetConn.tag,
        color: targetConn.color
      });
    } else {
      await connect(uri, {
        name: connectionName.trim() || 'Database',
        tag: selectedTag,
        color: selectedColor
      });
    }
  };

  const handleTest = async () => {
    setIsTesting(true);
    setTestResult(null);
    try {
      const res = await sqlCompass.testConnection(uri);
      setTestResult(res);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setTestResult({ success: false, latencyMs: 0, error: msg });
    } finally {
      setIsTesting(false);
    }
  };

  const toggleFavorite = (conn: SavedConnection, e: React.MouseEvent) => {
    e.stopPropagation();
    saveConnection({ ...conn, isFavorite: !conn.isFavorite });
  };

  const handleDelete = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteConnection(id);
  };

  const handleEditClick = (conn: SavedConnection, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingConn({ ...conn });
  };

  const handleSaveEditedConn = async () => {
    if (!editingConn) return;
    await saveConnection(editingConn);
    setEditingConn(null);
  };

  const handleCardClick = (conn: SavedConnection) => {
    setUri(conn.connectionString);
    setConnectionName(conn.name);
    if (conn.tag) setSelectedTag(conn.tag);
    if (conn.color) setSelectedColor(conn.color);
  };

  return (
    <div className="flex-1 flex flex-col bg-[#001e2b] overflow-y-auto px-6 py-8 items-center justify-start select-none">
      {/* Top Header */}
      <div className="flex flex-col items-center mb-6 text-center max-w-xl">
        <div className="w-14 h-14 rounded-2xl bg-[#00684a] flex items-center justify-center text-[#00ed64] shadow-lg mb-3">
          <Compass className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Connect to Database</h1>
        <p className="text-xs text-[#889397] mt-1">
          Paste your connection string to connect to PostgreSQL, MySQL, or SQLite
        </p>
      </div>

      {/* Main Connection Configuration Card */}
      <div className="w-full max-w-2xl bg-[#1c2d38] border border-[#3d4f58] rounded-xl p-6 shadow-xl mb-8 space-y-4">
        {/* Name, Tag & Color Configuration Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-3 border-b border-[#21313c]">
          {/* Connection Name */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5">
              Connection Name
            </label>
            <input
              type="text"
              value={connectionName}
              onChange={(e) => setConnectionName(e.target.value)}
              placeholder="e.g. Production Main DB, Local Postgres"
              className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg px-3 py-1.5 text-xs text-white outline-none"
            />
          </div>

          {/* Color & Tag Row */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5 flex items-center justify-between">
              <span>Environment Tag</span>
              <span className="text-[10px] text-[#5c6c75]">Color indicator</span>
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {PRESET_TAGS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectTag(t.id)}
                  style={{
                    backgroundColor: selectedTag === t.id ? `${t.color}25` : '#0c1821',
                    borderColor: selectedTag === t.id ? t.color : '#3d4f58',
                    color: selectedTag === t.id ? t.color : '#889397'
                  }}
                  className="px-2.5 py-1 rounded text-[11px] font-semibold border transition-all flex items-center gap-1.5"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: t.color }}
                  ></span>
                  <span>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Custom Color Palette Selection */}
        <div className="flex items-center gap-2 pb-2">
          <span className="text-[11px] text-[#889397] flex items-center gap-1">
            <Palette className="w-3.5 h-3.5" />
            Badge Color:
          </span>
          <div className="flex items-center gap-1.5">
            {PRESET_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setSelectedColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`w-4 h-4 rounded-full transition-transform ${
                  selectedColor === c.hex ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                }`}
                title={c.name}
              />
            ))}
          </div>
        </div>

        {/* URI Bar & Connect Button */}
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5">
            URI / Connection String
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              placeholder="postgresql://user:password@localhost:5432/dbname"
              className="flex-1 bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] focus:ring-1 focus:ring-[#00ed64] rounded-lg px-4 py-2.5 text-xs text-white font-mono outline-none transition-all"
            />
            <button
              onClick={() => handleConnect()}
              disabled={isLoading || !uri.trim()}
              className="flex items-center justify-center gap-2 px-6 py-2.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold text-xs rounded-lg transition-colors shadow-md disabled:opacity-50 flex-shrink-0"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <span className="w-4 h-4 border-2 border-[#001e2b] border-t-transparent rounded-full animate-spin"></span>
                  Connecting...
                </span>
              ) : (
                <>
                  <span>Connect</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Action Row: Test & Advanced toggle */}
        <div className="flex items-center justify-between pt-2 border-t border-[#21313c]">
          <div className="flex items-center gap-3">
            <button
              onClick={handleTest}
              disabled={isTesting || !uri.trim()}
              className="text-xs px-3 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] border border-[#3d4f58] rounded transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              {isTesting ? 'Testing...' : 'Test Connection'}
            </button>

            {testResult && (
              <span
                className={`text-xs px-2.5 py-1 rounded font-mono ${
                  testResult.success
                    ? 'bg-[#00684a] text-[#00ed64] border border-[#00a35c]'
                    : 'bg-[#5b0000] text-[#ffcdc7] border border-[#db3030]'
                }`}
              >
                {testResult.success
                  ? `✓ Connected (${testResult.latencyMs}ms)`
                  : `✗ ${testResult.error || 'Failed'}`}
              </span>
            )}
          </div>

          <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className="text-xs text-[#0498ec] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Advanced Options</span>
            {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Advanced Options Accordion */}
        {showAdvanced && (
          <div className="mt-3 pt-3 border-t border-[#21313c] grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#889397] mb-1">SSL Mode</label>
              <select className="w-full bg-[#0c1821] border border-[#3d4f58] rounded px-3 py-1.5 text-xs text-white outline-none cursor-pointer">
                <option value="prefer">Prefer (Default)</option>
                <option value="require">Require (Encrypted)</option>
                <option value="disable">Disable</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#889397] mb-1">Connection Timeout (seconds)</label>
              <input
                type="number"
                defaultValue={10}
                className="w-full bg-[#0c1821] border border-[#3d4f58] rounded px-3 py-1.5 text-xs text-white outline-none"
              />
            </div>
          </div>
        )}

        {status.error && (
          <div className="p-3 bg-[#5b0000] border border-[#db3030] text-[#ffcdc7] text-xs rounded-lg flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0" />
            <span>
              <strong>Connection Failed:</strong> {status.error}
            </span>
          </div>
        )}
      </div>

      {/* Saved & Recent Connections Section (Deduplicated) */}
      <div className="w-full max-w-2xl">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#889397] mb-3 flex items-center justify-between">
          <span>Saved & Recent Connections ({savedConnections.length})</span>
          <span className="text-[11px] text-[#5c6c75] font-normal normal-case">
            Click any connection to fill or connect
          </span>
        </h2>

        {savedConnections.length === 0 ? (
          <div className="bg-[#1c2d38] border border-[#21313c] rounded-xl p-8 text-center text-sm text-[#889397]">
            <Database className="w-8 h-8 text-[#5c6c75] mx-auto mb-2" />
            No saved connections yet. Connect to a database to save it for quick access.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {savedConnections.map((conn) => {
              const tagColor = conn.color || (conn.tag === 'production' ? '#db3030' : conn.tag === 'staging' ? '#f59e0b' : '#00ed64');

              return (
                <div
                  key={conn.id}
                  onClick={() => handleCardClick(conn)}
                  onDoubleClick={() => handleConnect(conn)}
                  className="group flex items-center justify-between p-3.5 bg-[#1c2d38] hover:bg-[#253746] border border-[#3d4f58] hover:border-[#00ed64] rounded-lg cursor-pointer transition-all shadow-sm relative overflow-hidden"
                >
                  {/* Left color bar accent */}
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1"
                    style={{ backgroundColor: tagColor }}
                  />

                  <div className="flex items-center gap-3 pl-1 truncate">
                    {/* Engine Type Avatar with Color Ring */}
                    <div
                      style={{ borderColor: tagColor }}
                      className="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs bg-[#0c1821] text-white border flex-shrink-0"
                    >
                      {conn.type === 'postgresql' ? 'PG' : conn.type === 'mysql' ? 'MY' : 'SL'}
                    </div>

                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white group-hover:text-[#00ed64] transition-colors truncate">
                          {conn.name}
                        </span>

                        {/* Environment Tag Pill */}
                        {conn.tag && (
                          <span
                            className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded font-sans tracking-wider"
                            style={{
                              backgroundColor: `${tagColor}25`,
                              color: tagColor,
                              border: `1px solid ${tagColor}60`
                            }}
                          >
                            {conn.tag}
                          </span>
                        )}

                        <span className="text-[10px] text-[#889397] font-mono uppercase bg-[#001e2b] px-1.5 py-0.5 rounded border border-[#21313c]">
                          {conn.type}
                        </span>
                      </div>

                      <div className="text-xs text-[#889397] font-mono truncate max-w-md mt-0.5">
                        {conn.connectionString}
                      </div>
                    </div>
                  </div>

                  {/* Actions: Connect, Edit, Favorite, Delete */}
                  <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleConnect(conn);
                      }}
                      className="px-2.5 py-1 bg-[#00684a] hover:bg-[#00a35c] text-white text-xs font-semibold rounded transition-colors shadow-sm"
                      title="Connect immediately"
                    >
                      Connect
                    </button>

                    <button
                      onClick={(e) => handleEditClick(conn, e)}
                      className="p-1.5 hover:bg-[#1c2d38] rounded text-[#889397] hover:text-[#00ed64] transition-colors"
                      title="Edit Connection Details"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={(e) => toggleFavorite(conn, e)}
                      className="p-1.5 hover:bg-[#1c2d38] rounded text-[#889397] hover:text-[#00ed64] transition-colors"
                      title="Favorite"
                    >
                      <Star className={`w-3.5 h-3.5 ${conn.isFavorite ? 'fill-[#00ed64] text-[#00ed64]' : ''}`} />
                    </button>

                    <button
                      onClick={(e) => handleDelete(conn.id, e)}
                      className="p-1.5 hover:bg-[#5b0000] rounded text-[#889397] hover:text-[#db3030] transition-colors"
                      title="Delete saved connection"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Saved Connection Modal */}
      {editingConn && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1c2d38] border border-[#3d4f58] rounded-xl max-w-md w-full p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-[#21313c] pb-2">
              <div className="flex items-center gap-2 text-[#00ed64]">
                <Edit2 className="w-4 h-4" />
                <h3 className="text-sm font-bold text-white">Edit Saved Connection</h3>
              </div>
              <button
                onClick={() => setEditingConn(null)}
                className="text-[#889397] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Edit Fields */}
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#889397] mb-1 font-semibold">Connection Name</label>
                <input
                  type="text"
                  value={editingConn.name}
                  onChange={(e) => setEditingConn({ ...editingConn, name: e.target.value })}
                  className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded px-3 py-1.5 text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-[#889397] mb-1 font-semibold">Environment Tag</label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {PRESET_TAGS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setEditingConn({
                          ...editingConn,
                          tag: t.id,
                          color: t.color
                        })
                      }
                      style={{
                        backgroundColor: editingConn.tag === t.id ? `${t.color}25` : '#0c1821',
                        borderColor: editingConn.tag === t.id ? t.color : '#3d4f58',
                        color: editingConn.tag === t.id ? t.color : '#889397'
                      }}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold border transition-all flex items-center gap-1.5"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: t.color }}></span>
                      <span>{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[#889397] mb-1 font-semibold">Color Badge</label>
                <div className="flex items-center gap-2">
                  {PRESET_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => setEditingConn({ ...editingConn, color: c.hex })}
                      style={{ backgroundColor: c.hex }}
                      className={`w-5 h-5 rounded-full transition-transform ${
                        editingConn.color === c.hex ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                      }`}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[#889397] mb-1 font-semibold">Connection URI</label>
                <input
                  type="text"
                  value={editingConn.connectionString}
                  onChange={(e) => setEditingConn({ ...editingConn, connectionString: e.target.value })}
                  className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded px-3 py-1.5 text-white outline-none font-mono text-[11px]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#21313c]">
              <button
                onClick={() => setEditingConn(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditedConn}
                className="px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-xs transition-colors shadow-md"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
