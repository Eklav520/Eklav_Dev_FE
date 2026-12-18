/* Guided experiments for the Mechanical Engineering virtual labs. */

export type MechLab = 'cad' | 'sim'
export interface MechExperiment {
  id: string
  lab: MechLab
  title: string
  aim: string
  level: 'Beginner' | 'Intermediate' | 'Advanced'
  minutes: number
  theory: string[]
  procedure: string[]
}

export const MECH_EXPERIMENTS: MechExperiment[] = [
  /* ── CAD Design Lab ── */
  {
    id: 'cad-spur', lab: 'cad', level: 'Beginner', minutes: 20,
    title: 'Spur Gear Design',
    aim: 'Model an involute spur gear of module 2 mm, 24 teeth, 20 mm face width and 20 mm bore, and record its gear-tooth proportions.',
    theory: [
      'Pitch circle diameter d = m × Z. Addendum = m, dedendum = 1.25 m, so outside diameter dₐ = m(Z + 2) and root diameter d_f = m(Z − 2.5).',
      'Base circle d_b = d cos φ, where φ is the pressure angle (20° full-depth). The tooth flank is an involute of the base circle, which keeps the velocity ratio constant while teeth mesh.',
      'Circular pitch p = π m; tooth thickness on the pitch circle = p / 2.',
    ],
    procedure: [
      'Open Components Library → Gear and add a spur gear.',
      'In Model Properties set Module = 2, Teeth = 24, Face width = 20 and Bore = 20.',
      'Choose the material Steel (AISI 1045) and note the mass.',
      'Open the Analysis tab and record pitch, outside, root and base diameters.',
      'Save, then submit the experiment.',
    ],
  },
  {
    id: 'cad-bracket', lab: 'cad', level: 'Beginner', minutes: 25,
    title: 'Sketch & Extrude a Mounting Bracket',
    aim: 'Draw a 2-D profile with at least two bolt holes and extrude it into a solid mounting bracket.',
    theory: [
      'Most prismatic parts are made from a closed 2-D sketch swept along a straight line (extrusion).',
      'The largest closed shape becomes the outline; closed shapes drawn completely inside it become through-holes.',
      'Volume = profile area × extrude depth, so mass = ρ × A × t.',
    ],
    procedure: [
      'Click Sketch → Rectangle (or Line for an L-profile) and draw the outline on the grid.',
      'Use Circle to draw two holes inside the outline.',
      'Click Extrude, set the depth (e.g. 10 mm) and finish.',
      'Check the mass in Model Properties and the overall size in the Drawing tab.',
    ],
  },
  {
    id: 'cad-shaft', lab: 'cad', level: 'Intermediate', minutes: 25,
    title: 'Stepped Shaft by Revolve',
    aim: 'Create a stepped transmission shaft by revolving a half-profile about its axis.',
    theory: [
      'Axisymmetric parts (shafts, pulleys, bushes) are modelled by revolving a half cross-section about the axis.',
      'Shoulders locate bearings and gears axially; the step ratio D/d is usually kept below 1.2–1.5 to limit stress concentration.',
      'In the sketch, X is the radius and Y is the axial length — keep the profile on the X ≥ 0 side.',
    ],
    procedure: [
      'Click Sketch → Line and draw the half-profile starting on the axis (X = 0) with at least two different radii.',
      'Close the profile back to the axis.',
      'Click Revolve with angle 360°.',
      'Record the volume and mass, and view the drawing.',
    ],
  },
  {
    id: 'cad-bevel', lab: 'cad', level: 'Advanced', minutes: 40,
    title: 'Design and Assembly of Bevel Gear',
    aim: 'Design a bevel gear and assemble it on a shaft supported by two ball bearings on a base frame.',
    theory: [
      'Bevel gears transmit power between intersecting shafts. Each gear is cut on a pitch cone of angle δ; for a pair, δ₁ + δ₂ = shaft angle (usually 90°).',
      'For a 90° pair, tan δ₁ = Z₁ / Z₂. A 1 : 1 pair (mitre gears) has δ = 45°.',
      'Bearing bore must match the shaft diameter; the gear bore is fitted to the shaft and located by a key.',
    ],
    procedure: [
      'Start from the base frame provided (base plate, two supports and shaft).',
      'Add a bevel gear (m = 2, Z = 24, cone angle 45°) with bore equal to the shaft diameter.',
      'Add two ball bearings whose bore equals the shaft diameter and place them in the supports.',
      'Use the Assembly tab to position the parts; check the Analysis tab for interference.',
      'Generate the drawing and report, then submit.',
    ],
  },
  {
    id: 'cad-fasteners', lab: 'cad', level: 'Beginner', minutes: 15,
    title: 'Bolted Joint — Bolt, Washer & Nut',
    aim: 'Model a matching M10 bolt, plain washer and hex nut and assemble them on a common axis.',
    theory: [
      'ISO metric hex bolt: width across flats ≈ 1.5 d, head height ≈ 0.65 d; hex nut height ≈ 0.8 d.',
      'Plain washer: inner diameter slightly larger than d (10.5 mm for M10), outer ≈ 2 d.',
      'Bolt length is chosen so at least two threads stick out beyond the nut.',
    ],
    procedure: [
      'Add a hex bolt (M10, length 40) from the Components Library.',
      'Add a washer and a hex nut sized for M10.',
      'Move the washer and nut onto the bolt axis using the Assembly tab.',
      'Record the mass of the joint and submit.',
    ],
  },

  /* ── Machine Simulation Lab ── */
  {
    id: 'sim-simple', lab: 'sim', level: 'Beginner', minutes: 15,
    title: 'Simple Gear Train — Speed Ratio',
    aim: 'Find the speed ratio and output torque of a two-gear train driven by an electric motor.',
    theory: [
      'For two meshing gears, n₁ Z₁ = n₂ Z₂, so the speed ratio i = n₁ / n₂ = Z₂ / Z₁. The driven gear turns the opposite way.',
      'Power is transmitted with a small loss per mesh: P_out = η P_in. Torque T = 60 P / (2 π n), so slowing the shaft down increases torque.',
    ],
    procedure: [
      'Set Motor speed = 1500 rpm and Power = 1.5 kW.',
      'Use a 20-tooth driver and a 40-tooth driven gear.',
      'Run the simulation and note the output speed, torque and direction.',
      'Verify i = Z₂ / Z₁ = 2 by hand and submit.',
    ],
  },
  {
    id: 'sim-idler', lab: 'sim', level: 'Beginner', minutes: 20,
    title: 'Gear Train — Speed Ratio & Torque Analysis (Idler)',
    aim: 'Study the effect of an idler gear on the speed ratio, direction of rotation and torque of a gear train.',
    theory: [
      'In a simple gear train the overall ratio depends only on the first and last gears: i = Z_last / Z_first. Intermediate (idler) gears do not change the ratio.',
      'Each idler reverses the direction once, so an odd number of gears gives the same direction at input and output.',
      'Every extra mesh and shaft adds friction, lowering the overall efficiency.',
    ],
    procedure: [
      'Build Motor → Gear 1 (Z = 20) → Gear 2 (Z = 40) → Gear 3 (Z = 20).',
      'Set the motor to 1500 rpm, 1.57 kW.',
      'Run the simulation; note the speed and direction of each gear.',
      'Remove the idler and compare the direction and efficiency.',
    ],
  },
  {
    id: 'sim-compound', lab: 'sim', level: 'Intermediate', minutes: 25,
    title: 'Compound Gear Train — Speed Reduction',
    aim: 'Design a compound gear train that reduces 1440 rpm to below 180 rpm (ratio ≥ 8 : 1).',
    theory: [
      'In a compound train two gears are fixed on the same intermediate shaft, so the stage ratios multiply: i = (Z₂/Z₁) × (Z₄/Z₃).',
      'Compound trains give large reductions in a small space, which is how gearboxes are built.',
    ],
    procedure: [
      'Add a driver gear and a driven gear.',
      'Use “Gear on same shaft” to add a small gear on the driven gear’s shaft, then mesh a large gear with it.',
      'Adjust the tooth counts until the overall ratio is at least 8 : 1.',
      'Run the simulation and record output speed and torque.',
    ],
  },
  {
    id: 'sim-belt', lab: 'sim', level: 'Intermediate', minutes: 20,
    title: 'Belt & Pulley Drive',
    aim: 'Analyse a V-belt drive between two pulleys and compare it with a gear drive.',
    theory: [
      'For an open belt drive without slip, n₁ D₁ = n₂ D₂, so i = D₂ / D₁. Both pulleys turn the same way.',
      'V-belts have lower efficiency (about 95–97 %) than gears (about 98–99 % per mesh) because of creep and bending losses.',
    ],
    procedure: [
      'Add a driver pulley (D = 100 mm) and connect a driven pulley (D = 250 mm) with a belt.',
      'Run the simulation and record the speed, torque and efficiency.',
      'Compare with a gear pair of the same ratio.',
    ],
  },
  {
    id: 'sim-load', lab: 'sim', level: 'Advanced', minutes: 25,
    title: 'Motor Sizing under Load',
    aim: 'Select a motor power so that a gear train can drive a 40 N·m load without overloading the motor.',
    theory: [
      'Required output power P = 2 π n T / 60. Input power = P / η_total.',
      'If the load torque is more than the available output torque, the motor is overloaded and will stall or overheat.',
    ],
    procedure: [
      'Build a reduction train with a ratio of about 3 : 1.',
      'Set Load torque = 40 N·m in the Loads section.',
      'Run the simulation; if overloaded, increase the motor power or the ratio.',
      'Record the minimum motor power that works.',
    ],
  },
]

export const mechExp = (id?: string) => MECH_EXPERIMENTS.find(e => e.id === id)
