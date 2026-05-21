const express = require('express');
const router = express.Router();

const authCtrl        = require('../controllers/authController');
const connCtrl        = require('../controllers/connectionsController');
const metricsCtrl     = require('../controllers/metricsController');
const queriesCtrl     = require('../controllers/queriesController');
const backupsCtrl     = require('../controllers/backupsController');
const alertsCtrl      = require('../controllers/alertsController');
const replicationCtrl = require('../controllers/replicationController');
const cacheCtrl       = require('../controllers/cacheController');
const { authMiddleware, requireRole } = require('../middleware/auth');

// ── Auth ──────────────────────────────────────────────────
router.post('/auth/register', authCtrl.register);
router.post('/auth/login',    authCtrl.login);
router.get ('/auth/me',       authMiddleware, authCtrl.me);

// ── Connections ───────────────────────────────────────────
router.get ('/connections',              authMiddleware, connCtrl.getAll);
router.post('/connections',              authMiddleware, requireRole('admin','operator'), connCtrl.create);
router.put ('/connections/:id/status',   authMiddleware, requireRole('admin'), connCtrl.updateStatus);
router.delete('/connections/:id',        authMiddleware, requireRole('admin'), connCtrl.remove);

// ── Metrics (Health Check) ────────────────────────────────
router.get ('/metrics',           authMiddleware, metricsCtrl.getLatest);
router.get ('/metrics/summary',   authMiddleware, metricsCtrl.getSummary);
router.get ('/metrics/:dbId/history', authMiddleware, metricsCtrl.getHistory);
router.post('/metrics',           authMiddleware, metricsCtrl.insertMetric);

// ── Queries (Slow Query Analyzer) ─────────────────────────
router.get ('/queries',        authMiddleware, queriesCtrl.getSlowQueries);
router.get ('/queries/stats',  authMiddleware, queriesCtrl.getStats);
router.post('/queries',        authMiddleware, queriesCtrl.logQuery);

// ── Backups & Recovery ────────────────────────────────────
router.get ('/backups',         authMiddleware, backupsCtrl.getAll);
router.get ('/backups/sla',     authMiddleware, backupsCtrl.slaSummary);
router.post('/backups',         authMiddleware, requireRole('admin','operator'), backupsCtrl.create);

// ── Replication ───────────────────────────────────────────
router.get ('/replication',                    authMiddleware, replicationCtrl.getAll);
router.get ('/replication/history/:primaryId', authMiddleware, replicationCtrl.getHistory);
router.post('/replication',                    authMiddleware, replicationCtrl.recordLag);

// ── Cache (Redis metrics) ─────────────────────────────────
router.get ('/cache/stats', authMiddleware, cacheCtrl.getStats);
router.post('/cache/log',   authMiddleware, cacheCtrl.logEvent);

// ── Alerts ────────────────────────────────────────────────
router.get   ('/alerts',          authMiddleware, alertsCtrl.getAll);
router.post  ('/alerts',          authMiddleware, alertsCtrl.create);
router.patch ('/alerts/:id/resolve', authMiddleware, requireRole('admin','operator'), alertsCtrl.resolve);
router.get   ('/alerts/rules',    authMiddleware, alertsCtrl.getRules);
router.put   ('/alerts/rules/:id',authMiddleware, requireRole('admin'), alertsCtrl.updateRule);

module.exports = router;
