'use strict';

module.exports = {
  // Used by the settings page (panel editor)
  async getDevices({ homey }) {
    return homey.app.getDevices();
  },

  async getIconDevices({ homey }) {
    return homey.app.getIconDevices();
  },

  // Settings page, Gates tab: gates, door contacts, string variables and the current gate states
  async getGateSetup({ homey }) {
    return homey.app.getGateSetup();
  },

  // Called by the Flow Mover app (app-to-app API) to take over the settings of another Homey
  async importSettings({ homey, body }) {
    return homey.app.importSettings(body);
  },

  // The gates' states (closed, opening, open, closing, stopped), for the web dashboard's car app
  async getGates({ homey }) {
    return homey.app.gatesPublic();
  },

  async getInfo({ homey }) {
    return { language: homey.app.getLanguage() };
  },
};
