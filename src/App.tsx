import React from 'react';
import { useTabStore } from './stores/tab.store';
import { ConnectionPage } from './components/connection/ConnectionPage';
import { AppShell } from './components/layout/AppShell';
import { TitleBar } from './components/layout/TitleBar';
import { TabBar } from './components/layout/TabBar';
import { TransferWizardModal } from './components/transfer/TransferWizardModal';

export const App: React.FC = () => {
  const { tabs, activeTabId } = useTabStore();
  const activeTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#001e2b] text-[#e8edeb]">
      <TitleBar />
      <TabBar />
      <div className="flex-1 flex overflow-hidden relative">
        {activeTab?.isConnected ? <AppShell /> : <ConnectionPage />}
      </div>
      <TransferWizardModal />
    </div>
  );
};

export default App;
