package db

type ConnectionConfig struct {
	Type             string      `json:"type"`
	Host             string      `json:"host"`
	Port             int         `json:"port"`
	Database         string      `json:"database"`
	User             string      `json:"user"`
	Password         string      `json:"password"`
	ConnectionString string      `json:"connectionString"`
	SSL              interface{} `json:"ssl,omitempty"`
}

type SavedConnection struct {
	ID               string `json:"id"`
	Name             string `json:"name"`
	ConnectionString string `json:"connectionString"`
	Type             string `json:"type"`
	Tag              string `json:"tag,omitempty"`
	Color            string `json:"color,omitempty"`
	IsFavorite       bool   `json:"isFavorite,omitempty"`
	LastConnectedAt  string `json:"lastConnectedAt,omitempty"`
}

type ColumnInfo struct {
	Name         string   `json:"name"`
	DataType     string   `json:"dataType"`
	Nullable     bool     `json:"nullable"`
	IsPrimaryKey bool     `json:"isPrimaryKey"`
	DefaultValue *string  `json:"defaultValue"`
	EnumValues   []string `json:"enumValues,omitempty"`
	IsArray      bool     `json:"isArray,omitempty"`
}

type IndexInfo struct {
	Name      string   `json:"name"`
	Columns   []string `json:"columns"`
	IsUnique  bool     `json:"isUnique"`
	IsPrimary bool     `json:"isPrimary"`
}

type ForeignKeyInfo struct {
	ConstraintName    string `json:"constraintName"`
	ColumnName        string `json:"columnName"`
	ForeignTable      string `json:"foreignTable"`
	ForeignColumnName string `json:"foreignColumnName"`
}

type TableInfo struct {
	Name        string           `json:"name"`
	Schema      string           `json:"schema"`
	RowCount    int64            `json:"rowCount"`
	TotalSize   string           `json:"totalSize"`
	Columns     []ColumnInfo     `json:"columns"`
	Indexes     []IndexInfo      `json:"indexes"`
	ForeignKeys []ForeignKeyInfo `json:"foreignKeys"`
}

type QueryResult struct {
	Columns         []ColumnInfo             `json:"columns"`
	Rows            []map[string]interface{} `json:"rows"`
	RowCount        int                      `json:"rowCount"`
	AffectedRows    *int64                   `json:"affectedRows,omitempty"`
	ExecutionTimeMs int64                    `json:"executionTimeMs"`
	Query           string                   `json:"query"`
	Error           string                   `json:"error,omitempty"`
}

type QueryFilterParams struct {
	Schema  string `json:"schema"`
	Table   string `json:"table"`
	Where   string `json:"where,omitempty"`
	Select  string `json:"select,omitempty"`
	OrderBy string `json:"orderBy,omitempty"`
	Limit   int    `json:"limit,omitempty"`
	Offset  int    `json:"offset,omitempty"`
}

type TransferConfig struct {
	SourceUri           string   `json:"sourceUri"`
	DestinationUri      string   `json:"destinationUri"`
	Mode                string   `json:"mode"`
	SelectedTables      []string `json:"selectedTables"`
	BypassFKConstraints bool     `json:"bypassFKConstraints"`
	BatchSize           int      `json:"batchSize"`
	ContinueOnError     bool     `json:"continueOnError"`
}
