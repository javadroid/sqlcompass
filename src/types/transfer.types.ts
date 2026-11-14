export type TransferMode = 
  | 'full-replace'        // Mode 1: TRUNCATE/DELETE target, copy all from source
  | 'append'              // Mode 2: Insert into target without clearing
  | 'sync-source-head'    // Mode 3: Target becomes mirror of source
  | 'sync-target-head'    // Mode 4: Source becomes mirror of target
  | 'merge'               // Mode 5: Bidirectional merge
  | 'schema-only';        // Mode 6: Tables & indexes only, no rows

export interface TableMapping {
  sourceTable: string;
  sourceSchema: string;
  targetTable: string;
  targetSchema: string;
  selected: boolean;
  truncateBeforeInsert?: boolean;
}

export interface TransferExecutionOptions {
  disableForeignKeyConstraints: boolean; // [✓] Foreign Key Toggle
  batchSize: number;                      // Default: 1000
  transactionScope: 'per-table' | 'global' | 'none';
  continueOnError: boolean;
  truncateCascade: boolean;               // PostgreSQL TRUNCATE ... CASCADE
}

export interface TransferConfig {
  sourceConnectionString: string;
  targetConnectionString: string;
  mode: TransferMode;
  mappings: TableMapping[];
  options: TransferExecutionOptions;
}

export interface DiffRowSummary {
  table: string;
  insertCount: number;
  updateCount: number;
  deleteCount: number;
  unchangedCount: number;
}

export interface TransferProgress {
  currentTable: string;
  tableIndex: number;
  totalTables: number;
  rowsInserted: number;
  rowsUpdated: number;
  rowsDeleted: number;
  status: 'running' | 'completed' | 'failed' | 'cancelled';
  errorMessage?: string;
  elapsedMs: number;
}
