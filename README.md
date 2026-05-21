# DataOps Control Center — Backend

API REST con Node.js + Express + SQL Server para la Práctica Final.

## Requisitos

- Node.js 18+
- SQL Server (contenedor Docker ya levantado)
- Redis (opcional para módulo 7)

## Instalación

```bash
cd dataops-backend
npm install
```

## Configuración

```bash
cp .env.example .env
# Edita .env con los datos de tu contenedor SQL Server
```

Variables mínimas en `.env`:
```
DB_SERVER=localhost
DB_PORT=1433
DB_DATABASE=DataOpsControlCenter
DB_USER=sa
DB_PASSWORD=TuPassword123!
JWT_SECRET=cambia_esto_en_produccion
```

## Migración (crear tablas)

**Opción A — Script SQL directo en DBeaver:**
Abre `src/config/migrate.sql` en DBeaver y ejecútalo completo contra tu contenedor.

**Opción B — Node.js:**
```bash
npm run migrate
```

## Arrancar el servidor

```bash
# Desarrollo (con hot reload)
npm run dev

# Producción
npm start
```

El servidor corre en `http://localhost:3001`
Swagger UI en `http://localhost:3001/api-docs`

## Endpoints principales

| Método | Ruta | Descripción |
|--------|------|-------------|
| POST | /api/auth/login | Login JWT |
| POST | /api/auth/register | Registrar usuario |
| GET | /api/connections | Listar motores BD |
| POST | /api/connections | Registrar motor BD |
| GET | /api/metrics | Health check actual |
| GET | /api/metrics/summary | Resumen dashboard |
| GET | /api/queries | Slow queries top 10 |
| GET | /api/backups | Historial backups |
| GET | /api/backups/sla | Cumplimiento SLA |
| GET | /api/replication | Estado replicación |
| GET | /api/cache/stats | Hit ratio Redis |
| GET | /api/alerts | Log de alertas |
| GET | /api/alerts/rules | Reglas configurables |

## Módulos implementados

- **Módulo 1** — Registro de motores (CONNECTIONS) con contraseñas hasheadas
- **Módulo 2** — Health Check automático cada minuto (cron job)
- **Módulo 3** — Slow Query Analyzer con clasificación Fast/Medium/Slow/Critical
- **Módulo 4** — TX_LOG para concurrencia y deadlocks
- **Módulo 5** — Backup & Recovery con SLA (RPO/RTO)
- **Módulo 6** — Estado de replicación y lag
- **Módulo 7** — Métricas de caché Redis (hit/miss ratio)
- **Módulo 8/9** — Alertas configurables sin redeploy + ALERT_RULES

## Estructura del proyecto

```
src/
├── config/
│   ├── database.js      # Pool SQL Server
│   ├── migrate.js       # Runner de migración
│   └── migrate.sql      # Script SQL (ejecutar en DBeaver)
├── controllers/         # Lógica de negocio por módulo
├── middleware/
│   └── auth.js          # JWT middleware
├── routes/
│   └── index.js         # Todas las rutas
└── jobs/
    └── healthCheck.js   # Cron job cada minuto
```
