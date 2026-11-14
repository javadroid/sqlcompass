import React from 'react';
import { useConnectionStore } from './stores/connection.store';
import { ConnectionPage } from './components/connection/ConnectionPage';
import { AppShell } from './components/layout/AppShell';
import { TitleBar } from './components/layout/TitleBar';

export const App: React.FC = () => {
  const { status } = useConnectionStore();

  if (!status.isConnected) {
    return (
      <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#001e2b] text-[#e8edeb]">
        <TitleBar />
        <ConnectionPage />
      </div>
    );
  }

  return <AppShell />;
};

export default App;
