import { create } from 'zustand';
import { TransferConfig, TransferMode, TableMapping, TransferProgress, TransferExecutionOptions } from '../types/transfer.types';
import { sqlCompass } from '../lib/electron-api';

interface TransferState {
  isOpen: boolean;
  step: number; // 1: Source & Target, 2: Mode & FK Options, 3: Table Mappings, 4: Progress / Results
  config: TransferConfig;
  progress: TransferProgress | null;
  isExecuting: boolean;

  openTransfer: (defaultSourceUri?: string) => void;
  closeTransfer: () => void;
  setStep: (step: number) => void;
  updateConfig: (partial: Partial<TransferConfig>) => void;
  updateOptions: (partial: Partial<TransferExecutionOptions>) => void;
  setTableMappings: (mappings: TableMapping[]) => void;
  toggleTableMapping: (sourceTable: string) => void;
  executeTransfer: () => Promise<void>;
}

export const useTransferStore = create<TransferState>((set, get) => ({
  isOpen: false,
  step: 1,
  config: {
    sourceConnectionString: '',
    targetConnectionString: '',
    mode: 'full-replace',
    mappings: [],
    options: {
      disableForeignKeyConstraints: true, // [✓] Enabled by default for reliable dumps/syncs
      batchSize: 1000,
      transactionScope: 'per-table',
      continueOnError: false,
      truncateCascade: true
    }
  },
  progress: null,
  isExecuting: false,

  openTransfer: (defaultSourceUri) => {
    set({
      isOpen: true,
      step: 1,
      progress: null,
      isExecuting: false,
      config: {
        sourceConnectionString: defaultSourceUri || '',
        targetConnectionString: '',
        mode: 'full-replace',
        mappings: [],
        options: {
          disableForeignKeyConstraints: true,
          batchSize: 1000,
          transactionScope: 'per-table',
          continueOnError: false,
          truncateCascade: true
        }
      }
    });
  },

  closeTransfer: () => set({ isOpen: false }),
  setStep: (step) => set({ step }),

  updateConfig: (partial) => {
    set((state) => ({ config: { ...state.config, ...partial } }));
  },

  updateOptions: (partial) => {
    set((state) => ({
      config: {
        ...state.config,
        options: { ...state.config.options, ...partial }
      }
    }));
  },

  setTableMappings: (mappings) => {
    set((state) => ({
      config: { ...state.config, mappings }
    }));
  },

  toggleTableMapping: (sourceTable) => {
    set((state) => ({
      config: {
        ...state.config,
        mappings: state.config.mappings.map((m) =>
          m.sourceTable === sourceTable ? { ...m, selected: !m.selected } : m
        )
      }
    }));
  },

  executeTransfer: async () => {
    set({ isExecuting: true, step: 4 });
    const { config } = get();

    // Subscribe to progress events from main process
    const unsubscribe = sqlCompass.onTransferProgress((progress) => {
      set({ progress });
      if (progress.status === 'completed' || progress.status === 'failed') {
        set({ isExecuting: false });
      }
    });

    try {
      await sqlCompass.executeTransfer(config);
    } catch (err) {
      console.error('Transfer execution error:', err);
      set({ isExecuting: false });
    } finally {
      unsubscribe();
    }
  }
}));
