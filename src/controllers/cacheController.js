const { getPool, sql } = require('../config/database');

// GET /api/cache/stats — hit ratio y métricas
const getStats = async (req, res) => {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT
        COUNT(*) AS total_requests,
        SUM(CASE WHEN hit_or_miss = 'HIT'  THEN 1 ELSE 0 END) AS hits,
        SUM(CASE WHEN hit_or_miss = 'MISS' THEN 1 ELSE 0 END) AS misses,
        ROUND(SUM(CASE WHEN hit_or_miss = 'HIT' THEN 1.0 ELSE 0 END) / COUNT(*) * 100, 2) AS hit_ratio_pct,
        AVG(CASE WHEN hit_or_miss = 'HIT'  THEN response_ms END) AS avg_hit_ms,
        AVG(CASE WHEN hit_or_miss = 'MISS' THEN response_ms END) AS avg_miss_ms
      FROM CACHE_METRICS
      WHERE captured_at >= DATEADD(HOUR, -1, GETDATE())
    `);
    res.json({ success: true, data: result.recordset[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// POST /api/cache/log — registrar evento de caché
const logEvent = async (req, res) => {
  try {
    const { cache_key, hit_or_miss, response_ms, ttl_seconds } = req.body;
    const pool = await getPool();
    await pool.request()
      .input('cache_key', sql.VarChar, cache_key)
      .input('hit_or_miss', sql.VarChar, hit_or_miss)
      .input('response_ms', sql.Int, response_ms || null)
      .input('ttl_seconds', sql.Int, ttl_seconds || null)
      .query(`INSERT INTO CACHE_METRICS (cache_key, hit_or_miss, response_ms, ttl_seconds)
              VALUES (@cache_key, @hit_or_miss, @response_ms, @ttl_seconds)`);
    res.status(201).json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

module.exports = { getStats, logEvent };
