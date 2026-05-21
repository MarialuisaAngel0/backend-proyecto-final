const crypto = require('crypto');
const { getPool, sql } = require('../config/database');

// GET /api/backups
const getAll = async (req, res) => {
  try {
    const { dbId } = req.query;
    const pool = await getPool();
    const request = pool.request();
    let query = `
      SELECT b.*, c.nombre as db_name
      FROM BACKUP_HISTORY b
      INNER JOIN CONNECTIONS c ON b.db_id = c.id
      WHERE 1=1
    `;
    if (dbId) { query += ' AND b.db_id = @dbId'; request.input('dbId', sql.Int, parseInt(dbId)); }
    query += ' ORDER BY b.created_at DESC';
    const result = await request.query(query);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/backups — registrar backup
const create = async (req, res) => {
  try {
    const { db_id, backup_type, snapshot_name, size_mb, duration_sec, restore_point, local_path, parent_backup_id } = req.body;

    // SLA: RPO=15min, RTO=45min (orientativo)
    const rpo_minutes = 15;
    const rto_minutes = 45;
    const sla_met = duration_sec <= rto_minutes * 60 ? 1 : 0;
    const checksum = crypto.randomBytes(16).toString('hex'); // simulado

    const pool = await getPool();
    const result = await pool.request()
      .input('db_id', sql.Int, db_id)
      .input('backup_type', sql.VarChar, backup_type)
      .input('snapshot_name', sql.VarChar, snapshot_name || null)
      .input('size_mb', sql.Decimal(10, 2), size_mb || null)
      .input('duration_sec', sql.Int, duration_sec || null)
      .input('restore_point', sql.DateTime, restore_point ? new Date(restore_point) : new Date())
      .input('local_path', sql.VarChar, local_path || null)
      .input('checksum_md5', sql.VarChar, checksum)
      .input('status', sql.VarChar, 'SUCCESS')
      .input('parent_backup_id', sql.Int, parent_backup_id || null)
      .input('sla_met', sql.Bit, sla_met)
      .input('rpo_minutes', sql.Int, rpo_minutes)
      .input('rto_minutes', sql.Int, rto_minutes)
      .query(`INSERT INTO BACKUP_HISTORY
                (db_id, backup_type, snapshot_name, size_mb, duration_sec, restore_point, local_path, checksum_md5, status, parent_backup_id, sla_met, rpo_minutes, rto_minutes)
              OUTPUT INSERTED.id
              VALUES
                (@db_id, @backup_type, @snapshot_name, @size_mb, @duration_sec, @restore_point, @local_path, @checksum_md5, @status, @parent_backup_id, @sla_met, @rpo_minutes, @rto_minutes)`);

    res.status(201).json({ success: true, id: result.recordset[0].id, sla_met: !!sla_met, checksum_md5: checksum });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/backups/sla-summary
const slaSummary = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        backup_type,
        COUNT(*) AS total,
        SUM(CAST(sla_met AS INT)) AS met_sla,
        ROUND(SUM(CAST(sla_met AS FLOAT)) / COUNT(*) * 100, 2) AS sla_pct,
        AVG(size_mb) AS avg_size_mb,
        AVG(duration_sec) AS avg_duration_sec
      FROM BACKUP_HISTORY
      WHERE status = 'SUCCESS'
      GROUP BY backup_type
    `);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, create, slaSummary };
