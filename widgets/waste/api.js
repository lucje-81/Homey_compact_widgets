'use strict';

const https = require('https');

// Recycle! (Fost Plus): the collection calendar of a Belgian address, the same data recycleapp.be shows. There is no
// documented API; this is the one the website uses (no key, only its name as consumer).
const BASE = 'https://api.fostplus.be/recyclecms/public/v1';
const HEADERS = { 'x-consumer': 'recycleapp.be', Accept: 'application/json' };
const FRESH = 12 * 3600 * 1000; // fetched again after half a day
const RETRY = 3 * 60 * 1000; // after a failure, not before three minutes
const APP_FRESH = 60 * 60 * 1000; // from the Recycle België app on this Homey: asked again every hour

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
      zipcodeId: zip.id, streetId: match.id, houseNumber: number, fromDate: day(from), untilDate: day(until), size: 100,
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

// The Recycle België app (be.recycle) on this Homey, when installed: its Flow card gives the next eight collection
// days with their kinds of waste, for the location set in that app. No address needed, nothing leaves Homey.
async function fromRecycleApp(homey) {
  const flow = homey.app.api.flow;
  const args = { days: 8, format: 'plain', fractions: '' };
  // the card as Homey lists it (its id differs between Homey versions: with or without the app's uri in front)
  let cards = null;
  try { cards = Object.values(await flow.getFlowCardActions() || {}); } catch (e) { cards = null; }
  let card = cards && cards.find((c) => /(^|:)get_upcoming_text$/.test(String(c.id || ''))
    && /be\.recycle/.test(String(c.ownerUri || c.uri || c.id || '')));
  if (cards && !card) throw Object.assign(new Error('no Recycle België card'), { code: 'noapp' });
  if (!card) card = { id: 'homey:app:be.recycle:get_upcoming_text', uri: 'homey:app:be.recycle' };
  const shortId = String(card.id).split(':').pop();
  const uri = card.ownerUri || card.uri || 'homey:app:be.recycle';
  let r;
  const errors = [];
  for (const how of [{ id: card.id }, { uri, id: shortId }, { uri, id: card.id }]) {
    try { r = await flow.runFlowCardAction({ ...how, args }); break; } catch (err) { errors.push(err.message); }
  }
  if (!r) throw new Error(`Recycle België: ${errors[0]}`);
  const tokens = (r && (r.returnTokens || r.tokens)) || r || {};
  const days = JSON.parse(tokens.json || '[]');
  if (!Array.isArray(days)) throw new Error('Recycle België answered something else');
  const items = [];
  for (const d of days) {
    for (const f of d.fractions || []) items.push({ date: String(d.date).slice(0, 10), name: f.name, color: f.color || null, key: simple(f.name) });
  }
  return { street: '', number: '', postcode: '', items, fetchedAt: Date.now(), source: 'app' };
}

async function calendar({ homey, query }) {
    const app0 = homey.app;
    // first the Recycle België app, when it is there and answers
    app0.wasteFromApp = app0.wasteFromApp || null;
    const kept0 = app0.wasteFromApp;
    if (kept0 && kept0.items && Date.now() - kept0.fetchedAt < APP_FRESH) return { ...kept0, lang: homey.i18n.getLanguage() };
    if (!kept0 || !kept0.failedAt || Date.now() - kept0.failedAt > RETRY) {
      try {
        app0.wasteFromApp = await fromRecycleApp(homey);
        return { ...app0.wasteFromApp, lang: homey.i18n.getLanguage() };
      } catch (err) {
        app0.log('Recycle België app:', err.message);
        app0.wasteFromApp = { ...(kept0 || {}), failedAt: Date.now(), detail: err.code === 'noapp' ? null : err.message };
        if (kept0 && kept0.items && !String(query.postcode || '').trim()) return { ...kept0, stale: true, lang: homey.i18n.getLanguage() };
      }
    }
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
    if (kept && kept.failedAt && Date.now() - kept.failedAt < RETRY) return kept.items ? { ...kept, lang, stale: true } : { error: kept.error, detail: kept.detail, lang };
    // one fetch at a time per address, however many widgets ask
    app.wasteBusy = app.wasteBusy || {};
    if (!app.wasteBusy[key]) {
      app.wasteBusy[key] = fetchCalendar(postcode, street, number, lang)
        .then((fresh) => { app.wasteMemo[key] = fresh; homey.settings.set(key, fresh); return fresh; })
        .catch((err) => {
          app.log('Recycle!:', err.message);
          const failed = { ...(kept || {}), failedAt: Date.now(), error: err.code || 'fetch', detail: err.message };
          app.wasteMemo[key] = failed;
          return kept && kept.items ? { ...kept, stale: true } : { error: failed.error, detail: failed.detail };
        })
        .finally(() => { delete app.wasteBusy[key]; });
    }
    return app.wasteBusy[key].then((r) => ({ ...r, lang }));
}

module.exports = {
  async getCalendar({ homey, query }) {
    const r = await calendar({ homey, query });
    // what the Recycle België app said, when it is there but failed: shown with the error
    const appDetail = homey.app.wasteFromApp && homey.app.wasteFromApp.detail;
    if (r && r.error && appDetail) return { ...r, error: r.error === 'address' ? 'fetch' : r.error, detail: [appDetail, r.detail].filter(Boolean).join(' · ') };
    return r;
  },
};
