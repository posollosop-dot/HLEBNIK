#!/usr/bin/env python3
"""Хлебник — локальный сервер (зеркало lib/handler.js). Порт: env PORT, default 8791."""
import json, os, re, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote

ROOT = Path(__file__).resolve().parent
DATA = ROOT / 'data' / 'state.json'
ADMIN_PIN = os.environ.get('ADMIN_PIN') or '2026'
LEAD_STATUSES = ['new', 'contacted', 'done', 'archived']
INTENTS = ['presentation', 'calc', 'general']
EXPERIENCES = ['none', 'business', 'food', 'investor']
FORMATS = ['classic', 'mini', 'cornershop', 'undecided']

DEFAULT_SETTINGS = {
    'brand': 'Хлебник', 'phone': '', 'email': '', 'telegram': '', 'whatsapp': '', 'city': '',
    'addressNote': 'Точные условия франшизы и адреса действующих пекарен уточняйте у менеджера — данные добавляются по мере подтверждения.',
    'economics': {'franchiseFee': '', 'investment': '', 'royalty': '', 'area': '', 'payback': '', 'requirements': ''},
    'locations': [{'city': 'Санкт-Петербург', 'address': 'пр. Металлистов, 110', 'note': 'пекарня «Хлебник»', 'lat': 59.9701742, 'lon': 30.4022202}, {'city': 'Санкт-Петербург', 'address': 'пр. Славы, 43', 'note': 'пекарня «Хлебник»', 'lat': 59.8579164, 'lon': 30.3899959}, {'city': 'Санкт-Петербург', 'address': 'ул. Седова, 17 к2', 'note': 'пекарня «Хлебник»', 'lat': 59.8937282, 'lon': 30.4129385}, {'city': 'Санкт-Петербург', 'address': 'пр. Наставников, 24 к1', 'note': 'пекарня «Хлебник»', 'lat': 59.9401971, 'lon': 30.4891414}, {'city': 'Санкт-Петербург', 'address': 'ул. Олеко Дундича, 33', 'note': 'пекарня «Хлебник»', 'lat': 59.8332094, 'lon': 30.4213592}, {'city': 'Санкт-Петербург', 'address': 'ул. Маршала Захарова, 21', 'note': 'пекарня «Хлебник»', 'lat': 59.853135, 'lon': 30.1940968}, {'city': 'Санкт-Петербург', 'address': 'Суворовский пр., 56', 'note': 'пекарня «Хлебник»', 'lat': 59.9452074, 'lon': 30.3864746}, {'city': 'Санкт-Петербург', 'address': 'Малый пр. В.О., 38/40', 'note': 'пекарня «Хлебник»', 'lat': 59.9440692, 'lon': 30.2649361}, {'city': 'Санкт-Петербург', 'address': 'ул. Кораблестроителей, 34', 'note': 'пекарня «Хлебник»', 'lat': 59.9541576, 'lon': 30.2165837}, {'city': 'Санкт-Петербург', 'address': 'Будапештская ул., 33 к2', 'note': 'пекарня «Хлебник»', 'lat': 59.8739994, 'lon': 30.3660738}, {'city': 'Санкт-Петербург', 'address': 'Большой пр. П.С., 50', 'note': 'пекарня «Хлебник»', 'lat': 59.9668184, 'lon': 30.313511}, {'city': 'Санкт-Петербург', 'address': 'Ленинский пр., 120', 'note': 'пекарня «Хлебник»', 'lat': 59.8522876, 'lon': 30.257398}, {'city': 'Санкт-Петербург', 'address': 'Ивановская ул., 9/75', 'note': 'пекарня «Хлебник»', 'lat': 59.871832, 'lon': 30.4326991}, {'city': 'Санкт-Петербург', 'address': 'Новочеркасский пр., 39 к1', 'note': 'пекарня «Хлебник»', 'lat': 59.9303503, 'lon': 30.4102601}, {'city': 'Санкт-Петербург', 'address': 'Тихорецкий пр., 7 к1', 'note': 'пекарня «Хлебник»', 'lat': 60.0134092, 'lon': 30.3692288}, {'city': 'Санкт-Петербург', 'address': 'пр. Науки, 12', 'note': 'пекарня «Хлебник»', 'lat': 60.0146239, 'lon': 30.3932816}, {'city': 'Санкт-Петербург', 'address': 'ул. Есенина, 12', 'note': 'пекарня «Хлебник»', 'lat': 60.0394354, 'lon': 30.3315614}, {'city': 'Санкт-Петербург', 'address': 'Заневский пр., 20', 'note': 'пекарня «Хлебник»', 'lat': 59.9298563, 'lon': 30.4147892}, {'city': 'Санкт-Петербург', 'address': 'Кирочная ул., 29', 'note': 'пекарня «Хлебник»', 'lat': 59.9435509, 'lon': 30.3633005}, {'city': 'Санкт-Петербург', 'address': 'Нарвский пр., 23', 'note': 'пекарня «Хлебник»', 'lat': 59.9031622, 'lon': 30.2735168}, {'city': 'Санкт-Петербург', 'address': 'Фермское ш., 35', 'note': 'пекарня «Хлебник»', 'lat': 60.0167271, 'lon': 30.3130165}, {'city': 'Санкт-Петербург', 'address': 'ул. Куйбышева, 38-40', 'note': 'пекарня «Хлебник»', 'lat': 59.9579446, 'lon': 30.3337963}, {'city': 'Санкт-Петербург', 'address': 'Среднеохтинский пр., 1 к1', 'note': 'пекарня «Хлебник»', 'lat': 59.9442281, 'lon': 30.4133933}, {'city': 'Санкт-Петербург', 'address': 'пр. Просвещения, 87 к1', 'note': 'пекарня «Хлебник»', 'lat': 60.0359705, 'lon': 30.4154442}, {'city': 'Санкт-Петербург', 'address': 'Белоостровская ул., 28', 'note': 'пекарня «Хлебник»', 'lat': 59.987158, 'lon': 30.3099046}, {'city': 'Санкт-Петербург', 'address': 'ул. Лебедева, 7/9', 'note': 'пекарня «Хлебник»', 'lat': 59.9561104, 'lon': 30.3517897}, {'city': 'Санкт-Петербург', 'address': 'Пионерская ул., 8А', 'note': 'пекарня «Хлебник»', 'lat': 59.998, 'lon': 30.299}, {'city': 'Санкт-Петербург', 'address': 'ул. Чудновского, 10', 'note': 'пекарня «Хлебник»', 'lat': 59.9250494, 'lon': 30.4758974}, {'city': 'Санкт-Петербург', 'address': 'пр. Просвещения, 78', 'note': 'пекарня «Хлебник»', 'lat': 60.039451, 'lon': 30.4031068}, {'city': 'Санкт-Петербург', 'address': 'ул. Глинки, 2', 'note': 'пекарня «Хлебник»', 'lat': 59.9268895, 'lon': 30.2971214}, {'city': 'Санкт-Петербург', 'address': 'ул. Марата, 65', 'note': 'пекарня «Хлебник»', 'lat': 59.9221244, 'lon': 30.3447205}, {'city': 'Санкт-Петербург', 'address': 'Невский пр., 77', 'note': 'пекарня «Хлебник»', 'lat': 59.9356093, 'lon': 30.323815}, {'city': 'Санкт-Петербург', 'address': 'Садовая ул., 36', 'note': 'пекарня «Хлебник»', 'lat': 59.9289564, 'lon': 30.3289116}, {'city': 'Санкт-Петербург', 'address': 'ул. Восстания, 20/16', 'note': 'пекарня «Хлебник»', 'lat': 59.9376627, 'lon': 30.359451}, {'city': 'Санкт-Петербург', 'address': 'Благодатная ул., 49', 'note': 'пекарня «Хлебник»', 'lat': 59.8777907, 'lon': 30.347793}],
    'seoTitle': 'Франшиза «Хлебник» — откройте свою пекарню под известным брендом',
    'seoDescription': 'Франшиза пекарни «Хлебник»: свежая выпечка, кофе и готовая концепция бренда. Получите презентацию франшизы и рассчитайте условия открытия.',
    'analyticsId': '', 'updatedAt': '',
}
_rate = {}

def load_state():
    try:
        data = json.loads(DATA.read_text(encoding='utf-8'))
        if isinstance(data, dict) and 'settings' in data:
            s = dict(DEFAULT_SETTINGS); s.update(data.get('settings') or {})
            eco = dict(DEFAULT_SETTINGS['economics']); eco.update((data.get('settings') or {}).get('economics') or {})
            s['economics'] = eco
            if not isinstance(s.get('locations'), list): s['locations'] = []
            return {'settings': s, 'leads': data.get('leads') if isinstance(data.get('leads'), list) else []}
    except Exception:
        pass
    return {'settings': json.loads(json.dumps(DEFAULT_SETTINGS)), 'leads': []}

def save_state(st):
    DATA.parent.mkdir(parents=True, exist_ok=True)
    DATA.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding='utf-8')

def public_settings(s):
    return {k: s.get(k, '') for k in ['brand', 'phone', 'email', 'telegram', 'whatsapp', 'city', 'addressNote', 'seoTitle', 'seoDescription']} | {'economics': s.get('economics', {}), 'locations': s.get('locations', [])}

MIME = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
        '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml',
        '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
        '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.ico': 'image/x-icon'}

class H(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args): pass
    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)
    def _body(self):
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0: return {}
        try: return json.loads(self.rfile.read(n).decode('utf-8'))
        except Exception: return {}
    def _ip(self):
        return (self.headers.get('X-Forwarded-For') or self.client_address[0]).split(',')[0].strip()
    def _rate_ok(self):
        ip = self._ip(); now = time.time()
        arr = [t for t in _rate.get(ip, []) if now - t < 600]
        if len(arr) >= 5: return False
        arr.append(now); _rate[ip] = arr; return True
    def _admin(self):
        return self.headers.get('x-admin-pin', '') == ADMIN_PIN

    def do_GET(self): self._route('GET')
    def do_POST(self): self._route('POST')
    def do_DELETE(self): self._route('DELETE')

    def _route(self, method):
        u = urlparse(self.path)
        path = unquote(u.path)
        q = parse_qs(u.query)
        parts = [p for p in path.split('/') if p != '']
        # API /api/site /api/leads /api/admin?...
        if parts and parts[0] == 'api':
            route = parts[1] if len(parts) > 1 else ''
            if parts[1:2] == ['admin'] and len(parts) > 2:
                route = 'admin/' + '/'.join(parts[2:])
            if route == 'site':
                if method != 'GET': return self._json(405, {'ok': False, 'error': 'method'})
                st = load_state()
                return self._json(200, {'ok': True, 'settings': public_settings(st['settings']), 'storage': os.environ.get('DATABASE_URL') and 'neon' or 'memory'})
            if route == 'leads':
                return self._leads()
            if route.split('/')[0] == 'admin':
                r = q.get('r', [''])[0] or '/'.join(parts[2:]) if len(parts) > 2 else (q.get('r', [''])[0] or '')
                if len(parts) > 2: r = '/'.join(parts[2:])
                return self._admin_route(method, r)
            return self._json(404, {'ok': False, 'error': 'not_found'})
        # static
        if path in ('/', ''): path = '/index.html'
        f = (ROOT / path.lstrip('/')).resolve()
        if ROOT not in f.parents and f != ROOT: return self._json(404, {'ok': False})
        if not f.is_file(): return self._json(404, {'ok': False, 'error': 'not_found'})
        data = f.read_bytes()
        self.send_response(200)
        self.send_header('Content-Type', MIME.get(f.suffix.lower(), 'application/octet-stream'))
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Cache-Control', 'public, max-age=3600' if '/assets/' in path else 'no-cache')
        self.end_headers()
        self.wfile.write(data)

    def _leads(self):
        if self.command != 'POST': return self._json(405, {'ok': False, 'error': 'method'})
        if not self._rate_ok(): return self._json(429, {'ok': False, 'error': 'rate_limit'})
        b = self._body()
        if str(b.get('company') or '').strip(): return self._json(200, {'ok': True, 'accepted': True})
        name = str(b.get('name') or '').strip()[:80]
        phone_raw = str(b.get('phone') or '').strip()[:40]
        phone = re.sub(r'\D', '', phone_raw)
        city = str(b.get('city') or '').strip()[:80]
        valid_phone = 10 <= len(phone) <= 15
        if not name or not valid_phone:
            return self._json(400, {'ok': False, 'error': 'validation', 'fields': {'name': not name, 'phone': not valid_phone}})
        if b.get('consent') is not True: return self._json(400, {'ok': False, 'error': 'consent_required'})
        st = load_state()
        token = str(b.get('clientToken') or '')[:80]
        if token and any(l.get('clientToken') == token for l in st['leads']):
            return self._json(200, {'ok': True, 'duplicate': True})
        lead = {
            'id': 'l' + format(int(time.time() * 1000), 'x'),
            'name': name, 'phone': phone_raw, 'phoneDigits': phone, 'city': city,
            'experience': b.get('experience') if b.get('experience') in EXPERIENCES else 'none',
            'format': b.get('format') if b.get('format') in FORMATS else 'undecided',
            'intent': b.get('intent') if b.get('intent') in INTENTS else 'general',
            'comment': str(b.get('comment') or '').strip()[:1000],
            'source': str(b.get('source') or '').strip()[:200],
            'page': str(b.get('page') or '').strip()[:200],
            'status': 'new', 'createdAt': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
            'ip': self._ip(), 'clientToken': token,
        }
        st['leads'].insert(0, lead)
        st['leads'] = st['leads'][:5000]
        save_state(st)
        return self._json(200, {'ok': True, 'id': lead['id']})

    def _admin_route(self, method, r):
        st = load_state()
        if r == 'session':
            if not self._admin(): return self._json(401, {'ok': False, 'error': 'unauthorized'})
            return self._json(200, {'ok': True, 'app': 'hlebnik', 'storage': os.environ.get('DATABASE_URL') and 'neon' or 'memory', 'demoPin': not os.environ.get('ADMIN_PIN')})
        if not self._admin(): return self._json(401, {'ok': False, 'error': 'unauthorized'})
        if r == 'leads' and method == 'GET': return self._json(200, {'ok': True, 'leads': st['leads']})
        m = re.match(r'^leads/([\w-]+)$', r or '')
        if m:
            lead = next((l for l in st['leads'] if l['id'] == m.group(1)), None)
            if not lead: return self._json(404, {'ok': False, 'error': 'not_found'})
            if method == 'DELETE':
                st['leads'] = [l for l in st['leads'] if l['id'] != lead['id']]
                save_state(st); return self._json(200, {'ok': True})
            b = self._body()
            if b.get('status') in LEAD_STATUSES: lead['status'] = b['status']
            save_state(st); return self._json(200, {'ok': True, 'lead': lead})
        if r == 'stats':
            by = {}
            for l in st['leads']: by[l.get('status', 'new')] = by.get(l.get('status', 'new'), 0) + 1
            return self._json(200, {'ok': True, 'leadsTotal': len(st['leads']), 'byStatus': by, 'locations': len(st['settings'].get('locations', []))})
        if r == 'settings' and method == 'GET': return self._json(200, {'ok': True, 'settings': st['settings']})
        if r == 'settings' and method == 'POST':
            b = self._body(); s = st['settings']
            def cut(v, n): return None if v is None else str(v).strip()[:n]
            for k in ['brand', 'phone', 'email', 'telegram', 'whatsapp', 'city', 'addressNote', 'seoTitle', 'seoDescription', 'analyticsId']:
                v = cut(b.get(k), 600 if k in ('addressNote', 'seoTitle', 'seoDescription') else 160)
                if v is not None: s[k] = v
            if isinstance(b.get('economics'), dict):
                for k in ['franchiseFee', 'investment', 'royalty', 'area', 'payback', 'requirements']:
                    v = cut(b['economics'].get(k), 300)
                    if v is not None: s['economics'][k] = v
            if isinstance(b.get('locations'), list):
                locs = []
                for x in b['locations'][:100]:
                    if not isinstance(x, dict): continue
                    loc = {'city': str(x.get('city') or '').strip()[:80], 'address': str(x.get('address') or '').strip()[:200], 'note': str(x.get('note') or '').strip()[:300],
                           'lat': float(x['lat']) if isinstance(x.get('lat'), (int, float)) else None,
                           'lon': float(x['lon']) if isinstance(x.get('lon'), (int, float)) else None}
                    if loc['city'] or loc['address']: locs.append(loc)
                s['locations'] = locs
            s['updatedAt'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
            save_state(st)
            return self._json(200, {'ok': True, 'settings': public_settings(s)})
        return self._json(404, {'ok': False, 'error': 'unknown_route', 'route': r})

if __name__ == '__main__':
    port = int(os.environ.get('PORT') or 8791)
    print(f'Хлебник: http://127.0.0.1:{port}  (админка /#admin, PIN из ADMIN_PIN или 2026 в демо)')
    ThreadingHTTPServer(('0.0.0.0', port), H).serve_forever()
