import { Pool, PoolClient, PoolConfig } from 'pg';
import { parse as parseConnectionString } from 'pg-connection-string';
import { BaseDriver } from './base.driver';
import { ConnectionConfig } from '../../src/types/connection.types';
import { QueryResult, QueryFilterParams } from '../../src/types/query.types';
import { ColumnInfo, TableInfo, IndexInfo, ForeignKeyInfo } from '../../src/types/schema.types';

export class PostgresDriver extends BaseDriver {
  private pool: Pool | null = null;
  private currentConfig: ConnectionConfig | null = null;

  async connect(config: ConnectionConfig): Promise<void> {
    if (this.pool) {
      await this.disconnect();
    }

    this.currentConfig = config;
    let poolConfig: PoolConfig;

    try {
      const parsed = parseConnectionString(config.connectionString);
      poolConfig = {
        host: parsed.host || config.host || 'localhost',
        port: parsed.port ? parseInt(parsed.port, 10) : config.port || 5432,
        database: parsed.database || config.database || 'postgres',
        user: parsed.user || config.user || 'postgres',
        password: parsed.password || config.password || '',
        ssl: parsed.ssl ? true : (config.ssl === 'require' || config.ssl === true ? { rejectUnauthorized: false } : false),
        max: 10,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000,
      };
    } catch {
      poolConfig = {
        host: config.host || 'localhost',
        port: config.port || 5432,
        database: config.database || 'postgres',
        user: config.user || 'postgres',
        password: config.password || '',
        ssl: config.ssl === 'require' || config.ssl === true ? { rejectUnauthorized: false } : false,
        max: 10,
      };
    }

    this.pool = new Pool(poolConfig);

    // Verify connectivity immediately
    const client = await this.pool.connect();
    client.release();
  }

  async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  async testConnection(): Promise<{ success: boolean; latencyMs: number; version?: string; error?: string }> {
    const start = performance.now();
    try {
      if (!this.pool) {
        throw new Error('Not connected');
      }
      const res = await this.pool.query('SELECT version()');
      const latencyMs = Math.round(performance.now() - start);
      return {
        success: true,
        latencyMs,
        version: res.rows[0]?.version || 'PostgreSQL'
      };
    } catch (err: unknown) {
      const error = err instanceof Error ? err.message : String(err);
      return {
        success: false,
        latencyMs: Math.round(performance.now() - start),
        error
      };
    }
  }

  async executeQuery(sql: string, params: unknown[] = []): Promise<QueryResult> {
    if (!this.pool) {
      throw new Error('Database connection is not open');
    }

    const start = performance.now();
    try {
      const result = await this.pool.query(sql, params);
      const executionTimeMs = Math.round(performance.now() - start);

      const columns: ColumnInfo[] = (result.fields || []).map((f) => ({
        name: f.name,
        dataType: mapPgType(f.dataTypeID),
        nullable: true,
        isPrimaryKey: false,
        defaultValue: null
      }));

      return {
        columns,
        rows: result.rows || [],
        rowCount: result.rows ? result.rows.length : 0,
        affectedRows: result.rowCount ?? undefined,
        executionTimeMs,
        query: sql
      };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      return {
        columns: [],
        rows: [],
        rowCount: 0,
        executionTimeMs: Math.round(performance.now() - start),
        query: sql,
        error: errorMsg
      };
    }
  }

  async getDatabases(): Promise<string[]> {
    const res = await this.executeQuery(`
      SELECT datname 
      FROM pg_database 
      WHERE datistemplate = false 
      ORDER BY datname ASC;
    `);
    return res.rows.map((r) => String(r.datname));
  }

  async getSchemas(): Promise<string[]> {
    const res = await this.executeQuery(`
      SELECT schema_name 
      FROM information_schema.schemata 
      WHERE schema_name NOT IN ('pg_toast', 'pg_temp_1', 'pg_toast_temp_1')
      ORDER BY 
        CASE WHEN schema_name = 'public' THEN 0 ELSE 1 END,
        schema_name ASC;
    `);
    return res.rows.map((r) => String(r.schema_name));
  }

  async getTables(schema = 'public'): Promise<TableInfo[]> {
    const res = await this.executeQuery(`
      SELECT 
        c.relname as table_name,
        n.nspname as table_schema,
        c.reltuples::bigint as estimated_rows,
        pg_size_pretty(pg_total_relation_size(c.oid)) as total_size
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = $1 
        AND c.relkind IN ('r', 'p')
      ORDER BY c.relname ASC;
    `, [schema]);

    const tables: TableInfo[] = [];
    for (const row of res.rows) {
      const tableName = String(row.table_name);
      tables.push({
        name: tableName,
        schema,
        rowCount: Math.max(0, Number(row.estimated_rows || 0)),
        totalSize: String(row.total_size || '0 kB'),
        columns: [],
        indexes: [],
        foreignKeys: []
      });
    }

    return tables;
  }

  async getTableData(params: QueryFilterParams): Promise<QueryResult> {
    const { schema, table, where, select, orderBy, limit = 50, offset = 0 } = params;

    const selectClause = select && select.trim().length > 0 ? select.trim() : '*';
    const whereClause = where && where.trim().length > 0 ? `WHERE ${where.trim()}` : '';
    const orderClause = orderBy && orderBy.trim().length > 0 ? `ORDER BY ${orderBy.trim()}` : '';
    const limitClause = `LIMIT ${Math.min(1000, Math.max(1, limit))} OFFSET ${Math.max(0, offset)}`;

    const sql = `SELECT ${selectClause} FROM "${schema}"."${table}" ${whereClause} ${orderClause} ${limitClause};`;
    return this.executeQuery(sql);
  }

  async getTableStructure(table: string, schema = 'public'): Promise<ColumnInfo[]> {
    const sql = `
      SELECT 
        c.column_name,
        c.data_type,
        c.udt_name,
        c.is_nullable,
        c.column_default,
        CASE WHEN pk.column_name IS NOT NULL THEN true ELSE false END as is_primary_key,
        (
          SELECT array_agg(e.enumlabel ORDER BY e.enumsortorder)
          FROM pg_type t
          JOIN pg_enum e ON t.oid = e.enumtypid
          WHERE t.typname = c.udt_name OR ('_' || t.typname) = c.udt_name
        ) as enum_values
      FROM information_schema.columns c
      LEFT JOIN (
        SELECT kcu.column_name
        FROM information_schema.table_constraints tc
        JOIN information_schema.key_column_usage kcu
          ON tc.constraint_name = kcu.constraint_name
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'PRIMARY KEY'
          AND tc.table_name = $1
          AND tc.table_schema = $2
      ) pk ON pk.column_name = c.column_name
      WHERE c.table_name = $1 AND c.table_schema = $2
      ORDER BY c.ordinal_position;
    `;

    const res = await this.executeQuery(sql, [table, schema]);
    return res.rows.map((r) => {
      const isBool = String(r.data_type).toLowerCase() === 'boolean' || String(r.data_type).toLowerCase() === 'bool';
      const isArray = Boolean(String(r.data_type).toLowerCase() === 'array' || (r.udt_name && String(r.udt_name).startsWith('_')));
      let enumValues: string[] | undefined = undefined;

      if (r.enum_values && Array.isArray(r.enum_values)) {
        enumValues = r.enum_values.map(String);
      } else if (isBool) {
        enumValues = ['true', 'false'];
      }

      let dataType = String(r.data_type) === 'USER-DEFINED' ? String(r.udt_name) : String(r.data_type);
      if (isArray && r.udt_name && String(r.udt_name).startsWith('_')) {
        dataType = String(r.udt_name).slice(1) + '[]';
      }

      return {
        name: String(r.column_name),
        dataType,
        nullable: String(r.is_nullable).toUpperCase() === 'YES',
        isPrimaryKey: Boolean(r.is_primary_key),
        defaultValue: r.column_default ? String(r.column_default) : null,
        enumValues,
        isArray
      };
    });
  }

  async updateRow(
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>,
    column: string,
    newValue: unknown
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.pool) throw new Error('Database is not connected');

    const pkEntries = Object.entries(primaryKey);
    if (pkEntries.length === 0) {
      return { success: false, error: 'Cannot update row: table has no primary key defined' };
    }

    // Inspect column data type to handle PostgreSQL custom ENUMs and types cleanly
    let castClause = '$1';
    try {
      const typeRes = await this.pool.query(
        `SELECT c.data_type, c.udt_name
         FROM information_schema.columns c
         WHERE c.table_name = $1 AND c.table_schema = $2 AND c.column_name = $3
         LIMIT 1;`,
        [table, schema, column]
      );
      if (typeRes.rows.length > 0) {
        const { data_type, udt_name } = typeRes.rows[0];
        if (data_type === 'USER-DEFINED' && udt_name) {
          castClause = `($1::text)::"${udt_name}"`;
        } else if (data_type === 'boolean') {
          castClause = `($1)::boolean`;
        }
      }
    } catch {
      // fallback to plain $1
    }

    const whereClauses: string[] = [];
    const values: unknown[] = [newValue];

    pkEntries.forEach(([pkCol, pkVal], idx) => {
      whereClauses.push(`"${pkCol}" = $${idx + 2}`);
      values.push(pkVal);
    });

    const sql = `UPDATE "${schema}"."${table}" SET "${column}" = ${castClause} WHERE ${whereClauses.join(' AND ')};`;
    const res = await this.executeQuery(sql, values);
    if (res.error) {
      return { success: false, error: res.error };
    }
    return { success: true };
  }

  async deleteRow(
    table: string,
    schema: string,
    primaryKey: Record<string, unknown>
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.pool) throw new Error('Database is not connected');

    const pkEntries = Object.entries(primaryKey);
    if (pkEntries.length === 0) {
      return { success: false, error: 'Cannot delete row: table has no primary key defined' };
    }

    const whereClauses: string[] = [];
    const values: unknown[] = [];

    pkEntries.forEach(([pkCol, pkVal], idx) => {
      whereClauses.push(`"${pkCol}" = $${idx + 1}`);
      values.push(pkVal);
    });

    const sql = `DELETE FROM "${schema}"."${table}" WHERE ${whereClauses.join(' AND ')};`;
    const res = await this.executeQuery(sql, values);
    if (res.error) {
      return { success: false, error: res.error };
    }
    return { success: true };
  }

  async insertRow(
    table: string,
    schema: string,
    rowData: Record<string, unknown>
  ): Promise<{ success: boolean; inserted?: Record<string, unknown>; error?: string }> {
    if (!this.pool) throw new Error('Database is not connected');

    const structure = await this.getTableStructure(table, schema);
    const colMap = new Map(structure.map((c) => [c.name.toLowerCase(), c]));

    const cols: string[] = [];
    const placeholders: string[] = [];
    const values: unknown[] = [];

    let pIdx = 1;
    for (const [key, val] of Object.entries(rowData)) {
      const col = colMap.get(key.toLowerCase());
      if (!col) continue;

      // Skip empty or null values on primary key columns (allows auto-increment or serial)
      if (col.isPrimaryKey && (val === null || val === undefined || val === '')) {
        continue;
      }

      cols.push(`"${col.name}"`);

      let cast = `$${pIdx}`;
      if (col.enumValues && col.enumValues.length > 0 && col.dataType !== 'boolean') {
        cast = `($${pIdx}::text)::"${col.dataType}"`;
      } else if (col.dataType === 'boolean') {
        cast = `($${pIdx})::boolean`;
      }
      placeholders.push(cast);

      let finalVal: unknown = val;
      if (col.dataType === 'boolean') {
        finalVal = val === 'true' || val === true || val === 't' || val === 1;
      } else if (col.dataType.includes('int') || col.dataType.includes('numeric') || col.dataType.includes('float')) {
        if (typeof val === 'string' && val.trim() !== '' && !isNaN(Number(val))) {
          finalVal = Number(val);
        }
      }
      values.push(finalVal);
      pIdx++;
    }

    if (cols.length === 0) {
      return { success: false, error: 'No matching columns found to insert' };
    }

    const sql = `INSERT INTO "${schema}"."${table}" (${cols.join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *;`;
    const res = await this.executeQuery(sql, values);
    if (res.error) {
      return { success: false, error: res.error };
    }
    return { success: true, inserted: res.rows[0] };
  }

  async insertRows(
    table: string,
    schema: string,
    rows: Record<string, unknown>[]
  ): Promise<{ success: boolean; count: number; error?: string }> {
    if (!this.pool) throw new Error('Database is not connected');
    if (!rows || rows.length === 0) return { success: true, count: 0 };

    let successCount = 0;
    for (const r of rows) {
      const res = await this.insertRow(table, schema, r);
      if (!res.success) {
        return { success: false, count: successCount, error: res.error };
      }
      successCount++;
    }
    return { success: true, count: successCount };
  }

  async getIndexes(table: string, schema = 'public'): Promise<IndexInfo[]> {
    const sql = `
      SELECT 
        i.relname as index_name,
        ix.indisunique as is_unique,
        ix.indisprimary as is_primary,
        am.amname as index_type,
        ARRAY_TO_STRING(ARRAY_AGG(a.attname), ', ') as columns
      FROM pg_index ix
      JOIN pg_class t ON t.oid = ix.indrelid
      JOIN pg_class i ON i.oid = ix.indexrelid
      JOIN pg_namespace n ON n.oid = t.relnamespace
      JOIN pg_am am ON am.oid = i.relam
      JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
      WHERE t.relname = $1 AND n.nspname = $2
      GROUP BY i.relname, ix.indisunique, ix.indisprimary, am.amname;
    `;

    const res = await this.executeQuery(sql, [table, schema]);
    return res.rows.map((r) => ({
      name: String(r.index_name),
      columns: r.columns ? String(r.columns).split(', ') : [],
      isUnique: Boolean(r.is_unique),
      isPrimary: Boolean(r.is_primary),
      type: String(r.index_type || 'btree')
    }));
  }

  async getForeignKeys(table: string, schema = 'public'): Promise<ForeignKeyInfo[]> {
    const sql = `
      SELECT
        tc.constraint_name,
        kcu.column_name,
        ccu.table_name AS foreign_table_name,
        ccu.column_name AS foreign_column_name,
        rc.delete_rule,
        rc.update_rule
      FROM information_schema.table_constraints AS tc
      JOIN information_schema.key_column_usage AS kcu
        ON tc.constraint_name = kcu.constraint_name
        AND tc.table_schema = kcu.table_schema
      JOIN information_schema.constraint_column_usage AS ccu
        ON ccu.constraint_name = tc.constraint_name
        AND ccu.table_schema = tc.table_schema
      JOIN information_schema.referential_constraints AS rc
        ON rc.constraint_name = tc.constraint_name
      WHERE tc.constraint_type = 'FOREIGN KEY'
        AND tc.table_name = $1
        AND tc.table_schema = $2;
    `;

    const res = await this.executeQuery(sql, [table, schema]);
    return res.rows.map((r) => ({
      name: String(r.constraint_name),
      columns: [String(r.column_name)],
      referencedTable: String(r.foreign_table_name),
      referencedColumns: [String(r.foreign_column_name)],
      onDelete: String(r.delete_rule),
      onUpdate: String(r.update_rule)
    }));
  }

  // --- Foreign Key Constraint Management for Data Dumps & Syncs ---

  async disableForeignKeys(): Promise<void> {
    if (!this.pool) return;
    try {
      // Superuser or replica trigger bypass
      await this.pool.query("SET session_replication_role = 'replica';");
    } catch {
      // Non-superuser fallback: defer all deferrable constraints
      await this.pool.query("SET CONSTRAINTS ALL DEFERRED;").catch(() => {});
    }
  }

  async enableForeignKeys(): Promise<void> {
    if (!this.pool) return;
    try {
      await this.pool.query("SET session_replication_role = 'origin';");
    } catch {
      // ignore fallback
    }
  }
}

// Maps standard PostgreSQL OID types to readable names
function mapPgType(typeId: number): string {
  const types: Record<number, string> = {
    16: 'bool',
    17: 'bytea',
    18: 'char',
    19: 'name',
    20: 'int8',
    21: 'int2',
    23: 'int4',
    25: 'text',
    114: 'json',
    700: 'float4',
    701: 'float8',
    1042: 'bpchar',
    1043: 'varchar',
    1082: 'date',
    1083: 'time',
    1114: 'timestamp',
    1184: 'timestamptz',
    1186: 'interval',
    1700: 'numeric',
    2950: 'uuid',
    3802: 'jsonb'
  };
  return types[typeId] || 'text';
}
