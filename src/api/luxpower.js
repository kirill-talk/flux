import axios from 'axios';
import querystring from 'node:querystring';

export default class LuxpowerClient {
  constructor(baseUrl = 'https://eu.luxpowertek.com') {
    this.baseUrl = String(baseUrl || 'https://eu.luxpowertek.com').replace(/\/$/, '');
    this.cookie = null;
    this.account = null;
    this.password = null;
    this.deviceInfo = null;
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 20000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Accept: 'application/json, text/plain, */*',
      },
    });
  }

  getHeaders(customCookie = null) {
    const cookie = customCookie || this.cookie;
    return cookie ? { Cookie: cookie } : {};
  }

  async login(account, password) {
    this.account = account;
    this.password = password;

    const res = await this.client.post('/WManage/web/login', querystring.stringify({ account, password }), {
      maxRedirects: 0,
      validateStatus: (s) => s >= 200 && s < 400,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });

    const setCookies = res.headers['set-cookie'];
    if (setCookies) this.cookie = setCookies.map((c) => c.split(';')[0]).join('; ');

    let isAuthValid = res.status === 302 || Boolean(res.headers['location'] && !res.headers['location'].includes('login'));
    let authError = 'Authentication failed. Check credentials.';

    try {
      const apiRes = await this.client.post('/WManage/api/login', querystring.stringify({ account, password }), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', ...this.getHeaders() },
      });
      if (apiRes.data?.success) {
        isAuthValid = true;
        this.deviceInfo = { userVisitRecord: apiRes.data.userVisitRecord, plants: apiRes.data.plants, username: apiRes.data.username };
      } else if (apiRes.data?.msg) {
        authError = apiRes.data.msg === 'LOGIN_ERROR_DISMATCH' ? 'Incorrect username or password.' : apiRes.data.msg;
      }
    } catch (e) {
      console.warn('API metadata fetch warning:', e.message);
    }

    if (!this.cookie || !isAuthValid) {
      const err = new Error(authError);
      err.status = 401;
      throw err;
    }
    return { cookie: this.cookie, deviceInfo: this.deviceInfo };
  }

  async ensureAuth() {
    if (!this.cookie && this.account && this.password) await this.login(this.account, this.password);
  }

  async requestWithAuth(fn, customCookie = null) {
    if (!customCookie) await this.ensureAuth();
    const isUnlogin = (r) => (typeof r === 'string' && r.includes('<!DOCTYPE')) || (r && typeof r === 'object' && r.msg === 'UNLOGIN_ERROR');
    const isAuthErr = (err) => err.status === 401 || err.response?.status === 401 || err.response?.data?.msg === 'UNLOGIN_ERROR';

    try {
      const res = await fn();
      if (!isUnlogin(res)) return res;
      if (!customCookie && this.account && this.password) {
        await this.login(this.account, this.password);
        const retry = await fn();
        if (!isUnlogin(retry)) return retry;
      }
      const err = new Error('Session expired');
      err.status = 401;
      err._retried = true;
      throw err;
    } catch (err) {
      if (isAuthErr(err) && !customCookie && !err._retried && this.account && this.password) {
        await this.login(this.account, this.password);
        return await fn();
      }
      const authErr = new Error(isAuthErr(err) ? 'Session expired or unauthorized' : err.message);
      authErr.status = isAuthErr(err) ? 401 : (err.status || 500);
      throw authErr;
    }
  }

  async getInverterRuntime(serialNum, customCookie = null) {
    return this.requestWithAuth(async () => {
      const res = await this.client.post('/WManage/api/inverter/getInverterRuntime', querystring.stringify({ serialNum }), {
        headers: { ...this.getHeaders(customCookie), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      });
      return res.data;
    }, customCookie);
  }

  async getDayChart(serialNum, dateText, customCookie = null) {
    return this.requestWithAuth(async () => {
      const res = await this.client.post('/WManage/api/analyze/chart/dayMultiLine', querystring.stringify({ serialNum, dateText }), {
        headers: { ...this.getHeaders(customCookie), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      });
      return res.data;
    }, customCookie);
  }

  async getDayDataTable(serialNum, dateText, page = 1, rows = 300, customCookie = null) {
    return this.requestWithAuth(async () => {
      const res = await this.client.post(`/WManage/web/analyze/data/${dateText}?serialNum=${serialNum}&page=${page}&rows=${rows}`, {}, {
        headers: { ...this.getHeaders(customCookie), 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      });
      return res.data;
    }, customCookie);
  }
}
