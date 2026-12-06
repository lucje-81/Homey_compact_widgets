'use strict';

module.exports = {
  async getState({ homey, query }) {
    const ids = String(query.ids || '').split(',').filter(Boolean).slice(0, 20);
    return homey.app.getMusicState(ids, query.retry === '1');
  },
  async getArt({ homey, query }) {
    return homey.app.getAlbumArt(String(query.id || ''));
  },
  async pick({ homey, body }) {
    return homey.app.setTvInput(body || {});
  },
  async setValue({ homey, body }) {
    return homey.app.setTvValue(body || {});
  },
};
