import { ColumnInfo, TableInfo, IndexInfo, ForeignKeyInfo } from '../../src/types/schema.types';
import { QueryResult, QueryFilterParams } from '../../src/types/query.types';
import { ConnectionConfig } from '../../src/types/connection.types';

export abstract class BaseDriver {
  abstract connect(config: ConnectionConfig): Promise<void>;
  abstract disconnect(): Promise<void>;
  abstract testConnection(): Promise<{ success: boolean; latencyMs: number; version?: string; error?: string }>;
  abstract executeQuery(sql: string, params?: unknown[]): Promise<QueryResult>;
  abstract getDatabases(): Promise<string[]>;
  abstract getSchemas(database?: string): Promise<string[]>;
  abstract getTables(schema: string): Promise<TableInfo[]>;
  abstract getTableData(params: QueryFilterParams): Promise<QueryResult>;
  abstract getTableStructure(table: string, schema: string): Promise<ColumnInfo[]>;
  abstract getIndexes(table: string, schema: string): Promise<IndexInfo[]>;
  abstract getForeignKeys(table: string, schema: string): Promise<ForeignKeyInfo[]>;

  // Data mutation methods (double-click edit & delete row)
  abstract updateRow(
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>,
    column: string,
    newValue: unknown
  ): Promise<{ success: boolean; error?: string }>;

  abstract deleteRow(
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>
  ): Promise<{ success: boolean; error?: string }>;

  abstract insertRow(
    table: string,
    schema: string,
    rowData: Record<string, unknown>
  ): Promise<{ success: boolean; inserted?: Record<string, unknown>; error?: string }>;

  abstract insertRows(
    table: string,
    schema: string,
    rows: Record<string, unknown>[]
  ): Promise<{ success: boolean; count: number; error?: string }>;

  // Foreign key constraint management for data transfer & sync
  abstract disableForeignKeys(): Promise<void>;
  abstract enableForeignKeys(): Promise<void>;
}
