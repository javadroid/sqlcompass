import React, { useState, useEffect } from 'react';
import {
  Compass,
  Star,
  Trash2,
  ArrowRight,
  Database,
  ChevronDown,
  ChevronUp,
  Palette,
  Edit2,
  X,
  Check,
  ShieldAlert,
  Bookmark,
  Search,
  Sliders,
  ExternalLink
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
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  // Search & Filter state for Saved Connections
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTag, setFilterTag] = useState<string>('all');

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

  const handleSaveConnection = async () => {
    if (!uri.trim()) return;
    const name = connectionName.trim() || 'Database';
    const normUri = uri.trim().toLowerCase();

    const existing = savedConnections.find(
      (c) => c.connectionString && c.connectionString.trim().toLowerCase() === normUri
    );

    const connId = existing ? existing.id : crypto.randomUUID();

    const newConn: SavedConnection = {
      id: connId,
      name,
      connectionString: uri.trim(),
      type: 'postgresql',
      tag: selectedTag,
      color: selectedColor,
      isFavorite: existing ? existing.isFavorite : false,
      lastConnectedAt: existing?.lastConnectedAt || new Date().toISOString()
    };

    await saveConnection(newConn);
    setSaveMessage('Saved to list!');
    setTimeout(() => setSaveMessage(null), 2500);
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

  // Filtered & Sorted Saved Connections (Favorites pinned first)
  const filteredConnections = savedConnections
    .filter((c) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.connectionString.toLowerCase().includes(q) ||
        (c.tag && c.tag.toLowerCase().includes(q)) ||
        c.type.toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (filterTag === 'all') return true;
      if (filterTag === 'favorites') return Boolean(c.isFavorite);
      return c.tag === filterTag;
    })
    .sort((a, b) => {
      if (a.isFavorite && !b.isFavorite) return -1;
      if (!a.isFavorite && b.isFavorite) return 1;
      return (b.lastConnectedAt || '').localeCompare(a.lastConnectedAt || '');
    });

  return (
    <div className="flex-1 flex flex-col bg-[#001e2b] overflow-y-auto px-6 py-6 select-none">
      {/* Top Header Banner */}
      <div className="flex items-center justify-between pb-4 mb-4 border-b border-[#21313c] max-w-7xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#00684a] flex items-center justify-center text-[#00ed64] shadow-md">
            <Compass className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Connect to Database</h1>
            <p className="text-xs text-[#889397]">
              Paste connection string or select a saved connection to open in this tab
            </p>
          </div>
        </div>

        <div className="hidden sm:flex items-center gap-2">
          <span className="text-xs text-[#5c6c75]">Supported:</span>
          <span className="text-[10px] bg-[#1c2d38] border border-[#3d4f58] text-[#00ed64] px-2 py-0.5 rounded font-mono font-bold">
            PostgreSQL
          </span>
          <span className="text-[10px] bg-[#1c2d38] border border-[#3d4f58] text-[#889397] px-2 py-0.5 rounded font-mono">
            MySQL
          </span>
          <span className="text-[10px] bg-[#1c2d38] border border-[#3d4f58] text-[#889397] px-2 py-0.5 rounded font-mono">
            SQLite
          </span>
        </div>
      </div>

      {/* Main 2-Column Split Layout (Left: Connect | Right: Save / Saved Connections) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full max-w-7xl mx-auto flex-1 items-start">
        {/* ================= LEFT PANEL: CONNECT CONFIGURATION ================= */}
        <div className="lg:col-span-7 bg-[#1c2d38] border border-[#3d4f58] rounded-xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-[#21313c] pb-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#00ed64]" />
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">
                Connection Details
              </h2>
            </div>
            {saveMessage && (
              <span className="text-xs text-[#00ed64] bg-[#00684a]/40 border border-[#00a35c] px-2.5 py-0.5 rounded animate-fade-in flex items-center gap-1">
                <Check className="w-3 h-3" />
                {saveMessage}
              </span>
            )}
          </div>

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
              className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg px-3 py-2 text-xs text-white outline-none transition-colors"
            />
          </div>

          {/* Environment Tag & Color Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-1">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5">
                Environment Tag
              </label>
              <div className="flex items-center gap-1.5 flex-wrap">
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
                    className="px-2.5 py-1 rounded text-[11px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer"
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

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5 flex items-center gap-1">
                <Palette className="w-3.5 h-3.5" />
                Badge Color Indicator
              </label>
              <div className="flex items-center gap-2 pt-1">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => setSelectedColor(c.hex)}
                    style={{ backgroundColor: c.hex }}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                      selectedColor === c.hex ? 'scale-125 ring-2 ring-white shadow-md' : 'opacity-70 hover:opacity-100'
                    }`}
                    title={c.name}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* URI / Connection String Input */}
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#889397] mb-1.5">
              URI / Connection String
            </label>
            <textarea
              rows={3}
              value={uri}
              onChange={(e) => setUri(e.target.value)}
              placeholder="postgresql://user:password@localhost:5432/dbname"
              className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] focus:ring-1 focus:ring-[#00ed64] rounded-lg px-3.5 py-2.5 text-xs text-white font-mono outline-none transition-all resize-none"
            />
          </div>

          {/* Primary Action Buttons: Connect, Save, Test */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#21313c]">
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleConnect()}
                disabled={isLoading || !uri.trim()}
                className="flex items-center justify-center gap-2 px-6 py-2.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold text-xs rounded-lg transition-colors shadow-lg disabled:opacity-50 cursor-pointer"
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

              <button
                onClick={handleSaveConnection}
                disabled={!uri.trim()}
                className="flex items-center gap-1.5 px-4 py-2.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] border border-[#3d4f58] hover:border-[#00ed64] rounded-lg text-xs font-semibold transition-all cursor-pointer shadow-sm"
                title="Save this connection string to the list on the right"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#00ed64]" />
                <span>Save to List</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleTest}
                disabled={isTesting || !uri.trim()}
                className="text-xs px-3.5 py-2 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] border border-[#3d4f58] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                {isTesting ? 'Testing...' : 'Test Connection'}
              </button>

              {testResult && (
                <span
                  className={`text-xs px-2.5 py-1.5 rounded-lg font-mono flex items-center gap-1 ${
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
          </div>

          {/* Advanced Options Accordion */}
          <div className="pt-1">
            <button
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs text-[#0498ec] hover:underline flex items-center gap-1 cursor-pointer font-medium"
            >
              <Sliders className="w-3.5 h-3.5" />
              <span>Advanced Options</span>
              {showAdvanced ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showAdvanced && (
              <div className="mt-3 p-4 bg-[#0c1821] border border-[#21313c] rounded-lg grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-[#889397] mb-1">SSL Mode</label>
                  <select className="w-full bg-[#1c2d38] border border-[#3d4f58] rounded px-3 py-1.5 text-xs text-white outline-none cursor-pointer">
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
                    className="w-full bg-[#1c2d38] border border-[#3d4f58] rounded px-3 py-1.5 text-xs text-white outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {status.error && (
            <div className="p-3 bg-[#5b0000] border border-[#db3030] text-[#ffcdc7] text-xs rounded-lg flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 flex-shrink-0" />
              <span>
                <strong>Connection Failed:</strong> {status.error}
              </span>
            </div>
          )}
        </div>

        {/* ================= RIGHT PANEL: SAVED CONNECTIONS ================= */}
        <div className="lg:col-span-5 bg-[#1c2d38] border border-[#3d4f58] rounded-xl p-5 shadow-xl flex flex-col h-full space-y-3">
          {/* Header & Count */}
          <div className="flex items-center justify-between border-b border-[#21313c] pb-3">
            <div className="flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-[#00ed64]" />
              <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                Saved Connections ({savedConnections.length})
              </h2>
            </div>
            <span className="text-[11px] text-[#5c6c75]">Click to fill, double-click to connect</span>
          </div>

          {/* Search Box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#5c6c75] absolute left-2.5 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, host, or tag..."
              className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded-lg pl-8 pr-7 py-1.5 text-xs text-white outline-none"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-2 text-[#5c6c75] hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-1 text-[11px]">
            {['all', 'favorites', 'development', 'staging', 'production'].map((tag) => (
              <button
                key={tag}
                onClick={() => setFilterTag(tag)}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold transition-colors uppercase ${
                  filterTag === tag
                    ? 'bg-[#00684a] text-[#00ed64] border border-[#00a35c]'
                    : 'bg-[#0c1821] text-[#889397] hover:text-white border border-[#21313c]'
                }`}
              >
                {tag === 'favorites' ? '★ Favorites' : tag}
              </button>
            ))}
          </div>

          {/* Saved Connections List */}
          <div className="flex-1 overflow-y-auto space-y-2.5 max-h-[520px] pr-1">
            {filteredConnections.length === 0 ? (
              <div className="bg-[#0c1821] border border-[#21313c] rounded-lg p-6 text-center text-xs text-[#889397]">
                <Database className="w-7 h-7 text-[#5c6c75] mx-auto mb-2" />
                {searchQuery
                  ? 'No connections match your search.'
                  : 'No saved connections yet. Fill in connection details on the left and click "Save to List" or "Connect".'}
              </div>
            ) : (
              filteredConnections.map((conn) => {
                const tagColor =
                  conn.color ||
                  (conn.tag === 'production'
                    ? '#db3030'
                    : conn.tag === 'staging'
                    ? '#f59e0b'
                    : conn.tag === 'testing'
                    ? '#a855f7'
                    : '#00ed64');

                const isCurrentlySelected =
                  conn.connectionString.trim().toLowerCase() === uri.trim().toLowerCase();

                return (
                  <div
                    key={conn.id}
                    onClick={() => handleCardClick(conn)}
                    onDoubleClick={() => handleConnect(conn)}
                    className={`group flex items-center justify-between p-3 rounded-lg cursor-pointer transition-all shadow-sm relative overflow-hidden border ${
                      isCurrentlySelected
                        ? 'bg-[#253746] border-[#00ed64] ring-1 ring-[#00ed64]/50'
                        : 'bg-[#0c1821] hover:bg-[#20313e] border-[#3d4f58] hover:border-[#00ed64]'
                    }`}
                  >
                    {/* Left color bar accent */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1"
                      style={{ backgroundColor: tagColor }}
                    />

                    <div className="flex items-center gap-2.5 pl-1 truncate flex-1 min-w-0">
                      {/* Engine Type Avatar with Color Ring */}
                      <div
                        style={{ borderColor: tagColor }}
                        className="w-7 h-7 rounded-lg flex items-center justify-center font-bold text-[10px] bg-[#1c2d38] text-white border flex-shrink-0"
                      >
                        {conn.type === 'postgresql' ? 'PG' : conn.type === 'mysql' ? 'MY' : 'SL'}
                      </div>

                      <div className="truncate flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 truncate">
                          <span className="text-xs font-bold text-white group-hover:text-[#00ed64] transition-colors truncate">
                            {conn.name}
                          </span>

                          {/* Environment Tag Pill */}
                          {conn.tag && (
                            <span
                              className="text-[9px] uppercase font-bold px-1.5 py-0.2 rounded font-sans tracking-wider flex-shrink-0"
                              style={{
                                backgroundColor: `${tagColor}25`,
                                color: tagColor,
                                border: `1px solid ${tagColor}60`
                              }}
                            >
                              {conn.tag.slice(0, 4)}
                            </span>
                          )}

                          <span className="text-[9px] text-[#889397] font-mono uppercase bg-[#001e2b] px-1 py-0.2 rounded border border-[#21313c] flex-shrink-0">
                            {conn.type}
                          </span>
                        </div>

                        <div className="text-[11px] text-[#889397] font-mono truncate mt-0.5" title={conn.connectionString}>
                          {conn.connectionString}
                        </div>
                      </div>
                    </div>

                    {/* Actions: Connect, Edit, Favorite, Delete */}
                    <div className="flex items-center gap-1 flex-shrink-0 ml-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleConnect(conn);
                        }}
                        className="px-2 py-1 bg-[#00684a] hover:bg-[#00a35c] text-white text-[11px] font-semibold rounded transition-colors shadow-sm cursor-pointer"
                        title="Connect immediately"
                      >
                        Connect
                      </button>

                      <button
                        onClick={(e) => handleEditClick(conn, e)}
                        className="p-1 hover:bg-[#1c2d38] rounded text-[#889397] hover:text-[#00ed64] transition-colors cursor-pointer"
                        title="Edit Connection Details"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={(e) => toggleFavorite(conn, e)}
                        className="p-1 hover:bg-[#1c2d38] rounded text-[#889397] hover:text-[#00ed64] transition-colors cursor-pointer"
                        title="Favorite"
                      >
                        <Star className={`w-3.5 h-3.5 ${conn.isFavorite ? 'fill-[#00ed64] text-[#00ed64]' : ''}`} />
                      </button>

                      <button
                        onClick={(e) => handleDelete(conn.id, e)}
                        className="p-1 hover:bg-[#5b0000] rounded text-[#889397] hover:text-[#db3030] transition-colors cursor-pointer"
                        title="Delete saved connection"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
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
                className="text-[#889397] hover:text-white cursor-pointer"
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
                      className="px-2.5 py-1 rounded text-[11px] font-semibold border transition-all flex items-center gap-1.5 cursor-pointer"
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
                      className={`w-5 h-5 rounded-full transition-transform cursor-pointer ${
                        editingConn.color === c.hex ? 'scale-125 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                      }`}
                      title={c.name}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[#889397] mb-1 font-semibold">Connection URI</label>
                <textarea
                  rows={2}
                  value={editingConn.connectionString}
                  onChange={(e) => setEditingConn({ ...editingConn, connectionString: e.target.value })}
                  className="w-full bg-[#0c1821] border border-[#3d4f58] focus:border-[#00ed64] rounded px-3 py-1.5 text-white outline-none font-mono text-[11px] resize-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#21313c]">
              <button
                onClick={() => setEditingConn(null)}
                className="px-3.5 py-1.5 bg-[#253746] hover:bg-[#2f4354] text-[#e8edeb] rounded text-xs transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditedConn}
                className="px-4 py-1.5 bg-[#00ed64] hover:bg-[#00c853] text-[#001e2b] font-bold rounded text-xs transition-colors shadow-md cursor-pointer"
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
