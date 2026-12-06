'use strict';

module.exports = {
  async getState({ homey, query }) {
    const ids = String(query.ids || '').split(',').filter(Boolean).slice(0, 20);
    return homey.app.getTvState(ids, query.retry === '1');
  },
  async setInput({ homey, body }) {
    return homey.app.setTvInput(body || {});
  },
  async setValue({ homey, body }) {
    return homey.app.setTvValue(body || {});
  },
};
