const { getPool, sql } = require('../config/database');

const classifyQuery = (durationMs) => {
  if (durationMs < 100) return 'FAST';
  if (durationMs < 500) return 'MEDIUM';
  if (durationMs < 2000) return 'SLOW';
  return 'CRITICAL';
};

// GET /api/queries — top slow queries
const getSlowQueries = async (req, res) => {
  try {
    const { dbId, limit = 10, classification } = req.query;
    const pool = await getPool();

    let query = `
      SELECT TOP (@limit) q.*, c.nombre as db_name
      FROM QUERY_LOG q
      INNER JOIN CONNECTIONS c ON q.db_id = c.id
      WHERE 1=1
    `;
    const request = pool.request().input('limit', sql.Int, parseInt(limit));

    if (dbId) { query += ' AND q.db_id = @dbId'; request.input('dbId', sql.Int, parseInt(dbId)); }
    if (classification) { query += ' AND q.classification = @class'; request.input('class', sql.VarChar, classification); }

    query += ' ORDER BY q.duration_ms DESC';
    const result = await request.query(query);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/queries — registrar query ejecutada
const logQuery = async (req, res) => {
  try {
    const { db_id, query_text, duration_ms, rows_returned, index_used, execution_plan } = req.body;
    const classification = classifyQuery(duration_ms);

    const pool = await getPool();
    await pool.request()
      .input('db_id', sql.Int, db_id)
      .input('query_text', sql.NVarChar(sql.MAX), query_text)
      .input('duration_ms', sql.Int, duration_ms)
      .input('rows_returned', sql.Int, rows_returned || 0)
      .input('index_used', sql.VarChar, index_used || null)
      .input('execution_plan', sql.NVarChar(sql.MAX), execution_plan || null)
      .input('classification', sql.VarChar, classification)
      .query(`INSERT INTO QUERY_LOG (db_id, query_text, duration_ms, rows_returned, index_used, execution_plan, classification)
              VALUES (@db_id, @query_text, @duration_ms, @rows_returned, @index_used, @execution_plan, @classification)`);

    res.status(201).json({ success: true, classification });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/queries/stats — estadísticas por clasificación
const getStats = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        classification,
        COUNT(*) AS total,
        AVG(duration_ms) AS avg_duration_ms,
        MAX(duration_ms) AS max_duration_ms,
        MIN(duration_ms) AS min_duration_ms
      FROM QUERY_LOG
      WHERE created_at >= DATEADD(HOUR, -24, GETDATE())
      GROUP BY classification
    `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getSlowQueries, logQuery, getStats };
