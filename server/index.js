import 'dotenv/config';
import { createContext } from './services/contextFactory.js';
import { createApp } from './app.js';
import { seedSourceStateFromCloud } from './services/sourceStateSeed.js';

const ctx = createContext();
const PORT = Number(process.env.PORT || 3001);
const app = createApp(ctx);

let cachedPlant = null;
let cachedSerial = process.env.LUX_INVERTER_SN || null;

async function initLuxpower() {
  const account = process.env.LUX_ACCOUNT;
  const password = process.env.LUX_PASSWORD;
  if (account && password) {
    try {
      const auth = await ctx.cloudClient.login(account, password);
      const plant = auth.deviceInfo?.plants?.[0] || null;
      cachedPlant = plant;
      const inv = plant?.inverters?.[0];
      if (inv?.serialNum) cachedSerial = inv.serialNum;
      if (plant) {
        const tzMins = (Number(plant.timezoneHourOffset) || 0) * 60 + (Number(plant.timezoneMinuteOffset) || 0);
        ctx.dongleClient.setSerials({ datalogSn: inv?.datalogSn, inverterSn: inv?.serialNum, timezoneOffsetMinutes: tzMins || undefined });
      }
      console.log(`[flux] Luxpower cloud connected (serial: ${cachedSerial || 'n/a'})`);
    } catch (err) {
      console.warn('[flux] Luxpower cloud login failed on startup:', err.message);
    }
  }
  void cachedPlant;
}

function startIntervals() {
  const timers = [];
  if (ctx.dongleClient.host) {
    const poll = () => ctx.dongleClient.pollSnapshot({ force: true }).catch((e) => {
      if (Date.now() % 3 === 0) console.warn('[flux] dongle poll:', e.message);
    });
    timers.push(setTimeout(poll, 1200));
    timers.push(setInterval(poll, 15000));
  }

  if (ctx.role === 'prod') {
    timers.push(setInterval(() => ctx.liveAggregator.getLive().catch(() => {}), 30000));
    timers.push(setTimeout(() => ctx.liveAggregator.getLive().catch(() => {}), 3000));
    timers.push(setInterval(() => ctx.homeSampleSync.syncOnce().catch((e) => console.warn('[flux] home sample sync:', e.message)), 5 * 60 * 1000));
    timers.push(setTimeout(() => ctx.homeSampleSync.syncOnce().catch(() => {}), 8000));
  }

  timers.push(setTimeout(() => ctx.scheduleService.refresh().catch(() => {}), 2000));
  timers.push(setInterval(() => ctx.scheduleService.refresh().catch(() => {}), 30 * 60 * 1000));
  timers.push(setInterval(() => ctx.samplesWriteRepo.pruneOlderThan(Number(process.env.RAW_RETENTION_DAYS || 90)), 24 * 3600 * 1000));
  return timers;
}

await initLuxpower();
await seedSourceStateFromCloud({ stateRepo: ctx.stateRepo, cloudClient: ctx.cloudClient, dongleClient: ctx.dongleClient });
const timers = startIntervals();
const server = app.listen(PORT, () => {
  console.log(`[flux] ${ctx.role} server listening on :${PORT}`);
});

function shutdown() {
  for (const t of timers) { clearInterval(t); clearTimeout(t); }
  ctx.dongleClient.close();
  server.close(() => {
    ctx.db.close();
    process.exit(0);
  });
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
