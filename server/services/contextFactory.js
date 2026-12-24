import 'dotenv/config';
import { createDatabase } from '../storage/db.js';
import { createKvRepo } from '../repos/kvRepo.js';
import { createSamplesWriteRepo } from '../repos/samplesWriteRepo.js';
import { createSamplesReadRepo } from '../repos/samplesReadRepo.js';
import { createSourceStateRepo } from '../repos/sourceStateRepo.js';
import LuxpowerClient from '../../src/api/luxpower.js';
import LuxpowerDongleClient from '../../src/api/dongle/DongleClient.js';
import { createSessionStore } from '../auth/sessions.js';
import { createPermissions } from '../auth/permissions.js';
import { createSourceStateService } from './sourceStateService.js';
import { createScheduleService } from './scheduleService.js';
import { createLiveAggregator } from './liveAggregator.js';
import { createHistoryService } from './historyService.js';
import { createHomeRelayClient } from './homeRelayClient.js';
import { createHomeSampleSync } from './homeSampleSync.js';
import { analyzePowerSourceHistory } from '../../shared/energy/sourceHistory.js';
import { integrateEnergy } from '../../shared/energy/energyIntegrate.js';

export function createContext(overrides = {}) {
  const role = overrides.role || process.env.FLUX_ROLE || 'dev';
  const db = overrides.db || createDatabase(overrides.dbPath);
  const kvRepo = createKvRepo(db);
  const samplesWriteRepo = createSamplesWriteRepo(db);
  const samplesReadRepo = createSamplesReadRepo(db);
  const stateRepo = createSourceStateRepo(db);

  const cloudClient = overrides.cloudClient || new LuxpowerClient(process.env.LUX_BASE_URL || 'https://eu.luxpowertek.com');
  const dongleClient = overrides.dongleClient || new LuxpowerDongleClient();
  const sessionStore = createSessionStore({ ttlDays: Number(process.env.SESSION_TTL_DAYS || 14) });
  const permissions = createPermissions({ sessionStore, cloudClient, dongleClient, baseUrl: process.env.LUX_BASE_URL });
  const sourceStateService = createSourceStateService({
    stateRepo, samplesReadRepo, inverterSn: dongleClient.inverterSn || process.env.LUX_INVERTER_SN || 'default',
  });
  const scheduleService = createScheduleService({ kvRepo, fetchImpl: overrides.fetchImpl || fetch });
  const homeRelayClient = createHomeRelayClient();
  const liveAggregator = createLiveAggregator({
    role, dongleClient, cloudClient, samplesWriteRepo, samplesReadRepo,
    sourceStateService, homeRelayClient, permissions,
  });
  const historyService = createHistoryService({
    cloudClient, samplesReadRepo, kvRepo, permissions,
    tzOffsetMinutes: dongleClient.timezoneOffsetMinutes || 120,
  });
  // Public Overview daily split uses the same merged cloud+SQLite day series as Uptime,
  // so "Grid Xm · Bat Ym" matches Uptime totals instead of partial local-only samples.
  liveAggregator.setDailySplitProvider(async (nowMs) => {
    const dateStr = historyService.todayStr();
    const tzOffset = dongleClient.timezoneOffsetMinutes || 120;
    const ownerSn = dongleClient.inverterSn || process.env.LUX_INVERTER_SN || null;
    const readerSession = { role: 'viewer', serial: ownerSn, luxCookie: null };
    const { points } = await historyService.getDayBundle(dateStr, { session: readerSession });
    if (!points?.length) return null;
    const hist = analyzePowerSourceHistory(points, dateStr, { nowMs });
    const kwh = integrateEnergy(points, undefined, tzOffset).consumptionKwh;
    return { kwh: Number(kwh.toFixed(2)), split: { gridSec: hist.totalGridSec, batterySec: hist.totalBatterySec } };
  });
  const homeSampleSync = createHomeSampleSync({ homeRelayClient, samplesWriteRepo, samplesReadRepo, kvRepo });

  dongleClient.onSample = (snap) => {
    liveAggregator.saveToDb({
      live: snap.live, tableRow: snap.tableRow, ts: snap.ts, dateStr: snap.dateStr, timeStr: snap.live.deviceTime,
    });
  };

  return {
    role, db, kvRepo, samplesWriteRepo, samplesReadRepo, stateRepo,
    cloudClient, dongleClient, sessionStore, permissions, sourceStateService,
    scheduleService, homeRelayClient, liveAggregator, historyService, homeSampleSync,
  };
}
