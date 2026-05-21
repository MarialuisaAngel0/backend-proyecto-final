const { getPool, sql } = require('../config/database');

// GET /api/metrics — últimas métricas por cada BD
const getLatest = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT m.*, c.nombre, c.motor
      FROM DB_METRICS m
      INNER JOIN CONNECTIONS c ON m.db_id = c.id
      WHERE m.capture_time = (
        SELECT MAX(m2.capture_time) FROM DB_METRICS m2 WHERE m2.db_id = m.db_id
      )
      ORDER BY m.capture_time DESC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/metrics/:dbId/history
const getHistory = async (req, res) => {
  try {
    const { dbId } = req.params;
    const { hours = 24 } = req.query;
    const pool = await getPool();
    const result = await pool.request()
      .input('dbId', sql.Int, dbId)
      .input('hours', sql.Int, parseInt(hours))
      .query(`
        SELECT * FROM DB_METRICS
        WHERE db_id = @dbId
          AND capture_time >= DATEADD(HOUR, -@hours, GETDATE())
        ORDER BY capture_time ASC
      `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/metrics — insertar métrica manualmente (usado por health check job)
const insertMetric = async (req, res) => {
  try {
    const { db_id, cpu, memory, connections, locks, deadlocks, disk_usage } = req.body;

    // Clasificar health_status
    let health_status = 'HEALTHY';
    if (cpu > 85 || memory > 90 || disk_usage > 90) health_status = 'CRITICAL';
    else if (cpu > 65 || memory > 75 || disk_usage > 75) health_status = 'WARNING';

    const pool = await getPool();
    await pool.request()
      .input('db_id', sql.Int, db_id)
      .input('cpu', sql.Decimal(5, 2), cpu)
      .input('memory', sql.Decimal(5, 2), memory)
      .input('connections', sql.Int, connections)
      .input('locks', sql.Int, locks)
      .input('deadlocks', sql.Int, deadlocks)
      .input('disk_usage', sql.Decimal(10, 2), disk_usage)
      .input('health_status', sql.VarChar, health_status)
      .query(`INSERT INTO DB_METRICS (db_id, cpu, memory, connections, locks, deadlocks, disk_usage, health_status)
              VALUES (@db_id, @cpu, @memory, @connections, @locks, @deadlocks, @disk_usage, @health_status)`);

    res.status(201).json({ success: true, health_status });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/metrics/summary — para dashboard BI
const getSummary = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        COUNT(DISTINCT db_id) AS total_databases,
        SUM(CASE WHEN health_status = 'HEALTHY' THEN 1 ELSE 0 END) AS healthy,
        SUM(CASE WHEN health_status = 'WARNING' THEN 1 ELSE 0 END) AS warning,
        SUM(CASE WHEN health_status = 'CRITICAL' THEN 1 ELSE 0 END) AS critical,
        AVG(cpu) AS avg_cpu,
        AVG(memory) AS avg_memory
      FROM DB_METRICS
      WHERE capture_time >= DATEADD(MINUTE, -5, GETDATE())
    `);
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getLatest, getHistory, insertMetric, getSummary };
