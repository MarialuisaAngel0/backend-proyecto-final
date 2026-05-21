-- ============================================================
-- DataOps Control Center - Database Migration Script
-- Motor: Microsoft SQL Server
-- Ejecutar en DBeaver contra tu contenedor Docker
-- ============================================================

-- Crear base de datos si no existe
IF NOT EXISTS (SELECT name FROM sys.databases WHERE name = 'DataOpsControlCenter')
BEGIN
    CREATE DATABASE DataOpsControlCenter;
END
GO

USE DataOpsControlCenter;
GO

-- ============================================================
-- MÓDULO 1: CONNECTIONS (Registro de Motores)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CONNECTIONS' AND xtype='U')
BEGIN
    CREATE TABLE CONNECTIONS (
        id          INT IDENTITY(1,1) PRIMARY KEY,
        nombre      VARCHAR(100)  NOT NULL,
        motor       VARCHAR(20)   NOT NULL CHECK (motor IN ('Oracle','SQLServer','PostgreSQL','MySQL')),
        host        VARCHAR(255)  NOT NULL,
        port        INT           NOT NULL,
        database_name VARCHAR(100) NOT NULL,
        user_name   VARCHAR(100)  NOT NULL,
        password_hash VARCHAR(255) NOT NULL,  -- NUNCA texto plano
        status      VARCHAR(10)   NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','INACTIVE','ERROR')),
        created_at  DATETIME      NOT NULL DEFAULT GETDATE(),
        updated_at  DATETIME      NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Table CONNECTIONS created.';
END
GO

-- ============================================================
-- MÓDULO 2: DB_METRICS (Health Check)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='DB_METRICS' AND xtype='U')
BEGIN
    CREATE TABLE DB_METRICS (
        id           INT IDENTITY(1,1) PRIMARY KEY,
        db_id        INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        cpu          DECIMAL(5,2),
        memory       DECIMAL(5,2),
        connections  INT,
        locks        INT,
        deadlocks    INT,
        disk_usage   DECIMAL(10,2),
        health_status VARCHAR(10) NOT NULL DEFAULT 'HEALTHY' CHECK (health_status IN ('HEALTHY','WARNING','CRITICAL')),
        capture_time DATETIME NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_DB_METRICS_db_id ON DB_METRICS(db_id);
    CREATE INDEX IX_DB_METRICS_capture_time ON DB_METRICS(capture_time);
    PRINT 'Table DB_METRICS created.';
END
GO

-- ============================================================
-- MÓDULO 3: QUERY_LOG (Slow Query Analyzer)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='QUERY_LOG' AND xtype='U')
BEGIN
    CREATE TABLE QUERY_LOG (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        db_id           INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        query_text      NVARCHAR(MAX) NOT NULL,
        duration_ms     INT NOT NULL,
        rows_returned   INT,
        index_used      VARCHAR(200),
        execution_plan  NVARCHAR(MAX),
        classification  VARCHAR(10) NOT NULL CHECK (classification IN ('FAST','MEDIUM','SLOW','CRITICAL')),
        created_at      DATETIME NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_QUERY_LOG_db_id ON QUERY_LOG(db_id);
    CREATE INDEX IX_QUERY_LOG_duration ON QUERY_LOG(duration_ms DESC);
    PRINT 'Table QUERY_LOG created.';
END
GO

-- ============================================================
-- MÓDULO 4: TX_LOG (Concurrencia)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='TX_LOG' AND xtype='U')
BEGIN
    CREATE TABLE TX_LOG (
        id          INT IDENTITY(1,1) PRIMARY KEY,
        db_id       INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        session_id  VARCHAR(100) NOT NULL,
        operacion   VARCHAR(10) NOT NULL CHECK (operacion IN ('INSERT','UPDATE','DELETE','SELECT')),
        inicio      DATETIME NOT NULL,
        fin         DATETIME,
        wait_time   INT,
        lock_type   VARCHAR(10) CHECK (lock_type IN ('SHARED','EXCLUSIVE','DEADLOCK','TIMEOUT')),
        resolved    BIT NOT NULL DEFAULT 0,
        created_at  DATETIME NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_TX_LOG_db_id ON TX_LOG(db_id);
    CREATE INDEX IX_TX_LOG_lock_type ON TX_LOG(lock_type);
    PRINT 'Table TX_LOG created.';
END
GO

-- ============================================================
-- MÓDULO 5: BACKUP_HISTORY (Backup & Recovery)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='BACKUP_HISTORY' AND xtype='U')
BEGIN
    CREATE TABLE BACKUP_HISTORY (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        db_id           INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        backup_type     VARCHAR(5) NOT NULL CHECK (backup_type IN ('FULL','DIFF','INC')),
        snapshot_name   VARCHAR(100),
        size_mb         DECIMAL(10,2),
        duration_sec    INT,
        restore_point   DATETIME,
        local_path      VARCHAR(500),
        remote_url      VARCHAR(1000),
        checksum_md5    VARCHAR(64),
        status          VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SUCCESS','FAILED')),
        parent_backup_id INT FOREIGN KEY REFERENCES BACKUP_HISTORY(id),
        sla_met         BIT,
        rpo_minutes     INT,
        rto_minutes     INT,
        created_at      DATETIME NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_BACKUP_HISTORY_db_id ON BACKUP_HISTORY(db_id);
    PRINT 'Table BACKUP_HISTORY created.';
END
GO

-- ============================================================
-- MÓDULO 6: REPLICATION_STATUS
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='REPLICATION_STATUS' AND xtype='U')
BEGIN
    CREATE TABLE REPLICATION_STATUS (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        primary_db_id   INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        replica_db_id   INT NOT NULL FOREIGN KEY REFERENCES CONNECTIONS(id),
        lag_seconds     INT,
        lag_status      VARCHAR(10) CHECK (lag_status IN ('ACCEPTABLE','WARNING','CRITICAL')),
        is_active       BIT NOT NULL DEFAULT 1,
        captured_at     DATETIME NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Table REPLICATION_STATUS created.';
END
GO

-- ============================================================
-- MÓDULO 7: CACHE_METRICS (Redis)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='CACHE_METRICS' AND xtype='U')
BEGIN
    CREATE TABLE CACHE_METRICS (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        cache_key       VARCHAR(500) NOT NULL,
        hit_or_miss     VARCHAR(5) NOT NULL CHECK (hit_or_miss IN ('HIT','MISS')),
        response_ms     INT,
        ttl_seconds     INT,
        captured_at     DATETIME NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Table CACHE_METRICS created.';
END
GO

-- ============================================================
-- MÓDULO 8/9: ALERT_LOG (Motor de Alertas)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ALERT_LOG' AND xtype='U')
BEGIN
    CREATE TABLE ALERT_LOG (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        db_id           INT FOREIGN KEY REFERENCES CONNECTIONS(id),
        condition_type  VARCHAR(50) NOT NULL,
        condition_value VARCHAR(100),
        severity        VARCHAR(10) NOT NULL CHECK (severity IN ('WARNING','CRITICAL','INFO')),
        message         NVARCHAR(500),
        action_taken    VARCHAR(100),
        resolved        BIT NOT NULL DEFAULT 0,
        resolved_at     DATETIME,
        created_at      DATETIME NOT NULL DEFAULT GETDATE()
    );
    CREATE INDEX IX_ALERT_LOG_resolved ON ALERT_LOG(resolved);
    CREATE INDEX IX_ALERT_LOG_severity ON ALERT_LOG(severity);
    PRINT 'Table ALERT_LOG created.';
END
GO

-- ============================================================
-- ALERT_RULES (configurable sin redeploy)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='ALERT_RULES' AND xtype='U')
BEGIN
    CREATE TABLE ALERT_RULES (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        rule_name       VARCHAR(100) NOT NULL,
        condition_type  VARCHAR(50) NOT NULL,
        threshold_value DECIMAL(10,2) NOT NULL,
        severity        VARCHAR(10) NOT NULL CHECK (severity IN ('WARNING','CRITICAL','INFO')),
        action          VARCHAR(50) NOT NULL,
        is_active       BIT NOT NULL DEFAULT 1,
        created_at      DATETIME NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Table ALERT_RULES created.';
END
GO

-- Insertar reglas mínimas del módulo 9
INSERT INTO ALERT_RULES (rule_name, condition_type, threshold_value, severity, action) VALUES
('CPU Alto',              'cpu',                 85,  'WARNING',  'EMAIL'),
('Deadlocks Críticos',    'deadlocks',           3,   'CRITICAL', 'DASHBOARD'),
('Backup Fallido',        'backup_failed',       1,   'CRITICAL', 'EMAIL_AND_ALARM'),
('Lag Replicación Alto',  'replication_lag',     10,  'WARNING',  'DASHBOARD'),
('Disco Crítico',         'disk_usage',          90,  'CRITICAL', 'EMAIL_AND_VISUAL'),
('Conexiones Umbral',     'connections',         100, 'WARNING',  'NOTIFICATION');
GO

-- ============================================================
-- USUARIOS (autenticación JWT)
-- ============================================================
IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='USERS' AND xtype='U')
BEGIN
    CREATE TABLE USERS (
        id          INT IDENTITY(1,1) PRIMARY KEY,
        username    VARCHAR(100) NOT NULL UNIQUE,
        email       VARCHAR(200) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        role        VARCHAR(20) NOT NULL DEFAULT 'viewer' CHECK (role IN ('admin','operator','viewer')),
        is_active   BIT NOT NULL DEFAULT 1,
        created_at  DATETIME NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Table USERS created.';
END
GO

PRINT '============================================================';
PRINT 'Migration completed successfully!';
PRINT 'DataOps Control Center - All tables created.';
PRINT '============================================================';
GO
