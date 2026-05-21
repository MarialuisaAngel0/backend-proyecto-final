const cron = require('node-cron');
const { getPool, sql } = require('../config/database');

/**
 * Módulo 2: Health Check automático cada minuto
 * Genera métricas simuladas para todas las conexiones ACTIVE
 * En producción, aquí se conectaría a cada BD y consultaría sus DMVs reales
 */
const startHealthCheck = () => {
  cron.schedule('* * * * *', async () => {
    console.log('[HealthCheck] Running scheduled health check...');
    try {
      const pool = await getPool();
      const connections = await pool.request()
        .query("SELECT id FROM CONNECTIONS WHERE status = 'ACTIVE'");

      for (const conn of connections.recordset) {
        // Simular métricas (en producción: conectar a cada BD y consultar sys.dm_os_ring_buffers, etc.)
        const cpu        = Math.random() * 100;
        const memory     = 40 + Math.random() * 55;
        const conns      = Math.floor(Math.random() * 200);
        const locks      = Math.floor(Math.random() * 20);
        const deadlocks  = Math.floor(Math.random() * 5);
        const disk_usage = 30 + Math.random() * 65;

        let health_status = 'HEALTHY';
        if (cpu > 85 || memory > 90 || disk_usage > 90) health_status = 'CRITICAL';
        else if (cpu > 65 || memory > 75 || disk_usage > 75) health_status = 'WARNING';

        await pool.request()
          .input('db_id',       sql.Int,          conn.id)
          .input('cpu',         sql.Decimal(5,2),  cpu)
          .input('memory',      sql.Decimal(5,2),  memory)
          .input('connections', sql.Int,           conns)
          .input('locks',       sql.Int,           locks)
          .input('deadlocks',   sql.Int,           deadlocks)
          .input('disk_usage',  sql.Decimal(10,2), disk_usage)
          .input('health_status', sql.VarChar,     health_status)
          .query(`INSERT INTO DB_METRICS
                    (db_id, cpu, memory, connections, locks, deadlocks, disk_usage, health_status)
                  VALUES
                    (@db_id, @cpu, @memory, @connections, @locks, @deadlocks, @disk_usage, @health_status)`);

        // Verificar alertas automáticas
        if (cpu > 85)         await triggerAlert(pool, conn.id, 'cpu', cpu.toFixed(1), 'CRITICAL');
        if (deadlocks > 3)    await triggerAlert(pool, conn.id, 'deadlocks', deadlocks, 'CRITICAL');
        if (disk_usage > 90)  await triggerAlert(pool, conn.id, 'disk_usage', disk_usage.toFixed(1), 'CRITICAL');
      }
    } catch (err) {
      console.error('[HealthCheck] Error:', err.message);
    }
  });

  console.log('✅ Health Check job scheduled (every minute)');
};

const triggerAlert = async (pool, db_id, condition_type, condition_value, severity) => {
  await pool.request()
    .input('db_id',           sql.Int,     db_id)
    .input('condition_type',  sql.VarChar, condition_type)
    .input('condition_value', sql.VarChar, String(condition_value))
    .input('severity',        sql.VarChar, severity)
    .input('message',         sql.NVarChar, `${condition_type} exceeded threshold: ${condition_value}`)
    .query(`INSERT INTO ALERT_LOG (db_id, condition_type, condition_value, severity, message)
            VALUES (@db_id, @condition_type, @condition_value, @severity, @message)`);
};

module.exports = { startHealthCheck };
