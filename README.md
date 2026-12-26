# Compact Widgets – Homey App

Small, configurable dashboard widgets for Homey Pro. The default dashboard widgets show one value per (large) tile;
this app puts **several gauges in one widget**, so a full energy dashboard fits on one screen.

Every widget (but Spacer) has a **Scale (%)** setting (50–200, 100 normal): the whole widget smaller or larger, text, drawings and spacing together, and its height with it. On top of *Size* where a widget has that. In the web dashboard it is a slider.

## The widgets at a glance

| Widget | What it shows and does |
|---|---|
| **Gauges** | Several gauges in one widget, from panels made in the app settings |
| **Lights and switches** | Tiles to switch, dim, colour and colour temperature |
| **Climate, covers and gates** | Thermostats, blinds, garage doors and gates; a garage scene with the gate moving, by day and night |
| **Flows** | Up to 8 buttons that start a flow |
| **Inverter and battery** | Solar power under a sky that follows the sun and clouds; battery charge; today's curve |
| **Boiler** | A flame that grows with the modulation, pressure, both heating circuits as rooms, a trend of your choice |
| **EV charger** | The charge post alone, or with the car and its cable while charging; power per phase |
| **Appliances** | Washer, dryer, dishwasher: state, time left, program, start / pause / stop |
| **TV** | Power, volume, channel, media, the inputs (HDMI …) and apps (Netflix, YouTube …) |
| **Music** | Speakers (Sonos): album cover, controls, volume, Sonos favourites and playlists |
| **Robot vacuum** | The robot driving its lanes or in its dock, battery, start / back to the dock, mode, suction, water, wear |
| **Car** | Battery and range in a ring around a drawn car, charging or climate, locked, charge limit, charging power, ready in, mileage, outside, refresh |
| **Water** | Today's use large in litres, the meter reading and yesterday; tap for the last 7 days with the litres above each bar |
| **Waste collection** | Belgium (Recycle!): the next collection with its kinds of waste, two weeks with a dot per kind, amber the evening before |
| **Heating schedule** | Per radiator thermostat (or a boiler's hot water setpoint) a comfort and a normal temperature and per weekday up to three comfort periods, with a week overview |
| **Space** | Empty room, a line or a heading, to line up columns |

Every widget follows Homey's light and dark theme, keeps its height (controls stay, dimmed, instead of folding away),
and never shows a scrollbar: it tells the dashboard its height, and extra height is shared out between its cards.

## Gauges widget (v0.1)

- Several gauges in one widget, for **any device** in your Homey (Growatt, P1 meter, EV charger, thermostats, …)
- Per item a **display**: gauge, **horizontal bar** (full width, title and value above the bar) or **vertical bar** (in the grid, like a gauge); mix them in one panel
- **Logic variables**: besides device values, the number variables of Homey Logic can be shown, under *Logic → Variables* at the top of the device list (read every 2 seconds). Made adjustable, the widget sets the variable, within the gauge's min and max, so a flow can react to it
- **Also to variable**: a device value can be linked to a Logic number variable; the app keeps the variable equal to the value (when the device changes it, and when you set it on the widget), also while no dashboard is open
- **Adjustable**: for a value the device lets you set (thermostat set point, dimmer, volume, charge current …) tick *adjustable* and the item gets a knob to drag (or tap the scale) and − / + buttons; the value is sent when you let go, or once after a few quick taps. *Step* sets the size of one step (empty: the device's own step, else about 1/50 of the scale). The app only sets a gauge marked adjustable, only a value the device marks settable, within the gauge's min and max
- **Switches and choice lists**: an on/off value shows as a switch and a value with fixed choices (e.g. an inverter's priority mode) as a choice list, each one row of fixed height across the full width; tick *adjustable* to set it from the widget (tap the switch, or pick from the system's own pop-up list, so the widget never changes height)
- **Gauges per row**: automatic (as many as fit), or fixed 1, 2, 3, 4 or 6
- **Size**: small, medium or large
- Per gauge: device and value, title, minimum and maximum, unit, decimals and colour scale
  - green → red (consumption), red → green (battery level), grey → yellow (solar), blue → red (temperature), neutral
  - **from 0 (+/−)** for signed values such as grid import/export or battery charge/discharge
- Values update live; the widget height follows its content, so there is no empty space
- After **Save** in the settings, open widgets reload their panel immediately
- Numbers use the language of your Homey (e.g. `0,6 A` in Dutch)
- Follows Homey's light and dark theme

On a tablet with 4 dashboard columns, six gauges take about the height of one standard gauge widget.

## Lights and switches widget (v0.4)

- Choose your devices directly in the widget settings (Homey's own device picker; every device that can switch on/off)
- Compact tiles: icon, name and state (`On · 60 %`); icon and background follow the actual light colour or warm/cold white; a thin bar shows the brightness
- **Tap** a tile to switch on/off
- **Sliders button** (or **long press** on the tile) opens the controls below the tile, showing only what the light supports:
  brightness, warm ↔ cold white, colour and saturation, plus quick presets (warm/neutral/cold white and 8 colours)
- Tiles per row: automatic or 1–4; size small/medium/large. Narrow tiles put the name over the full width (two lines), tiles stay at least 44 px high for touch
- Sliders send while dragging (max. ~3 times per second) and always the final value; echoes from the device are ignored briefly so sliders do not jump back

## Climate, covers and gates widget (v0.5–0.6)

- Thermostats: current temperature large, target and mode below; orange when heating, blue when cooling (mode `cool`)
- Tap a thermostat to open **− / +** buttons (in the device's own step, min and max) and the available modes; the new target is sent 0.7 s after the last tap
- Window coverings: state (`Open 60 %`, `Closed`, going up/down) with a thin position bar; tap for **▲ ■ ▼** and a position slider (only what the device supports)
- Garage doors and gates (v0.6): `garagedoor_closed` (Open / Close buttons), impulse relays with a `button` capability (Operate button), relays with on/off, and a contact sensor (`alarm_contact`) for the state. Gates always open a panel first, so a single accidental tap never moves a gate
- Icons drawn to show the actual state (closed, half open, open): sectional door, up-and-over (tilt) door, roller door, swing gate with two leaves, sliding gate, roller shutter, awning, thermostat, switch
- The icon is guessed from the device class and name (e.g. "kantelpoort", "schuifpoort", "tuinpoort"); change it in the app settings (Homey app → Apps → Compact Widgets → Configure app → **Icons** tab). The choice is stored in the app, so every dashboard shows the same icon
- The large garage is a small scene: the car seen from the front, going in forwards or backwards with its headlights on, a lamp
  over the door; at night (the sun below the horizon at your Homey's location) everything goes dark until sunrise, and from
  December until 6 January there are Christmas lights and a wreath
- Gates with end switches: in the app settings (**Gates** tab) link a gate to the door contacts at its closed and open positions (and/or a status variable of your own). The widget then shows *Closed / Opening / Open / Closing* (or *Stopped halfway* when it stays between the switches longer than its travel time), and tapping the gate shows a large garage with the gate moving. The web dashboard's car app shows the same state (the app offers it at `/api/app/compact.widgets/gates`). A contact counts as reached when it is closed (no alarm); *Inverted* turns that round. With one end switch, the other end is assumed after the travel time. The widget setting *Always show gates large* shows that garage all the time; tapping it opens the controls
- Thermostats with an on/off capability get a power button next to − / + (v0.10); a thermostat that is off shows "Off" and no heating colour
- Plain on/off devices can be added too and are switched with a tap
- Setting *Always show the controls of gates*: open and close stay under the gate without a tap; with *Always show gates large* they sit under the garage in one panel
- Gate timer (v0.36): a *⏱ Open 5 min* button under gates opens the gate and closes it again after the minutes set in the widget setting *Gate timer (minutes)* (0 hides the button). While it runs the button counts down; tapping it again stops the timer and leaves the gate open. The app keeps the timer, so it also closes when no dashboard is open, and after a restart

## Flows widget (v0.5)

- Up to 8 buttons, each starting a flow or advanced flow (only flows that can be started, i.e. with the "This flow is started" card)
- Choose them in the widget settings by typing part of the name
- Tap: spinner while starting, green ✓ when done, red ✗ on error

## Inverter and battery widget (v0.7)

- One card per device; works with any inverter or home battery in Homey that has `measure_power` (Growatt, SolarEdge, Huawei, SMA, Enphase, …)
- **Inverter**: current power large, energy of today next to it, the battery level as a small chip when the inverter has one
- **Battery**: state of charge large with a coloured bar (green / orange / red), charging ▲ or discharging ▼ with the power (positive `measure_power` = charging, or `battery_charging_state` when present)
- **Today's curve** from Homey Insights with the peak and its time; for batteries charging is green above and discharging orange below the zero line (can be switched off in the widget settings)
- **Values**: up to 6 are chosen automatically (total energy, voltage, current, string power, temperature, frequency; for batteries charged/discharged energy, voltage, temperature). Tap a card to choose any readable value of the device yourself, in the order you tap them; the choice is stored per device in the app
- Cards per row: automatic or 1–3; size small/medium/large
- The inverter's picture is the sky above the panels: the sun at its height for the time of day (from the Homey's
  location), more clouds the less the panels give compared to their peak (setting *Peak*), the moon at night; the battery
  fills and shows its charging direction

## Boiler widget (v0.8)

- One card per boiler; works with any boiler app (Nefit/Bosch, Remeha, Vaillant, Viessmann, Intergas, OpenTherm gateway, …). Boiler apps name their values differently, so the widget recognises them by id, title and unit
- Room temperature large (or the boiler water temperature when there is no room temperature), the target temperature with **− / +** buttons (sent 0.8 s after the last tap)
- Water pressure, coloured orange below 1.2 / above 2.5 bar and red below 0.8 / above 3 bar, and the flow temperature
- Status: heating with modulation, hot water, standby, or the active alarms in red with a **Fault** label
- The boiler drawn with a flame that moves and grows with the modulation; a maintenance notice when the boiler asks for it
- Today's curve from Homey Insights with the maximum and its time: the flow temperature, or any other value of the boiler (tap the curve's label to choose; stored per boiler)
- Values: return, hot water and outside temperature, heat output, flow rate and gas use are chosen automatically; tap the card to choose any readable value yourself
- The heating mode as a label in the card's header (Comfort orange, Reduced blue), one per heating circuit when there are two ("1 · Comfort", "2 · Reduced"); the current mode is preferred over the mode it is set to
- **Rooms**: each heating circuit as a room tile (e.g. radiators and floor heating) with its room temperature, setpoint, humidity, flow temperature and mode; and the room temperatures the boiler reports per circuit, with their current setpoint (blue when more than 0.5° below it, orange when more than 1° above). Room thermostats or temperature sensors chosen in the widget are listed there too instead of getting a card of their own
- Tested against the [Weishaupt WTC app](https://github.com/lucje-81/Homey_weishaupt_direct): burner phase as status ("Burner on · 12.4 kW"), hot water priority shown in blue, fault text from the boiler, and the heating circuits with their target temperature and mode

## EV charger widget (v0.9)

- Works with chargers that use Homey's standard EV charger capabilities (Easee, Zaptec, Alfen, Wallbox, …) and with a kWh meter in front of the charger, such as the [Chint DTSU666 app](https://github.com/lucje-81/Homey_chintdtsu666_modbus)
- State label: charging (green), paused (orange), plugged in (blue), unplugged or not charging (grey)
- Drawn as the charge post alone, or with a car and its plugged-in cable while connected, with energy flowing while it charges
- Charging power large, with a current bar per phase (scaled to the charger's current limit, 16/32 A automatically, or set in the widget settings)
- Session energy and duration, and the car's battery level when the charger knows it
- **Start / Stop charging** button for chargers that can be switched from Homey (`evcharger_charging`)
- Today's power curve with the peak and its time; values of your choice as in the other widgets

## Appliances widget (v0.14)

One card per dishwasher, washing machine or dryer:

- What it is doing: *Off*, *Ready to start*, *Delayed start* (with when it starts), *Running*, *Paused*, *Finished* (green, "ready to be unloaded"), *Action needed* or *Error*
- While running: the remaining time, when it will be done, a progress bar, and the program with its phase and options (temperature, spin speed, drying target)
- An icon per kind whose drum turns (washer, dryer) or that sprays (dishwasher) while it runs
- Setting *Only show appliances that are running or finished* leaves out what is off or idle
- Setting *Details*: after a tap, while the appliance is on (a tap still opens or closes it), or always
- Tap a card for its details (door, remote start, child lock, expected energy and water use, programs until machine care, programs started, power) with buttons: start / pause / stop for a Samsung cycle (`localthings_cycle_control`, needs remote start enabled on the washer), on / off where the appliance has it

Works with [Home Connect (Local)](https://homey.app/a/codes.lucasvdh.homeconnect) (Bosch/Siemens: `homeconnect_operation_state`, `homeconnect_program`, `homeconnect_program_progress`, `homeconnect_remaining_time`, phases) and [SmartThings Local](https://homey.app/a/com.lomohome.localthings) (Samsung: `localthings_machine_state`, `localthings_cycle_active`, `localthings_progress`, `localthings_remaining_minutes`, the cycle by name). A device on a smart plug alone shows *Running* while it draws more than 5 W.

## TV widget (v0.19–0.21)

A card per TV (or other media device): its screen lit or dark, the volume as a ring, a badge when muted.

- Power, mute, volume slider with − and + (the TV's own volume buttons when it has them), channel up and down
- Play/pause, previous and next when the TV offers them; what is playing as the heading
- **Inputs** (HDMI 1, HDMI 2 …) and **apps** (Netflix, YouTube, Prime Video …) as buttons. LG TVs offer these only in their
  Flow cards (*Set TV input*, *Launch application*): the app finds those cards for each TV, asks them for their list and
  runs them. A TV that is off does not give its list, so the last list is kept, and asked again when the TV turns on
- Setting *Apps*: the apps to show, by name, separated by commas (empty: the first four well-known ones the TV has)
- Setting *Controls*: always (dimmed while the TV is off, so the card keeps its height) or only while it is on
- Every other choice list the TV can set (sound mode …) as buttons
- Only what the device itself marks as settable can be set, checked against its range and options. The TV must be paired
  on the Homey that runs this app: a TV shared from another Homey through Homey Link brings no Flow cards

## Music widget (v0.22)

A card per speaker; built on the standard speaker capabilities, so it works for any speaker, with extras for Sonos.

- The album cover inside the volume ring (fetched by the app, as Homey keeps it as the device's picture), with little bars
  dancing while it plays; a drawn speaker sending out sound waves when there is no cover
- Track, artist · album, and the song's progress, running on between updates
- Shuffle, previous, play/pause, next, repeat (off → list → track); mute and volume
- **Favourites** and **Playlists** from the Sonos app's Flow cards (*Play the favourite*, *Play the playlist*), each on one
  line that scrolls sideways (finger or mouse wheel), so the card keeps its height; each row can be hidden in the settings

## Car

One card per car (an electric car from the Volkswagen Group app, or any device of the class *car*): a drawn car in a ring with the battery level, the state (charging, plugged in, climate on, parked, low battery), the range, whether it is locked (orange when not), the battery bar with the charge limit, and four tiles that are always there (charging power, ready in, mileage, outside temperature), plus when the car sent its data. The tiles can be left out in the widget settings (*Show the tiles*), for a small card on a home dashboard. The round button asks the car app for new data; that is the only thing the widget can do with a car — never unlock, open or start it.

## Usage widget

- One card per meter (a P1 / energy meter such as *Energie thuis*): a row each for **electricity, gas and water** that the meter has
- Each row: today's use large (water in litres), the meter reading, for electricity what went back to the grid today, and 24 bars with the use per hour of today (from Homey Insights; the hours to come stay empty, so the card keeps its height)
- The current power at the top, green with "returned" while power goes back to the grid
- Choose an inverter too (a solar panel device such as Growatt): a **Solar** row in the meter's card with today's yield, the current solar power and the yield per hour
- In the Gauges widget a water meter (`meter_water…`, m³) is shown in litres, 0–500 L to start with

## Robot vacuum widget (v0.23)

A card per robot vacuum, on Homey's standard values (on/off, battery), with extras for the Xiaomi app (Viomi).

- The robot seen from above: driving its lanes while it cleans (drops behind it when it mops), in its dock otherwise
  with a flash while it charges; the battery as the ring
- State: cleaning, mopping, charging, in the dock, battery low (off means the robot went home: the Xiaomi app sends
  it to its dock)
- One big button: **Start**, or **Back to the dock** while it cleans
- The mode as buttons (Viomi: vacuum, vacuum and mop, mop)
- Suction (quiet, standard, medium, turbo) and water (low, medium, high) shown as levels; not settable, as the Xiaomi
  app passes these on wrongly to the robot
- What is left of the main brush, side brush and filter, from the device settings (only these three are read out)

## Flow card: message on the web dashboard (v0.35)

- *Show a message on the web dashboard*: for the web dashboard in Docker (Homey_external_dash). Text (tags allowed), screen (the names given in that dashboard's Settings → This screen, or all screens), kind (info, warning, alarm), seconds (0: until tapped), sound on or off, and optionally a dashboard to open with it
- The web dashboard tells this app which screens and dashboards it knows, and shows the message as a pop-up

## Water widget (v0.34)

- Choose a meter with a water reading (`meter_water`, such as a P1 meter like *Energie thuis*)
- Today's use large in litres (the meter's own "today" value, else the reading minus where yesterday ended), the meter reading and yesterday's use; *running* when the meter rose in the last ten minutes
- Tap: the six days before today and today as bars with the litres above each, the total and the average of the whole days; tap again: the average per weekday (Monday to Sunday) over the last four weeks; tap again to go back. Every side has the same height
- The days come from Homey Insights (the last value of each day minus that of the day before): days before the meter was added stay empty

## Waste collection widget (v0.33)

- With the **Recycle België** app on the same Homey: the widget shows its calendar (the next eight collection days of the location set there, asked every hour); nothing to fill in
- Without it, for an address in **Belgium**: the collection calendar from Recycle! (the same data as the Recycle! app and recycleapp.be). Fill in postcode, street and house number in the widget's settings; the app fetches the calendar once or twice a day and keeps it
- The next collection: the day large (*Wednesday*, *Tomorrow*, *Today*), the kinds of waste as drawn symbols in their colours with their names, the date and how many days to go
- Below: two weeks from today, a dot per kind of waste on each collection day; the next one outlined
- From an hour of your choice on the day before (16:00 to start with) the widget turns amber: put it out tonight; on the day itself until noon
- One height in every state; in a narrow column the names go under the symbols
- Recycle! has no documented API: the widget uses the one the website uses. Should Recycle! change it, the widget says so until the app is updated

## Heating schedule widget (v0.29)

- Choose the radiator thermostats (any device with a settable *target temperature*) in the widget's settings
- Per thermostat: schedule on/off, a **comfort** and a **normal** temperature (− / + per 0.5 °C) and per weekday up to **three comfort periods** (15-minute steps); outside them the normal temperature, like a boiler's time program
- *Copy to weekdays* / *Copy to all days* copies the day shown
- The week overview (tap a day to edit it) is shown next to the controls from about 520 px wide, below them when narrower
- **Hot water** (v0.30): choose a boiler with a settable hot water setpoint (`target_temperature.dhw`, e.g. Weishaupt WTC) and the schedule switches that setpoint between comfort and normal (10–65 °C, 1 °C steps). It writes the reduced hot water setpoint (`target_temperature.dhw_reduced`) to the same value, so the boiler's own hot water program (which Homey cannot change) no longer matters. Every switch is two writes to the boiler, so keep the number of periods small
- The app checks every minute and sets the thermostat only when the level changes (or when you edit the temperature of the level that is on now), so a manual change on the valve holds until the next switch
- Fixed height: all rows are always drawn, the lists open as the system's own pop-up

## Space widget (v0.18)

Empty space between widgets, to line up columns or split a dashboard into blocks.

- **Height** from 8 to 320 px
- **Look**: *Empty* (only space, transparent), *Line* (a thin line) or *Heading* (the heading text with a line, e.g. "Energy ────")
- **Vertical** (heading or line): top (default), middle or bottom; **horizontal** (heading): left ("Energy ────"), centre ("── Energy ──") or right ("──── Energy")

## How to use

1. Install the app (see below).
2. Homey app → **Settings → Apps → Compact Widgets → Configure**.
3. Click **New panel**, add gauges, choose device and value. Sensible defaults are filled in (range, unit, colours); the preview shows the result live. Click **Save**.
4. Edit a dashboard → add widget → **Compact Widgets → Gauges** → choose the panel, gauges per row and size.

You can use the same panel in several widgets (e.g. 2 per row on a tablet, 3 per row on a phone).

## Permission

The app uses the `homey:manager:api` permission to read the values of devices from other apps and, in the Lights and switches and Climate widgets, to control them (on/off, dim, light colour/temperature/mode, target temperature (also in the Boiler widget), thermostat mode, window coverings, garage doors, button presses and starting/stopping an EV charger), and to start the flows you put on the Flows widget. The TV and Music widgets also read and run their devices' own Flow cards (TV inputs and apps, Sonos favourites and playlists) and fetch a speaker's album cover.

## Installation

```bash
npm install -g homey
git clone https://github.com/lucje-81/Homey_compact_widgets.git
cd Homey_compact_widgets
npm install
homey login
homey app install
```

To update later: `git pull`, then `homey app install`.

## Files

- `app.js`: live subscriptions to the device values used in panels (via `homey-api`), pushes changes to the widgets
- `widgets/gauges/`: the gauges widget (`public/index.html`, `public/gauge.js`)
- `widgets/controls/`, `widgets/climate/`, `widgets/flows/`: lights and switches, climate and covers, flow buttons
- `widgets/energy/`, `widgets/heating/`, `widgets/charger/`, `widgets/appliances/`: inverter and battery, boiler, EV charger, appliances
- `widgets/tv/`, `widgets/music/`, `widgets/vacuum/`, `widgets/spacer/`: TV, music, robot vacuum, space
- Each widget's `api.js` calls the app (`app.js`), which checks every change against the device before sending it
- `settings/index.html`: panel editor with live preview
- `settings/gauge.js`: copy of `widgets/gauges/public/gauge.js` (`npm run sync-gauge` after changing the renderer)

## Planned

- Ideas welcome

## License

MIT – see [LICENSE](LICENSE).
