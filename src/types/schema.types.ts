export interface ColumnInfo {
  name: string;
  dataType: string;
  nullable: boolean;
  isPrimaryKey: boolean;
  defaultValue: string | null;
  comment?: string;
  enumValues?: string[];
  isArray?: boolean;
}

export interface IndexInfo {
  name: string;
  columns: string[];
  isUnique: boolean;
  isPrimary: boolean;
  type: string;
}

export interface ForeignKeyInfo {
  name: string;
  columns: string[];
  referencedTable: string;
  referencedColumns: string[];
  onDelete: string;
  onUpdate: string;
}

export interface TableInfo {
  name: string;
  schema: string;
  rowCount?: number;
  totalSize?: string;
  columns: ColumnInfo[];
  indexes: IndexInfo[];
  foreignKeys: ForeignKeyInfo[];
}

export interface SchemaDetail {
  name: string;
  tables: TableInfo[];
  views: TableInfo[];
}

export interface DatabaseInfo {
  name: string;
  schemas: SchemaDetail[];
}
