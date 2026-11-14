import { ipcMain } from 'electron';
import { PostgresDriver } from '../drivers/postgres.driver';
import { parseConnectionString } from '../services/connection-parser';
import { TransferConfig, TransferProgress } from '../../src/types/transfer.types';

export function registerTransferIPC() {
  ipcMain.handle('transfer:execute', async (event, config: TransferConfig) => {
    const startTime = performance.now();
    const sourceDriver = new PostgresDriver();
    const targetDriver = new PostgresDriver();

    let isFkBypassed = false;

    try {
      // 1. Connect to both databases
      const sourceConfig = parseConnectionString(config.sourceConnectionString);
      const targetConfig = parseConnectionString(config.targetConnectionString);

      await sourceDriver.connect(sourceConfig);
      await targetDriver.connect(targetConfig);

      // 2. Foreign Key Constraint Toggle
      if (config.options?.disableForeignKeyConstraints) {
        await targetDriver.disableForeignKeys();
        isFkBypassed = true;
      }

      const selectedMappings = config.mappings.filter((m) => m.selected);
      let totalInserted = 0;
      let totalUpdated = 0;
      let totalDeleted = 0;

      for (let i = 0; i < selectedMappings.length; i++) {
        const mapping = selectedMappings[i];
        const srcSchema = mapping.sourceSchema || 'public';
        const srcTable = mapping.sourceTable;
        const tgtSchema = mapping.targetSchema || 'public';
        const tgtTable = mapping.targetTable;

        // Emit table start progress
        event.sender.send('transfer:progress', {
          currentTable: srcTable,
          tableIndex: i + 1,
          totalTables: selectedMappings.length,
          rowsInserted: totalInserted,
          rowsUpdated: totalUpdated,
          rowsDeleted: totalDeleted,
          status: 'running',
          elapsedMs: Math.round(performance.now() - startTime)
        } as TransferProgress);

        // Fetch source structure
        const sourceColumns = await sourceDriver.getTableStructure(srcTable, srcSchema);
        if (sourceColumns.length === 0) continue;

        // MODE 1: FULL REPLACE -> TRUNCATE target table first
        if (config.mode === 'full-replace') {
          const cascade = config.options?.truncateCascade ? 'CASCADE' : '';
          await targetDriver.executeQuery(`TRUNCATE TABLE "${tgtSchema}"."${tgtTable}" ${cascade};`);
        }

        // Fetch all rows from source in batches
        let offset = 0;
        const batchSize = config.options?.batchSize || 1000;
        let hasMore = true;

        while (hasMore) {
          const pageData = await sourceDriver.getTableData({
            schema: srcSchema,
            table: srcTable,
            limit: batchSize,
            offset
          });

          if (!pageData.rows || pageData.rows.length === 0) {
            hasMore = false;
            break;
          }

          // Insert batch into target
          const colNames = sourceColumns.map((c) => `"${c.name}"`).join(', ');

          for (const row of pageData.rows) {
            const values = sourceColumns.map((col) => row[col.name]);
            const placeholders = values.map((_, idx) => `$${idx + 1}`).join(', ');

            if (config.mode === 'append' || config.mode === 'full-replace') {
              const insertSql = `
                INSERT INTO "${tgtSchema}"."${tgtTable}" (${colNames}) 
                VALUES (${placeholders}) 
                ON CONFLICT DO NOTHING;
              `;
              await targetDriver.executeQuery(insertSql, values);
              totalInserted++;
            } else if (config.mode === 'sync-source-head') {
              // Sync mode: Upsert based on PK
              const pkCols = sourceColumns.filter((c) => c.isPrimaryKey);
              if (pkCols.length > 0) {
                const updateCols = sourceColumns
                  .filter((c) => !c.isPrimaryKey)
                  .map((c) => `"${c.name}" = EXCLUDED."${c.name}"`)
                  .join(', ');

                const upsertSql = `
                  INSERT INTO "${tgtSchema}"."${tgtTable}" (${colNames}) 
                  VALUES (${placeholders}) 
                  ON CONFLICT (${pkCols.map((c) => `"${c.name}"`).join(', ')})
                  ${updateCols.length > 0 ? `DO UPDATE SET ${updateCols}` : 'DO NOTHING'};
                `;
                await targetDriver.executeQuery(upsertSql, values);
                totalUpdated++;
              } else {
                // Fallback without PK: insert on conflict do nothing
                await targetDriver.executeQuery(
                  `INSERT INTO "${tgtSchema}"."${tgtTable}" (${colNames}) VALUES (${placeholders}) ON CONFLICT DO NOTHING;`,
                  values
                );
                totalInserted++;
              }
            }
          }

          offset += pageData.rows.length;
          if (pageData.rows.length < batchSize) {
            hasMore = false;
          }

          // Emit batch progress
          event.sender.send('transfer:progress', {
            currentTable: srcTable,
            tableIndex: i + 1,
            totalTables: selectedMappings.length,
            rowsInserted: totalInserted,
            rowsUpdated: totalUpdated,
            rowsDeleted: totalDeleted,
            status: 'running',
            elapsedMs: Math.round(performance.now() - startTime)
          } as TransferProgress);
        }
      }

      const finalProgress: TransferProgress = {
        currentTable: 'Completed',
        tableIndex: selectedMappings.length,
        totalTables: selectedMappings.length,
        rowsInserted: totalInserted,
        rowsUpdated: totalUpdated,
        rowsDeleted: totalDeleted,
        status: 'completed',
        elapsedMs: Math.round(performance.now() - startTime)
      };

      event.sender.send('transfer:progress', finalProgress);
      return { success: true, progress: finalProgress };
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      event.sender.send('transfer:progress', {
        currentTable: 'Error',
        tableIndex: 0,
        totalTables: 0,
        rowsInserted: 0,
        rowsUpdated: 0,
        rowsDeleted: 0,
        status: 'failed',
        errorMessage: errorMsg,
        elapsedMs: Math.round(performance.now() - startTime)
      } as TransferProgress);
      return { success: false, error: errorMsg };
    } finally {
      // Re-enable foreign key constraints safely
      if (isFkBypassed) {
        await targetDriver.enableForeignKeys().catch(() => {});
      }
      await sourceDriver.disconnect().catch(() => {});
      await targetDriver.disconnect().catch(() => {});
    }
  });
}
