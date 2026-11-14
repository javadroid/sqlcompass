import { ColumnInfo } from './schema.types';

export interface QueryResult {
  columns: ColumnInfo[];
  rows: Record<string, unknown>[];
  rowCount: number;
  affectedRows?: number;
  executionTimeMs: number;
  query: string;
  error?: string;
}

export interface QueryFilterParams {
  table: string;
  schema: string;
  where?: string;
  select?: string;
  orderBy?: string;
  limit?: number;
  offset?: number;
}
