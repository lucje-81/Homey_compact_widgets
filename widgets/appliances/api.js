'use strict';

module.exports = {
  async getState({ homey, query }) {
    const ids = String(query.ids || '').split(',').filter(Boolean);
    return homey.app.getApplianceState(ids);
  },

  // Power on/off, and start / pause / stop of a Samsung cycle (checked in app.js)
  async setValue({ homey, body }) {
    return homey.app.setControlValue(body || {});
  },
};
