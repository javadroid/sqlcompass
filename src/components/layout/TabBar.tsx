import React, { useState, useEffect, useRef } from 'react';
import { Plus, X, Compass, Database, Copy, Edit2, ShieldAlert } from 'lucide-react';
import { useTabStore, TabSession } from '../../stores/tab.store';

interface ContextMenuState {
  x: number;
  y: number;
  tab: TabSession;
}

export const TabBar: React.FC = () => {
  const {
    tabs,
    activeTabId,
    selectTab,
    createTab,
    closeTab,
    closeOtherTabs,
    duplicateTab,
    updateTabTitle
  } = useTabStore();

  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);
  const [editingTabId, setEditingTabId] = useState<string | null>(null);
  const [editTitleValue, setEditTitleValue] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  // Keyboard shortcut listener: Ctrl+T (New tab), Ctrl+W (Close tab), Ctrl+Tab (Cycle tabs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Check for Ctrl or Meta (Command on Mac)
      const isCtrl = e.ctrlKey || e.metaKey;

      if (isCtrl && e.key.toLowerCase() === 't') {
        e.preventDefault();
        createTab();
      } else if (isCtrl && e.key.toLowerCase() === 'w') {
        e.preventDefault();
        closeTab(activeTabId);
      } else if (isCtrl && e.key === 'Tab') {
        e.preventDefault();
        const currentIndex = tabs.findIndex((t) => t.id === activeTabId);
        if (currentIndex !== -1) {
          const nextIndex = e.shiftKey
            ? (currentIndex - 1 + tabs.length) % tabs.length
            : (currentIndex + 1) % tabs.length;
          selectTab(tabs[nextIndex].id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tabs, activeTabId, createTab, closeTab, selectTab]);

  // Focus rename input on editing start
  useEffect(() => {
    if (editingTabId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingTabId]);

  // Close context menu on outside click
  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    window.addEventListener('click', handleClickOutside);
    return () => window.removeEventListener('click', handleClickOutside);
  }, []);

  const handleTabContextMenu = (e: React.MouseEvent, tab: TabSession) => {
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      tab
    });
  };

  const handleStartRename = (tab: TabSession, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingTabId(tab.id);
    setEditTitleValue(tab.title);
    setContextMenu(null);
  };

  const handleSaveRename = (tabId: string) => {
    if (editTitleValue.trim()) {
      updateTabTitle(tabId, editTitleValue.trim());
    }
    setEditingTabId(null);
  };

  return (
    <div
      style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      className="h-9 bg-[#001721] border-b border-[#21313c] flex items-center justify-between px-2 select-none z-40 flex-shrink-0"
    >
      {/* Scrollable Tabs Row */}
      <div
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) createTab();
        }}
        className="flex items-center gap-1 overflow-x-auto no-scrollbar flex-1 h-full pt-1"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const tagColor =
            tab.activeConnection?.color ||
            (tab.activeConnection?.tag === 'production'
              ? '#db3030'
              : tab.activeConnection?.tag === 'staging'
              ? '#f59e0b'
              : tab.activeConnection?.tag === 'testing'
              ? '#a855f7'
              : '#00ed64');

          return (
            <div
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              onContextMenu={(e) => handleTabContextMenu(e, tab)}
              onDoubleClick={(e) => handleStartRename(tab, e)}
              title={`${tab.title}${tab.activeConnection?.connectionString ? ` (${tab.activeConnection.connectionString})` : ''}`}
              className={`group flex items-center gap-2 px-3 h-8 rounded-t-md text-xs cursor-pointer transition-all border-t border-x relative max-w-[220px] min-w-[130px] flex-shrink-0 ${
                isActive
                  ? 'bg-[#1c2d38] border-[#3d4f58] border-b-transparent text-white font-medium shadow-sm'
                  : 'bg-[#001e2b]/50 border-transparent hover:bg-[#15242e] text-[#889397] hover:text-[#e8edeb]'
              }`}
            >
              {/* Active Tab Top Indicator Bar */}
              {isActive && (
                <div
                  className="absolute -top-[1px] left-0 right-0 h-[2px] rounded-t-md"
                  style={{ backgroundColor: tagColor }}
                />
              )}

              {/* Status / DB Icon or Pulsing Dot */}
              <div className="flex items-center justify-center flex-shrink-0">
                {tab.isConnected ? (
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ backgroundColor: tagColor }}
                  />
                ) : (
                  <Compass className="w-3.5 h-3.5 text-[#00ed64] flex-shrink-0" />
                )}
              </div>

              {/* Title / Inline Rename Input */}
              {editingTabId === tab.id ? (
                <input
                  ref={editInputRef}
                  type="text"
                  value={editTitleValue}
                  onChange={(e) => setEditTitleValue(e.target.value)}
                  onBlur={() => handleSaveRename(tab.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveRename(tab.id);
                    if (e.key === 'Escape') setEditingTabId(null);
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="bg-[#0c1821] text-white text-xs px-1 py-0.5 rounded outline-none border border-[#00ed64] w-full"
                />
              ) : (
                <span className="truncate flex-1 font-mono text-[11px]">{tab.title}</span>
              )}

              {/* Environment Tag Pill (if connected) */}
              {tab.activeConnection?.tag && (
                <span
                  className="text-[9px] uppercase font-bold px-1 py-0.2 rounded font-sans tracking-tight flex-shrink-0"
                  style={{
                    backgroundColor: `${tagColor}25`,
                    color: tagColor,
                    border: `1px solid ${tagColor}50`
                  }}
                >
                  {tab.activeConnection.tag.slice(0, 4)}
                </span>
              )}

              {/* Close Tab Button */}
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className={`p-0.5 rounded text-[#889397] hover:text-white hover:bg-[#3d4f58] transition-colors flex-shrink-0 opacity-60 group-hover:opacity-100 ${
                  isActive ? 'opacity-100' : ''
                }`}
                title="Close Tab (Ctrl+W)"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          );
        })}

        {/* Plus Button: Add New Tab */}
        <button
          onClick={() => createTab()}
          className="h-7 w-7 rounded-md bg-[#1c2d38] hover:bg-[#253746] text-[#889397] hover:text-[#00ed64] border border-[#3d4f58] flex items-center justify-center transition-all flex-shrink-0 shadow-sm ml-1 cursor-pointer"
          title="New Tab across any DB (Ctrl+T)"
        >
          <Plus className="w-4 h-4" />
        </button>
      </div>

      {/* Right Side: Tab Count & Shortcuts Info */}
      <div className="flex items-center gap-3 pl-3 text-[11px] text-[#5c6c75] font-mono flex-shrink-0">
        <span className="hidden lg:inline text-[10px]">
          <span className="text-[#889397]">{tabs.length}</span> {tabs.length === 1 ? 'tab' : 'tabs'} open
        </span>
        <span className="hidden xl:inline text-[10px] text-[#3d4f58]">|</span>
        <span className="hidden xl:inline text-[10px]">
          <kbd className="px-1 py-0.5 bg-[#0c1821] rounded border border-[#21313c] text-[#889397]">Ctrl+T</kbd> new tab
        </span>
      </div>

      {/* Tab Context Menu */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed bg-[#1c2d38] border border-[#3d4f58] rounded-lg shadow-2xl py-1 z-50 min-w-[160px] text-xs text-[#e8edeb]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={() => {
              createTab();
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] hover:text-[#00ed64] flex items-center gap-2"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Tab</span>
          </button>
          <button
            onClick={() => {
              duplicateTab(contextMenu.tab.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] hover:text-[#00ed64] flex items-center gap-2"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Duplicate Tab</span>
          </button>
          <button
            onClick={() => handleStartRename(contextMenu.tab)}
            className="w-full text-left px-3 py-1.5 hover:bg-[#253746] hover:text-[#00ed64] flex items-center gap-2"
          >
            <Edit2 className="w-3.5 h-3.5" />
            <span>Rename Tab</span>
          </button>
          <div className="my-1 border-t border-[#21313c]" />
          <button
            onClick={() => {
              closeTab(contextMenu.tab.id);
              setContextMenu(null);
            }}
            className="w-full text-left px-3 py-1.5 hover:bg-[#5b0000] hover:text-[#ffcdc7] flex items-center gap-2 text-[#db3030]"
          >
            <X className="w-3.5 h-3.5" />
            <span>Close Tab</span>
          </button>
          {tabs.length > 1 && (
            <button
              onClick={() => {
                closeOtherTabs(contextMenu.tab.id);
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[#253746] hover:text-[#e8edeb] flex items-center gap-2 text-[#889397]"
            >
              <span>Close Other Tabs</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
