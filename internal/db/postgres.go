package db

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type PostgresDriver struct {
	pool   *pgxpool.Pool
	config *ConnectionConfig
	mu     sync.Mutex
}

func NewPostgresDriver() *PostgresDriver {
	return &PostgresDriver{}
}

func (d *PostgresDriver) Connect(ctx context.Context, uri string) error {
	d.mu.Lock()
	defer d.mu.Unlock()

	if d.pool != nil {
		d.pool.Close()
		d.pool = nil
	}

	cfg, err := pgxpool.ParseConfig(uri)
	if err != nil {
		return fmt.Errorf("invalid connection string: %w", err)
	}

	cfg.MaxConns = 10
	cfg.MaxConnIdleTime = 30 * time.Second

	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return fmt.Errorf("failed to create connection pool: %w", err)
	}

	// Verify connectivity
	conn, err := pool.Acquire(ctx)
	if err != nil {
		pool.Close()
		return fmt.Errorf("failed to acquire connection: %w", err)
	}
	conn.Release()

	d.pool = pool
	d.config = &ConnectionConfig{
		Type:             "postgresql",
		ConnectionString: uri,
		Database:         cfg.ConnConfig.Database,
		Host:             cfg.ConnConfig.Host,
		Port:             int(cfg.ConnConfig.Port),
		User:             cfg.ConnConfig.User,
	}

	return nil
}

func (d *PostgresDriver) Disconnect() {
	d.mu.Lock()
	defer d.mu.Unlock()

	if d.pool != nil {
		d.pool.Close()
		d.pool = nil
	}
}

func (d *PostgresDriver) GetConfig() *ConnectionConfig {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.config
}

func (d *PostgresDriver) TestConnection(ctx context.Context, uri string) (bool, int64, string, error) {
	start := time.Now()
	cfg, err := pgxpool.ParseConfig(uri)
	if err != nil {
		return false, 0, "", err
	}

	ctxTimeout, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	conn, err := pgx.ConnectConfig(ctxTimeout, cfg.ConnConfig)
	if err != nil {
		return false, time.Since(start).Milliseconds(), "", err
	}
	defer conn.Close(ctx)

	var version string
	err = conn.QueryRow(ctxTimeout, "SELECT version();").Scan(&version)
	latency := time.Since(start).Milliseconds()
	if err != nil {
		return false, latency, "", err
	}

	return true, latency, version, nil
}

func (d *PostgresDriver) ExecuteQuery(ctx context.Context, sql string, params []interface{}) (*QueryResult, error) {
	d.mu.Lock()
	pool := d.pool
	d.mu.Unlock()

	if pool == nil {
		return nil, fmt.Errorf("database is not connected")
	}

	start := time.Now()
	rows, err := pool.Query(ctx, sql, params...)
	latency := time.Since(start).Milliseconds()
	if err != nil {
		return &QueryResult{
			Columns:         []ColumnInfo{},
			Rows:            []map[string]interface{}{},
			RowCount:        0,
			ExecutionTimeMs: latency,
			Query:           sql,
			Error:           err.Error(),
		}, nil
	}
	defer rows.Close()

	fieldDescs := rows.FieldDescriptions()
	columns := make([]ColumnInfo, len(fieldDescs))
	for i, fd := range fieldDescs {
		columns[i] = ColumnInfo{
			Name:         string(fd.Name),
			DataType:     "text",
			Nullable:     true,
			IsPrimaryKey: false,
		}
	}

	resultRows := make([]map[string]interface{}, 0)
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			continue
		}
		rowMap := make(map[string]interface{})
		for i, fd := range fieldDescs {
			rowMap[string(fd.Name)] = vals[i]
		}
		resultRows = append(resultRows, rowMap)
	}

	affected := rows.CommandTag().RowsAffected()

	return &QueryResult{
		Columns:         columns,
		Rows:            resultRows,
		RowCount:        len(resultRows),
		AffectedRows:    &affected,
		ExecutionTimeMs: latency,
		Query:           sql,
	}, nil
}

func (d *PostgresDriver) GetDatabases(ctx context.Context) ([]string, error) {
	res, err := d.ExecuteQuery(ctx, `
		SELECT datname 
		FROM pg_database 
		WHERE datistemplate = false 
		ORDER BY datname ASC;
	`, nil)
	if err != nil {
		return nil, err
	}
	dbs := make([]string, 0, len(res.Rows))
	for _, r := range res.Rows {
		if val, ok := r["datname"].(string); ok {
			dbs = append(dbs, val)
		}
	}
	return dbs, nil
}

func (d *PostgresDriver) GetSchemas(ctx context.Context) ([]string, error) {
	res, err := d.ExecuteQuery(ctx, `
		SELECT schema_name 
		FROM information_schema.schemata 
		WHERE schema_name NOT IN ('pg_toast', 'pg_temp_1', 'pg_toast_temp_1')
		ORDER BY 
			CASE WHEN schema_name = 'public' THEN 0 ELSE 1 END,
			schema_name ASC;
	`, nil)
	if err != nil {
		return nil, err
	}
	schemas := make([]string, 0, len(res.Rows))
	for _, r := range res.Rows {
		if val, ok := r["schema_name"].(string); ok {
			schemas = append(schemas, val)
		}
	}
	return schemas, nil
}

func (d *PostgresDriver) GetTables(ctx context.Context, schema string) ([]TableInfo, error) {
	if schema == "" {
		schema = "public"
	}
	res, err := d.ExecuteQuery(ctx, `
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
	`, []interface{}{schema})
	if err != nil {
		return nil, err
	}

	tables := make([]TableInfo, 0, len(res.Rows))
	for _, r := range res.Rows {
		tblName, _ := r["table_name"].(string)
		var rowsCount int64 = 0
		if val, ok := r["estimated_rows"].(int64); ok && val > 0 {
			rowsCount = val
		}
		totalSize, _ := r["total_size"].(string)
		if totalSize == "" {
			totalSize = "0 kB"
		}

		tables = append(tables, TableInfo{
			Name:        tblName,
			Schema:      schema,
			RowCount:    rowsCount,
			TotalSize:   totalSize,
			Columns:     []ColumnInfo{},
			Indexes:     []IndexInfo{},
			ForeignKeys: []ForeignKeyInfo{},
		})
	}
	return tables, nil
}

func (d *PostgresDriver) GetTableData(ctx context.Context, params QueryFilterParams) (*QueryResult, error) {
	selectClause := "*"
	if strings.TrimSpace(params.Select) != "" {
		selectClause = strings.TrimSpace(params.Select)
	}
	whereClause := ""
	if strings.TrimSpace(params.Where) != "" {
		whereClause = "WHERE " + strings.TrimSpace(params.Where)
	}
	orderClause := ""
	if strings.TrimSpace(params.OrderBy) != "" {
		orderClause = "ORDER BY " + strings.TrimSpace(params.OrderBy)
	}
	limit := params.Limit
	if limit <= 0 {
		limit = 50
	}
	if limit > 1000 {
		limit = 1000
	}
	offset := params.Offset
	if offset < 0 {
		offset = 0
	}

	sql := fmt.Sprintf(`SELECT %s FROM "%s"."%s" %s %s LIMIT %d OFFSET %d;`,
		selectClause, params.Schema, params.Table, whereClause, orderClause, limit, offset)

	return d.ExecuteQuery(ctx, sql, nil)
}

func (d *PostgresDriver) GetTableStructure(ctx context.Context, table, schema string) ([]ColumnInfo, error) {
	if schema == "" {
		schema = "public"
	}
	sql := `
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
	`

	res, err := d.ExecuteQuery(ctx, sql, []interface{}{table, schema})
	if err != nil {
		return nil, err
	}

	cols := make([]ColumnInfo, 0, len(res.Rows))
	for _, r := range res.Rows {
		colName, _ := r["column_name"].(string)
		dataType, _ := r["data_type"].(string)
		udtName, _ := r["udt_name"].(string)
		isNullableStr, _ := r["is_nullable"].(string)
		isNullable := strings.EqualFold(isNullableStr, "YES")
		isPK, _ := r["is_primary_key"].(bool)

		var defaultVal *string
		if def, ok := r["column_default"].(string); ok {
			defaultVal = &def
		}

		isArray := strings.EqualFold(dataType, "ARRAY") || strings.HasPrefix(udtName, "_")
		finalType := dataType
		if dataType == "USER-DEFINED" && udtName != "" {
			finalType = udtName
		} else if isArray && strings.HasPrefix(udtName, "_") {
			finalType = strings.TrimPrefix(udtName, "_") + "[]"
		}

		var enumVals []string
		switch ev := r["enum_values"].(type) {
		case []interface{}:
			for _, v := range ev {
				if s, ok := v.(string); ok {
					enumVals = append(enumVals, s)
				}
			}
		case []string:
			enumVals = ev
		case string:
			s := strings.Trim(ev, "{}")
			if s != "" {
				for _, part := range strings.Split(s, ",") {
					part = strings.Trim(part, "\" '")
					if part != "" {
						enumVals = append(enumVals, part)
					}
				}
			}
		}
		if len(enumVals) == 0 && (strings.EqualFold(dataType, "boolean") || strings.EqualFold(dataType, "bool")) {
			enumVals = []string{"true", "false"}
		}

		cols = append(cols, ColumnInfo{
			Name:         colName,
			DataType:     finalType,
			Nullable:     isNullable,
			IsPrimaryKey: isPK,
			DefaultValue: defaultVal,
			EnumValues:   enumVals,
			IsArray:      isArray,
		})
	}

	return cols, nil
}

func (d *PostgresDriver) GetIndexes(ctx context.Context, table, schema string) ([]IndexInfo, error) {
	if schema == "" {
		schema = "public"
	}
	sql := `
		SELECT 
			i.relname as index_name,
			ix.indisunique as is_unique,
			ix.indisprimary as is_primary,
			array_agg(a.attname ORDER BY array_position(ix.indkey, a.attnum)) as column_names
		FROM pg_class t
		JOIN pg_namespace n ON n.oid = t.relnamespace
		JOIN pg_index ix ON ix.indrelid = t.oid
		JOIN pg_class i ON i.oid = ix.indexrelid
		JOIN pg_attribute a ON a.attrelid = t.oid AND a.attnum = ANY(ix.indkey)
		WHERE t.relname = $1 AND n.nspname = $2
		GROUP BY i.relname, ix.indisunique, ix.indisprimary
		ORDER BY ix.indisprimary DESC, i.relname ASC;
	`
	res, err := d.ExecuteQuery(ctx, sql, []interface{}{table, schema})
	if err != nil {
		return nil, err
	}

	indexes := make([]IndexInfo, 0, len(res.Rows))
	for _, r := range res.Rows {
		idxName, _ := r["index_name"].(string)
		isUnique, _ := r["is_unique"].(bool)
		isPrimary, _ := r["is_primary"].(bool)
		var colNames []string
		if cols, ok := r["column_names"].([]interface{}); ok {
			for _, c := range cols {
				if s, ok := c.(string); ok {
					colNames = append(colNames, s)
				}
			}
		}

		indexes = append(indexes, IndexInfo{
			Name:      idxName,
			Columns:   colNames,
			IsUnique:  isUnique,
			IsPrimary: isPrimary,
		})
	}
	return indexes, nil
}

func (d *PostgresDriver) GetForeignKeys(ctx context.Context, table, schema string) ([]ForeignKeyInfo, error) {
	if schema == "" {
		schema = "public"
	}
	sql := `
		SELECT
			tc.constraint_name,
			kcu.column_name,
			ccu.table_name AS foreign_table,
			ccu.column_name AS foreign_column_name
		FROM information_schema.table_constraints AS tc
		JOIN information_schema.key_column_usage AS kcu
			ON tc.constraint_name = kcu.constraint_name
			AND tc.table_schema = kcu.table_schema
		JOIN information_schema.constraint_column_usage AS ccu
			ON ccu.constraint_name = tc.constraint_name
			AND ccu.table_schema = tc.table_schema
		WHERE tc.constraint_type = 'FOREIGN KEY'
			AND tc.table_name = $1
			AND tc.table_schema = $2;
	`
	res, err := d.ExecuteQuery(ctx, sql, []interface{}{table, schema})
	if err != nil {
		return nil, err
	}

	fks := make([]ForeignKeyInfo, 0, len(res.Rows))
	for _, r := range res.Rows {
		cn, _ := r["constraint_name"].(string)
		col, _ := r["column_name"].(string)
		ft, _ := r["foreign_table"].(string)
		fc, _ := r["foreign_column_name"].(string)

		fks = append(fks, ForeignKeyInfo{
			ConstraintName:    cn,
			ColumnName:        col,
			ForeignTable:      ft,
			ForeignColumnName: fc,
		})
	}
	return fks, nil
}

func (d *PostgresDriver) UpdateRow(
	ctx context.Context,
	table, schema string,
	pk map[string]interface{},
	column string,
	newValue interface{},
) (bool, error) {
	if len(pk) == 0 {
		return false, fmt.Errorf("cannot update row: table has no primary key defined")
	}

	castClause := "$1"
	typeRes, err := d.ExecuteQuery(ctx, `
		SELECT c.data_type, c.udt_name
		FROM information_schema.columns c
		WHERE c.table_name = $1 AND c.table_schema = $2 AND c.column_name = $3
		LIMIT 1;
	`, []interface{}{table, schema, column})

	if err == nil && len(typeRes.Rows) > 0 {
		dt, _ := typeRes.Rows[0]["data_type"].(string)
		udt, _ := typeRes.Rows[0]["udt_name"].(string)
		if dt == "USER-DEFINED" && udt != "" {
			castClause = fmt.Sprintf(`($1::text)::"%s"`, udt)
		} else if dt == "boolean" {
			castClause = `($1)::boolean`
		}
	}

	whereClauses := make([]string, 0, len(pk))
	values := []interface{}{newValue}

	idx := 2
	for k, v := range pk {
		whereClauses = append(whereClauses, fmt.Sprintf(`"%s" = $%d`, k, idx))
		values = append(values, v)
		idx++
	}

	sql := fmt.Sprintf(`UPDATE "%s"."%s" SET "%s" = %s WHERE %s;`,
		schema, table, column, castClause, strings.Join(whereClauses, " AND "))

	res, err := d.ExecuteQuery(ctx, sql, values)
	if err != nil {
		return false, err
	}
	if res.Error != "" {
		return false, fmt.Errorf(res.Error)
	}

	return true, nil
}

func (d *PostgresDriver) DeleteRow(ctx context.Context, table, schema string, pk map[string]interface{}) (bool, error) {
	if len(pk) == 0 {
		return false, fmt.Errorf("cannot delete row: table has no primary key defined")
	}

	whereClauses := make([]string, 0, len(pk))
	values := make([]interface{}, 0, len(pk))

	idx := 1
	for k, v := range pk {
		whereClauses = append(whereClauses, fmt.Sprintf(`"%s" = $%d`, k, idx))
		values = append(values, v)
		idx++
	}

	sql := fmt.Sprintf(`DELETE FROM "%s"."%s" WHERE %s;`,
		schema, table, strings.Join(whereClauses, " AND "))

	res, err := d.ExecuteQuery(ctx, sql, values)
	if err != nil {
		return false, err
	}
	if res.Error != "" {
		return false, fmt.Errorf(res.Error)
	}

	return true, nil
}

func (d *PostgresDriver) InsertRow(
	ctx context.Context,
	table, schema string,
	rowData map[string]interface{},
) (bool, map[string]interface{}, error) {
	structure, err := d.GetTableStructure(ctx, table, schema)
	if err != nil {
		return false, nil, err
	}

	colMap := make(map[string]ColumnInfo)
	for _, c := range structure {
		colMap[strings.ToLower(c.Name)] = c
	}

	cols := make([]string, 0)
	placeholders := make([]string, 0)
	values := make([]interface{}, 0)

	pIdx := 1
	for k, val := range rowData {
		col, exists := colMap[strings.ToLower(k)]
		if !exists {
			continue
		}

		if col.IsPrimaryKey && (val == nil || val == "") {
			continue
		}

		cols = append(cols, fmt.Sprintf(`"%s"`, col.Name))

		cast := fmt.Sprintf("$%d", pIdx)
		if len(col.EnumValues) > 0 && col.DataType != "boolean" {
			cast = fmt.Sprintf(`($%d::text)::"%s"`, pIdx, col.DataType)
		} else if col.DataType == "boolean" {
			cast = fmt.Sprintf(`($%d)::boolean`, pIdx)
		}
		placeholders = append(placeholders, cast)

		var finalVal interface{} = val
		if col.DataType == "boolean" {
			if s, ok := val.(string); ok {
				finalVal = s == "true" || s == "t" || s == "1"
			}
		}
		values = append(values, finalVal)
		pIdx++
	}

	if len(cols) == 0 {
		return false, nil, fmt.Errorf("no matching columns found to insert")
	}

	sql := fmt.Sprintf(`INSERT INTO "%s"."%s" (%s) VALUES (%s) RETURNING *;`,
		schema, table, strings.Join(cols, ", "), strings.Join(placeholders, ", "))

	res, err := d.ExecuteQuery(ctx, sql, values)
	if err != nil {
		return false, nil, err
	}
	if res.Error != "" {
		return false, nil, fmt.Errorf(res.Error)
	}

	var inserted map[string]interface{}
	if len(res.Rows) > 0 {
		inserted = res.Rows[0]
	}

	return true, inserted, nil
}

func (d *PostgresDriver) InsertRows(
	ctx context.Context,
	table, schema string,
	rows []map[string]interface{},
) (int, error) {
	count := 0
	for _, r := range rows {
		ok, _, err := d.InsertRow(ctx, table, schema, r)
		if !ok || err != nil {
			return count, err
		}
		count++
	}
	return count, nil
}
