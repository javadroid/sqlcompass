package server

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/javadroid/sqlcompass/internal/db"
)

type ApiHandler struct {
	driver *db.PostgresDriver
	store  *Store
}

func NewApiHandler() *ApiHandler {
	return &ApiHandler{
		driver: db.NewPostgresDriver(),
		store:  NewStore(),
	}
}

func (h *ApiHandler) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type")

	if r.Method == http.MethodOptions {
		w.WriteHeader(http.StatusOK)
		return
	}

	urlPath := r.URL.Path
	if !strings.HasPrefix(urlPath, "/api/db/") {
		http.NotFound(w, r)
		return
	}

	action := strings.TrimPrefix(urlPath, "/api/db/")
	action = strings.Split(action, "?")[0]

	bodyBytes, err := io.ReadAll(r.Body)
	if err != nil {
		writeError(w, http.StatusBadRequest, "Failed to read request body")
		return
	}

	var parsedBody []interface{}
	if len(bodyBytes) > 0 {
		_ = json.Unmarshal(bodyBytes, &parsedBody)
	}

	ctx := r.Context()

	switch action {
	case "setActiveTab":
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"success": true,
		})
		return

	case "parseConnectionString":
		uri := ""
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				uri = s
			}
		}
		cfg, err := pgxpool.ParseConfig(uri)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{
				"type":             "postgresql",
				"connectionString": uri,
			})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"type":             "postgresql",
			"connectionString": uri,
			"host":             cfg.ConnConfig.Host,
			"port":             cfg.ConnConfig.Port,
			"database":         cfg.ConnConfig.Database,
			"user":             cfg.ConnConfig.User,
		})

	case "testConnection":
		uri := ""
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				uri = s
			}
		}
		tempDriver := db.NewPostgresDriver()
		ok, latency, version, err := tempDriver.TestConnection(ctx, uri)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{
				"success":   false,
				"latencyMs": latency,
				"error":     err.Error(),
			})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"success":   ok,
			"latencyMs": latency,
			"version":   version,
		})

	case "connect":
		uri := ""
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				uri = s
			} else if m, ok := parsedBody[0].(map[string]interface{}); ok {
				if u, ok := m["connectionString"].(string); ok {
					uri = u
				}
			}
		}
		err := h.driver.Connect(ctx, uri)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{
				"success": false,
				"error":   err.Error(),
			})
			return
		}

		ok, latency, version, err := h.driver.TestConnection(ctx, uri)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{
				"success": false,
				"error":   err.Error(),
			})
			return
		}

		cfg := h.driver.GetConfig()
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"success":   ok,
			"config":    cfg,
			"version":   version,
			"latencyMs": latency,
		})

	case "disconnect":
		h.driver.Disconnect()
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": true})

	case "query":
		sql := ""
		var params []interface{}
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				sql = s
			}
		}
		if len(parsedBody) > 1 {
			if p, ok := parsedBody[1].([]interface{}); ok {
				params = p
			}
		}
		res, err := h.driver.ExecuteQuery(ctx, sql, params)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, res)

	case "getDatabases":
		dbs, err := h.driver.GetDatabases(ctx)
		if err != nil {
			writeJSON(w, http.StatusOK, []string{})
			return
		}
		writeJSON(w, http.StatusOK, dbs)

	case "getSchemas":
		schemas, err := h.driver.GetSchemas(ctx)
		if err != nil {
			writeJSON(w, http.StatusOK, []string{"public"})
			return
		}
		writeJSON(w, http.StatusOK, schemas)

	case "getTables":
		schema := "public"
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok && s != "" {
				schema = s
			}
		}
		tables, err := h.driver.GetTables(ctx, schema)
		if err != nil {
			writeJSON(w, http.StatusOK, []db.TableInfo{})
			return
		}
		writeJSON(w, http.StatusOK, tables)

	case "getTableData":
		var params db.QueryFilterParams
		if len(parsedBody) > 0 {
			if b, err := json.Marshal(parsedBody[0]); err == nil {
				_ = json.Unmarshal(b, &params)
			}
		}
		data, err := h.driver.GetTableData(ctx, params)
		if err != nil {
			writeError(w, http.StatusInternalServerError, err.Error())
			return
		}
		writeJSON(w, http.StatusOK, data)

	case "getTableStructure":
		table := ""
		schema := "public"
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				table = s
			}
		}
		if len(parsedBody) > 1 {
			if s, ok := parsedBody[1].(string); ok && s != "" {
				schema = s
			}
		}
		structure, err := h.driver.GetTableStructure(ctx, table, schema)
		if err != nil {
			writeJSON(w, http.StatusOK, []db.ColumnInfo{})
			return
		}
		writeJSON(w, http.StatusOK, structure)

	case "getIndexes":
		table := ""
		schema := "public"
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				table = s
			}
		}
		if len(parsedBody) > 1 {
			if s, ok := parsedBody[1].(string); ok && s != "" {
				schema = s
			}
		}
		indexes, err := h.driver.GetIndexes(ctx, table, schema)
		if err != nil {
			writeJSON(w, http.StatusOK, []db.IndexInfo{})
			return
		}
		writeJSON(w, http.StatusOK, indexes)

	case "getForeignKeys":
		table := ""
		schema := "public"
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				table = s
			}
		}
		if len(parsedBody) > 1 {
			if s, ok := parsedBody[1].(string); ok && s != "" {
				schema = s
			}
		}
		fks, err := h.driver.GetForeignKeys(ctx, table, schema)
		if err != nil {
			writeJSON(w, http.StatusOK, []db.ForeignKeyInfo{})
			return
		}
		writeJSON(w, http.StatusOK, fks)

	case "updateRow":
		if len(parsedBody) < 5 {
			writeError(w, http.StatusBadRequest, "insufficient arguments for updateRow")
			return
		}
		table, _ := parsedBody[0].(string)
		schema, _ := parsedBody[1].(string)
		pk, _ := parsedBody[2].(map[string]interface{})
		column, _ := parsedBody[3].(string)
		newValue := parsedBody[4]

		ok, err := h.driver.UpdateRow(ctx, table, schema, pk, column, newValue)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": ok})

	case "deleteRow":
		if len(parsedBody) < 3 {
			writeError(w, http.StatusBadRequest, "insufficient arguments for deleteRow")
			return
		}
		table, _ := parsedBody[0].(string)
		schema, _ := parsedBody[1].(string)
		pk, _ := parsedBody[2].(map[string]interface{})

		ok, err := h.driver.DeleteRow(ctx, table, schema, pk)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": ok})

	case "insertRow":
		if len(parsedBody) < 3 {
			writeError(w, http.StatusBadRequest, "insufficient arguments for insertRow")
			return
		}
		table, _ := parsedBody[0].(string)
		schema, _ := parsedBody[1].(string)
		rowData, _ := parsedBody[2].(map[string]interface{})

		ok, inserted, err := h.driver.InsertRow(ctx, table, schema, rowData)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{"success": false, "error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": ok, "inserted": inserted})

	case "insertRows":
		if len(parsedBody) < 3 {
			writeError(w, http.StatusBadRequest, "insufficient arguments for insertRows")
			return
		}
		table, _ := parsedBody[0].(string)
		schema, _ := parsedBody[1].(string)
		var rows []map[string]interface{}
		if arr, ok := parsedBody[2].([]interface{}); ok {
			for _, item := range arr {
				if m, ok := item.(map[string]interface{}); ok {
					rows = append(rows, m)
				}
			}
		}

		count, err := h.driver.InsertRows(ctx, table, schema, rows)
		if err != nil {
			writeJSON(w, http.StatusOK, map[string]interface{}{"success": false, "count": count, "error": err.Error()})
			return
		}
		writeJSON(w, http.StatusOK, map[string]interface{}{"success": true, "count": count})

	case "listSavedConnections":
		list := h.store.GetConnections()
		writeJSON(w, http.StatusOK, list)

	case "saveConnection":
		var conn db.SavedConnection
		if len(parsedBody) > 0 {
			if b, err := json.Marshal(parsedBody[0]); err == nil {
				_ = json.Unmarshal(b, &conn)
			}
		}
		updated := h.store.SaveConnection(conn)
		writeJSON(w, http.StatusOK, updated)

	case "deleteConnection":
		id := ""
		if len(parsedBody) > 0 {
			if s, ok := parsedBody[0].(string); ok {
				id = s
			}
		}
		updated := h.store.DeleteConnection(id)
		writeJSON(w, http.StatusOK, updated)

	default:
		writeError(w, http.StatusNotFound, fmt.Sprintf("Unknown action: %s", action))
	}
}

func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(map[string]string{"error": msg})
}
