const bcrypt = require('bcryptjs');
const { getPool, sql } = require('../config/database');

// GET /api/connections
const getAll = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(
      'SELECT id, nombre, motor, host, port, database_name, user_name, status, created_at FROM CONNECTIONS ORDER BY created_at DESC'
    );
    res.json({ success: true, data: result.recordset });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/connections
const create = async (req, res) => {
  try {
    const { nombre, motor, host, port, database_name, user_name, password } = req.body;
    if (!nombre || !motor || !host || !port || !database_name || !user_name || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    const hash = await bcrypt.hash(password, 12);
    const pool = await getPool();
    const result = await pool.request()
      .input('nombre', sql.VarChar, nombre)
      .input('motor', sql.VarChar, motor)
      .input('host', sql.VarChar, host)
      .input('port', sql.Int, port)
      .input('database_name', sql.VarChar, database_name)
      .input('user_name', sql.VarChar, user_name)
      .input('password_hash', sql.VarChar, hash)
      .query(`INSERT INTO CONNECTIONS (nombre, motor, host, port, database_name, user_name, password_hash)
              OUTPUT INSERTED.id
              VALUES (@nombre, @motor, @host, @port, @database_name, @user_name, @password_hash)`);

    res.status(201).json({ success: true, id: result.recordset[0].id, message: 'Connection registered' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// PUT /api/connections/:id/status
const updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .input('status', sql.VarChar, status)
      .query('UPDATE CONNECTIONS SET status = @status, updated_at = GETDATE() WHERE id = @id');
    res.json({ success: true, message: 'Status updated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DELETE /api/connections/:id
const remove = async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await getPool();
    await pool.request()
      .input('id', sql.Int, id)
      .query('UPDATE CONNECTIONS SET status = @status WHERE id = @id')
      .input('status', sql.VarChar, 'INACTIVE');
    res.json({ success: true, message: 'Connection deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getAll, create, updateStatus, remove };
