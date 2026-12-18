/* ECE Virtual Labs → IoT Lab: device model of an ESP32 (or Arduino Uno) node with sensors, actuators, Wi-Fi and
   MQTT / HTTP cloud publishing. The student wires devices to GPIO pins, sets the automation rules and the network;
   the simulation runs that setup against a simulated environment and broker, and generateCode() writes the matching
   ESP32 firmware (Arduino C++). Everything runs in the browser. */

export type Board = 'esp32' | 'uno'
export type DevKind = 'dht11' | 'pir' | 'ldr' | 'soil' | 'acs712' | 'gps' | 'relay' | 'led' | 'buzzer' | 'oled'
export type PinType = 'io' | 'in' | 'adc' | 'out' | 'sda' | 'scl' | 'rx' | 'tx'
export type Sig = 'temp' | 'hum' | 'motion' | 'light' | 'soil' | 'current' | 'power' | 'dist'
export type Rule = { src: Sig; op: '>' | '<'; th: number; off?: number; hold?: number }
export type IotDev = { id: string; k: DevKind; label: string; pins: Record<string, number>; load?: string; color?: string; ctl?: 'auto' | 'cloud'; rule?: Rule }
export type Net = { ssid: string; pass: string; proto: 'mqtt' | 'http'; broker: string; port: number; pubTopic: string; subTopic: string; interval: number }
export type Env = { temp: number; hum: number; light: number; motion: 'auto' | 'manual'; dry: number; loadW: number; speed: number; fence: number }
export type IotParams = { kind: 'iot'; exp: string; board: Board; devs: IotDev[]; net: Net; env: Env; obs?: Record<string, string> }

export const LAB_SSID = 'Eklav_IoT', LAB_PASS = 'eklav@123'
export const BROKERS = ['broker.hivemq.com', 'test.mosquitto.org', 'broker.emqx.io']
const HOME = { lat: 12.9716, lon: 77.5946 }

/* ── devices ── */
type PinDef = { key: string; label: string; type: PinType }
export type DevDef = { k: DevKind; name: string; short: string; cat: 'sens' | 'act' | 'disp'; desc: string; pins: PinDef[]; sigs: Sig[] }
export const DEVS: Record<DevKind, DevDef> = {
  dht11: { k: 'dht11', name: 'DHT11', short: 'DHT11 (Temp & Hum)', cat: 'sens', desc: 'Digital temperature (0–50 °C, ±2 °C) and humidity (20–90 %, ±5 %) sensor on one data pin. Read it at most once every 2 s.', pins: [{ key: 'data', label: 'DATA', type: 'io' }], sigs: ['temp', 'hum'] },
  pir: { k: 'pir', name: 'PIR', short: 'PIR (Motion)', cat: 'sens', desc: 'HC-SR501 passive-infrared motion sensor: OUT goes HIGH while a person moves in front of it.', pins: [{ key: 'out', label: 'OUT', type: 'in' }], sigs: ['motion'] },
  ldr: { k: 'ldr', name: 'LDR', short: 'LDR (Light)', cat: 'sens', desc: 'Light-dependent resistor in a voltage divider; needs an ADC pin. Reported as 0–100 % light.', pins: [{ key: 'ao', label: 'AO', type: 'adc' }], sigs: ['light'] },
  soil: { k: 'soil', name: 'Soil Moisture', short: 'Soil Moisture', cat: 'sens', desc: 'Capacitive soil-moisture probe; analog output on an ADC pin, reported as 0–100 % moisture.', pins: [{ key: 'ao', label: 'AO', type: 'adc' }], sigs: ['soil'] },
  acs712: { k: 'acs712', name: 'ACS712', short: 'ACS712 (Current)', cat: 'sens', desc: 'Hall-effect current sensor (±20 A, 100 mV/A) on an ADC pin. With the 230 V mains it gives power and energy.', pins: [{ key: 'out', label: 'OUT', type: 'adc' }], sigs: ['current', 'power'] },
  gps: { k: 'gps', name: 'GPS', short: 'GPS (NEO-6M)', cat: 'sens', desc: 'NEO-6M GPS receiver on a UART (9600 baud): latitude, longitude and speed once it has a fix.', pins: [{ key: 'tx', label: 'TX→RX', type: 'rx' }, { key: 'rx', label: 'RX→TX', type: 'tx' }], sigs: ['dist'] },
  relay: { k: 'relay', name: 'Relay', short: 'Relay (Switch)', cat: 'act', desc: '5 V relay module switching a mains load (light, pump, fan …) from a digital output.', pins: [{ key: 'in', label: 'IN', type: 'out' }], sigs: [] },
  led: { k: 'led', name: 'LED', short: 'LED', cat: 'act', desc: 'Status / alert LED with a 220 Ω resistor on a digital output.', pins: [{ key: 'in', label: 'IN', type: 'out' }], sigs: [] },
  buzzer: { k: 'buzzer', name: 'Buzzer', short: 'Buzzer', cat: 'act', desc: 'Active buzzer for alarms, on a digital output.', pins: [{ key: 'in', label: 'IN', type: 'out' }], sigs: [] },
  oled: { k: 'oled', name: 'OLED', short: 'OLED 0.96"', cat: 'disp', desc: 'SSD1306 128×64 OLED on I²C (SDA / SCL) showing the latest readings.', pins: [{ key: 'sda', label: 'SDA', type: 'sda' }, { key: 'scl', label: 'SCL', type: 'scl' }], sigs: [] },
}
export const SIG_INFO: Record<Sig, { name: string; unit: string; dec: number }> = {
  temp: { name: 'Temperature', unit: '°C', dec: 1 }, hum: { name: 'Humidity', unit: '%', dec: 0 }, motion: { name: 'Motion', unit: '', dec: 0 }, light: { name: 'Light', unit: '%', dec: 0 },
  soil: { name: 'Soil moisture', unit: '%', dec: 0 }, current: { name: 'Current', unit: 'A', dec: 2 }, power: { name: 'Power', unit: 'W', dec: 0 }, dist: { name: 'Distance from base', unit: 'm', dec: 0 },
}
export const isActuator = (d: IotDev) => DEVS[d.k].cat === 'act'

/* ── boards and pins ── */
const ESP_IO = [0, 2, 4, 5, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23, 25, 26, 27, 32, 33, 34, 35, 36, 39]
const ESP_IN_ONLY = [34, 35, 36, 39]
const ESP_ADC1 = [32, 33, 34, 35, 36, 39]
const ESP_ADC2 = [0, 2, 4, 12, 13, 14, 15, 25, 26, 27]
export const boardPins = (b: Board) => (b === 'esp32' ? ESP_IO : Array.from({ length: 18 }, (_, i) => i + 2))
export const pinName = (b: Board, p: number) => (b === 'esp32' ? `GPIO${p}` : p >= 14 ? `A${p - 14}` : `D${p}`)
export const pinNote = (b: Board, p: number) => {
  if (b === 'uno') return p >= 14 ? 'analog' : [3, 5, 6, 9, 10, 11].includes(p) ? 'PWM' : ''
  return ESP_IN_ONLY.includes(p) ? 'input only · ADC1' : ESP_ADC1.includes(p) ? 'ADC1' : ESP_ADC2.includes(p) ? 'ADC2' : p === 21 ? 'SDA' : p === 22 ? 'SCL' : p === 16 ? 'RX2' : p === 17 ? 'TX2' : ''
}
/** problems with wiring a pin of type t to GPIO p */
export function pinProblem(b: Board, t: PinType, p: number, wifi: boolean): string | null {
  if (!boardPins(b).includes(p)) return `${pinName(b, p)} is not a usable pin`
  if (b === 'uno') {
    if (t === 'adc' && p < 14) return `${pinName(b, p)} is not an analog input: use A0–A5`
    if (t === 'sda' && p !== 18) return 'the Uno\'s I²C SDA is A4'
    if (t === 'scl' && p !== 19) return 'the Uno\'s I²C SCL is A5'
    return null
  }
  if ((t === 'out' || t === 'io' || t === 'tx' || t === 'sda' || t === 'scl') && ESP_IN_ONLY.includes(p)) return `GPIO${p} is input-only on the ESP32: it cannot drive an output`
  if (t === 'adc' && !ESP_ADC1.includes(p) && !ESP_ADC2.includes(p)) return `GPIO${p} has no ADC`
  if (t === 'adc' && ESP_ADC2.includes(p) && wifi) return `GPIO${p} is on ADC2, which cannot be read while Wi-Fi is on: use an ADC1 pin (GPIO32–39)`
  if (p === 0 || p === 12 || p === 15) return null
  return null
}

/* ── setup helpers ── */
const DEFAULT_PINS: Record<DevKind, Record<string, number[]>> = {
  dht11: { data: [4, 5, 18, 19, 23] }, pir: { out: [27, 14, 13, 33] }, ldr: { ao: [34, 35, 32, 33] }, soil: { ao: [35, 34, 32, 33] }, acs712: { out: [34, 35, 32, 33] },
  gps: { tx: [16], rx: [17] }, relay: { in: [26, 25, 14, 13, 23] }, led: { in: [2, 13, 12, 23] }, buzzer: { in: [25, 14, 13, 23] }, oled: { sda: [21], scl: [22] },
}
const UNO_PINS: Record<DevKind, Record<string, number[]>> = {
  dht11: { data: [2, 4, 7] }, pir: { out: [3, 5, 6] }, ldr: { ao: [14, 15, 16] }, soil: { ao: [15, 14, 16] }, acs712: { out: [14, 15, 16] },
  gps: { tx: [10], rx: [11] }, relay: { in: [8, 9, 12] }, led: { in: [13, 12] }, buzzer: { in: [9, 12] }, oled: { sda: [18], scl: [19] },
}
export function newDev(k: DevKind, devs: IotDev[], b: Board): IotDev {
  const used = new Set(devs.flatMap(d => Object.values(d.pins)))
  const pick = (cands: number[]) => { const all = [...cands, ...boardPins(b)]; const p = all.find(x => !used.has(x)) ?? cands[0]; used.add(p); return p }
  const tbl = b === 'esp32' ? DEFAULT_PINS[k] : UNO_PINS[k]
  const pins: Record<string, number> = {}
  for (const pd of DEVS[k].pins) pins[pd.key] = k === 'oled' ? tbl[pd.key][0] : pick(tbl[pd.key])
  const n = devs.filter(d => d.k === k).length + 1
  let id = `${k}${n}`
  for (let i = n; devs.some(d => d.id === id); i++) id = `${k}${i + 1}`
  const d: IotDev = { id, k, label: `${DEVS[k].name}${n > 1 ? ` ${n}` : ''}`, pins }
  if (k === 'relay') { d.load = 'Light'; d.ctl = 'auto'; d.rule = { src: 'motion', op: '>', th: 0.5, hold: 10 } }
  if (k === 'led') { d.color = '#ef4444'; d.ctl = 'cloud' }
  if (k === 'buzzer') { d.ctl = 'auto'; d.rule = { src: 'temp', op: '>', th: 35 } }
  return d
}
export const devSigs = (devs: IotDev[]) => [...new Set(devs.flatMap(d => DEVS[d.k].sigs))]
export const cmdWord = (d: IotDev) => (d.k === 'relay' ? (d.load || 'Relay') : d.label).toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '')

/* ── simulation ── */
export type Msg = { t: number; dir: 'out' | 'in'; topic: string; payload: string }
/** one step of the firmware's execution, for the animated view: what ran, on which device, and which code line did it */
export type ExecKind = 'boot' | 'wifi' | 'mqtt' | 'read' | 'act' | 'pub' | 'cmd'
export type ExecEv = { n: number; t: number; kind: ExecKind; dev?: string; text: string; tag?: string; code?: string; last?: boolean; ok: boolean }
/** the C identifier the firmware uses for a device (DHT_PIN, RELAY_PIN …) */
export const cnameOf = (d: IotDev) => d.label.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '') || d.id.toUpperCase()
export type Sample = { t: number } & Partial<Record<Sig, number>>
const rnd = (seed: number) => { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const START = 10 * 3600
export const clock = (t: number) => { const s = Math.floor(START + t) % 86400; return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` }
const fx = (v: number, d: number) => (Number.isFinite(v) ? v.toFixed(d) : 'nan')

export class IotSim {
  t = 0
  log: string[] = []
  msgs: Msg[] = []
  hist: Sample[] = []
  env: Record<string, number> = {}
  read: Partial<Record<Sig, number>> = {}
  on: Record<string, boolean> = {}
  onAt: Record<string, number> = {}
  onTime: Record<string, number> = {}
  switches: Record<string, number> = {}
  cmdsIn = 0
  wifi: 'off' | 'connecting' | 'up' | 'fail' = 'off'
  mqtt: 'off' | 'connecting' | 'up' | 'fail' = 'off'
  ip = ''
  pubs = 0
  reads = 0
  readErr = 0
  energyWh = 0
  maxDist = 0
  fenceAlerts = 0
  warns: string[] = []
  path: [number, number][] = []
  ev: ExecEv[] = []
  evN = 0
  private r: () => number
  private nextRead = 2
  private nextPub = 0
  private nextTry = 0
  private motionEnd = -1
  private nextMotion = 0
  private outside = false
  constructor(public p: IotParams) {
    this.r = rnd(7)
    const e = p.env
    this.env = { temp: e.temp - 1.5, hum: e.hum, light: e.light, soil: 55, lat: HOME.lat, lon: HOME.lon, phase: 0 }
    this.nextMotion = 20 + this.r() * 40
    const wifi = this.hasWifi()
    for (const d of p.devs) for (const pd of DEVS[d.k].pins) { const m = pinProblem(p.board, pd.type, d.pins[pd.key], wifi); if (m) this.warns.push(`${d.label} ${pd.label}: ${m}.`) }
    const seen = new Map<number, string>()
    for (const d of p.devs) for (const v of Object.values(d.pins)) { if (seen.has(v) && seen.get(v) !== d.label && !(d.k === 'oled')) this.warns.push(`${pinName(p.board, v)} is used by both ${seen.get(v)} and ${d.label}.`); seen.set(v, d.label) }
    for (const d of p.devs) this.on[d.id] = false
    this.emit('boot', `${p.board === 'esp32' ? 'ESP32' : 'Arduino Uno'} powers up and runs setup(): pins configured, Serial started`, { code: 'Serial.begin' })
    this.say(p.board === 'esp32' ? 'ESP32 booting… (Serial 115200 baud)' : 'Arduino Uno booting… (Serial 9600 baud)')
    if (p.devs.some(d => d.k === 'dht11')) this.say('DHT11 initialised')
    if (p.devs.some(d => d.k === 'oled')) this.say('SSD1306 OLED initialised (I2C 0x3C)')
    if (!wifi) { this.say(p.board === 'uno' ? 'No Wi-Fi on the Arduino Uno: data stays local (use an ESP32 for cloud IoT).' : 'Network code not configured.'); return }
    this.wifi = 'connecting'
    this.say(`Connecting to Wi-Fi "${p.net.ssid}"…`)
    this.emit('wifi', `Joining Wi-Fi "${p.net.ssid}"…`, { code: 'WiFi.begin' })
  }
  hasWifi() { return this.p.board === 'esp32' }
  emit(kind: ExecKind, text: string, o: { dev?: string; tag?: string; code?: string; last?: boolean; ok?: boolean } = {}) {
    this.ev.push({ n: ++this.evN, t: this.t, kind, text, ok: o.ok ?? true, ...o })
    if (this.ev.length > 200) this.ev.splice(0, this.ev.length - 200)
  }
  say(m: string) { this.log.push(`[${clock(this.t)}] ${m}`); if (this.log.length > 500) this.log.splice(0, this.log.length - 500) }
  private badPin(d: IotDev, key: string) { const pd = DEVS[d.k].pins.find(x => x.key === key)!; return !!pinProblem(this.p.board, pd.type, d.pins[key], this.hasWifi()) }
  triggerMotion() { this.motionEnd = this.t + 6 }
  command(payload: string, topic = this.p.net.subTopic) {
    this.msgs.push({ t: this.t, dir: 'in', topic, payload })
    if (this.mqtt !== 'up') { this.say(`Command "${payload}" not delivered: the board is not connected to the broker`); this.emit('cmd', `Command "${payload}" lost: the board is not connected to the broker`, { tag: payload, ok: false }); return false }
    if (topic !== this.p.net.subTopic) { this.say(`(message on ${topic} ignored: subscribed to ${this.p.net.subTopic})`); return false }
    this.say(`Message arrived [${topic}] ${payload}`)
    this.emit('cmd', `Broker delivers "${payload}" on ${topic}: callback() runs`, { tag: payload, code: 'Message arrived' })
    this.cmdsIn++
    const m = /^(.*)_(ON|OFF)$/.exec(payload.trim().toUpperCase())
    const d = m && this.p.devs.find(x => isActuator(x) && cmdWord(x) === m[1])
    if (!d || !m) { this.say(`Unknown command "${payload}"`); return false }
    if (d.ctl !== 'cloud') this.say(`(${d.label} is in automatic mode: the command overrides it until the next rule check)`)
    this.set(d, m[2] === 'ON', 'cloud command')
    return true
  }
  private set(d: IotDev, v: boolean, why: string) {
    if (this.on[d.id] === v) return
    if (this.badPin(d, 'in')) { if (v) this.say(`${d.label}: cannot switch — ${pinProblem(this.p.board, 'out', d.pins.in, this.hasWifi())}`); return }
    this.on[d.id] = v
    if (v) { this.onAt[d.id] = this.t; this.switches[d.id] = (this.switches[d.id] || 0) + 1 } else this.onTime[d.id] = (this.onTime[d.id] || 0) + (this.t - (this.onAt[d.id] ?? this.t))
    const what = d.k === 'relay' ? `${d.load || 'Load'} ${v ? 'ON' : 'OFF'} (relay ${d.label})` : `${d.label} ${v ? 'ON' : 'OFF'}`
    this.say(`${what} — ${why}`)
    const cmd = why === 'cloud command', guard = why.startsWith('protection')
    this.emit('act', `${cmd ? 'Callback' : guard ? 'Safety cut-off' : 'Rule'}: ${why} → digitalWrite(${pinName(this.p.board, d.pins.in)}, ${v ? 'HIGH' : 'LOW'}) → ${what}`, {
      dev: d.id, tag: v ? 'HIGH' : 'LOW',
      code: cmd ? `msg == "${cmdWord(d)}_${v ? 'ON' : 'OFF'}"` : guard ? `digitalWrite(${cnameOf(d)}_PIN, LOW);   // safety` : `digitalWrite(${cnameOf(d)}_PIN`, last: !cmd && !guard,
    })
  }
  sigVal(s: Sig) { return this.read[s] }
  /** advance the simulated time by dt seconds (small steps) */
  advance(dt: number) {
    const end = this.t + dt
    while (this.t < end - 1e-9) {
      const h = Math.min(0.5, end - this.t)
      this.t += h
      this.physics(h)
      this.network()
      if (this.t >= this.nextRead) { this.nextRead = this.t + Math.max(2, Math.min(this.p.net.interval, 5)); this.sample() }
      if (this.t >= this.nextPub && this.mqttReady()) { this.nextPub = this.t + this.p.net.interval; this.publish() }
    }
  }
  private mqttReady() { return this.p.net.proto === 'mqtt' ? this.mqtt === 'up' : this.wifi === 'up' }
  private physics(h: number) {
    const e = this.p.env, E = this.env, n = () => (this.r() - 0.5)
    const fan = this.p.devs.some(d => d.k === 'relay' && /fan|ac|cool/i.test(d.load || '') && this.on[d.id])
    const pump = this.p.devs.some(d => d.k === 'relay' && /pump|valve|water/i.test(d.load || '') && this.on[d.id])
    E.temp += ((e.temp - (fan ? 3 : 0)) - E.temp) * Math.min(1, h / 40) + n() * 0.08 * Math.sqrt(h)
    E.hum += ((e.hum + (pump ? 6 : 0)) - E.hum) * Math.min(1, h / 50) + n() * 0.3 * Math.sqrt(h)
    E.light += (e.light - E.light) * Math.min(1, h / 5) + n() * 0.6 * Math.sqrt(h)
    E.soil = Math.max(0, Math.min(100, E.soil + (pump ? 6 : -e.dry) * (h / 60)))
    if (e.motion === 'auto' && this.t >= this.nextMotion) { this.motionEnd = this.t + 5 + this.r() * 8; this.nextMotion = this.t + 45 + this.r() * 90 }
    E.motion = this.t < this.motionEnd ? 1 : 0
    const loads = this.p.devs.filter(d => d.k === 'relay' && this.on[d.id]).length
    E.current = Math.max(0, (loads ? (e.loadW / 230) : 0) + 0.02 + n() * 0.04)
    if (this.p.devs.some(d => d.k === 'acs712')) this.energyWh += 230 * E.current * (h / 3600)
    // the tracked asset drives round a loop of about 1 km
    E.phase += h * (e.speed / 3.6) / 1000 * (2 * Math.PI) / 2.2
    const R = 350
    E.lat = HOME.lat + ((R * Math.sin(E.phase)) + 220 * Math.sin(E.phase * 0.5)) / 111000
    E.lon = HOME.lon + ((R * (1 - Math.cos(E.phase))) * 1.3) / (111000 * Math.cos(HOME.lat * Math.PI / 180))
  }
  private wifiAt = 1.5
  private mqttAt = 0
  private network() {
    if (!this.hasWifi()) return
    const n = this.p.net
    if (this.wifi === 'connecting' && this.t >= this.wifiAt) {
      if (n.ssid !== LAB_SSID) { this.wifi = 'fail'; this.say(`Wi-Fi "${n.ssid}" not found (WL_NO_SSID_AVAIL). Check the SSID. Retrying in 10 s`) }
      else if (n.pass !== LAB_PASS) { this.wifi = 'fail'; this.say('Wi-Fi connection failed (WL_CONNECT_FAILED): wrong password. Retrying in 10 s') }
      else { this.wifi = 'up'; this.ip = '192.168.1.125'; this.say(`WiFi connected. IP: ${this.ip}`); this.mqttAt = this.t + 1; this.emit('wifi', `Wi-Fi connected, router gave IP ${this.ip}`, { code: 'WiFi.localIP' }) }
      if (this.wifi === 'fail') { this.wifiAt = this.t + 10; this.emit('wifi', n.ssid !== LAB_SSID ? `Wi-Fi "${n.ssid}" not found: check the SSID` : 'Wi-Fi rejected the password', { code: 'WiFi.begin', ok: false }) }
    } else if (this.wifi === 'fail' && this.t >= this.wifiAt) { this.wifi = 'connecting'; this.wifiAt = this.t + 1.5; this.say(`Connecting to Wi-Fi "${n.ssid}"…`) }
    if (n.proto !== 'mqtt' || this.wifi !== 'up' || this.mqtt === 'up' || this.t < this.mqttAt) return
    const host = n.broker.trim().replace(/^mqtts?:\/\//, '')
    if (BROKERS.includes(host) && (n.port === 1883 || n.port === 8883)) {
      this.mqtt = 'up'
      this.say(`MQTT connected to ${host}:${n.port}`)
      if (n.subTopic.trim()) this.say(`Subscribed to ${n.subTopic}`)
      this.emit('mqtt', `MQTT connected to ${host}:${n.port}${n.subTopic.trim() ? `, subscribed to ${n.subTopic}` : ''}`, { code: 'client.connect(' })
    } else {
      this.mqtt = 'fail'
      this.say(`MQTT connect to ${host || '(no broker)'}:${n.port} failed, rc=${host ? -2 : -1}. Retrying in 5 s`)
      this.mqttAt = this.t + 5
      this.emit('mqtt', `MQTT connect to ${host || '(no broker)'}:${n.port} failed: check the broker and port`, { code: 'client.state()', ok: false })
    }
  }
  private sample() {
    const E = this.env, R: Partial<Record<Sig, number>> = {}
    for (const d of this.p.devs) {
      const bad = (k: string) => this.badPin(d, k)
      if (d.k === 'dht11') {
        if (bad('data')) { this.readErr++; this.say('Failed to read from DHT sensor!'); R.temp = NaN; R.hum = NaN; this.emit('read', `${d.label} on ${pinName(this.p.board, d.pins.data)} gave no answer: readTemperature() returned NaN`, { dev: d.id, tag: 'NaN', code: 'Failed to read', ok: false }); continue }
        R.temp = Math.round(E.temp * 10) / 10; R.hum = Math.round(E.hum)
        this.emit('read', `Read ${d.label} on ${pinName(this.p.board, d.pins.data)}: ${R.temp} °C, ${R.hum} %`, { dev: d.id, tag: `${R.temp}°C ${R.hum}%`, code: 'readTemperature' })
      } else if (d.k === 'pir') { R.motion = bad('out') ? 0 : E.motion; this.emit('read', `digitalRead(${pinName(this.p.board, d.pins.out)}) on ${d.label}: ${R.motion ? 'HIGH, motion' : 'LOW, no motion'}`, { dev: d.id, tag: R.motion ? 'HIGH' : 'LOW', code: `digitalRead(${cnameOf(d)}_PIN)` }) }
      else if (d.k === 'ldr') { R.light = bad('ao') ? 0 : Math.round(Math.max(0, Math.min(100, E.light))); this.emit('read', `analogRead(${pinName(this.p.board, d.pins.ao)}) on ${d.label}: light ${R.light} %`, { dev: d.id, tag: `${R.light}%`, code: `analogRead(${cnameOf(d)}_PIN)` }) }
      else if (d.k === 'soil') { R.soil = bad('ao') ? 0 : Math.round(E.soil); this.emit('read', `analogRead(${pinName(this.p.board, d.pins.ao)}) on ${d.label}: soil moisture ${R.soil} %`, { dev: d.id, tag: `${R.soil}%`, code: `analogRead(${cnameOf(d)}_PIN)` }) }
      else if (d.k === 'acs712') { const i = bad('out') ? 0 : E.current; R.current = Math.round(i * 100) / 100; R.power = Math.round(230 * i); this.emit('read', `analogRead(${pinName(this.p.board, d.pins.out)}) on ${d.label}: ${R.current} A, ${R.power} W`, { dev: d.id, tag: `${R.current} A`, code: `analogRead(${cnameOf(d)}_PIN)` }) }
      else if (d.k === 'gps') {
        if (bad('tx')) { R.dist = NaN; continue }
        const dy = (E.lat - HOME.lat) * 111000, dx = (E.lon - HOME.lon) * 111000 * Math.cos(HOME.lat * Math.PI / 180)
        R.dist = Math.round(Math.hypot(dx, dy)); this.maxDist = Math.max(this.maxDist, R.dist)
        this.emit('read', `GPS fix over UART: ${R.dist} m from base`, { dev: d.id, tag: `${R.dist} m`, code: 'distanceBetween' })
        this.path.push([E.lat, E.lon]); if (this.path.length > 400) this.path.shift()
        const out = R.dist > this.p.env.fence
        if (out && !this.outside) { this.fenceAlerts++; this.say(`Geofence alert: asset is ${R.dist} m from base (limit ${this.p.env.fence} m)`) }
        this.outside = out
      }
    }
    this.read = R
    if (Object.values(R).some(v => v !== undefined && Number.isFinite(v))) this.reads++
    this.hist.push({ t: this.t, ...R }); if (this.hist.length > 720) this.hist.shift()
    const parts = (Object.keys(R) as Sig[]).filter(s => s !== 'motion' && s !== 'power').map(s => `${SIG_INFO[s].name === 'Distance from base' ? 'Distance' : SIG_INFO[s].name}: ${fx(R[s]!, SIG_INFO[s].dec)}${SIG_INFO[s].unit ? ` ${SIG_INFO[s].unit}` : ''}`)
    if (R.power !== undefined) parts.push(`Power: ${R.power} W`)
    if (parts.length) this.say(parts.join(', '))
    // automation rules
    for (const d of this.p.devs.filter(x => isActuator(x) && x.rule)) {
      const ru = d.rule!, v = R[ru.src]
      if (v === undefined || !Number.isFinite(v)) continue
      const hit = ru.op === '>' ? v > ru.th : v < ru.th
      // a cloud-controlled output only uses its rule as a safety cut-off
      if (d.ctl === 'cloud') { if (hit && this.on[d.id]) this.set(d, false, `protection: ${SIG_INFO[ru.src].name} ${fx(v, SIG_INFO[ru.src].dec)} ${SIG_INFO[ru.src].unit} ${ru.op} ${ru.th}`); continue }
      const rel = ru.off !== undefined ? (ru.op === '>' ? v < ru.off : v > ru.off) : !hit
      if (hit) { if (ru.src === 'motion') this.say('Motion: Detected'); this.set(d, true, `${SIG_INFO[ru.src].name} ${ru.src === 'motion' ? 'detected' : `${fx(v, SIG_INFO[ru.src].dec)} ${SIG_INFO[ru.src].unit} ${ru.op} ${ru.th}`}`); this.onAt[d.id + ':last'] = this.t }
      else if (this.on[d.id] && rel && this.t - (this.onAt[d.id + ':last'] ?? 0) >= (ru.hold || 0)) this.set(d, false, `${SIG_INFO[ru.src].name} ${ru.src === 'motion' ? 'cleared' : `back to ${fx(v, SIG_INFO[ru.src].dec)} ${SIG_INFO[ru.src].unit}`}`)
    }
  }
  payload() {
    const o: Record<string, number | string> = {}
    for (const [k, v] of Object.entries(this.read)) if (v !== undefined) o[k] = Number.isFinite(v) ? v : 'nan'
    for (const d of this.p.devs.filter(isActuator)) o[cmdWord(d).toLowerCase()] = this.on[d.id] ? 'ON' : 'OFF'
    if (this.p.devs.some(d => d.k === 'acs712')) o.energy_wh = Math.round(this.energyWh * 10) / 10
    if (this.p.devs.some(d => d.k === 'gps')) { o.lat = +this.env.lat.toFixed(5); o.lon = +this.env.lon.toFixed(5) }
    return JSON.stringify(o)
  }
  private publish() {
    const n = this.p.net, pl = this.payload()
    if (pl === '{}') return
    this.pubs++
    if (n.proto === 'mqtt') { this.msgs.push({ t: this.t, dir: 'out', topic: n.pubTopic, payload: pl }); this.say(`Published to ${n.pubTopic}: ${pl}`); this.emit('pub', `client.publish() sends the JSON to ${n.broker} on ${n.pubTopic}; the dashboard updates`, { tag: `${pl.length} B`, code: 'client.publish' }) }
    else { this.msgs.push({ t: this.t, dir: 'out', topic: 'HTTP POST /update', payload: pl }); this.say(`HTTP POST api.thingspeak.com/update → 200 OK (${pl.length} bytes)`); this.emit('pub', `HTTP request to api.thingspeak.com → 200 OK`, { tag: '200 OK', code: 'httpc.GET' }) }
    if (this.msgs.length > 300) this.msgs.splice(0, this.msgs.length - 300)
  }
  totalOn(id: string) { return (this.onTime[id] || 0) + (this.on[id] ? this.t - (this.onAt[id] ?? this.t) : 0) }
}

/* ── goals (the "Experiment Result" checklist) ── */
export type Goal = { text: string; done: boolean }
export function goals(p: IotParams, s: IotSim | null): Goal[] {
  const G: Goal[] = []
  const sigs = devSigs(p.devs).filter(x => x !== 'power')
  if (sigs.length) G.push({ text: `Sensor data read (${sigs.map(x => SIG_INFO[x].name.replace(' from base', '')).join(' & ')})`, done: !!s && s.reads > 0 && sigs.every(x => s.read[x] !== undefined && Number.isFinite(s.read[x]!)) })
  if (p.board === 'esp32') G.push({ text: p.net.proto === 'mqtt' ? 'IoT data published to cloud (MQTT)' : 'IoT data sent to the cloud (HTTP)', done: !!s && s.pubs > 0 })
  for (const d of p.devs.filter(isActuator)) {
    const what = d.k === 'relay' ? `${d.load || 'Load'} controlled using relay` : `${d.label} ${d.k === 'buzzer' ? 'alarm' : ''} switched`.replace('  ', ' ')
    G.push({ text: d.ctl === 'cloud' ? `${d.k === 'relay' ? d.load || 'Load' : d.label} controlled from the cloud` : what, done: !!s && (s.switches[d.id] || 0) > 0 })
  }
  if (p.devs.some(d => d.k === 'acs712')) G.push({ text: 'Energy consumption computed', done: !!s && s.energyWh > 0.01 })
  if (p.devs.some(d => d.k === 'gps')) G.push({ text: 'Geofence alert raised', done: !!s && s.fenceAlerts > 0 })
  if (p.board === 'esp32') G.push({ text: 'Real-time dashboard updated', done: !!s && s.pubs >= 3 })
  return G
}

/* ── firmware generator (ESP32 · Arduino C++) ── */
export function generateCode(p: IotParams): string {
  const D = p.devs, n = p.net, esp = p.board === 'esp32', L: string[] = []
  const has = (k: DevKind) => D.filter(d => d.k === k)
  const cname = cnameOf
  const pin = (d: IotDev, k: string) => (esp ? String(d.pins[k]) : d.pins[k] >= 14 ? `A${d.pins[k] - 14}` : String(d.pins[k]))
  const mqtt = esp && n.proto === 'mqtt', http = esp && n.proto === 'http'
  if (esp) L.push('#include <WiFi.h>')
  if (mqtt) L.push('#include <PubSubClient.h>')
  if (http) L.push('#include <HTTPClient.h>')
  if (has('dht11').length) L.push('#include "DHT.h"')
  if (has('oled').length) L.push('#include <Wire.h>', '#include <Adafruit_SSD1306.h>')
  if (has('gps').length) L.push('#include <TinyGPSPlus.h>')
  L.push('')
  has('dht11').forEach((d, i) => L.push(`#define DHTPIN${i ? i + 1 : ''} ${pin(d, 'data')}`))
  if (has('dht11').length) L.push('#define DHTTYPE DHT11')
  for (const d of D.filter(x => !['dht11', 'oled', 'gps'].includes(x.k))) { const pd = DEVS[d.k].pins[0]; L.push(`#define ${cname(d)}_PIN ${pin(d, pd.key)}${d.k === 'relay' ? `   // relay → ${d.load || 'load'}` : ''}`) }
  if (esp) L.push('', `const char* ssid = "${n.ssid}";`, 'const char* password = "********";   // your Wi-Fi password')
  if (mqtt) L.push(`const char* mqtt_server = "${n.broker}";`, `const char* topic_pub = "${n.pubTopic}";`, `const char* topic_sub = "${n.subTopic}";`)
  if (http) L.push('String apiKey = "YOUR_THINGSPEAK_WRITE_KEY";')
  L.push(`const unsigned long INTERVAL = ${Math.round(n.interval * 1000)};   // publish every ${n.interval} s`)
  if (has('gps').length) L.push(`const double HOME_LAT = ${HOME.lat}, HOME_LON = ${HOME.lon};`, `const double FENCE_M = ${p.env.fence};`)
  L.push('')
  if (has('dht11').length) has('dht11').forEach((_, i) => L.push(`DHT dht${i ? i + 1 : ''}(DHTPIN${i ? i + 1 : ''}, DHTTYPE);`))
  if (mqtt) L.push('WiFiClient espClient;', 'PubSubClient client(espClient);')
  if (has('oled').length) L.push('Adafruit_SSD1306 display(128, 64, &Wire, -1);')
  if (has('gps').length) L.push('TinyGPSPlus gps;', `HardwareSerial gpsSerial(2);`)
  if (has('acs712').length) L.push('double energyWh = 0;')
  L.push('unsigned long lastSend = 0;', '')
  if (esp) {
    L.push('void setup_wifi() {', '  WiFi.begin(ssid, password);', '  Serial.print("Connecting to WiFi");', '  while (WiFi.status() != WL_CONNECTED) {', '    delay(500);', '    Serial.print(".");', '  }',
      '  Serial.print("\\nWiFi connected. IP: ");', '  Serial.println(WiFi.localIP());', '}', '')
  }
  const acts = D.filter(isActuator)
  if (mqtt) {
    L.push('void callback(char* topic, byte* payload, unsigned int length) {', '  String msg;', '  for (unsigned int i = 0; i < length; i++) msg += (char)payload[i];', '  Serial.printf("Message arrived [%s] %s\\n", topic, msg.c_str());')
    for (const a of acts) L.push(`  if (msg == "${cmdWord(a)}_ON")  digitalWrite(${cname(a)}_PIN, HIGH);`, `  if (msg == "${cmdWord(a)}_OFF") digitalWrite(${cname(a)}_PIN, LOW);`)
    L.push('}', '', 'void reconnect() {', '  while (!client.connected()) {', '    if (client.connect("eklav-esp32")) {', '      Serial.println("MQTT connected to broker.");', '      client.subscribe(topic_sub);',
      '    } else {', '      Serial.printf("MQTT failed, rc=%d. Retrying in 5 s\\n", client.state());', '      delay(5000);', '    }', '  }', '}', '')
  }
  L.push('void setup() {', `  Serial.begin(${esp ? 115200 : 9600});`)
  for (const d of D) {
    if (d.k === 'pir') L.push(`  pinMode(${cname(d)}_PIN, INPUT);`)
    if (isActuator(d)) L.push(`  pinMode(${cname(d)}_PIN, OUTPUT);`)
  }
  has('dht11').forEach((_, i) => L.push(`  dht${i ? i + 1 : ''}.begin();`))
  if (has('oled').length) L.push(`  Wire.begin(${esp ? `${has('oled')[0].pins.sda}, ${has('oled')[0].pins.scl}` : ''});`, '  display.begin(SSD1306_SWITCHCAPVCC, 0x3C);')
  if (has('gps').length) L.push(`  gpsSerial.begin(9600, SERIAL_8N1, ${has('gps')[0].pins.tx}, ${has('gps')[0].pins.rx});`)
  if (esp) L.push('  setup_wifi();')
  if (mqtt) L.push(`  client.setServer(mqtt_server, ${n.port});`, '  client.setCallback(callback);')
  L.push('}', '', 'void loop() {')
  if (mqtt) L.push('  if (!client.connected()) reconnect();', '  client.loop();')
  if (has('gps').length) L.push('  while (gpsSerial.available()) gps.encode(gpsSerial.read());')
  L.push('  if (millis() - lastSend < INTERVAL) return;', '  lastSend = millis();', '')
  const vars: string[] = []
  has('dht11').forEach((_, i) => { const s = i ? i + 1 : ''; L.push(`  float temp${s} = dht${s}.readTemperature();`, `  float hum${s}  = dht${s}.readHumidity();`, `  if (isnan(temp${s}) || isnan(hum${s})) { Serial.println("Failed to read from DHT sensor!"); return; }`); vars.push(`temp${s}`, `hum${s}`) })
  for (const d of has('pir')) { L.push(`  bool motion = digitalRead(${cname(d)}_PIN);`); vars.push('motion') }
  for (const d of has('ldr')) { L.push(`  int light = map(analogRead(${cname(d)}_PIN), 0, ${esp ? 4095 : 1023}, 0, 100);`); vars.push('light') }
  for (const d of has('soil')) { L.push(`  int soil = map(analogRead(${cname(d)}_PIN), ${esp ? 4095 : 1023}, 0, 0, 100);   // wet = high %`); vars.push('soil') }
  for (const d of has('acs712')) { L.push(`  float volts = analogRead(${cname(d)}_PIN) * ${esp ? '3.3 / 4095.0' : '5.0 / 1023.0'};`, '  float current = fabs(volts - 2.5) / 0.100;   // 100 mV per A', '  float power = 230.0 * current;', '  energyWh += power * INTERVAL / 3600000.0;'); vars.push('current', 'power') }
  for (const _ of has('gps')) { L.push('  double dist = gps.location.isValid() ? TinyGPSPlus::distanceBetween(gps.location.lat(), gps.location.lng(), HOME_LAT, HOME_LON) : 0;'); vars.push('dist') }
  const sv: Record<Sig, string> = { temp: 'temp', hum: 'hum', motion: 'motion', light: 'light', soil: 'soil', current: 'current', power: 'power', dist: 'dist' }
  const cond = (v: string, r: Rule) => (r.src === 'motion' ? (r.op === '>' ? v : `!${v}`) : `${v} ${r.op} ${r.th}`)
  const autos = acts.filter(a => a.ctl !== 'cloud' && a.rule && vars.includes(sv[a.rule.src]))
  const guards = acts.filter(a => a.ctl === 'cloud' && a.rule && vars.includes(sv[a.rule.src]))
  for (const a of guards) L.push(`  if (${sv[a.rule!.src]} ${a.rule!.op} ${a.rule!.th}) digitalWrite(${cname(a)}_PIN, LOW);   // safety cut-off`)
  if (autos.length) L.push('', '  // automation rules')
  for (const a of autos) {
    const r = a.rule!, v = sv[r.src]
    if (r.off !== undefined) L.push(`  if (${cond(v, r)}) digitalWrite(${cname(a)}_PIN, HIGH);`, `  else if (${v} ${r.op === '>' ? '<' : '>'} ${r.off}) digitalWrite(${cname(a)}_PIN, LOW);   // hysteresis`)
    else if (r.hold) {
      const lh = `last_${cname(a).toLowerCase()}`
      L.push(`  static unsigned long ${lh} = 0;`, `  if (${cond(v, r)}) ${lh} = millis();`, `  digitalWrite(${cname(a)}_PIN, (${lh} && millis() - ${lh} < ${r.hold * 1000}UL) ? HIGH : LOW);   // stays ON ${r.hold} s after the last trigger`)
    } else L.push(`  digitalWrite(${cname(a)}_PIN, (${cond(v, r)}) ? HIGH : LOW);`)
  }
  if (vars.length) {
    L.push('', `  String payload = "{";`)
    vars.forEach((v, i) => L.push(`  payload += "\\"${v}\\":" + String(${v})${i < vars.length - 1 ? ' + ","' : ''};`))
    L.push('  payload += "}";', '  Serial.println(payload);')
  }
  if (has('oled').length) L.push('  display.clearDisplay();', '  display.setCursor(0, 0);', `  display.println(payload);`, '  display.display();')
  if (mqtt) L.push('  client.publish(topic_pub, payload.c_str());')
  if (http) L.push('  HTTPClient httpc;', '  httpc.begin("http://api.thingspeak.com/update?api_key=" + apiKey + "&field1=" + String(' + (vars[0] || '0') + '));', '  int code = httpc.GET();', '  Serial.printf("HTTP %d\\n", code);', '  httpc.end();')
  L.push('}')
  return L.join('\n') + '\n'
}

/* ── experiments ── */
export type IotExperiment = {
  id: string; lab: 'iot'; title: string; short: string; level: 'Basic' | 'Intermediate' | 'Advanced'; minutes: number
  aim: string; apparatus: string[]; theory: string; procedure: string[]; observe: string[]; params: () => IotParams
}
const NET = (sub: string, interval = 5): Net => ({ ssid: LAB_SSID, pass: LAB_PASS, proto: 'mqtt', broker: 'broker.hivemq.com', port: 1883, pubTopic: `eklav/iot/${sub}`, subTopic: 'eklav/iot/control', interval })
const ENV = (o: Partial<Env> = {}): Env => ({ temp: 28.5, hum: 62, light: 55, motion: 'auto', dry: 2, loadW: 1200, speed: 30, fence: 400, ...o })
const dev = (k: DevKind, id: string, label: string, pins: Record<string, number>, o: Partial<IotDev> = {}): IotDev => ({ k, id, label, pins, ...o })
const P = (exp: string, devs: IotDev[], net: Net, env: Env): IotParams => ({ kind: 'iot', exp, board: 'esp32', devs, net, env })

export const IOT_EXPERIMENTS: IotExperiment[] = [
  {
    id: 'iot-home', lab: 'iot', title: 'Smart Home Automation', short: 'Smart Home Automation', level: 'Basic', minutes: 25,
    aim: 'Build an ESP32 smart-home node that reads temperature, humidity and motion, switches a light through a relay when someone enters, and publishes the data to an MQTT broker.',
    apparatus: ['ESP32 DevKit', 'DHT11 sensor', 'PIR motion sensor (HC-SR501)', '5 V relay module + lamp', 'Wi-Fi access point, MQTT broker (HiveMQ)'],
    theory: 'An IoT node senses, decides and communicates. The DHT11 gives temperature and humidity on one digital pin; the PIR output goes HIGH while a warm body moves. The ESP32 applies a rule (motion → light ON, kept on for a hold time) and drives the relay. Over Wi-Fi it connects to an MQTT broker: it publishes a JSON message to a topic every few seconds, and subscribes to a control topic so a dashboard can send commands such as LIGHT_ON. MQTT is a lightweight publish/subscribe protocol over TCP (port 1883): clients never talk to each other directly, only through the broker.',
    procedure: ['Wire the DHT11 DATA to GPIO4, PIR OUT to GPIO27 and the relay IN to GPIO26 (or press Reference wiring).', 'Check the MQTT settings: broker.hivemq.com, port 1883, publish topic eklav/iot/home, subscribe topic eklav/iot/control.', 'Press Run Simulation and watch the Serial Monitor: Wi-Fi connects, then MQTT, then readings are published every 5 s.', 'Press Trigger motion (or wait for someone to walk in): the light turns ON and goes OFF 10 s after the motion stops.', 'Open the Cloud Dashboard: read the tiles and the chart, and send LIGHT_ON / LIGHT_OFF from the control panel.', 'Change the Wi-Fi password to a wrong value, run again and note the error in the Serial Monitor.'],
    observe: ['Wi-Fi then MQTT connect within ~3 s of start', 'A JSON message is published every 5 s', 'The light turns ON on motion and OFF 10 s after it stops'],
    params: () => P('iot-home', [dev('dht11', 'dht', 'DHT11', { data: 4 }), dev('pir', 'pir', 'PIR', { out: 27 }), dev('relay', 'relay', 'Relay', { in: 26 }, { load: 'Light', ctl: 'auto', rule: { src: 'motion', op: '>', th: 0.5, hold: 10 } })], NET('home'), ENV()),
  },
  {
    id: 'iot-env', lab: 'iot', title: 'Environmental Monitoring', short: 'Environmental Monitoring', level: 'Basic', minutes: 20,
    aim: 'Monitor temperature, humidity and light with an ESP32, show them on an OLED and publish them to the cloud; light an alert LED when the temperature is too high.',
    apparatus: ['ESP32 DevKit', 'DHT11 sensor', 'LDR + 10 kΩ divider', 'SSD1306 OLED (I²C)', 'Red LED + 220 Ω'],
    theory: 'An environmental monitoring node samples its sensors periodically and reports them. The LDR forms a voltage divider read by the 12-bit ADC (0–4095). On the ESP32 only ADC1 (GPIO32–39) can be used while Wi-Fi is on, because the Wi-Fi driver uses ADC2. The OLED shares the I²C bus (SDA GPIO21, SCL GPIO22). A threshold rule turns on an alert LED when the temperature crosses a limit.',
    procedure: ['Load the reference wiring: DHT11 on GPIO4, LDR on GPIO34 (ADC1), OLED on GPIO21/22, alert LED on GPIO2.', 'Run the simulation and confirm that readings are published every 10 s.', 'Raise the room temperature above 32 °C with the Environment slider: the alert LED turns ON.', 'Move the LDR to GPIO25 (ADC2) and run again: note the warning, then move it back.', 'Record the temperature, humidity and light from the dashboard in the Observation table.'],
    observe: ['Light follows the Light slider (0–100 %)', 'Alert LED ON above 32 °C', 'An LDR on an ADC2 pin cannot be read with Wi-Fi on'],
    params: () => P('iot-env', [dev('dht11', 'dht', 'DHT11', { data: 4 }), dev('ldr', 'ldr', 'LDR', { ao: 34 }), dev('oled', 'oled', 'OLED', { sda: 21, scl: 22 }), dev('led', 'led', 'Alert LED', { in: 2 }, { color: '#ef4444', ctl: 'auto', rule: { src: 'temp', op: '>', th: 32 } })], NET('env', 10), ENV({ temp: 29 })),
  },
  {
    id: 'iot-irrigation', lab: 'iot', title: 'Smart Irrigation System', short: 'Smart Irrigation', level: 'Intermediate', minutes: 25,
    aim: 'Keep soil moisture between 30 % and 60 % automatically by switching a water pump with an ESP32, and report moisture and pump state to the cloud.',
    apparatus: ['ESP32 DevKit', 'Capacitive soil-moisture sensor', 'DHT11 sensor', 'Relay module + 12 V water pump'],
    theory: 'The soil-moisture probe gives an analog voltage that falls as the soil gets wetter; it is mapped to 0–100 %. A simple ON/OFF controller with hysteresis switches the pump ON below the lower limit and OFF only above the upper limit, so the pump does not chatter around one threshold. The node publishes moisture and pump state so a farmer can watch the field and override the pump from a dashboard.',
    procedure: ['Load the reference wiring: soil sensor on GPIO35, DHT11 on GPIO4, pump relay on GPIO26.', 'Check the pump rule: ON when soil < 30 %, OFF when soil > 60 %.', 'Run at 30× speed and watch the soil moisture fall, the pump switch ON, and the moisture rise again.', 'Note the pump ON time and how many times it switched in the Observation table.', 'Remove the hysteresis (set the OFF level equal to 30 %) and compare the number of pump switchings.'],
    observe: ['Pump switches ON at 30 % and OFF at 60 %', 'Moisture oscillates between the two limits', 'Without hysteresis the pump switches far more often'],
    params: () => P('iot-irrigation', [dev('soil', 'soil', 'Soil Sensor', { ao: 35 }), dev('dht11', 'dht', 'DHT11', { data: 4 }), dev('relay', 'pump', 'Pump Relay', { in: 26 }, { load: 'Pump', ctl: 'auto', rule: { src: 'soil', op: '<', th: 30, off: 60 } })], NET('farm', 10), ENV({ dry: 4, speed: 30, motion: 'manual' })),
  },
  {
    id: 'iot-energy', lab: 'iot', title: 'Smart Energy Monitoring', short: 'Energy Monitoring', level: 'Intermediate', minutes: 25,
    aim: 'Measure the current, power and energy of an appliance with an ACS712 and an ESP32, publish them to the cloud and cut the load off on overload.',
    apparatus: ['ESP32 DevKit', 'ACS712-20A current sensor', 'Relay module', 'Appliance (heater, 1200 W)'],
    theory: 'The ACS712 outputs 2.5 V at 0 A and changes by 100 mV per ampere. The ESP32 samples it, computes the current, the power P = V·I with the 230 V mains, and integrates power over time to get energy in Wh (1 kWh = 1 unit on the electricity bill). A protection rule opens the relay when the power exceeds a limit.',
    procedure: ['Load the reference wiring: ACS712 OUT on GPIO34, load relay on GPIO26.', 'Run the simulation, switch the load ON from the dashboard (LOAD_ON) and read current and power.', 'Let it run for a while and note the energy in Wh.', 'Raise the appliance power above 2000 W: the overload rule switches the relay OFF.', 'Compute the cost of the energy used at ₹8 per kWh.'],
    observe: ['Current ≈ P / 230 V (5.2 A for 1200 W)', 'Energy grows linearly while the load is ON', 'Relay opens when power > 2000 W'],
    params: () => P('iot-energy', [dev('acs712', 'acs', 'ACS712', { out: 34 }), dev('relay', 'load', 'Load Relay', { in: 26 }, { load: 'Load', ctl: 'cloud', rule: { src: 'power', op: '>', th: 2000 } }), dev('buzzer', 'bz', 'Buzzer', { in: 25 }, { ctl: 'auto', rule: { src: 'power', op: '>', th: 2000 } })], NET('energy', 5), ENV({ loadW: 1200, motion: 'manual' })),
  },
  {
    id: 'iot-asset', lab: 'iot', title: 'Asset Tracking with GPS', short: 'Asset Tracking', level: 'Advanced', minutes: 30,
    aim: 'Track a moving asset with a GPS module and an ESP32, publish its position to the cloud and raise an alarm when it leaves a geofence.',
    apparatus: ['ESP32 DevKit', 'NEO-6M GPS module', 'Active buzzer'],
    theory: 'A GPS receiver sends NMEA sentences over a UART at 9600 baud; a parser such as TinyGPS++ extracts latitude and longitude. The distance from a base point uses the haversine formula. A geofence is a circle around the base: when the distance exceeds its radius the node raises an alarm and reports the event to the cloud, where the track is drawn on a map.',
    procedure: ['Load the reference wiring: GPS TX → GPIO16 (RX2), GPS RX → GPIO17 (TX2), buzzer on GPIO25.', 'Run the simulation at 30× speed and open the Cloud Dashboard to watch the track on the map.', 'Note the time and distance at which the asset first leaves the 400 m geofence.', 'Change the geofence radius to 600 m and run again.', 'Record the maximum distance from base in the Observation table.'],
    observe: ['Position published every 5 s', 'Buzzer sounds while the asset is outside the geofence', 'Larger fence → fewer alerts'],
    params: () => P('iot-asset', [dev('gps', 'gps', 'GPS', { tx: 16, rx: 17 }), dev('buzzer', 'bz', 'Buzzer', { in: 25 }, { ctl: 'auto', rule: { src: 'dist', op: '>', th: 400 } })], NET('tracker', 5), ENV({ speed: 30, fence: 400, motion: 'manual' })),
  },
  {
    id: 'iot-mqtt', lab: 'iot', title: 'MQTT & Cloud IoT', short: 'MQTT & Cloud IoT', level: 'Intermediate', minutes: 20,
    aim: 'Study MQTT publish/subscribe: publish sensor data to a topic and control an LED on the ESP32 from a cloud dashboard through a subscribed topic.',
    apparatus: ['ESP32 DevKit', 'DHT11 sensor', 'LED + 220 Ω', 'MQTT broker (HiveMQ / Mosquitto)'],
    theory: 'MQTT clients connect to a broker and either publish messages to topics (e.g. eklav/iot/data) or subscribe to topics to receive them. Topics are hierarchical strings; the broker forwards each message to every subscriber of that topic. The ESP32 both publishes its readings and subscribes to a control topic; a message such as LED_ON arriving there is handled in the callback function, which switches the LED.',
    procedure: ['Load the reference wiring: DHT11 on GPIO4, LED on GPIO2 (cloud-controlled).', 'Run the simulation and watch the published JSON messages in the Cloud Dashboard message log.', 'Send LED_ON and LED_OFF from the dashboard and see the LED follow.', 'Change the subscribe topic on the board to eklav/iot/cmd and send LED_ON again to the old topic: nothing happens. Explain why.', 'Change the broker to an unknown host and note the reconnect messages (rc = −2).'],
    observe: ['Publish every 5 s on eklav/iot/data', 'LED follows LED_ON / LED_OFF', 'Messages on a topic the board is not subscribed to are not received'],
    params: () => P('iot-mqtt', [dev('dht11', 'dht', 'DHT11', { data: 4 }), dev('led', 'led', 'LED', { in: 2 }, { color: '#22c55e', ctl: 'cloud' })], NET('data', 5), ENV({ motion: 'manual' })),
  },
]
export const iotExp = (id?: string) => IOT_EXPERIMENTS.find(e => e.id === id) || IOT_EXPERIMENTS[0]
