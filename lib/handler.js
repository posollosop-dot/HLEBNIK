// Хлебник — единый API-обработчик для Vercel (serverless + Neon).
// Маршруты — плоскими файлами в api/ (≤12 функций на Vercel Hobby):
//   api/site.js   — GET /api/site (публичные настройки: контакты, экономика, точки)
//   api/leads.js  — POST /api/leads (заявка с сайта)
//   api/admin.js  — /api/admin/* (под PIN: ?r=session|leads|settings|stats)
// Состояние: таблица hb_state(id=1, data jsonb) в Neon при DATABASE_URL, иначе память.
import { neon } from '@neondatabase/serverless';

export const config = { api: { bodyParser: false } };

const ADMIN_PIN = () => process.env.ADMIN_PIN || '2026';
const LEAD_STATUSES = ['new', 'contacted', 'done', 'archived'];
const INTENTS = ['presentation', 'calc', 'general'];
const EXPERIENCES = ['none', 'business', 'food', 'investor'];
const FORMATS = ['classic', 'mini', 'cornershop', 'undecided'];

const DEFAULT_SETTINGS = {
  brand: 'Хлебник',
  phone: '',
  email: '',
  telegram: '',
  whatsapp: '',
  city: '',
  addressNote: 'Точные условия франшизы и адреса действующих пекарен уточняйте у менеджера — данные добавляются по мере подтверждения.',
  economics: {
    franchiseFee: '',      // стоимость франшизы / паушальный взнос
    investment: '',        // первоначальные инвестиции
    royalty: '',           // роялти
    area: '',              // необходимая площадь
    payback: '',           // окупаемость
    requirements: '',      // требования к помещению
  },
  locations: [{"city": "Санкт-Петербург", "address": "пр. Металлистов, 110", "note": "пекарня «Хлебник»", "lat": 59.9701742, "lon": 30.4022202}, {"city": "Санкт-Петербург", "address": "пр. Славы, 43", "note": "пекарня «Хлебник»", "lat": 59.8579164, "lon": 30.3899959}, {"city": "Санкт-Петербург", "address": "ул. Седова, 17 к2", "note": "пекарня «Хлебник»", "lat": 59.8937282, "lon": 30.4129385}, {"city": "Санкт-Петербург", "address": "пр. Наставников, 24 к1", "note": "пекарня «Хлебник»", "lat": 59.9401971, "lon": 30.4891414}, {"city": "Санкт-Петербург", "address": "ул. Олеко Дундича, 33", "note": "пекарня «Хлебник»", "lat": 59.8332094, "lon": 30.4213592}, {"city": "Санкт-Петербург", "address": "ул. Маршала Захарова, 21", "note": "пекарня «Хлебник»", "lat": 59.853135, "lon": 30.1940968}, {"city": "Санкт-Петербург", "address": "Суворовский пр., 56", "note": "пекарня «Хлебник»", "lat": 59.9452074, "lon": 30.3864746}, {"city": "Санкт-Петербург", "address": "Малый пр. В.О., 38/40", "note": "пекарня «Хлебник»", "lat": 59.9440692, "lon": 30.2649361}, {"city": "Санкт-Петербург", "address": "ул. Кораблестроителей, 34", "note": "пекарня «Хлебник»", "lat": 59.9541576, "lon": 30.2165837}, {"city": "Санкт-Петербург", "address": "Будапештская ул., 33 к2", "note": "пекарня «Хлебник»", "lat": 59.8739994, "lon": 30.3660738}, {"city": "Санкт-Петербург", "address": "Большой пр. П.С., 50", "note": "пекарня «Хлебник»", "lat": 59.9668184, "lon": 30.313511}, {"city": "Санкт-Петербург", "address": "Ленинский пр., 120", "note": "пекарня «Хлебник»", "lat": 59.8522876, "lon": 30.257398}, {"city": "Санкт-Петербург", "address": "Ивановская ул., 9/75", "note": "пекарня «Хлебник»", "lat": 59.871832, "lon": 30.4326991}, {"city": "Санкт-Петербург", "address": "Новочеркасский пр., 39 к1", "note": "пекарня «Хлебник»", "lat": 59.9303503, "lon": 30.4102601}, {"city": "Санкт-Петербург", "address": "Тихорецкий пр., 7 к1", "note": "пекарня «Хлебник»", "lat": 60.0134092, "lon": 30.3692288}, {"city": "Санкт-Петербург", "address": "пр. Науки, 12", "note": "пекарня «Хлебник»", "lat": 60.0146239, "lon": 30.3932816}, {"city": "Санкт-Петербург", "address": "ул. Есенина, 12", "note": "пекарня «Хлебник»", "lat": 60.0394354, "lon": 30.3315614}, {"city": "Санкт-Петербург", "address": "Заневский пр., 20", "note": "пекарня «Хлебник»", "lat": 59.9298563, "lon": 30.4147892}, {"city": "Санкт-Петербург", "address": "Кирочная ул., 29", "note": "пекарня «Хлебник»", "lat": 59.9435509, "lon": 30.3633005}, {"city": "Санкт-Петербург", "address": "Нарвский пр., 23", "note": "пекарня «Хлебник»", "lat": 59.9031622, "lon": 30.2735168}, {"city": "Санкт-Петербург", "address": "Фермское ш., 35", "note": "пекарня «Хлебник»", "lat": 60.0167271, "lon": 30.3130165}, {"city": "Санкт-Петербург", "address": "ул. Куйбышева, 38-40", "note": "пекарня «Хлебник»", "lat": 59.9579446, "lon": 30.3337963}, {"city": "Санкт-Петербург", "address": "Среднеохтинский пр., 1 к1", "note": "пекарня «Хлебник»", "lat": 59.9442281, "lon": 30.4133933}, {"city": "Санкт-Петербург", "address": "пр. Просвещения, 87 к1", "note": "пекарня «Хлебник»", "lat": 60.0359705, "lon": 30.4154442}, {"city": "Санкт-Петербург", "address": "Белоостровская ул., 28", "note": "пекарня «Хлебник»", "lat": 59.987158, "lon": 30.3099046}, {"city": "Санкт-Петербург", "address": "ул. Лебедева, 7/9", "note": "пекарня «Хлебник»", "lat": 59.9561104, "lon": 30.3517897}, {"city": "Санкт-Петербург", "address": "Пионерская ул., 8А", "note": "пекарня «Хлебник»", "lat": 59.998, "lon": 30.299}, {"city": "Санкт-Петербург", "address": "ул. Чудновского, 10", "note": "пекарня «Хлебник»", "lat": 59.9250494, "lon": 30.4758974}, {"city": "Санкт-Петербург", "address": "пр. Просвещения, 78", "note": "пекарня «Хлебник»", "lat": 60.039451, "lon": 30.4031068}, {"city": "Санкт-Петербург", "address": "ул. Глинки, 2", "note": "пекарня «Хлебник»", "lat": 59.9268895, "lon": 30.2971214}, {"city": "Санкт-Петербург", "address": "ул. Марата, 65", "note": "пекарня «Хлебник»", "lat": 59.9221244, "lon": 30.3447205}, {"city": "Санкт-Петербург", "address": "Невский пр., 77", "note": "пекарня «Хлебник»", "lat": 59.9356093, "lon": 30.323815}, {"city": "Санкт-Петербург", "address": "Садовая ул., 36", "note": "пекарня «Хлебник»", "lat": 59.9289564, "lon": 30.3289116}, {"city": "Санкт-Петербург", "address": "ул. Восстания, 20/16", "note": "пекарня «Хлебник»", "lat": 59.9376627, "lon": 30.359451}, {"city": "Санкт-Петербург", "address": "Благодатная ул., 49", "note": "пекарня «Хлебник»", "lat": 59.8777907, "lon": 30.347793}], // [{city,address,note,lat,lon}] — Санкт-Петербург (открытые источники сети)
  seoTitle: 'Франшиза «Хлебник» — откройте свою пекарню под известным брендом',
  seoDescription: 'Франшиза пекарни «Хлебник»: свежая выпечка, кофе и готовая концепция бренда. Получите презентацию франшизы и рассчитайте условия открытия.',
  analyticsId: '',
  updatedAt: '',
};

let mem = null;
async function loadState() {
  if (mem) return mem;
  if (process.env.DATABASE_URL) {
    try {
      const sql = neon(process.env.DATABASE_URL);
      await sql`CREATE TABLE IF NOT EXISTS hb_state (id int PRIMARY KEY, data jsonb)`;
      const rows = await sql`SELECT data FROM hb_state WHERE id = 1`;
      if (rows.length && rows[0].data) { mem = normalize(rows[0].data); return mem; }
    } catch (e) { /* fall through to memory */ }
  }
  mem = normalize(null);
  return mem;
}
async function saveState() {
  if (!process.env.DATABASE_URL || !mem) return;
  try {
    const sql = neon(process.env.DATABASE_URL);
    await sql`INSERT INTO hb_state (id, data) VALUES (1, ${JSON.stringify(mem)}::jsonb)
              ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`;
  } catch (e) { /* memory keeps working */ }
}
function normalize(data) {
  const base = JSON.parse(JSON.stringify({ settings: DEFAULT_SETTINGS, leads: [] }));
  if (!data || typeof data !== 'object') return base;
  base.settings = { ...base.settings, ...(data.settings || {}),
    economics: { ...base.settings.economics, ...((data.settings || {}).economics || {}) } };
  if (!Array.isArray(base.settings.locations)) base.settings.locations = [];
  base.leads = Array.isArray(data.leads) ? data.leads : [];
  return base;
}

function readBody(req) {
  return new Promise((resolve) => {
    if (req.body && typeof req.body === 'object') return resolve(req.body);
    if (typeof req.body === 'string') { try { return resolve(JSON.parse(req.body)); } catch { return resolve({}); } }
    let d = '';
    if (req.on) { req.on('data', (c) => { d += c; }); req.on('end', () => { try { resolve(JSON.parse(d || '{}')); } catch { resolve({}); } }); req.on('error', () => resolve({})); }
    else resolve({});
  });
}
function json(res, code, obj) {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(obj));
}
const ipOf = (req) => (req.headers['x-forwarded-for'] || '').toString().split(',')[0].trim() || (req.socket && req.socket.remoteAddress) || 'unknown';
const rate = new Map();
function rateOk(ip) {
  const now = Date.now(), arr = (rate.get(ip) || []).filter((t) => now - t < 600000);
  if (arr.length >= 5) return false;
  arr.push(now); rate.set(ip, arr); return true;
}
const digits = (v) => (v || '').toString().replace(/\D/g, '');

async function notifyTelegram(text) {
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true }),
    });
  } catch (e) { /* notification is best-effort */ }
}
const esc = (v) => (v || '').toString().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function publicSettings(s) {
  return {
    brand: s.brand, phone: s.phone, email: s.email, telegram: s.telegram, whatsapp: s.whatsapp,
    city: s.city, addressNote: s.addressNote, economics: s.economics, locations: s.locations,
    seoTitle: s.seoTitle, seoDescription: s.seoDescription,
  };
}

export async function handleSite(req, res) {
  if (req.method !== 'GET') return json(res, 405, { ok: false, error: 'method' });
  const st = await loadState();
  return json(res, 200, { ok: true, settings: publicSettings(st.settings), storage: process.env.DATABASE_URL ? 'neon' : 'memory' });
}

export async function handleLeads(req, res) {
  if (req.method !== 'POST') return json(res, 405, { ok: false, error: 'method' });
  const ip = ipOf(req);
  if (!rateOk(ip)) return json(res, 429, { ok: false, error: 'rate_limit' });
  const b = await readBody(req);
  if (b.company && b.company.toString().trim()) return json(res, 200, { ok: true, accepted: true }); // honeypot
  const name = (b.name || '').toString().trim().slice(0, 80);
  const phoneRaw = (b.phone || '').toString().trim().slice(0, 40);
  const phone = digits(phoneRaw);
  const city = (b.city || '').toString().trim().slice(0, 80);
  const validPhone = phone.length >= 10 && phone.length <= 15;
  if (!name || !validPhone) return json(res, 400, { ok: false, error: 'validation', fields: { name: !name, phone: !validPhone } });
  if (b.consent !== true) return json(res, 400, { ok: false, error: 'consent_required' });
  const st = await loadState();
  const token = (b.clientToken || '').toString().slice(0, 80);
  if (token && st.leads.some((l) => l.clientToken === token)) return json(res, 200, { ok: true, duplicate: true });
  const lead = {
    id: 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    name, phone: phoneRaw, phoneDigits: phone, city,
    experience: EXPERIENCES.includes(b.experience) ? b.experience : 'none',
    format: FORMATS.includes(b.format) ? b.format : 'undecided',
    intent: INTENTS.includes(b.intent) ? b.intent : 'general',
    comment: (b.comment || '').toString().trim().slice(0, 1000),
    source: (b.source || '').toString().trim().slice(0, 200),
    page: (b.page || '').toString().trim().slice(0, 200),
    status: 'new', createdAt: new Date().toISOString(), ip,
    clientToken: token,
  };
  st.leads.unshift(lead);
  if (st.leads.length > 5000) st.leads = st.leads.slice(0, 5000);
  await saveState();
  const intentName = { presentation: 'Запрос презентации франшизы', calc: 'Расчёт условий открытия', general: 'Заявка с сайта' }[lead.intent];
  await notifyTelegram(
    `🥐 <b>Хлебник — новая заявка</b>\n${esc(intentName)}\nИмя: ${esc(lead.name)}\nТелефон: ${esc(lead.phone)}` +
    (lead.city ? `\nГород: ${esc(lead.city)}` : '') +
    `\nОпыт: ${esc(lead.experience)} · Формат: ${esc(lead.format)}` +
    (lead.comment ? `\nКомментарий: ${esc(lead.comment.slice(0, 300))}` : '') +
    (lead.source ? `\nИсточник: ${esc(lead.source)}` : '')
  );
  return json(res, 200, { ok: true, id: lead.id });
}

function checkAdmin(req) {
  return (req.headers['x-admin-pin'] || '') === ADMIN_PIN();
}

export async function handleAdmin(req, res, route) {
  const st = await loadState();
  const r = (route || '').toString();
  if (r === 'session') {
    if (!checkAdmin(req)) return json(res, 401, { ok: false, error: 'unauthorized' });
    return json(res, 200, { ok: true, app: 'hlebnik', storage: process.env.DATABASE_URL ? 'neon' : 'memory', demoPin: !process.env.ADMIN_PIN });
  }
  if (!checkAdmin(req)) return json(res, 401, { ok: false, error: 'unauthorized' });

  if (r === 'leads' && req.method === 'GET') return json(res, 200, { ok: true, leads: st.leads });
  const leadMatch = r.match(/^leads\/([\w-]+)$/);
  if (leadMatch) {
    const lead = st.leads.find((l) => l.id === leadMatch[1]);
    if (!lead) return json(res, 404, { ok: false, error: 'not_found' });
    if (req.method === 'DELETE') { st.leads = st.leads.filter((l) => l.id !== lead.id); await saveState(); return json(res, 200, { ok: true }); }
    const b = await readBody(req);
    if (LEAD_STATUSES.includes(b.status)) lead.status = b.status;
    await saveState();
    return json(res, 200, { ok: true, lead });
  }
  if (r === 'stats') {
    const byStatus = {}; st.leads.forEach((l) => { byStatus[l.status] = (byStatus[l.status] || 0) + 1; });
    return json(res, 200, { ok: true, leadsTotal: st.leads.length, byStatus, locations: st.settings.locations.length });
  }
  if (r === 'settings' && req.method === 'GET') return json(res, 200, { ok: true, settings: st.settings });
  if (r === 'settings' && req.method === 'POST') {
    const b = await readBody(req);
    const s = st.settings;
    const str = (v, max) => (v == null ? undefined : v.toString().trim().slice(0, max));
    for (const k of ['brand', 'phone', 'email', 'telegram', 'whatsapp', 'city', 'addressNote', 'seoTitle', 'seoDescription', 'analyticsId']) {
      const v = str(b[k], k === 'addressNote' || k.startsWith('seo') ? 600 : 160);
      if (v !== undefined) s[k] = v;
    }
    if (b.economics && typeof b.economics === 'object') {
      for (const k of ['franchiseFee', 'investment', 'royalty', 'area', 'payback', 'requirements']) {
        const v = str(b.economics[k], 300);
        if (v !== undefined) s.economics[k] = v;
      }
    }
    if (Array.isArray(b.locations)) {
      s.locations = b.locations.slice(0, 100).map((x) => ({
        city: (x.city || '').toString().trim().slice(0, 80),
        address: (x.address || '').toString().trim().slice(0, 200),
        note: (x.note || '').toString().trim().slice(0, 300),
        lat: Number.isFinite(parseFloat(x.lat)) ? parseFloat(x.lat) : null,
        lon: Number.isFinite(parseFloat(x.lon)) ? parseFloat(x.lon) : null,
      })).filter((x) => x.city || x.address);
    }
    s.updatedAt = new Date().toISOString();
    await saveState();
    return json(res, 200, { ok: true, settings: publicSettings(s) });
  }
  return json(res, 404, { ok: false, error: 'unknown_route', route: r });
}

export default async function handler(req, res, route) {
  try {
    const r = route || (req.query && req.query.r) || '';
    if (r === 'site') return handleSite(req, res);
    if (r === 'leads') return handleLeads(req, res);
    return handleAdmin(req, res, r);
  } catch (e) {
    return json(res, 500, { ok: false, error: 'server_error' });
  }
}
