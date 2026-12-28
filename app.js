'use strict';

const Homey = require('homey');
const { HomeyAPI } = require('homey-api');

const PANELS_KEY = 'panels';
// Capabilities the control widgets show; SETTABLE ones can be changed from a widget
const CONTROL_CAPABILITIES = [
  'onoff', 'dim', 'light_hue', 'light_saturation', 'light_temperature', 'light_mode',
  'target_temperature', 'measure_temperature', 'thermostat_mode',
  'windowcoverings_set', 'windowcoverings_state',
  'garagedoor_closed', 'alarm_contact',
];
const READ_ONLY = ['measure_temperature', 'alarm_contact'];
// Capabilities without a value (a press, e.g. an impulse relay for a gate): only reported as present
const ACTION_CAPABILITIES = ['button'];
// Household appliances (widget "Appliances"): what Home Connect (Local, Bosch/Siemens) and SmartThings Local
// (Samsung) report about a running program, plus power where a device (or its plug) measures it.
const APPLIANCE_CAPABILITIES = [
  'onoff', 'measure_power',
  'homeconnect_operation_state', 'homeconnect_door_state', 'homeconnect_program', 'homeconnect_selected_program',
  'homeconnect_program_progress', 'homeconnect_remaining_time', 'homeconnect_elapsed_time', 'homeconnect_start_in_relative',
  'homeconnect_program_phase', 'homeconnect_dryer_process_phase', 'homeconnect_drying_target',
  'localthings_power_state', 'localthings_machine_state', 'localthings_cycle_active', 'localthings_progress',
  'localthings_remaining_minutes', 'localthings_wash_cycle', 'localthings_wash_cycle_t00', 'localthings_dry_cycle',
  'localthings_dry_cycle_t00', 'localthings_dish_cycle', 'localthings_wash_temperature', 'localthings_spin_speed',
  'localthings_operation_state', 'localthings_cycle_control',
  'homeconnect_remote_start', 'homeconnect_remote_control_active', 'homeconnect_child_lock',
  'homeconnect_energy_forecast', 'homeconnect_water_forecast', 'homeconnect_machine_care_runs_left', 'homeconnect_program_count_started',
];
// What the Appliances widget may change: power, and a Samsung cycle's start / pause / stop.
const APPLIANCE_COMMANDS = { onoff: [true, false], localthings_cycle_control: ['start', 'pause', 'stop'] };
// Choice lists the widget may set, when the device marks them settable (the value must be one of its own options)
const APPLIANCE_CHOICES = ['homeconnect_drying_target'];
// Device classes the TV widget may control (setTvValue)
// Where the sun is reckoned for a Homey without a location: its time zone's main city
const TZ_PLACES = {
  'Europe/Brussels': [50.85, 4.35], 'Europe/Amsterdam': [52.37, 4.9], 'Europe/Luxembourg': [49.61, 6.13], 'Europe/Paris': [48.86, 2.35],
  'Europe/Berlin': [52.52, 13.4], 'Europe/London': [51.51, -0.13], 'Europe/Dublin': [53.35, -6.26], 'Europe/Madrid': [40.42, -3.7],
  'Europe/Lisbon': [38.72, -9.14], 'Europe/Rome': [41.9, 12.5], 'Europe/Zurich': [47.37, 8.54], 'Europe/Vienna': [48.21, 16.37],
  'Europe/Prague': [50.08, 14.44], 'Europe/Warsaw': [52.23, 21.01], 'Europe/Copenhagen': [55.68, 12.57], 'Europe/Oslo': [59.91, 10.75],
  'Europe/Stockholm': [59.33, 18.07], 'Europe/Helsinki': [60.17, 24.94], 'Europe/Budapest': [47.5, 19.04], 'Europe/Athens': [37.98, 23.73],
  'Europe/Bucharest': [44.43, 26.1], 'Europe/Sofia': [42.7, 23.32], 'Europe/Zagreb': [45.81, 15.98], 'Europe/Ljubljana': [46.06, 14.51],
  'Europe/Bratislava': [48.15, 17.11], 'Europe/Tallinn': [59.44, 24.75], 'Europe/Riga': [56.95, 24.11], 'Europe/Vilnius': [54.69, 25.28],
  'Europe/Istanbul': [41.01, 28.98], 'Atlantic/Reykjavik': [64.15, -21.94], 'America/New_York': [40.71, -74.01], 'America/Chicago': [41.88, -87.63],
  'America/Denver': [39.74, -104.99], 'America/Los_Angeles': [34.05, -118.24], 'America/Toronto': [43.65, -79.38], 'Australia/Sydney': [-33.87, 151.21],
  'Australia/Melbourne': [-37.81, 144.96], 'Pacific/Auckland': [-36.85, 174.76], 'Africa/Johannesburg': [-26.2, 28.05],
};

const MEDIA_CLASSES = ['tv', 'speaker', 'amplifier', 'tvbox', 'mediaplayer', 'remote', 'settopbox'];
// devices the TV, Music and Robot vacuum widgets may set values of (what the device marks settable, checked)
const PLAYER_CLASSES = [...MEDIA_CLASSES, 'vacuumcleaner'];
// a robot vacuum's wear in its settings (the Xiaomi app: the part of the lifetime used, in %)
const WEAR_SETTINGS = { main_brush_work_time: 'main_brush', side_brush_work_time: 'side_brush', filter_work_time: 'filter' };
const SETTABLE = [...CONTROL_CAPABILITIES.filter((c) => !READ_ONLY.includes(c)), ...ACTION_CAPABILITIES];
const ICONS_KEY = 'icons';
const TV_INPUTS_KEY = 'tvInputs';
const RUNS_KEY = 'applianceRuns'; // deviceId -> { longest remaining minutes of this run, since, ended } // deviceId -> the last input list a TV's Flow card gave
const FIELDS_KEY = 'energyFields';
const ENERGY_MAX_CAPS = 60;
const SKIP_ENERGY = ['onoff', 'growatt_onoff', 'button'];
const HISTORY_TTL = 4 * 60 * 1000;
const LOGS_TTL = 15 * 60 * 1000;
const ICON_CHOICES = ['auto', 'thermostat', 'shutter', 'awning', 'sectional', 'tilt', 'roller', 'swing', 'sliding', 'power'];
const FLOW_SLOTS = ['flow1', 'flow2', 'flow3', 'flow4', 'flow5', 'flow6', 'flow7', 'flow8'];
const FLUSH_MS = 300;
// Gates with end switches (door contacts) and/or a status variable, set on the settings page (Gates tab):
// { [gateDeviceId]: { closedSensor, openSensor, invertClosed, invertOpen, variable, travel } }
const GATES_KEY = 'gates';
const GATE_STATES = ['closed', 'opening', 'open', 'closing', 'stopped', 'unknown'];
const DEFAULT_TRAVEL = 15; // seconds a gate takes from end to end, when not set
// Gates opened with a timer from the widget: { [gateDeviceId]: closeAt (ms) }, kept so a restart still closes them
const GATE_TIMERS_KEY = 'gateCloseTimers';
const GATE_TIMER_MAX = 240; // minutes
const GATE_COMMAND_CAPS = ['garagedoor_closed', 'windowcoverings_state', 'windowcoverings_set', 'onoff'];
const VARIABLE_POLL_MS = 2000;
// A gauge on a Logic variable (number) has this as its deviceId and the variable's id as its capability
const LOGIC_DEVICE = 'logic';
const HEAT_KEY = 'heatSchedules'; // thermostat id -> { enabled, comfort, normal, days: 7 x [[startMinute, endMinute]] }
const HEAT_STATE_KEY = 'heatScheduleState'; // thermostat id -> { level, temp, at }: what the schedule last set
// what a schedule can drive: a thermostat's target temperature, or a boiler's hot water setpoint (Weishaupt and alike)
const HEAT_KINDS = {
  target_temperature: { kind: 'room', measure: 'measure_temperature', min: 5, max: 30, step: 0.5, comfort: 21, normal: 17 },
  // the boiler's own hot water program switches between its normal and reduced setpoint and cannot be set from Homey,
  // so both get the same value: whatever that program does, the schedule's temperature holds
  'target_temperature.dhw': { kind: 'dhw', measure: 'measure_temperature.dhw', also: ['target_temperature.dhw_reduced'], min: 10, max: 65, step: 1, comfort: 50, normal: 40 },
};

/**
 * Compact Widgets
 *
 * Panels (sets of gauges) are stored in the app settings by the settings page.
 * The app subscribes to every device capability used in a panel and pushes value
 * changes to all widgets with one realtime event ('values'), batched per 300 ms.
 */
class CompactWidgetsApp extends Homey.App {

  async onInit() {
    this.values = {}; // "deviceId|capabilityId" -> value
    this.instances = new Map(); // "deviceId|capabilityId" -> capability instance
    this.pending = {};
    this.flushTimer = null;
    this.syncing = Promise.resolve();
    this.controlKeys = new Set(); // capabilities used by "Lights and switches" widgets
    this.tvInputCache = {}; // deviceId -> { at, card, arg, deviceArg, items } (input choice from the TV's Flow card)
    this.gateKeys = new Set(); // end switch capabilities ("sensorId|alarm_contact") of configured gates
    this.gates = {}; // gate id -> { state, text, since, travel }
    this.lastEnd = {}; // gate id -> 'closed' | 'open': the last end position, to tell opening from closing
    this.gateSnapshots = {}; // gate id -> the end switches' readings at the last update
    this.gateTimers = {};
    this.gateCloseTimers = {}; // gate id -> timeout that closes it again
    this.variableValues = {}; // variable id -> value

    this.api = await HomeyAPI.createAppAPI({ homey: this.homey });
    this.setupDashboardMessage();
    // Homey's location as its settings hold it (Settings → Location), asked of its API: a Self-Hosted Server does not
    // always give it to apps directly. Asked again every few hours, in case it is set later.
    this.apiLocation = null;
    const readLocation = async () => {
      try {
        const option = await this.api.geolocation.getOptionLocation();
        const v = (option && option.value) || option || {};
        const lat = Number(v.latitude ?? v.lat), lon = Number(v.longitude ?? v.lng ?? v.lon);
        this.apiLocation = Number.isFinite(lat) && Number.isFinite(lon) && (lat || lon) ? { lat, lon } : null;
      } catch (err) {
        this.apiLocation = null;
      }
    };
    readLocation();
    this.homey.setInterval(readLocation, 6 * 3600 * 1000);

    this.startHeatSchedules();

    this.homey.settings.on('set', (key) => {
      if (key === GATES_KEY) this.setupGates().catch((err) => this.error('gates', err));
      if (key === ICONS_KEY) this.homey.api.realtime('icons', this.homey.settings.get(ICONS_KEY) || {});
      if (key === FIELDS_KEY) this.homey.api.realtime('fields', this.homey.settings.get(FIELDS_KEY) || {});
      if (key !== PANELS_KEY) return;
      // subscribe to new values first, then tell open widgets to reload their panel
      this.queueSync().then(() => this.homey.api.realtime('panels', { updated: Date.now() }));
    });

    this.homey.dashboards.getWidget('gauges')
      .registerSettingAutocompleteListener('panel', async (query) => {
        const q = String(query || '').toLowerCase();
        return this.getPanels()
          .filter((p) => p.name.toLowerCase().includes(q))
          .map((p) => ({
            id: p.id,
            name: p.name,
            description: `${(p.gauges || []).length} ${this.homey.__('gauges')}`,
          }));
      });

    const flowsWidget = this.homey.dashboards.getWidget('flows');
    for (const slot of FLOW_SLOTS) {
      flowsWidget.registerSettingAutocompleteListener(slot, async (query) => this.getFlowList(query));
    }

    this.queueSync();
    this.setupGates().catch((err) => this.error('gates', err));
    this.restoreGateTimers();
    this.log('Compact Widgets initialized');
  }

  // ---- Gates: state from end switches and/or a status variable -------------------------------------

  gateConfig() {
    const gates = this.homey.settings.get(GATES_KEY);
    return gates && typeof gates === 'object' && !Array.isArray(gates) ? gates : {};
  }

  /** (Re)reads the gate settings: subscribes to their end switches and starts watching their variables. */
  async setupGates() {
    const config = this.gateConfig();
    this.gateKeys = new Set();
    for (const gate of Object.values(config)) {
      if (gate.closedSensor) this.gateKeys.add(`${gate.closedSensor}|alarm_contact`);
      if (gate.openSensor) this.gateKeys.add(`${gate.openSensor}|alarm_contact`);
    }
    // the gate's own open/close capability too: a command starts the movement at once, even when an end switch is late
    for (const id of Object.keys(config)) {
      try {
        const device = await this.api.devices.getDevice({ id });
        for (const cap of GATE_COMMAND_CAPS) if (device.capabilitiesObj && device.capabilitiesObj[cap]) this.gateKeys.add(`${id}|${cap}`);
      } catch (err) {
        // gate device gone: only its switches then
      }
    }
    for (const id of Object.keys(this.gates)) if (!config[id]) delete this.gates[id];
    await this.queueSync();
    const variables = Object.values(config).map((gate) => gate.variable).filter(Boolean);
    if (this.variablePoll) this.homey.clearInterval(this.variablePoll);
    this.variablePoll = null;
    if (variables.length > 0) {
      await this.pollVariables(variables);
      this.variablePoll = this.homey.setInterval(() => this.pollVariables(variables).catch(() => {}), VARIABLE_POLL_MS);
    }
    for (const id of Object.keys(config)) this.updateGate(id, true);
    this.homey.api.realtime('gates', this.gatesPublic());
  }

  async pollVariables(ids) {
    const variables = await this.api.logic.getVariables().catch(() => null);
    if (!variables) return;
    const changed = ids.filter((id) => variables[id] && variables[id].value !== this.variableValues[id]);
    for (const id of ids) if (variables[id]) this.variableValues[id] = variables[id].value;
    if (changed.length === 0) return;
    for (const [gateId, gate] of Object.entries(this.gateConfig())) {
      if (changed.includes(gate.variable)) this.updateGate(gateId);
    }
  }

  /** A status text ("Gaat dicht", "Is open", …) as one of GATE_STATES. */
  static gateStateOfText(text) {
    const t = String(text || '').toLowerCase();
    if (/gaat\s*dicht|sluit|closing|wird\s*geschlossen|schlie(ss|ß)t/.test(t)) return 'closing';
    if (/gaat\s*open|opent|opening|öffnet/.test(t)) return 'opening';
    if (/half|tussen|gestopt|stopped|halfway|partial/.test(t)) return 'stopped';
    if (/dicht|gesloten|closed|zu|geschlossen/.test(t)) return 'closed';
    if (/open|offen/.test(t)) return 'open';
    return 'unknown';
  }

  // An end switch "reached": its contact closed (no alarm), unless set to inverted.
  sensorAt(sensorId, invert) {
    if (!sensorId) return null;
    const value = this.values[`${sensorId}|alarm_contact`];
    if (value == null) return null;
    return invert ? value === true : value === false;
  }

  updateGate(id, quiet) {
    const gate = this.gateConfig()[id];
    if (!gate) return;
    const travel = Number(gate.travel) > 0 ? Number(gate.travel) : DEFAULT_TRAVEL;
    let state = 'unknown';
    let text = null;
    const atClosed = this.sensorAt(gate.closedSensor, gate.invertClosed);
    const atOpen = this.sensorAt(gate.openSensor, gate.invertOpen);
    // Recomputed without a switch changing (settings saved, a repeated value): keep what was worked out before, which
    // may include a timer's conclusion ("stopped", or the end without a switch).
    const snapshot = `${atClosed}|${atOpen}|${gate.closedSensor}|${gate.openSensor}`;
    const sameSwitches = this.gateSnapshots[id] === snapshot;
    this.gateSnapshots[id] = snapshot;
    if (gate.variable && this.variableValues[gate.variable] != null && this.variableValues[gate.variable] !== '') {
      text = String(this.variableValues[gate.variable]);
      state = CompactWidgetsApp.gateStateOfText(text);
    } else if (atClosed === true && atOpen !== true) {
      state = 'closed';
    } else if (atOpen === true && atClosed !== true) {
      state = 'open';
    } else if (atClosed === false || atOpen === false) {
      // Between the end switches: moving away from the last end it was at.
      const previous = this.gates[id];
      if (sameSwitches && previous && previous.travel === travel) return;
      state = this.lastEnd[id] === 'open' ? 'closing' : this.lastEnd[id] === 'closed' ? 'opening' : 'stopped';
    }
    if (state === 'closed' || state === 'open') this.lastEnd[id] = state;
    const previous = this.gates[id];
    if (previous && previous.state === state && previous.text === text && previous.travel === travel) return;
    this.gates[id] = { state, text, since: previous && previous.state === state ? previous.since : Date.now(), travel };
    // Moving longer than it should take (with margin): with both end switches it stopped halfway; with one, it has
    // reached the end that has no switch.
    if (this.gateTimers[id]) this.homey.clearTimeout(this.gateTimers[id]);
    if ((state === 'opening' || state === 'closing') && !gate.variable) {
      const oneSwitch = !(gate.closedSensor && gate.openSensor);
      this.gateTimers[id] = this.homey.setTimeout(() => {
        if (!this.gates[id] || this.gates[id].state !== state) return;
        const end = state === 'opening' ? 'open' : 'closed';
        if (oneSwitch) this.lastEnd[id] = end;
        this.gates[id] = { ...this.gates[id], state: oneSwitch ? end : 'stopped', since: Date.now() };
        this.homey.api.realtime('gates', this.gatesPublic());
      }, travel * (oneSwitch ? 1000 : 1500));
    }
    if (!quiet) this.homey.api.realtime('gates', this.gatesPublic());
  }

  /**
   * The gate got an open or close command (from a widget, a flow, a remote or the timer): it starts moving now, without
   * waiting for an end switch to let go, which can be late or missed. The end switches still set the end position;
   * when none confirms it within the travel time, the gate is taken to have reached the end it was sent to.
   */
  gateCommanded(id, open) {
    const gate = this.gateConfig()[id];
    if (!gate || gate.variable) return;
    const travel = Number(gate.travel) > 0 ? Number(gate.travel) : DEFAULT_TRAVEL;
    const moving = open ? 'opening' : 'closing';
    const end = open ? 'open' : 'closed';
    const current = this.gates[id];
    if (current && (current.state === moving || current.state === end)) return;
    this.lastEnd[id] = open ? 'closed' : 'open';
    this.gates[id] = { state: moving, text: null, since: Date.now(), travel };
    if (this.gateTimers[id]) this.homey.clearTimeout(this.gateTimers[id]);
    this.gateTimers[id] = this.homey.setTimeout(() => {
      if (!this.gates[id] || this.gates[id].state !== moving) return;
      this.lastEnd[id] = end;
      this.gates[id] = { ...this.gates[id], state: end, since: Date.now() };
      this.homey.api.realtime('gates', this.gatesPublic());
    }, travel * 1000);
    this.homey.api.realtime('gates', this.gatesPublic());
  }

  /** Gate states for the widgets, with the Homey's clock so they can tell how long a gate has been moving. */
  gatesPublic() {
    return { now: Date.now(), gates: this.gates, timers: this.gateTimerList() };
  }

  // ---- Gates opened with a timer: open now, close again by themselves ---------------------------------

  gateTimerList() {
    const list = this.homey.settings.get(GATE_TIMERS_KEY);
    return list && typeof list === 'object' && !Array.isArray(list) ? list : {};
  }

  saveGateTimers(list) {
    this.homey.settings.set(GATE_TIMERS_KEY, list);
    this.homey.api.realtime('gates', this.gatesPublic());
  }

  /** Opens (open true) or closes a gate with whatever it has: a garage door, a cover, a switch or an impulse button. */
  async gateCommand(deviceId, open) {
    const device = await this.api.devices.getDevice({ id: deviceId });
    const caps = device.capabilitiesObj || {};
    const set = (capabilityId, value) => this.api.devices.setCapabilityValue({ deviceId, capabilityId, value });
    const sent = (p) => p.then((r) => { this.gateCommanded(deviceId, open); return r; });
    if (caps.garagedoor_closed && caps.garagedoor_closed.setable !== false) return sent(set('garagedoor_closed', !open));
    if (caps.windowcoverings_state) return sent(set('windowcoverings_state', open ? 'up' : 'down'));
    if (caps.windowcoverings_set) return sent(set('windowcoverings_set', open ? 1 : 0));
    if (caps.onoff) return sent(set('onoff', !!open));
    if (caps.button) {
      // an impulse relay toggles: not pressed to close when the gate is known to be closed already
      const known = this.gates[deviceId] && this.gates[deviceId].state;
      if (!open && known === 'closed') return null;
      if (open && known === 'open') return null;
      return set('button', true);
    }
    throw new Error('Not a gate');
  }

  armGateTimer(deviceId, closeAt) {
    if (this.gateCloseTimers[deviceId]) this.homey.clearTimeout(this.gateCloseTimers[deviceId]);
    this.gateCloseTimers[deviceId] = this.homey.setTimeout(async () => {
      delete this.gateCloseTimers[deviceId];
      const list = { ...this.gateTimerList() };
      if (list[deviceId] !== closeAt) return;
      delete list[deviceId];
      this.saveGateTimers(list);
      try {
        await this.gateCommand(deviceId, false);
      } catch (err) {
        this.error('gate timer close', err);
      }
    }, Math.max(0, closeAt - Date.now()));
  }

  /** After a restart: arm the timers again; one that ran out meanwhile closes its gate at once. */
  restoreGateTimers() {
    for (const [deviceId, closeAt] of Object.entries(this.gateTimerList())) {
      if (Number.isFinite(closeAt)) this.armGateTimer(deviceId, closeAt);
    }
  }

  /** From the widget: open the gate now and close it after the given minutes; minutes 0 stops a running timer. */
  async setGateTimer({ deviceId, minutes }) {
    if (!deviceId || typeof deviceId !== 'string') throw new Error('Not allowed');
    const list = { ...this.gateTimerList() };
    const min = Number(minutes);
    if (!min) {
      if (this.gateCloseTimers[deviceId]) this.homey.clearTimeout(this.gateCloseTimers[deviceId]);
      delete this.gateCloseTimers[deviceId];
      delete list[deviceId];
      this.saveGateTimers(list);
      return { closeAt: null };
    }
    if (!Number.isFinite(min) || min < 0 || min > GATE_TIMER_MAX) throw new Error('Not allowed');
    await this.gateCommand(deviceId, true);
    const closeAt = Date.now() + Math.round(min * 60000);
    list[deviceId] = closeAt;
    this.saveGateTimers(list);
    this.armGateTimer(deviceId, closeAt);
    return { closeAt };
  }

  /** Data for the settings page's Gates tab. */
  async getGateSetup() {
    const [devices, zones, variables] = await Promise.all([
      this.api.devices.getDevices(),
      this.api.zones.getZones().catch(() => ({})),
      this.api.logic.getVariables().catch(() => ({})),
    ]);
    const zoneName = (device) => (zones[device.zone] && zones[device.zone].name) || '';
    const list = Object.values(devices).map((device) => ({
      id: device.id, name: device.name, zone: zoneName(device), class: device.virtualClass || device.class,
      caps: Object.keys(device.capabilitiesObj || {}),
    }));
    const byName = (x, y) => (x.zone + x.name).localeCompare(y.zone + y.name);
    return {
      gates: this.gateConfig(),
      icons: this.homey.settings.get(ICONS_KEY) || {},
      devices: list.filter((d) => ['garagedoor_closed', 'button', 'onoff', 'windowcoverings_state', 'windowcoverings_set', 'alarm_contact'].some((c) => d.caps.includes(c))).sort(byName),
      contacts: list.filter((d) => d.caps.includes('alarm_contact')).sort(byName),
      variables: Object.values(variables).filter((v) => v.type === 'string').map((v) => ({ id: v.id, name: v.name, value: v.value }))
        .sort((x, y) => x.name.localeCompare(y.name)),
      states: this.gates,
    };
  }

  getPanels() {
    const panels = this.homey.settings.get(PANELS_KEY);
    return Array.isArray(panels) ? panels : [];
  }

  static key(gauge) {
    return `${gauge.deviceId}|${gauge.capability}`;
  }

  /** Run subscription syncs one after the other. */
  queueSync() {
    this.syncing = this.syncing
      .then(() => this.syncSubscriptions())
      .catch((err) => this.error('sync failed', err));
    return this.syncing;
  }

  /** Subscribe to the capabilities used in the panels, unsubscribe from the rest. */
  async syncSubscriptions() {
    const wanted = new Set([...this.controlKeys, ...this.gateKeys]);
    for (const panel of this.getPanels()) {
      for (const gauge of panel.gauges || []) {
        if (gauge.deviceId && gauge.capability) wanted.add(CompactWidgetsApp.key(gauge));
      }
    }

    // Gauges on a device value with a linked Logic variable: the variable follows the value
    this.linkedVars = {};
    for (const panel of this.getPanels()) {
      for (const gauge of panel.gauges || []) {
        if (gauge.linkVariable && gauge.deviceId && gauge.deviceId !== LOGIC_DEVICE && gauge.capability) {
          const k = CompactWidgetsApp.key(gauge);
          (this.linkedVars[k] = this.linkedVars[k] || new Set()).add(gauge.linkVariable);
        }
      }
    }

    // Logic variables: not a device, read every few seconds
    const varKeys = [...wanted].filter((k) => k.startsWith(`${LOGIC_DEVICE}|`));
    for (const k of varKeys) wanted.delete(k);
    for (const k of Object.keys(this.values)) {
      if (k.startsWith(`${LOGIC_DEVICE}|`) && !varKeys.includes(k)) delete this.values[k];
    }
    this.gaugeVarKeys = varKeys;
    if (this.gaugeVarPoll) this.homey.clearInterval(this.gaugeVarPoll);
    this.gaugeVarPoll = null;
    if (varKeys.length > 0) {
      await this.pollGaugeVariables(true);
      this.gaugeVarPoll = this.homey.setInterval(() => this.pollGaugeVariables().catch(() => {}), VARIABLE_POLL_MS);
    }

    for (const [key, instance] of this.instances) {
      if (wanted.has(key)) continue;
      try {
        instance.destroy();
      } catch (err) {
        // already gone
      }
      this.instances.delete(key);
      delete this.values[key];
    }

    for (const key of wanted) {
      if (this.instances.has(key)) continue;
      const [deviceId, capabilityId] = key.split('|');
      try {
        const device = await this.api.devices.getDevice({ id: deviceId });
        const capability = device.capabilitiesObj && device.capabilitiesObj[capabilityId];
        this.values[key] = capability ? capability.value : null;
        this.trackRun(key, this.values[key]);
        const instance = device.makeCapabilityInstance(capabilityId, (value) => this.onValue(key, value));
        this.instances.set(key, instance);
      } catch (err) {
        this.error(`Could not subscribe to ${key}: ${err.message}`);
        this.values[key] = null;
      }
    }
    for (const key of Object.keys(this.linkedVars)) await this.writeLinked(key, this.values[key]);
  }

  /** Copy a device value to the Logic variables linked to it (number variables only, only when different). */
  async writeLinked(key, value) {
    const ids = this.linkedVars && this.linkedVars[key];
    if (!ids || typeof value !== 'number' || !Number.isFinite(value)) return;
    for (const id of ids) {
      try {
        const variable = await this.api.logic.getVariable({ id });
        if (!variable || variable.type !== 'number' || variable.value === value) continue;
        await this.api.logic.updateVariable({ id, variable: { value } });
      } catch (err) {
        this.error(`Could not set variable ${id}: ${err.message}`);
      }
    }
  }

  /** Values of the Logic variables shown on gauges; a change goes to the widgets like a device value. */
  async pollGaugeVariables(first) {
    const variables = await this.api.logic.getVariables().catch(() => null);
    if (!variables) return;
    for (const key of this.gaugeVarKeys || []) {
      const variable = variables[key.split('|')[1]];
      const value = variable && variable.type === 'number' ? variable.value : null;
      if (first) this.values[key] = value;
      else if (value !== this.values[key]) this.onValue(key, value);
    }
  }

  onValue(key, value) {
    this.values[key] = value;
    if (this.linkedVars && this.linkedVars[key]) this.writeLinked(key, value).catch(() => {});
    this.trackRun(key, value);
    if (this.gateKeys.has(key) && this.gateConfig()[key.split('|')[0]]) {
      const [gateId, cap] = key.split('|');
      let open = null;
      if (cap === 'garagedoor_closed') open = value === false ? true : value === true ? false : null;
      else if (cap === 'windowcoverings_state') open = value === 'up' ? true : value === 'down' ? false : null;
      else if (cap === 'windowcoverings_set') open = typeof value === 'number' ? value > 0.5 : null;
      else if (cap === 'onoff') open = typeof value === 'boolean' ? value : null;
      if (open !== null) this.gateCommanded(gateId, open);
    } else if (this.gateKeys.has(key)) {
      const sensorId = key.split('|')[0];
      for (const [gateId, gate] of Object.entries(this.gateConfig())) {
        if (gate.closedSensor === sensorId || gate.openSensor === sensorId) this.updateGate(gateId);
      }
    }
    this.pending[key] = value;
    if (this.flushTimer) return;
    this.flushTimer = this.homey.setTimeout(() => {
      this.flushTimer = null;
      const batch = this.pending;
      this.pending = {};
      this.homey.api.realtime('values', batch);
    }, FLUSH_MS);
  }

  /** Panel definition plus current values, for the widget. */
  async getPanelData(id) {
    const panel = this.getPanels().find((p) => p.id === id);
    if (!panel) return null;
    await this.syncing;
    const values = {};
    for (const gauge of panel.gauges || []) {
      const key = CompactWidgetsApp.key(gauge);
      values[key] = key in this.values ? this.values[key] : null;
    }
    // choice lists: the device's current choices, in Homey's language
    const gauges = await Promise.all((panel.gauges || []).map(async (gauge) => {
      if (gauge.style !== 'select' || !gauge.deviceId || gauge.deviceId === LOGIC_DEVICE) return gauge;
      try {
        const device = await this.api.devices.getDevice({ id: gauge.deviceId });
        const cap = device.capabilitiesObj && device.capabilitiesObj[gauge.capability];
        return cap && Array.isArray(cap.values) ? { ...gauge, choices: this.choices(cap) } : gauge;
      } catch (err) {
        return gauge;
      }
    }));
    return { ...panel, gauges, values, language: this.homey.i18n.getLanguage() };
  }

  /** An enum capability's values as [{ id, title }], titles in Homey's language. */
  choices(cap) {
    const lang = this.homey.i18n.getLanguage();
    return (cap.values || []).map((v) => {
      const title = v.title && typeof v.title === 'object' ? (v.title[lang] || v.title.en || Object.values(v.title)[0]) : v.title;
      return { id: String(v.id), title: String(title || v.id) };
    });
  }

  /**
   * Set a gauge's value (an adjustable gauge on the Gauges widget): only a gauge of that panel marked adjustable, only
   * a value the device marks settable, kept within the gauge's and the device's range, rounded to the step.
   */
  async setGaugeValue({ panelId, index, value }) {
    const panel = this.getPanels().find((p) => p.id === panelId);
    const gauge = panel && (panel.gauges || [])[Number(index)];
    if (!gauge || !gauge.adjustable) throw new Error('Not allowed');
    if (gauge.style === 'switch' || gauge.style === 'select') return this.setGaugeChoice(gauge, value);
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Not allowed');
    if (gauge.deviceId === LOGIC_DEVICE) return this.setGaugeVariable(gauge, value);
    const device = await this.api.devices.getDevice({ id: gauge.deviceId });
    const cap = device.capabilitiesObj && device.capabilitiesObj[gauge.capability];
    if (!cap || cap.setable !== true || cap.type !== 'number') throw new Error('Not allowed');
    let v = value;
    const lo = Math.max(Number.isFinite(Number(gauge.min)) ? Number(gauge.min) : -Infinity, cap.min ?? -Infinity);
    const hi = Math.min(Number.isFinite(Number(gauge.max)) ? Number(gauge.max) : Infinity, cap.max ?? Infinity);
    v = Math.min(hi, Math.max(lo, v));
    const step = Number(gauge.step) > 0 ? Number(gauge.step) : (cap.step > 0 ? cap.step : null);
    if (step) v = Math.round(v / step) * step;
    v = Number(v.toFixed(6));
    await this.api.devices.setCapabilityValue({ deviceId: gauge.deviceId, capabilityId: gauge.capability, value: v });
    await this.writeLinked(CompactWidgetsApp.key(gauge), v);
    return { value: v };
  }

  /** A switch (on/off value) or choice list (one of the enum's values) on a panel; only a value the device marks settable. */
  async setGaugeChoice(gauge, value) {
    if (gauge.deviceId === LOGIC_DEVICE) throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: gauge.deviceId });
    const cap = device.capabilitiesObj && device.capabilitiesObj[gauge.capability];
    if (!cap || cap.setable !== true) throw new Error('Not allowed');
    if (gauge.style === 'switch' && !(cap.type === 'boolean' && typeof value === 'boolean')) throw new Error('Not allowed');
    if (gauge.style === 'select' && !(cap.type === 'enum' && typeof value === 'string' && (cap.values || []).some((v) => String(v.id) === value))) {
      throw new Error('Not allowed');
    }
    await this.api.devices.setCapabilityValue({ deviceId: gauge.deviceId, capabilityId: gauge.capability, value });
    return { value };
  }

  /** An adjustable gauge on a Logic variable: only a number variable, within the gauge's min and max, on its step. */
  async setGaugeVariable(gauge, value) {
    const variable = await this.api.logic.getVariable({ id: gauge.capability });
    if (!variable || variable.type !== 'number') throw new Error('Not allowed');
    const min = Number(gauge.min);
    const max = Number(gauge.max);
    let v = value;
    if (Number.isFinite(min) && Number.isFinite(max)) v = Math.min(Math.max(min, max), Math.max(Math.min(min, max), v));
    if (Number(gauge.step) > 0) v = Math.round(v / Number(gauge.step)) * Number(gauge.step);
    v = Number(v.toFixed(6));
    await this.api.logic.updateVariable({ id: variable.id, variable: { value: v } });
    this.onValue(CompactWidgetsApp.key(gauge), v);
    return { value: v };
  }

  /** State of the devices of a "Lights and switches" widget; subscribes to their values. */
  async getControlState(ids) {
    const devices = [];
    let added = false;
    for (const id of ids) {
      try {
        const device = await this.api.devices.getDevice({ id });
        const caps = {};
        const options = {};
        for (const capId of CONTROL_CAPABILITIES) {
          const capability = device.capabilitiesObj && device.capabilitiesObj[capId];
          if (!capability) continue;
          const key = `${id}|${capId}`;
          if (!this.controlKeys.has(key)) {
            this.controlKeys.add(key);
            added = true;
          }
          caps[capId] = key in this.values ? this.values[key] : capability.value;
          if (capId === 'dim') options.dim = { min: capability.min ?? 0, max: capability.max ?? 1 };
          if (capId === 'target_temperature') {
            options.target_temperature = {
              min: capability.min ?? 5, max: capability.max ?? 30, step: capability.step || 0.5, units: capability.units || '°C',
            };
          }
          if (capId === 'thermostat_mode' && Array.isArray(capability.values)) {
            options.thermostat_mode = capability.values.map((v) => ({ id: v.id, title: v.title || v.id }));
          }
        }
        for (const capId of ACTION_CAPABILITIES) {
          if (device.capabilitiesObj && device.capabilitiesObj[capId]) caps[capId] = null;
        }
        devices.push({
          id, name: device.name, class: device.class, virtualClass: device.virtualClass || null, caps, options,
          available: device.available !== false,
        });
      } catch (err) {
        devices.push({ id, name: '?', missing: true, caps: {} });
      }
    }
    if (added) await this.queueSync();
    return {
      devices, language: this.homey.i18n.getLanguage(), icons: this.homey.settings.get(ICONS_KEY) || {}, gates: this.gatesPublic(),
      location: this.homeyLocation(),
    };
  }

  /** Where Homey is, for the widgets that work out the sun's height (solar sky, the garage by day or night). */
  homeyLocation() {
    try {
      const lat = this.homey.geolocation.getLatitude(), lon = this.homey.geolocation.getLongitude();
      if (typeof lat === 'number' && typeof lon === 'number' && (lat || lon)) return { lat, lon };
    } catch (err) { /* no location */ }
    if (this.apiLocation) return this.apiLocation;
    // No location (a Homey Self-Hosted Server has none of its own): the capital of its time zone, close enough for
    // the sun (a few minutes off at most within a country)
    try {
      const zone = this.homey.clock.getTimezone();
      if (TZ_PLACES[zone]) return { lat: TZ_PLACES[zone][0], lon: TZ_PLACES[zone][1], approx: true };
    } catch (err) { /* no time zone */ }
    return null;
  }

  /** Everything readable of inverters and batteries for the "Inverter and battery" widget; subscribes to it. */
  async getEnergyState(ids) {
    const devices = [];
    let added = false;
    for (const id of ids) {
      try {
        const device = await this.api.devices.getDevice({ id });
        const caps = [];
        for (const [capId, cap] of Object.entries(device.capabilitiesObj || {})) {
          const adjustable = capId === 'target_temperature' || capId.startsWith('target_temperature.') || capId === 'evcharger_charging';
          // Setable enums (e.g. a heating mode) are shown as a value, never set from these widgets
          if (!cap || cap.getable === false || (cap.setable && !adjustable && cap.type !== 'enum') || SKIP_ENERGY.includes(capId)) continue;
          if (!['number', 'string', 'enum', 'boolean'].includes(cap.type)) continue;
          if (caps.length >= ENERGY_MAX_CAPS) break;
          const key = `${id}|${capId}`;
          if (!this.controlKeys.has(key)) {
            this.controlKeys.add(key);
            added = true;
          }
          caps.push({
            id: capId,
            title: cap.title || capId,
            type: cap.type,
            units: typeof cap.units === 'object' && cap.units ? (cap.units.en || Object.values(cap.units)[0] || '') : (cap.units || ''),
            decimals: typeof cap.decimals === 'number' ? cap.decimals : null,
            values: Array.isArray(cap.values) ? cap.values.map((v) => ({ id: v.id, title: v.title || v.id })) : undefined,
            value: key in this.values ? this.values[key] : cap.value,
            setable: adjustable || undefined,
            min: adjustable && cap.type === 'number' ? cap.min ?? 5 : undefined,
            max: adjustable && cap.type === 'number' ? cap.max ?? 30 : undefined,
            step: adjustable && cap.type === 'number' ? cap.step || 0.5 : undefined,
            // the scale of a power reading (an inverter's nominal power), for the solar widget's ring
            range: !adjustable && capId === 'measure_power' && typeof cap.max === 'number' && cap.max > 0 ? cap.max : undefined,
          });
        }
        devices.push({
          id, name: device.name, class: device.class, virtualClass: device.virtualClass || null,
          energy: device.energyObj || device.energy || null, caps, available: device.available !== false,
        });
      } catch (err) {
        devices.push({ id, name: '?', missing: true, caps: [] });
      }
    }
    if (added) await this.queueSync();
    const location = this.homeyLocation();
    return {
      devices,
      language: this.homey.i18n.getLanguage(),
      fields: this.homey.settings.get(FIELDS_KEY) || {},
      location,
    };
  }

  /** Values chosen for a device in the energy widget (stored app-wide; empty list = automatic). */
  async setEnergyFields({ deviceId, fields }) {
    if (!deviceId || !Array.isArray(fields)) throw new Error('Not allowed');
    const all = { ...(this.homey.settings.get(FIELDS_KEY) || {}) };
    const clean = fields.filter((f) => typeof f === 'string' && f.length < 100).slice(0, 24);
    if (clean.length) all[deviceId] = clean;
    else delete all[deviceId];
    this.homey.settings.set(FIELDS_KEY, all);
    return all;
  }

  /** Today's values of one capability from Homey Insights (for the day curve); null when not available. */
  async getHistory(deviceId, capabilityId) {
    const cacheKey = `${deviceId}|${capabilityId}`;
    this.historyCache = this.historyCache || {};
    const cached = this.historyCache[cacheKey];
    if (cached && Date.now() - cached.time < HISTORY_TTL) return cached.data;
    let data = null;
    try {
      if (!this.logsCache || Date.now() - this.logsCache.time > LOGS_TTL) {
        this.logsCache = { time: Date.now(), logs: Object.values(await this.api.insights.getLogs()) };
      }
      const fullId = `homey:device:${deviceId}:${capabilityId}`;
      const log = this.logsCache.logs.find((l) => l.id === fullId
        || (l.ownerUri === `homey:device:${deviceId}` && l.ownerId === capabilityId));
      if (log) {
        const entries = await this.api.insights.getLogEntries({ id: log.id, resolution: 'today' })
          .catch(() => this.api.insights.getLogEntries({ uri: log.ownerUri || log.uri, id: log.ownerId || capabilityId, resolution: 'today' }));
        const values = (entries && entries.values) || [];
        data = values
          .filter((e) => e && e.v !== null && e.v !== undefined)
          .map((e) => [new Date(e.t).getTime(), Math.round(Number(e.v) * 10000) / 10000]);
      }
    } catch (err) {
      this.error(`History ${cacheKey}: ${err.message}`);
    }
    this.historyCache[cacheKey] = { time: Date.now(), data };
    return data;
  }

  /**
   * Flow card "Show a message on the web dashboard": the web dashboard in Docker (Homey_external_dash) listens to this
   * app's realtime events and shows the message as a pop-up on the chosen screen. The screens and dashboards to choose
   * from are the ones that web dashboard reported (setWebDashboard).
   */
  setupDashboardMessage() {
    const card = this.homey.flow.getActionCard('dashboard_message');
    const known = () => this.homey.settings.get('webDashboard') || { screens: [], dashboards: [] };
    const pick = (list, query, all) => {
      const q = String(query || '').toLowerCase();
      return [...(all ? [all] : []), ...list].filter((item) => !q || item.name.toLowerCase().includes(q));
    };
    card.registerArgumentAutocompleteListener('screen', async (query) => pick(
      known().screens.map((s) => ({ name: s.name, id: s.id })), query, { name: this.homey.__('message_all_screens') || 'All screens', id: 'all' },
    ));
    // the dashboards straight from Homey (what the web dashboard reported, should that fail), and what is typed
    card.registerArgumentAutocompleteListener('dashboard', async (query) => {
      let list = [];
      try {
        list = Object.values(await this.api.dashboards.getDashboards() || {}).map((d) => ({ name: d.name, id: d.id }));
      } catch (err) {
        this.error('Dashboards:', err.message);
      }
      if (!list.length) list = known().dashboards.map((d) => ({ name: d.name, id: d.id }));
      list.sort((a, b) => String(a.name).localeCompare(String(b.name)));
      const found = pick(list, query, { name: this.homey.__('message_no_dashboard') || 'No dashboard', id: '' });
      const typed = String(query || '').trim();
      if (typed && !found.some((d) => d.name.toLowerCase() === typed.toLowerCase())) found.push({ name: typed, id: typed });
      return found;
    });
    card.registerRunListener(async (args) => {
      const text = String(args.text || '').trim();
      if (!text) throw new Error(this.homey.__('message_empty') || 'No message');
      const seconds = Number(args.seconds);
      const message = {
        text: text.slice(0, 500),
        screen: (args.screen && args.screen.id) || 'all',
        kind: ['info', 'warning', 'alarm'].includes(args.kind) ? args.kind : 'info',
        seconds: Number.isFinite(seconds) ? Math.max(0, Math.min(3600, Math.round(seconds))) : 10,
        sound: args.sound !== 'off',
        dashboard: (args.dashboard && args.dashboard.id) || '',
      };
      this.homey.api.realtime('dashboard-message', message);
      return true;
    });
  }

  setWebDashboard(body) {
    const clean = (list) => (Array.isArray(list) ? list : [])
      .filter((item) => item && typeof item.id === 'string' && typeof item.name === 'string')
      .slice(0, 200).map((item) => ({ id: item.id.slice(0, 80), name: item.name.slice(0, 80) }));
    const value = { screens: clean(body && body.screens), dashboards: clean(body && body.dashboards), at: Date.now() };
    this.homey.settings.set('webDashboard', value);
    return { ok: true, screens: value.screens.length, dashboards: value.dashboards.length };
  }

  /**
   * Use per day of a meter (a total that only rises, such as meter_water), for the days before today: from Insights'
   * hourly values of the last two weeks, the last value of each day (local time) minus that of the day before.
   * Returns [{ date: 'YYYY-MM-DD', v }] oldest first, v null where Insights has nothing for that day.
   */
  async getDailyUse(deviceId, capabilityId, days) {
    const n = Math.max(1, Math.min(13, Number(days) || 7));
    const cacheKey = `${deviceId}|${capabilityId}|daily`;
    this.dailyCache = this.dailyCache || {};
    const cached = this.dailyCache[cacheKey];
    if (cached && Date.now() - cached.time < LOGS_TTL && cached.n === n) return cached.data;
    let data = null;
    try {
      if (!this.logsCache || Date.now() - this.logsCache.time > LOGS_TTL) {
        this.logsCache = { time: Date.now(), logs: Object.values(await this.api.insights.getLogs()) };
      }
      const fullId = `homey:device:${deviceId}:${capabilityId}`;
      const log = this.logsCache.logs.find((l) => l.id === fullId
        || (l.ownerUri === `homey:device:${deviceId}` && l.ownerId === capabilityId));
      if (log) {
        const entries = await this.api.insights.getLogEntries({ id: log.id, resolution: 'last14Days' })
          .catch(() => this.api.insights.getLogEntries({ uri: log.ownerUri || log.uri, id: log.ownerId || capabilityId, resolution: 'last14Days' }));
        const tz = this.homey.clock.getTimezone();
        const dayOf = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
        // the last value of each day: hourly for two weeks, before that from the six-hourly values of a month
        const coarse = await this.api.insights.getLogEntries({ id: log.id, resolution: 'last31Days' })
          .catch(() => this.api.insights.getLogEntries({ uri: log.ownerUri || log.uri, id: log.ownerId || capabilityId, resolution: 'last31Days' }))
          .catch(() => null);
        const last = {};
        for (const list of [(coarse && coarse.values) || [], (entries && entries.values) || []]) {
          const seen = {};
          for (const e of list) {
            if (e && e.v !== null && e.v !== undefined) seen[dayOf(e.t)] = Number(e.v);
          }
          Object.assign(last, seen);
        }
        const today = dayOf(Date.now());
        const out = [];
        for (let i = n; i >= 1; i--) {
          const d = dayOf(Date.now() - i * 86400000 + 3600000 * 2); // safe across a clock change
          const prev = dayOf(Date.now() - (i + 1) * 86400000 + 3600000 * 2);
          const v = last[d] != null && last[prev] != null ? Math.max(0, last[d] - last[prev]) : null;
          out.push({ date: d, v: v == null ? null : Math.round(v * 100000) / 100000 });
        }
        // the average per weekday (Monday first) over the whole days of the last four weeks
        const sums = Array.from({ length: 7 }, () => ({ total: 0, n: 0 }));
        for (let i = 28; i >= 1; i--) {
          const d = dayOf(Date.now() - i * 86400000 + 3600000 * 2);
          const prev = dayOf(Date.now() - (i + 1) * 86400000 + 3600000 * 2);
          if (last[d] == null || last[prev] == null) continue;
          const weekday = (new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7;
          sums[weekday].total += Math.max(0, last[d] - last[prev]);
          sums[weekday].n += 1;
        }
        const weekdays = sums.map((x) => ({ v: x.n ? Math.round((x.total / x.n) * 100000) / 100000 : null, n: x.n }));
        // and where yesterday ended, so the page can work out today from the meter itself
        const y = dayOf(Date.now() - 86400000 + 3600000 * 2);
        data = { days: out, today, endOfYesterday: last[y] ?? null, weekdays };
      }
    } catch (err) {
      this.error(`Daily ${cacheKey}: ${err.message}`);
    }
    this.dailyCache[cacheKey] = { time: Date.now(), data, n };
    return data;
  }

  /**
   * Settings from another Homey (Flow Mover app): gauge panels, icons and chosen values,
   * with the device ids already converted. Only these keys are accepted.
   */
  async importSettings(body) {
    const allowed = { panels: Array.isArray, icons: (v) => v && typeof v === 'object' && !Array.isArray(v), energyFields: (v) => v && typeof v === 'object' && !Array.isArray(v), gates: (v) => v && typeof v === 'object' && !Array.isArray(v) };
    const done = [];
    for (const [key, check] of Object.entries(allowed)) {
      if (body && body[key] !== undefined) {
        if (!check(body[key])) throw new Error(`Invalid ${key}`);
        this.homey.settings.set(key, body[key]);
        done.push(key);
      }
    }
    return { imported: done };
  }

  /** Icon chosen for a device in a widget (stored app-wide, so every dashboard shows the same icon). */
  async setIcon({ deviceId, icon }) {
    if (!deviceId || !ICON_CHOICES.includes(icon)) throw new Error('Not allowed');
    const icons = { ...(this.homey.settings.get(ICONS_KEY) || {}) };
    if (icon === 'auto') delete icons[deviceId];
    else icons[deviceId] = icon;
    this.homey.settings.set(ICONS_KEY, icons);
    return icons;
  }

  /** Set one capability of a device (only the capabilities the widget offers). */
  /** State for the Appliances widget: the appliance capabilities of each device, with the names of enum values. */
  /**
   * An appliance's run, for a progress where the appliance gives none (a dryer drying by sensor says 0 %): the longest
   * remaining time seen since it started. Kept in the settings, so a restart of the app does not lose it.
   */
  trackRun(key, value) {
    const [deviceId, capId] = key.split('|');
    if (capId !== 'homeconnect_remaining_time' && capId !== 'localthings_remaining_minutes') return;
    const runs = this.homey.settings.get(RUNS_KEY) || {};
    const run = runs[deviceId];
    const minutes = Number(value);
    let next = run;
    if (!(minutes > 0)) next = run && !run.ended ? { ...run, ended: true } : run;
    else if (!run || run.ended) next = { longest: minutes, since: Date.now() };
    else if (minutes > run.longest) next = { ...run, longest: minutes };
    if (next !== run) {
      runs[deviceId] = next;
      this.homey.settings.set(RUNS_KEY, runs);
    }
  }

  async getApplianceState(ids) {
    const devices = [];
    let added = false;
    for (const id of ids) {
      try {
        const device = await this.api.devices.getDevice({ id });
        const caps = {};
        const titles = {};
        const choices = {};
        // the known list, plus every other Home Connect / SmartThings Local value (names differ between models)
        const capIds = new Set(APPLIANCE_CAPABILITIES);
        for (const capId of Object.keys(device.capabilitiesObj || {})) {
          if (/^(homeconnect|localthings)_/.test(capId) || capId === 'meter_power') capIds.add(capId);
        }
        for (const capId of capIds) {
          const capability = device.capabilitiesObj && device.capabilitiesObj[capId];
          if (!capability) continue;
          const key = `${id}|${capId}`;
          if (!this.controlKeys.has(key)) {
            this.controlKeys.add(key);
            added = true;
          }
          caps[capId] = key in this.values ? this.values[key] : capability.value;
          if (Array.isArray(capability.values)) {
            titles[capId] = {};
            for (const v of capability.values) titles[capId][v.id] = v.title || v.id;
            if (APPLIANCE_CHOICES.includes(capId) && capability.setable !== false) {
              choices[capId] = capability.values.map(v => ({ id: v.id, title: v.title || v.id }));
            }
          }
        }
        for (const capId of ['homeconnect_remaining_time', 'localthings_remaining_minutes']) {
          if (capId in caps) this.trackRun(`${id}|${capId}`, caps[capId]);
        }
        const run = (this.homey.settings.get(RUNS_KEY) || {})[id];
        devices.push({
          id, name: device.name, class: device.class, virtualClass: device.virtualClass || null, caps, titles, choices,
          available: device.available !== false,
          run: run && !run.ended ? { longest: run.longest } : null,
        });
      } catch (err) {
        devices.push({ id, name: '?', missing: true, caps: {}, titles: {} });
      }
    }
    if (added) await this.queueSync();
    return { devices, language: this.homey.i18n.getLanguage(), now: Date.now() };
  }

  /**
   * TVs (and other media devices) for the TV widget: every capability with its value, whether it can be set, its range
   * and its options, so the widget can offer what the device offers (power, volume, mute, channel, media, input).
   */
  async getTvState(ids, retry = false, kinds = ['input', 'app'], art = false) {
    const devices = [];
    let added = false;
    for (const id of ids) {
      try {
        const device = await this.api.devices.getDevice({ id });
        const caps = {};
        for (const [capId, capability] of Object.entries(device.capabilitiesObj || {})) {
          const key = `${id}|${capId}`;
          if (capability.getable !== false && !this.controlKeys.has(key)) {
            this.controlKeys.add(key);
            added = true;
          }
          caps[capId] = {
            value: key in this.values ? this.values[key] : capability.value,
            type: capability.type,
            title: capability.title || capId,
            units: capability.units || '',
            setable: capability.setable === true,
            getable: capability.getable !== false,
            min: typeof capability.min === 'number' ? capability.min : undefined,
            max: typeof capability.max === 'number' ? capability.max : undefined,
            step: typeof capability.step === 'number' ? capability.step : undefined,
            values: Array.isArray(capability.values) ? capability.values.map((v) => ({ id: v.id, title: v.title || v.id })) : undefined,
          };
        }
        // retry: the widget asks again for a TV that is on but had no list yet (it was off): past an empty answer
        const lists = {};
        for (const kind of kinds) {
          const entry = await this.tvInputs(device, retry ? 'empty' : false, kind).catch(() => null);
          lists[kind] = entry ? entry.items.map((item) => ({ key: item.key, name: item.name })) : [];
        }
        devices.push({
          id, name: device.name, class: device.class, virtualClass: device.virtualClass || null, caps,
          available: device.available !== false,
          inputs: lists.input || [], apps: lists.app || [], favorites: lists.favorite || [], playlists: lists.playlist || [],
          art: art ? this.albumArtKey(device) : undefined,
        });
      } catch (err) {
        devices.push({ id, name: '?', missing: true, caps: {} });
      }
    }
    if (added) await this.queueSync();
    return { devices, language: this.homey.i18n.getLanguage() };
  }

  /**
   * The inputs of a TV that offers them only in a Flow card ("Set TV input", as the LG apps do): the card for this
   * device whose one choice is an input, and the list that card's choice offers. An LG TV that is off does not answer
   * for that list, so the last list it gave is kept (also over restarts) and asked again a little later.
   */
  async tvInputs(device, fresh = false, kind = 'input') {
    const key = kind === 'input' ? device.id : `${device.id}|${kind}`;
    const cached = this.tvInputCache[key];
    const live = cached && cached.items.length && !cached.stale;
    let wait = live ? 10 * 60 * 1000 : 30 * 1000;
    if (fresh === 'empty') { wait = live ? wait : 5 * 1000; fresh = false; }
    if (!fresh && cached && Date.now() - cached.at < wait) return cached.items.length ? cached : null;
    const saved = (this.homey.settings.get(TV_INPUTS_KEY) || {})[key];
    let entry;
    try {
      entry = await this.readTvInputs(device, kind);
    } catch (err) {
      this.log('TV inputs', device.name, err && err.message);
      entry = null;
    }
    if (entry && entry.items.length) {
      const all = this.homey.settings.get(TV_INPUTS_KEY) || {};
      all[key] = { card: entry.card, arg: entry.arg, deviceArg: entry.deviceArg, items: entry.items };
      this.homey.settings.set(TV_INPUTS_KEY, all);
    } else if (saved && saved.items && saved.items.length) {
      entry = { ...saved, stale: true };
    } else {
      entry = { items: [] };
    }
    entry.at = Date.now();
    this.tvInputCache[key] = entry;
    return entry.items.length ? entry : null;
  }

  async readTvInputs(device, kind) {
    const cards = Object.values(await this.api.flow.getFlowCardActions() || {});
    const driverId = String(device.driverId || device.driverUri || '');
    const card = cards.find((c) => {
      const id = String(c.id || '');
      const own = c.ownerUri === `homey:device:${device.id}` || id.startsWith(`homey:device:${device.id}:`);
      const deviceArg = (c.args || []).find((a) => a.type === 'device');
      // an app's card with a device choice: for this device when it is from the device's app and its driver
      const drivers = deviceArg && (String(deviceArg.filter || '').match(/driver_id=([^&]+)/) || [])[1];
      const forDriver = !!drivers && !!c.ownerUri && driverId.startsWith(`${c.ownerUri}:`)
        && drivers.split('|').some((d) => driverId === `${c.ownerUri}:${d}`);
      if (!own && !forDriver) return false;
      const choices = (c.args || []).filter((a) => a.type !== 'device');
      if (choices.length !== 1 || !['autocomplete', 'dropdown'].includes(choices[0].type)) return false;
      const last = id.split(':').pop();
      const text = `${c.title || ''} ${choices[0].name}`;
      const input = /input|source/i.test(last) || /input|ingang|source|bron/i.test(text);
      const favorite = /favou?rite/i.test(last) || /favou?rite|favoriet/i.test(text);
      if (kind === 'app') return !input && (/app|launch/i.test(last) || /app|applicati/i.test(text));
      if (kind === 'favorite') return favorite;
      if (kind === 'playlist') return !favorite && (/playlist/i.test(last) || /playlist|afspeellijst/i.test(text));
      return input;
    });
    if (!card) return null;
    const choice = card.args.find((a) => a.type !== 'device');
    const deviceArg = card.args.find((a) => a.type === 'device');
    const entry = { card: card.id, arg: choice.name, deviceArg: deviceArg ? deviceArg.name : null, items: [] };
    let list;
    if (choice.type === 'dropdown') {
      // a fixed list: the card wants the option's id
      list = (choice.values || []).map((v) => ({ id: v.id, name: typeof v.label === 'object' ? (v.label[this.homey.i18n.getLanguage()] || v.label.en) : (v.label || v.title || v.id), value: v.id }));
    } else {
      const args = entry.deviceArg ? { [entry.deviceArg]: { id: device.id, name: device.name } } : {};
      list = (await this.api.flow.getFlowCardAutocomplete({ id: card.id, type: 'flowcardaction', name: entry.arg, query: '', args })) || [];
    }
    entry.items = (Array.isArray(list) ? list : []).slice(0, kind === 'app' ? 80 : 24).map((item, i) => ({
      key: String(item.id != null ? item.id : item.name != null ? item.name : i).slice(0, 100),
      name: String(item.name != null ? item.name : item.id).slice(0, 60),
      // as the card gave it (its own run needs it), without long values such as pictures
      item: 'value' in item ? item.value : Object.fromEntries(Object.entries(item).filter(([, v]) => !(typeof v === 'string' && v.length > 300))),
    }));
    return entry;
  }

  /** Robot vacuums: their values as for the TV widget, and what is left of the brushes and filter (from the settings). */
  async getVacuumState(ids) {
    const state = await this.getTvState(ids, false, []);
    for (const d of state.devices) {
      if (d.missing) continue;
      d.wear = [];
      try {
        const found = {};
        const walk = (x) => {
          if (Array.isArray(x)) return x.forEach(walk);
          if (!x || typeof x !== 'object') return null;
          if (typeof x.id === 'string' && x.id in WEAR_SETTINGS && 'value' in x) found[x.id] = x.value;
          if (x.children) walk(x.children);
          return null;
        };
        const settings = await this.api.devices.getDeviceSettingsObj({ id: d.id });
        walk(Array.isArray(settings) ? settings : Object.values(settings || {}));
        // only these three values leave the app: never the device's other settings (its token, address …)
        for (const [id, name] of Object.entries(WEAR_SETTINGS)) {
          const used = parseFloat(String(found[id] ?? ''));
          if (Number.isFinite(used)) d.wear.push({ id: name, left: Math.max(0, Math.min(100, 100 - used)) });
        }
      } catch (err) {
        // no settings to read: no wear
      }
    }
    return state;
  }

  /** Speakers for the Music widget: as the TV widget, with Sonos favourites and playlists, and the album cover. */
  async getMusicState(ids, retry = false) {
    return this.getTvState(ids, retry, ['favorite', 'playlist'], true);
  }

  // The album cover a speaker app gives its device (Homey keeps it as one of the device's images)
  albumArtImage(device) {
    const images = Array.isArray(device.images) ? device.images : Object.values(device.images || {});
    const pick = images.find((i) => /album|art|cover/i.test(String(i && i.id))) || images.find((i) => i && (i.imageObj || i.url));
    const obj = pick && (pick.imageObj || pick);
    return obj && obj.url ? obj : null;
  }

  albumArtKey(device) {
    const obj = this.albumArtImage(device);
    return obj ? String(obj.lastUpdated || obj.id || obj.url).slice(0, 80) : null;
  }

  /** The album cover as a data address, fetched by the app (the image needs Homey's sign-in), kept per cover. */
  async getAlbumArt(deviceId) {
    if (!deviceId || typeof deviceId !== 'string') throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: deviceId });
    const cls = device.virtualClass || device.class;
    if (!MEDIA_CLASSES.includes(cls) && !MEDIA_CLASSES.includes(device.class)) throw new Error('Not allowed');
    const obj = this.albumArtImage(device);
    if (!obj) return { art: null };
    const key = this.albumArtKey(device);
    this.artCache = this.artCache || {};
    const cached = this.artCache[deviceId];
    if (cached && cached.key === key) return { art: cached.data, key };
    const url = /^https?:/.test(obj.url) ? obj.url : `${await this.api.baseUrl}${obj.url}`;
    const response = await fetch(url, { headers: this.api.__token ? { Authorization: `Bearer ${this.api.__token}` } : {} });
    if (!response.ok) throw new Error(`Image ${response.status}`);
    const type = (response.headers.get('content-type') || 'image/jpeg').split(';')[0];
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!/^image\//.test(type) || bytes.length > 1500000) return { art: null };
    const data = `data:${type};base64,${bytes.toString('base64')}`;
    this.artCache[deviceId] = { key, data };
    return { art: data, key };
  }

  /** Switches a TV to one of the inputs its Flow card offers (see tvInputs). */
  async setTvInput({ deviceId, input, kind: which }) {
    const kind = ['app', 'favorite', 'playlist'].includes(which) ? which : 'input';
    if (!deviceId || typeof input !== 'string' || input.length > 100) throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: deviceId });
    const cls = device.virtualClass || device.class;
    if (!MEDIA_CLASSES.includes(cls) && !MEDIA_CLASSES.includes(device.class)) throw new Error('Not allowed');
    let entry = await this.tvInputs(device, false, kind);
    let choice = entry && entry.items.find((i) => i.key === input);
    if (!choice) {
      entry = await this.tvInputs(device, true, kind);
      choice = entry && entry.items.find((i) => i.key === input);
    }
    if (!choice) throw new Error('Not allowed');
    const args = { [entry.arg]: choice.item };
    if (entry.deviceArg) args[entry.deviceArg] = { id: device.id, name: device.name };
    await this.api.flow.runFlowCardAction({ id: entry.card, args });
    return true;
  }

  /** Sets what a media device offers as settable, checked against its own capability (type, range, options). */
  async setTvValue({ deviceId, capability, value }) {
    if (!deviceId || typeof capability !== 'string' || capability.length > 100) throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: deviceId });
    const kind = device.virtualClass || device.class;
    if (!PLAYER_CLASSES.includes(kind) && !PLAYER_CLASSES.includes(device.class)) throw new Error('Not allowed');
    const cap = device.capabilitiesObj && device.capabilitiesObj[capability];
    if (!cap || cap.setable !== true) throw new Error('Not allowed');
    if (cap.type === 'boolean' && typeof value !== 'boolean') throw new Error('Not allowed');
    if (cap.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Not allowed');
      if ((typeof cap.min === 'number' && value < cap.min) || (typeof cap.max === 'number' && value > cap.max)) throw new Error('Not allowed');
    }
    if (cap.type === 'enum' && !(Array.isArray(cap.values) && cap.values.some((v) => v.id === value))) throw new Error('Not allowed');
    if (cap.type === 'string' && (typeof value !== 'string' || value.length > 200)) throw new Error('Not allowed');
    if (!['boolean', 'number', 'enum', 'string'].includes(cap.type)) throw new Error('Not allowed');
    await this.api.devices.setCapabilityValue({ deviceId, capabilityId: capability, value });
    return true;
  }

  /** A car (Car widget): only its "refresh the data" button, nothing that opens, starts or unlocks it. */
  async setCarValue({ deviceId, capability, value }) {
    if (!deviceId || typeof capability !== 'string' || value !== true || !/^(refresh_data|refresh|button\.refresh)$/.test(capability)) throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: deviceId });
    if ((device.virtualClass || device.class) !== 'car' && device.class !== 'car') throw new Error('Not allowed');
    const cap = device.capabilitiesObj && device.capabilitiesObj[capability];
    if (!cap || cap.setable !== true || cap.type !== 'boolean') throw new Error('Not allowed');
    await this.api.devices.setCapabilityValue({ deviceId, capabilityId: capability, value: true });
    return true;
  }

  async setControlValue({ deviceId, capability, value }) {
    const target = typeof capability === 'string' && /^target_temperature(\.[\w-]+)?$/.test(capability);
    const command = APPLIANCE_COMMANDS[capability];
    if (APPLIANCE_CHOICES.includes(capability)) {
      if (!deviceId || typeof value !== 'string') throw new Error('Not allowed');
      const device = await this.api.devices.getDevice({ id: deviceId });
      const cap = device.capabilitiesObj && device.capabilitiesObj[capability];
      if (!cap || cap.setable === false || !Array.isArray(cap.values) || !cap.values.some(v => v.id === value)) throw new Error('Not allowed');
      await this.api.devices.setCapabilityValue({ deviceId, capabilityId: capability, value });
      return true;
    }
    if (command && capability !== 'onoff') {
      if (!deviceId || !command.includes(value)) throw new Error('Not allowed');
      await this.api.devices.setCapabilityValue({ deviceId, capabilityId: capability, value });
      return true;
    }
    if (!deviceId || !(SETTABLE.includes(capability) || target || capability === 'evcharger_charging')) throw new Error('Not allowed');
    if (target && (typeof value !== 'number' || !Number.isFinite(value))) throw new Error('Not allowed');
    if (capability === 'evcharger_charging' && typeof value !== 'boolean') throw new Error('Not allowed');
    await this.api.devices.setCapabilityValue({ deviceId, capabilityId: capability, value });
    return true;
  }

  /** Triggerable flows and advanced flows for the Flows widget autocomplete. */
  async getFlowList(query) {
    const q = String(query || '').toLowerCase();
    const [flows, advanced] = await Promise.all([
      this.api.flow.getFlows().catch(() => ({})),
      this.api.flow.getAdvancedFlows().catch(() => ({})),
    ]);
    const list = [];
    for (const f of Object.values(flows)) {
      if (f.triggerable) list.push({ id: `f:${f.id}`, name: f.name, description: this.homey.__('flow') });
    }
    for (const f of Object.values(advanced)) {
      if (f.triggerable) list.push({ id: `a:${f.id}`, name: f.name, description: this.homey.__('advancedFlow') });
    }
    return list
      .filter((f) => f.name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name))
      .slice(0, 50);
  }

  /** Start a flow chosen in a Flows widget ("f:<id>" or "a:<id>"). */
  async runFlow(id) {
    const [kind, flowId] = String(id || '').split(':');
    if (!flowId) throw new Error('Unknown flow');
    if (kind === 'a') await this.api.flow.triggerAdvancedFlow({ id: flowId });
    else await this.api.flow.triggerFlow({ id: flowId });
    return true;
  }

  getLanguage() {
    return this.homey.i18n.getLanguage();
  }

  /** Devices with numeric capabilities, for the panel editor. */
  /** Devices that can get an icon in the Climate widget (settings page, "Icons" tab). */
  async getIconDevices() {
    const [devices, zones] = await Promise.all([
      this.api.devices.getDevices(),
      this.api.zones.getZones().catch(() => ({})),
    ]);
    const relevant = ['windowcoverings_set', 'windowcoverings_state', 'garagedoor_closed', 'button', 'alarm_contact', 'onoff', 'target_temperature'];
    return {
      icons: this.homey.settings.get(ICONS_KEY) || {},
      devices: Object.values(devices)
        .map((device) => ({
          id: device.id,
          name: device.name,
          class: device.virtualClass || device.class,
          zone: (zones[device.zone] && zones[device.zone].name) || '',
          caps: Object.keys(device.capabilitiesObj || {}).filter((c) => relevant.includes(c)),
        }))
        .filter((d) => d.caps.length > 0)
        .sort((x, y) => (x.zone + x.name).localeCompare(y.zone + y.name)),
    };
  }

  async getDevices() {
    const [devices, zones, variables] = await Promise.all([
      this.api.devices.getDevices(),
      this.api.zones.getZones().catch(() => ({})),
      this.api.logic.getVariables().catch(() => ({})),
    ]);
    // the number variables of Logic, as one "device" at the top of the list
    const numbers = Object.values(variables || {}).filter((v) => v && v.type === 'number')
      .sort((x, y) => x.name.localeCompare(y.name))
      .map((v) => ({ id: v.id, title: v.name, units: '', value: v.value, setable: true, variable: true }));
    const logic = numbers.length ? [{ id: LOGIC_DEVICE, name: this.homey.__('variables'), zone: this.homey.__('logic'), capabilities: numbers }] : [];
    return logic.concat(Object.values(devices)
      .map((device) => ({
        id: device.id,
        name: device.name,
        zone: (zones[device.zone] && zones[device.zone].name) || '',
        capabilities: Object.values(device.capabilitiesObj || {})
          .filter((c) => c && (c.type === 'number' || c.type === 'boolean' || (c.type === 'enum' && Array.isArray(c.values))))
          .map((c) => ({
            id: c.id,
            title: c.title || c.id,
            type: c.type,
            units: c.units || '',
            value: c.value,
            min: c.min,
            max: c.max,
            decimals: c.decimals,
            step: c.step,
            setable: c.setable === true,
            choices: c.type === 'enum' ? this.choices(c) : undefined,
          })),
      }))
      .filter((d) => d.capabilities.length > 0)
      .sort((a, b) => (a.zone + a.name).localeCompare(b.zone + b.name)));
  }

  // ---- Heating schedule (widget "Heating schedule"): per thermostat a comfort and a normal temperature, and per weekday
  // up to three comfort periods; outside them the normal temperature. Set on the thermostat only when the level
  // changes (or the schedule is edited), so a manual change on the valve holds until the next switch. ----

  /** Local weekday (0 = Monday) and minute of the day in Homey's time zone. */
  localNow() {
    let zone;
    try { zone = this.homey.clock.getTimezone(); } catch (err) { zone = undefined; }
    const parts = {};
    for (const p of new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())) {
      parts[p.type] = p.value;
    }
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
    return { day: Math.max(0, day), minute: Number(parts.hour) * 60 + Number(parts.minute) };
  }

  heatSchedules() {
    const s = this.homey.settings.get(HEAT_KEY);
    return s && typeof s === 'object' ? s : {};
  }

  /** A schedule as sent by the widget, cleaned: temperatures in the capability's range and step, periods on 15 minutes, sorted, max 3 a day. */
  static cleanSchedule(room, capability = 'target_temperature') {
    const k = HEAT_KINDS[capability] || HEAT_KINDS.target_temperature;
    const temp = (v, def) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(Math.min(k.max, Math.max(k.min, n)) / k.step) * k.step : def;
    };
    const days = [];
    for (let d = 0; d < 7; d++) {
      const list = (room && Array.isArray(room.days) && Array.isArray(room.days[d]) ? room.days[d] : [])
        .map((p) => [Math.round(Number(p && p[0]) / 15) * 15, Math.round(Number(p && p[1]) / 15) * 15])
        .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && a >= 0 && b <= 1440 && a < b)
        .sort((x, y) => x[0] - y[0])
        .slice(0, 3);
      days.push(list);
    }
    return { enabled: !!(room && room.enabled), comfort: temp(room && room.comfort, k.comfort), normal: temp(room && room.normal, k.normal), days };
  }

  /** Which capability a schedule drives on this device: the thermostat target first, else a hot water setpoint. */
  static heatCapability(caps) {
    return Object.keys(HEAT_KINDS).find((c) => caps && caps[c] && caps[c].setable !== false) || null;
  }

  static heatLevel(room, now) {
    return (room.days[now.day] || []).some(([a, b]) => now.minute >= a && now.minute < b) ? 'comfort' : 'normal';
  }

  /** What the widget shows: the chosen thermostats with their temperatures and schedules. */
  async getHeatState(ids) {
    const schedules = this.heatSchedules();
    const applied = this.homey.settings.get(HEAT_STATE_KEY) || {};
    const now = this.localNow();
    const rooms = [];
    for (const id of ids) {
      try {
        const device = await this.api.devices.getDevice({ id });
        const caps = device.capabilitiesObj || {};
        const capability = CompactWidgetsApp.heatCapability(caps);
        if (!capability) continue;
        const k = HEAT_KINDS[capability];
        const room = CompactWidgetsApp.cleanSchedule(schedules[id] || { enabled: false, days: [[], [], [], [], [], [], []] }, capability);
        rooms.push({
          id,
          name: device.name,
          kind: k.kind,
          min: k.min,
          max: k.max,
          step: k.step,
          measure: caps[k.measure] ? caps[k.measure].value : null,
          target: caps[capability].value,
          schedule: room,
          configured: !!schedules[id],
          level: room.enabled ? CompactWidgetsApp.heatLevel(room, now) : null,
          applied: applied[id] ? applied[id].level : null,
        });
      } catch (err) {
        // device gone or not reachable: leave it out
      }
    }
    return { rooms, now, language: this.homey.i18n.getLanguage() };
  }

  /** Save one thermostat's schedule from the widget and apply it now. */
  async setHeatSchedule({ deviceId, schedule }) {
    if (typeof deviceId !== 'string' || !deviceId) throw new Error('Not allowed');
    const device = await this.api.devices.getDevice({ id: deviceId });
    const capability = CompactWidgetsApp.heatCapability(device.capabilitiesObj);
    if (!capability) throw new Error('Not allowed');
    const all = this.heatSchedules();
    all[deviceId] = Object.assign(CompactWidgetsApp.cleanSchedule(schedule, capability), { capability });
    this.homey.settings.set(HEAT_KEY, all);
    await this.applyHeatSchedules(deviceId);
    this.homey.api.realtime('heatSchedules', { deviceId, at: Date.now() });
    return { schedule: all[deviceId] };
  }

  /**
   * Set every enabled thermostat to the temperature of its level when the level changed since the last time
   * (or for `force`, the one just edited). Remembers what it applied, also over a restart.
   */
  async applyHeatSchedules(force) {
    const schedules = this.heatSchedules();
    const applied = this.homey.settings.get(HEAT_STATE_KEY) || {};
    const now = this.localNow();
    let changed = false;
    for (const [id, raw] of Object.entries(schedules)) {
      const capability = raw && HEAT_KINDS[raw.capability] ? raw.capability : 'target_temperature';
      const room = CompactWidgetsApp.cleanSchedule(raw, capability);
      if (!room.enabled) {
        if (applied[id]) { delete applied[id]; changed = true; }
        continue;
      }
      const level = CompactWidgetsApp.heatLevel(room, now);
      const temp = room[level];
      const last = applied[id];
      if (last && last.level === level && !(force === id && last.temp !== temp)) continue;
      try {
        await this.api.devices.setCapabilityValue({ deviceId: id, capabilityId: capability, value: temp });
        for (const extra of HEAT_KINDS[capability].also || []) {
          await this.api.devices.setCapabilityValue({ deviceId: id, capabilityId: extra, value: temp })
            .catch((err) => this.error(`Heating schedule: could not set ${id} ${extra}`, err.message));
        }
        applied[id] = { level, temp, at: Date.now() };
        changed = true;
        this.log(`Heating schedule: ${id} -> ${level} ${temp}`);
      } catch (err) {
        this.error(`Heating schedule: could not set ${id}`, err.message);
      }
    }
    for (const id of Object.keys(applied)) {
      if (!schedules[id]) { delete applied[id]; changed = true; }
    }
    if (changed) {
      this.homey.settings.set(HEAT_STATE_KEY, applied);
      this.homey.api.realtime('heatSchedules', { at: Date.now() });
    }
  }

  /** Check the schedules at the start of every minute. */
  startHeatSchedules() {
    const tick = () => this.applyHeatSchedules().catch((err) => this.error('heating schedule', err));
    const wait = 60000 - (Date.now() % 60000) + 500;
    this.homey.setTimeout(() => {
      tick();
      this.homey.setInterval(tick, 60000);
    }, wait);
  }
}

module.exports = CompactWidgetsApp;
