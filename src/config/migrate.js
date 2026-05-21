const fs = require('fs');
const path = require('path');
const sql = require('mssql');
require('dotenv').config();

// Config sin especificar database para poder crearla
const config = {
  server: process.env.DB_SERVER || 'localhost',
  port: parseInt(process.env.DB_PORT) || 1433,
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD,
  database: 'master',
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: true,
    enableArithAbort: true,
  },
};

async function migrate() {
  console.log('🚀 Running DataOps migrations...');
  const pool = await sql.connect(config);

  const sqlFile = path.join(__dirname, 'migrate.sql');
  const sqlContent = fs.readFileSync(sqlFile, 'utf8');

  // Dividir por GO para ejecutar bloque a bloque
  const batches = sqlContent.split(/\bGO\b/i).filter(b => b.trim().length > 0);

  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i].trim();
    if (!batch) continue;
    try {
      await pool.request().query(batch);
    } catch (err) {
      console.error(`❌ Error in batch ${i + 1}:`, err.message);
    }
  }

  console.log('✅ Migration completed!');
  await pool.close();
}

migrate().catch(console.error);
