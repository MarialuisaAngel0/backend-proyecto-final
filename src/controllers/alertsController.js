const { getPool, sql } = require('../config/database');

// GET /api/alerts
const getAll = async (req, res) => {
  try {
    const { resolved, severity, limit = 50 } = req.query;
    const pool = await getPool();
    const request = pool.request().input('limit', sql.Int, parseInt(limit));

    let query = `
      SELECT TOP (@limit) a.*, c.nombre as db_name
      FROM ALERT_LOG a
      LEFT JOIN CONNECTIONS c ON a.db_id = c.id
      WHERE 1=1
    `;
    if (resolved !== undefined) { query += ' AND a.resolved = @resolved'; request.input('resolved', sql.Bit, resolved === 'true' ? 1 : 0); }
    if (severity) { query += ' AND a.severity = @severity'; request.input('severity', sql.VarChar, severity); }
    query += ' ORDER BY a.created_at DESC';

    const result = await request.query(query);
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/alerts — generar alerta
const create = async (req, res) => {
  try {
    const { db_id, condition_type, condition_value, severity, message, action_taken } = req.body;
    const pool = await getPool();
    const result = await pool.request()
      .input('db_id', sql.Int, db_id || null)
      .input('condition_type', sql.VarChar, condition_type)
      .input('condition_value', sql.VarChar, condition_value || null)
      .input('severity', sql.VarChar, severity)
      .input('message', sql.NVarChar, message || null)
      .input('action_taken', sql.VarChar, action_taken || null)
      .query(`INSERT INTO ALERT_LOG (db_id, condition_type, condition_value, severity, message, action_taken)
              OUTPUT INSERTED.id
              VALUES (@db_id, @condition_type, @condition_value, @severity, @message, @action_taken)`);

    res.status(201).json({ success: true, id: result.recordset[0].id });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PATCH /api/alerts/:id/resolve
const resolve = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .query('UPDATE ALERT_LOG SET resolved = 1, resolved_at = GETDATE() WHERE id = @id');
    res.json({ success: true, message: 'Alert resolved' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// GET /api/alerts/rules — obtener reglas configurables
const getRules = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query('SELECT * FROM ALERT_RULES ORDER BY severity, rule_name');
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/alerts/rules/:id — actualizar regla sin redeploy
const updateRule = async (req, res) => {
  try {
    const { id } = req.params;
    const { threshold_value, is_active } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .input('threshold_value', sql.Decimal(10, 2), threshold_value)
      .input('is_active', sql.Bit, is_active ? 1 : 0)
      .query('UPDATE ALERT_RULES SET threshold_value = @threshold_value, is_active = @is_active WHERE id = @id');
    res.json({ success: true, message: 'Rule updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, create, resolve, getRules, updateRule };
