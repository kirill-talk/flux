import { Router } from 'express';
import { PARAM_META } from '../../shared/params/paramMeta.js';
import { DEFAULT_TARIFFS } from '../../shared/constants.js';
import { calculateBatteryHealth } from '../../shared/energy/batteryHealth.js';
import { buildConsumptionSeries, buildUptimeSeries, dayBoundsUtc } from '../services/seriesCalculator.js';
import { buildOutputGridSeries, buildBmsChannelSeries, buildThermalChannelSeries } from '../services/channelSeries.js';
import { buildCsv } from '../services/csvExport.js';
import { parseLocalTimeToTs } from '../../shared/timeInfo.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const clampDate = (v, fallback) => (typeof v === 'string' && DATE_RE.test(v) ? v : fallback);

export function createTelemetryRouter({ historyService, liveAggregator, sourceStateService, permissions, dongleClient }) {
  const router = Router();
  router.use(permissions.requireSession);
  // Guest (viewer) role is allowed charts/history series and live, but never raw 90-param logs or CSV export.
  router.use((req, res, next) => {
    if (req.session.role === 'viewer' && (req.path === '/table' || req.path === '/export.csv')) {
      return res.status(403).json({ success: false, error: 'Guest access does not include raw logs or CSV export' });
    }
    next();
  });

  router.get('/live', async (req, res) => {
    if (req.session.role === 'user' && req.query.serial && req.query.serial !== req.session.serial) {
      return res.status(403).json({ error: 'Forbidden serial' });
    }
    try {
      const { live, meta } = await liveAggregator.getLive({ session: req.session, querySerial: req.query.serial });
      const powerSource = sourceStateService.getCurrent({ isGridOnline: live.isGridOnline, soc: live.soc });
      res.json({ ...live, vacr: Math.round((live.vGrid || 0) * 10), pLoad: live.consumptionPower, powerSource, meta });
    } catch {
      res.status(503).json({ error: 'Live telemetry unavailable' });
    }
  });

  router.get('/series', async (req, res) => {
    const today = historyService.todayStr();
    const from = clampDate(req.query.from, today);
    const to = clampDate(req.query.to, from);
    if (from > to) return res.status(400).json({ error: 'from must be <= to' });
    const type = String(req.query.type || 'consumption');
    const tariffs = {
      day: Number(req.query.dayRate) > 0 ? Number(req.query.dayRate) : DEFAULT_TARIFFS.day,
      night: Number(req.query.nightRate) > 0 ? Number(req.query.nightRate) : DEFAULT_TARIFFS.night,
    };

    const tzOffset = dongleClient.timezoneOffsetMinutes || 120;
    const rangeStartTs = dayBoundsUtc(from, tzOffset).startTs;
    const rangeEndTs = dayBoundsUtc(to, tzOffset).endTs;
    const domain = { rangeStartTs, rangeEndTs, tzOffsetMinutes: tzOffset };

    try {
      const points = await historyService.getRangePoints(from, to, { session: req.session, maxDays: 62 });
      if (type === 'consumption') {
        return res.json({ ...buildConsumptionSeries(points, { fromDate: from, toDate: to, tariffs, tzOffsetMinutes: tzOffset }), ...domain });
      }
      if (type === 'uptime') {
        const state = sourceStateService.getCurrent();
        const result = buildUptimeSeries(points, { dateStr: from, sourceState: state, tzOffsetMinutes: tzOffset });
        const span = Math.max(86400000, rangeEndTs - rangeStartTs);
        result.intervals = result.intervals.map((iv) => {
          const sTs = iv.startTs || parseLocalTimeToTs(iv.startTime, tzOffset);
          const eTs = Math.min(rangeEndTs, iv.endTs || (sTs + iv.durationSec * 1000));
          const startPct = Math.max(0, Math.min(100, ((sTs - rangeStartTs) / span) * 100));
          const widthPct = Math.max(0, Math.min(100 - startPct, ((eTs - sTs) / span) * 100));
          return { ...iv, startPct: Number(startPct.toFixed(3)), widthPct: Number(widthPct.toFixed(3)) };
        });
        return res.json({ ...result, ...domain });
      }
      if (type === 'grid' || type === 'bms' || type === 'thermal') {
        let health = null;
        try {
          const { live } = await liveAggregator.getLive({ session: req.session });
          const latestRow = dongleClient.cachedResult?.tableRow || {};
          health = calculateBatteryHealth(latestRow, live, { dongleEnabled: dongleClient.isConfigured() });
        } catch { /* optional card */ }
        const payload = type === 'grid' ? buildOutputGridSeries(points)
          : type === 'bms' ? { series: buildBmsChannelSeries(points) }
          : { series: buildThermalChannelSeries(points) };
        return res.json({ ...payload, batteryHealth: health, ...domain });
      }
      return res.status(400).json({ error: 'Unsupported series type' });
    } catch {
      res.status(502).json({ error: 'Unable to load historical series' });
    }
  });

  router.get('/table', async (req, res) => {
    const today = historyService.todayStr();
    const date = clampDate(req.query.date, today);
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const rowsPerPage = Math.min(200, Math.max(1, parseInt(req.query.rows, 10) || 10));
    const modeFilter = String(req.query.mode || 'all');

    try {
      const { logRows } = await historyService.getDayBundle(date, { session: req.session, forceRefresh: req.query.refresh === '1' });
      const filtered = modeFilter === 'grid' || modeFilter === 'battery'
        ? logRows.filter((r) => (modeFilter === 'grid' ? (parseFloat(r.vacr) > 50) : !(parseFloat(r.vacr) > 50)))
        : logRows;
      const total = filtered.length;
      const start = (page - 1) * rowsPerPage;
      res.json({
        total, rows: filtered.slice(start, start + rowsPerPage), page, rowsPerPage,
        paramCount: PARAM_META.length, date,
      });
    } catch {
      res.status(502).json({ error: 'Unable to load telemetry table' });
    }
  });

  router.get('/export.csv', async (req, res) => {
    const today = historyService.todayStr();
    const date = clampDate(req.query.date, today);
    try {
      const { logRows } = await historyService.getDayBundle(date, { session: req.session });
      const csv = buildCsv([...logRows].sort((a, b) => String(a.time).localeCompare(String(b.time))));
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="flux-telemetry-${date}.csv"`);
      res.send(csv);
    } catch {
      res.status(502).json({ error: 'Unable to export CSV' });
    }
  });

  return router;
}
