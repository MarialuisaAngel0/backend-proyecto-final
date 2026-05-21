const { getPool, sql } = require('../config/database');

const getLagStatus = (lagSeconds) => {
  if (lagSeconds <= 2) return 'ACCEPTABLE';
  if (lagSeconds <= 10) return 'WARNING';
  return 'CRITICAL';
};

// GET /api/replication
const getAll = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT r.*,
        cp.nombre AS primary_name, cp.motor AS primary_motor,
        cr.nombre AS replica_name
      FROM REPLICATION_STATUS r
      INNER JOIN CONNECTIONS cp ON r.primary_db_id = cp.id
      INNER JOIN CONNECTIONS cr ON r.replica_db_id = cr.id
      WHERE r.captured_at >= DATEADD(MINUTE, -5, GETDATE())
      ORDER BY r.captured_at DESC
    `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/replication — registrar medición de lag
const recordLag = async (req, res) => {
  try {
    const { primary_db_id, replica_db_id, lag_seconds } = req.body;
    const lag_status = getLagStatus(lag_seconds);

    const pool = await getPool();
    await pool.request()
      .input('primary_db_id', sql.Int, primary_db_id)
      .input('replica_db_id', sql.Int, replica_db_id)
      .input('lag_seconds', sql.Int, lag_seconds)
      .input('lag_status', sql.VarChar, lag_status)
      .query(`INSERT INTO REPLICATION_STATUS (primary_db_id, replica_db_id, lag_seconds, lag_status)
              VALUES (@primary_db_id, @replica_db_id, @lag_seconds, @lag_status)`);

    res.status(201).json({ success: true, lag_status });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/replication/history/:primaryId
const getHistory = async (req, res) => {
  try {
    const { primaryId } = req.params;
    const pool = await getPool();
    const result = await pool.request()
      .input('primaryId', sql.Int, primaryId)
      .query(`
        SELECT TOP 100 * FROM REPLICATION_STATUS
        WHERE primary_db_id = @primaryId
        ORDER BY captured_at DESC
      `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, recordLag, getHistory };
