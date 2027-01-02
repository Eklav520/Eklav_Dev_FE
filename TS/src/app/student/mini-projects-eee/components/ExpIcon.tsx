/* A small symbol for every experiment, shown in the experiment dropdown: [grey lines, orange lines, letter?, letter x, y]. Drawn in 36 × 26. */
type Art = [string, string, string?, number?, number?]
const circ = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`
const AXES = 'M5 3V22H33', SINE = (x: number, y: number, w: number, a: number) => `M${x} ${y}q${w / 4} ${-2 * a} ${w / 2} 0t${w / 2} 0`
const RES = (x: number, y: number) => `M${x} ${y}l1.5 -3.5 3 7 3 -7 3 7 1.5 -3.5`, COIL = (x: number, y: number, n = 3) => `M${x} ${y}${'a2 2.6 0 0 1 4 0'.repeat(n)}`
const DIODE = (x: number, y: number) => `M${x} ${y - 4}V${y + 4}L${x + 7} ${y}ZM${x + 7} ${y - 4}V${y + 4}`, BRIDGE = 'M18 2L31 13L18 24L5 13Z'
const MOTOR = circ(13, 13, 8), LOOP = 'M6 5H30V21H6Z'

const ART: Record<string, Art> = {
  'ck-kvl': [`${LOOP}M18 5V21`, 'M10 10a3.5 3.5 0 1 1 0 6M10 16l-2 -2M10 16l2 -1.6M22 10a3.5 3.5 0 1 1 0 6M22 16l-2 -2M22 16l2 -1.6'],
  'ck-thevenin': [`M6 9V5H12M24 5H32M6 17V21H32`, `${RES(12, 5)}M2 10.5H10M4 15.5H8`], 'ck-norton': ['M8 7V4H30M8 19V22H30M22 4V7M22 19V22', `${circ(8, 13, 6)}M8 16V10M6 12l2 -2 2 2M19 7H25V19H19Z`],
  'ck-super': ['M8 8V4H28V8M8 18V22H28V18M18 4V22', `${circ(8, 13, 5)}${circ(28, 13, 5)}`], 'ck-mpt': [AXES, 'M6 21Q12 3 17 6T32 17M16 6V22'],
  'ck-rlc': ['M1 13H3M15 13H16.5M28.5 13H30M33 13H36', `M3 13l1.5 -4 3 8 3 -8 3 8 1.5 -4${COIL(16.5, 13)}M30 7V19M33 7V19`], 'ck-acpower': [`M2 13H34${SINE(3, 13, 30, 8)}`, SINE(8, 13, 25, 5)],
  'ck-res': [`${AXES}M19 22V6`, 'M6 20Q16 20 18 7Q19 3 20 7Q22 20 33 20'], 'ck-trans': [`${AXES}M5 7H33`, 'M5 22Q9 8 33 7.5'],
  'im-noload': [`${MOTOR}M21 13H26`, 'M29 8V18M33 8V18', '3~', 13, 16.5], 'im-blocked': [`${MOTOR}M21 13H25`, 'M25 12H34V21H25ZM27 12V9a2.5 2.5 0 0 1 5 0V12', '3~', 13, 16.5], 'im-load': [`${MOTOR}M21 13H25`, 'M25 6H34V20H25ZM28 10V16M31 10V16', '3~', 13, 16.5],
  'dc-load': [`${MOTOR}M21 13H24`, `${circ(29, 15, 5)}M24 15V3M34 15V3`, 'M', 13, 16.7], 'dc-speed': [MOTOR, 'M23.5 19a5.5 5.5 0 1 1 9 0M28 15.5L30.5 11.5', 'M', 13, 16.7],
  'tf-ocsc': ['M17 4V22M20 4V22M3 5H9M3 21H9M27 5H34M27 21H34', 'M9 5a3 2.7 0 0 1 0 5.3a3 2.7 0 0 1 0 5.3a3 2.7 0 0 1 0 5.4M27 5a3 2.7 0 0 0 0 5.3a3 2.7 0 0 0 0 5.3a3 2.7 0 0 0 0 5.4'],
  'tf-load': ['M13 4V22M16 4V22M1 5H6M1 21H6M22 5H30V8M22 21H30V18', `M6 5a3 2.7 0 0 1 0 5.3a3 2.7 0 0 1 0 5.3a3 2.7 0 0 1 0 5.4M22 5a3 2.7 0 0 0 0 5.3a3 2.7 0 0 0 0 5.3a3 2.7 0 0 0 0 5.4${circ(30, 13, 4.5)}M27 10l6 6M33 10l-6 6`],
  'sy-reg': [MOTOR, SINE(23, 13, 12, 6), 'G', 13, 16.7], 'sy-vcurve': [AXES, 'M9 6Q15 27 23 6M15 5Q22 20 31 5'], 'sp-load': [`${MOTOR}M21 13H24`, `${circ(29, 15, 5)}M24 15V3M34 15V3`, '1~', 13, 16.5], 'um-load': [MOTOR, `${SINE(24, 9, 10, 4)}M24 17H34M24 20.5h3M31 20.5h3`, 'U', 13, 16.7],
  'pe-hw': ['M2 7H10M17 7H34', `${DIODE(10, 7)}M17 11l4 4M3 22Q7 12 11 22H19Q23 12 27 22H33`], 'pe-fw': [BRIDGE, `${DIODE(14.5, 13)}M10 13H14M21 13H26`], 'pe-semi': [BRIDGE, 'M9 7l4 5M13 7l-5 4M23 7l4 5M27 7l-4 5M10 16l3 4M26 16l-3 4M12 13H24'],
  'pe-3ph': ['M3 22H33', 'M3 9Q6 3 9 9Q12 3 15 9Q18 3 21 9Q24 3 27 9Q30 3 33 9', '3~', 18, 19], 'pe-chop': ['M3 22H33', 'M3 22V6H10V22M15 22V6H22V22M27 22V6H33'], 'pe-inv': ['M5 4H31V22H5ZM31 4L5 22', `M9 8H15M9 11H15${SINE(20, 17, 9, 3.4)}`],
  'pe-acvc': [SINE(2, 13, 32, 10), 'M8 5V13M25 21V13M8 5Q12 3 15 9L18 13M25 21Q29 23 32 17'], 'pe-buck': [AXES, 'M7 6H15M15 6L23 17M23 17H32M19 17l4 .2 .2 -4'], 'pe-boost': [AXES, 'M7 17H15M15 17L23 6M23 6H32M19 6.5l4 -.5 .2 4'], 'pe-bb': ['M3 13H33', 'M8 10V3M5 6l3 -3 3 3M8 16V23M5 20l3 3 3 -3M18 6H30M18 20H30M24 3V9'],
  'pe-cyclo': [`${SINE(2, 13, 8, 7)}${SINE(10, 13, 8, 7)}${SINE(18, 13, 8, 7)}${SINE(26, 13, 8, 7)}`, SINE(2, 13, 32, 9)], 'pe-drive': ['M2 8H11V18H2ZM11 13H17', circ(25, 13, 8), 'M', 25, 16.7],
  'cs-step2': [`${AXES}M5 11H33`, 'M5 22Q10 -6 15 11T22 11T28 11T33 11'], 'cs-motor': ['M2 8H12V18H2ZM12 13H17M33 13H36M7 18V23H25V21', circ(25, 13, 8), 'M', 25, 16.7], 'cs-ess': [`${AXES}M5 7H33`, 'M5 22Q10 12 33 11.5M29 7V11.5'],
  'cs-rl': ['M18 2V24M3 13H33', 'M5 13H11Q17 12 24 3M11 13Q17 14 24 23M14 11l4 4M18 11l-4 4'], 'cs-bode': [AXES, 'M6 7H16L31 20M16 7V22'], 'cs-comp': ['M2 10H7M19 10H34M27 10V12M27 21V24', `${RES(7, 10)}M7 10V3H11.5M14.5 3H19V10M11.5 1V5M14.5 1V5M24.5 12H29.5V21H24.5Z`], 'cs-pid': ['M9 3V23M18 3V23M27 3V23', `${circ(9, 9, 3)}${circ(18, 17, 3)}${circ(27, 7, 3)}`],
  'ps-abcd': ['M10 5H26V21H10Z', 'M2 9H10M2 17H10M26 9H34M26 17H34', 'AB', 18, 16.5], 'ps-ferranti': ['M5 24L10 6L15 24M6.5 18H13.5M6 9H14M27 24L30 12L33 24', 'M14 9Q22 15 28 5M25 5.5L28 5L28.5 8'], 'ps-gs': ['M18 6L7 20H29Z', `${circ(18, 6, 3.4)}${circ(7, 20, 3.4)}${circ(29, 20, 3.4)}`],
  'ps-fault': ['M2 7H34M2 24H34', 'M20 7L14 15H20L15 24M15 24l.4 -4M15 24l3.6 -2'], 'ps-relay': [AXES, 'M9 4Q10 18 32 19'], 'ps-swing': [AXES, 'M5 17Q11 -3 17 11T27 11T33 11'], 'ps-lfc': ['M4 15a14 12 0 0 1 28 0M4 15H8M28 15H32M18 3V6.5', 'M18 15L24 6.5', 'Hz', 18, 24.5],
  'ms-wheat': [BRIDGE, `${circ(18, 13, 4.5)}M18 2V8.5M18 17.5V24`, 'G', 18, 16], 'ms-kelvin': ['M3 21H33M3 21L14 5M33 21L22 5M14 5H22', `${circ(18, 13, 3.8)}M18 5V9.2M10 11L14 13M26 11L22 13`], 'ms-maxwell': [BRIDGE, COIL(12, 11), 'L', 18, 20.5], 'ms-schering': [BRIDGE, 'M16 8V18M20 8V18M12 13H16M20 13H24'],
  'ms-energy': ['M6 3H30V23H6Z', 'M10 7H26V12H10ZM14 7V12M18 7V12M22 7V12M10 18a8 2.4 0 1 0 16 0a8 2.4 0 1 0 -16 0'], 'ms-ct': ['M1 13H35', `${circ(18, 13, 8)}${circ(18, 13, 4.5)}M14 20V25M22 20V25`], 'ms-lvdt': ['M2 19H34M12 16.5H24V21.5H12Z', `${COIL(12, 8)}${COIL(4, 8, 2)}${COIL(24, 8, 2)}`],
  'ms-strain': ['M4 3V23M4 9H33L32 13H4', 'M10 20V16H13V20H16V16H19V20H22V16H25V20'], 'ms-temp': ['M14 15V5a3.5 3.5 0 0 1 7 0V15a5.5 5.5 0 1 1 -7 0', 'M17.5 19V8M26 6H31M26 11H29M26 16H31'], 'ms-daq': [SINE(3, 13, 30, 9), 'M6 13V7M10 13V5M14 13V7M22 13V19M26 13V21M30 13V19'],
}
export default function ExpIcon({ id }: { id: string }) {
  const a = ART[id]; if (!a) return null
  return <svg viewBox="0 0 36 26" className="ex-ico" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={a[0]} stroke="#b9c6dc" strokeWidth="1.6" /><path d={a[1]} stroke="#ff9a4d" strokeWidth="1.9" />
    {a[2] && <text x={a[3]} y={a[4]} textAnchor="middle" fontSize={a[2].length > 1 ? 8.5 : 10} fontWeight="800" fill="#fff">{a[2]}</text>}</svg>
}
