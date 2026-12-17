'use strict';

const https = require('https');

// Recycle! (Fost Plus): the collection calendar of a Belgian address, the same data recycleapp.be shows. There is no
// documented API; this is the one the website uses (no key, only its name as consumer).
const BASE = 'https://api.fostplus.be/recyclecms/public/v1';
const HEADERS = { 'x-consumer': 'recycleapp.be', Accept: 'application/json', 'User-Agent': '' };
const FRESH = 12 * 3600 * 1000; // fetched again after half a day
const RETRY = 15 * 60 * 1000; // after a failure, not before a quarter of an hour

function request(method, path, params) {
  const query = new URLSearchParams(params).toString();
  return new Promise((resolve, reject) => {
    const req = https.request(`${BASE}${path}?${query}`, { method, headers: HEADERS, timeout: 15000 }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) return reject(new Error(`Recycle! ${res.statusCode}`));
        try { resolve(JSON.parse(body)); } catch (e) { reject(new Error('Recycle! answered something else')); }
      });
    });
    req.on('timeout', () => req.destroy(new Error('Recycle! did not answer')));
    req.on('error', reject);
    if (method === 'POST') req.write('{}');
    req.end();
  });
}

const day = (d) => d.toISOString().slice(0, 10);
const simple = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const nameIn = (names, lang) => (names && (names[lang] || names.nl || names.fr || names.en || names.de)) || '';

async function fetchCalendar(postcode, street, number, lang) {
  const zips = (await request('GET', '/zipcodes', { q: postcode })).items || [];
  const usable = zips.filter((z) => z.available !== false && String(z.code) === String(postcode));
  if (!usable.length) throw Object.assign(new Error('postcode'), { code: 'postcode' });
  // the street: what Recycle! knows by that name (a dot in the name trips its search, so the part after it)
  const search = street.split('.').pop().trim();
  let lastError = null;
  for (const zip of usable) {
    const streets = (await request('POST', '/streets', { q: search, zipcodes: zip.id })).items || [];
    if (!streets.length) { lastError = 'street'; continue; }
    const wanted = simple(street);
    const match = streets.find((s) => simple(s.name) === wanted || Object.values(s.names || {}).some((n) => simple(n) === wanted)) || streets[0];
    const from = new Date(Date.now() - 86400000), until = new Date(Date.now() + 70 * 86400000);
    const data = await request('GET', '/collections', {
      zipcodeId: zip.id, streetId: match.id, houseNumber: number, fromDate: day(from), untilDate: day(until), size: 300,
    });
    const items = [];
    for (const item of data.items || []) {
      if (item.type !== 'collection' || !item.fraction) continue;
      if (item.exception && item.exception.replacedBy) continue; // moved: its replacement is in the list too
      // midnight in Belgium, written in UTC: the day is the one twelve hours on
      const date = day(new Date(new Date(item.timestamp).getTime() + 12 * 3600 * 1000));
      items.push({ date, name: nameIn(item.fraction.name, lang), color: item.fraction.color || null, key: simple(nameIn(item.fraction.name, 'nl')) });
    }
    items.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name));
    return { street: nameIn(match.names, lang) || match.name, number, postcode, items, fetchedAt: Date.now() };
  }
  throw Object.assign(new Error(lastError || 'street'), { code: lastError || 'street' });
}

module.exports = {
  async getCalendar({ homey, query }) {
    const postcode = String(query.postcode || '').trim();
    const street = String(query.street || '').trim();
    const number = String(query.number || '').trim();
    const lang = ['nl', 'fr', 'de', 'en'].includes(homey.i18n.getLanguage()) ? homey.i18n.getLanguage() : 'nl';
    if (!/^\d{4}$/.test(postcode) || !street || !number) return { error: 'address', lang };
    const key = `waste:${postcode}|${simple(street)}|${number}|${lang}`;
    const app = homey.app;
    app.wasteMemo = app.wasteMemo || {};
    const kept = app.wasteMemo[key] || homey.settings.get(key) || null;
    if (kept && kept.items && Date.now() - kept.fetchedAt < FRESH) return { ...kept, lang };
    if (kept && kept.failedAt && Date.now() - kept.failedAt < RETRY) return kept.items ? { ...kept, lang, stale: true } : { error: kept.error, lang };
    // one fetch at a time per address, however many widgets ask
    app.wasteBusy = app.wasteBusy || {};
    if (!app.wasteBusy[key]) {
      app.wasteBusy[key] = fetchCalendar(postcode, street, number, lang)
        .then((fresh) => { app.wasteMemo[key] = fresh; homey.settings.set(key, fresh); return fresh; })
        .catch((err) => {
          app.log('Recycle!:', err.message);
          const failed = { ...(kept || {}), failedAt: Date.now(), error: err.code || 'fetch' };
          app.wasteMemo[key] = failed;
          return kept && kept.items ? { ...kept, stale: true } : { error: failed.error };
        })
        .finally(() => { delete app.wasteBusy[key]; });
    }
    return app.wasteBusy[key].then((r) => ({ ...r, lang }));
  },
};
