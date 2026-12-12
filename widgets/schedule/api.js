'use strict';

module.exports = {
  async getState({ homey, query }) {
    const ids = String(query.ids || '').split(',').filter(Boolean);
    return homey.app.getHeatState(ids);
  },

  async setSchedule({ homey, body }) {
    return homey.app.setHeatSchedule(body || {});
  },
};
