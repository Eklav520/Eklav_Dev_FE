/* Guided experiments for the Mechanical Engineering virtual labs. */

export type MechLab = 'cad' | 'sim' | 'thermal' | 'cnc'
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
  /* ── Thermal & CFD Lab ── */
  {
    id: 'th-fins', lab: 'thermal', level: 'Beginner', minutes: 20,
    title: 'Heat Sink — Effect of Number of Fins',
    aim: 'Find how many fins an aluminium heat sink needs to keep a 100 W source below 65 °C with 5 m/s cooling air, and see what it costs in pressure drop.',
    theory: [
      'Heat flows from the source through the base into the fins and is carried away by convection: Q = h A_eff (T_b − T_air), where A_eff = A_unfinned + η_f N A_fin.',
      'More fins add surface area, but they also narrow the channels, which raises the air velocity and the pressure drop the fan must overcome.',
      'The air warms up as it passes through the fins (Q = ṁ c_p ΔT_air), so the downstream end of the sink runs hotter.',
    ],
    procedure: [
      'Keep the starting design (9 fins, 40 mm tall, 2 mm thick, 5 m/s air) and press Run Simulation.',
      'Increase the fin count step by step (e.g. 11, 13, 15) and run each case.',
      'Stop when the maximum temperature falls below 65 °C.',
      'Compare the pressure drop of the best design with the starting design in the Results tab.',
    ],
  },
  {
    id: 'th-velocity', lab: 'thermal', level: 'Intermediate', minutes: 20,
    title: 'Forced Convection — Effect of Air Velocity',
    aim: 'Study how the inlet air velocity changes the heat-transfer coefficient, the heat-sink temperature and the pressure drop.',
    theory: [
      'For laminar flow over a plate, Nu = 0.664 Re^½ Pr^⅓ with Re = V L / ν, so h grows roughly with √V.',
      'Pressure drop grows faster — between V¹·⁵ and V² — so the fan power (Δp × flow) rises steeply.',
      'Doubling the velocity therefore gives diminishing returns in temperature for a large increase in fan power.',
    ],
    procedure: [
      'Keep the geometry and power fixed.',
      'Run the simulation at 1 or 2 m/s, then at 5 m/s, then at 8 m/s or more.',
      'Record h, maximum temperature and pressure drop for each run.',
      'Plot (Results tab) and comment on the trend.',
    ],
  },
  {
    id: 'th-material', lab: 'thermal', level: 'Intermediate', minutes: 15,
    title: 'Fin Material — Aluminium, Copper and Steel',
    aim: 'Compare the fin efficiency and base temperature of thin, tall fins made of aluminium, copper and steel.',
    theory: [
      'Fin parameter m = √(2h / k t). Fin efficiency η_f = tanh(m L_c) / (m L_c), with corrected length L_c = H + t/2.',
      'A low thermal conductivity k makes m L_c large, so the fin tip stays close to the air temperature and most of the fin does little work.',
      'Copper (k ≈ 398 W/m·K) is the most efficient but is 3.3 × heavier than aluminium (k ≈ 167 W/m·K).',
    ],
    procedure: [
      'Keep fin height, thickness, velocity and power fixed.',
      'Run with Aluminium, then Copper, then Steel.',
      'Compare the fin efficiency, the tip temperature and the heat-sink mass.',
    ],
  },
  {
    id: 'th-natural', lab: 'thermal', level: 'Beginner', minutes: 15,
    title: 'Natural vs Forced Convection',
    aim: 'Compare a fan-cooled heat sink with the same heat sink cooled by natural convection, and find the safe power without a fan.',
    theory: [
      'In natural convection the air is moved only by buoyancy, giving h ≈ 3–10 W/m²·K compared with 20–100 W/m²·K with a fan.',
      'For vertical parallel fins the Elenbaas correlation applies: Nu_s = [576/El² + 2.873/√El]^−½ with El = Ra_s s / L.',
      'Without a fan, closely spaced fins choke the flow — the optimum spacing is much wider than for forced convection.',
    ],
    procedure: [
      'Run the starting design with forced convection (5 m/s).',
      'Switch Analysis Type to Natural convection and run again at the same power.',
      'Lower the heat-source power until the base stays below 85 °C, and run.',
    ],
  },
  {
    id: 'th-mesh', lab: 'thermal', level: 'Advanced', minutes: 15,
    title: 'Mesh Independence Study',
    aim: 'Solve the fin conduction equation on coarse, medium and fine meshes and show the solution converges to the exact result.',
    theory: [
      'The fin equation d²θ/dx² = m² θ is solved by central finite differences; the error falls as the square of the element size (second-order).',
      'A result is mesh-independent when refining the mesh no longer changes it noticeably — the usual target is below 0.1–1 %.',
      'The exact solution θ/θ_b = cosh m(L−x) / cosh mL lets you measure the error directly.',
    ],
    procedure: [
      'Start with the Coarse mesh and run.',
      'Repeat with Medium and Fine meshes.',
      'Compare the fin efficiency and the error against the exact solution.',
    ],
  },

  /* ── Manufacturing / CNC Lab ── */
  {
    id: 'cnc-face-turn', lab: 'cnc', level: 'Beginner', minutes: 20,
    title: 'Facing and Plain Turning',
    aim: 'Face 1 mm off an Ø40 aluminium bar and turn it down to Ø30 over 50 mm, choosing a spindle speed that gives the correct cutting speed.',
    theory: [
      'Cutting speed V_c = π D N / 1000 (m/min). Each material and tool has a recommended range; for aluminium with carbide it is about 200–600 m/min.',
      'Machining time for one pass t = L / (f N), where f is the feed in mm/rev.',
      'The number of roughing passes = radial stock ÷ depth of cut, rounded up.',
    ],
    procedure: [
      'Select Facing (1 mm) and Plain Turning (Ø30 × 50).',
      'Press Run Simulation and watch the warning about cutting speed.',
      'Change the spindle speed so V_c lies in the recommended range.',
      'Run the program to the end and record the machining time and material removed.',
    ],
  },
  {
    id: 'cnc-step', lab: 'cnc', level: 'Beginner', minutes: 20,
    title: 'Step Turning with Chamfer',
    aim: 'Produce a stepped shaft with Ø32 × 60 and Ø25 × 30 sections and a 1 × 45° chamfer, with a surface finish of Ra ≤ 3.2 µm.',
    theory: [
      'Step turning removes material in stages; each step starts from the diameter left by the previous one.',
      'Theoretical roughness Ra ≈ f² / (32 r), where r is the tool nose radius (0.8 mm here).',
      'A chamfer removes the sharp edge and guides the part into mating components.',
    ],
    procedure: [
      'Enable Plain Turning, Step Turning and Chamfer.',
      'Set the diameters and lengths given in the aim.',
      'Pick a feed that gives Ra ≤ 3.2 µm.',
      'Run the program to the end and check the tool path.',
    ],
  },
  {
    id: 'cnc-finish', lab: 'cnc', level: 'Intermediate', minutes: 25,
    title: 'Feed vs Surface Finish and Machining Time',
    aim: 'Achieve a fine N6 finish (Ra ≤ 0.8 µm) with a finishing pass while keeping the total machining time under 3 minutes.',
    theory: [
      'Roughness rises with the square of the feed, so halving the feed gives a four-times smoother surface — but doubles the time of that pass.',
      'Practice is to rough at a high feed and finish with a light (≈ 0.3 mm) pass at a low feed.',
      'Ra 0.8 µm (N6) is typical for bearing seats; Ra 3.2 µm (N8) for general turned surfaces.',
    ],
    procedure: [
      'Enable Finishing pass.',
      'Run the program with 3 or more different finishing feeds (e.g. 0.2, 0.14, 0.1 mm/rev).',
      'Compare Ra and machining time for each run in the Process Sheet.',
      'Choose the fastest set-up that meets Ra ≤ 0.8 µm.',
    ],
  },
  {
    id: 'cnc-steel', lab: 'cnc', level: 'Advanced', minutes: 25,
    title: 'Cutting Speed, Power and Tool Life — Mild Steel',
    aim: 'Turn a mild-steel bar within the spindle power rating and the recommended cutting speed, keeping tool wear under 25 % for the part.',
    theory: [
      'Cutting force F_c = k_c · a_p · f, with specific cutting force k_c = k_c1 · h^−m_c (≈ 1600 N/mm² for EN8).',
      'Cutting power P_c = F_c · V_c / 60 000 (kW); the spindle must supply P_c / η.',
      'Taylor tool-life equation V T^n = C: a small rise in cutting speed shortens tool life sharply (n ≈ 0.25 for carbide).',
    ],
    procedure: [
      'Note the warnings for the starting set-up (speed too high, spindle overloaded).',
      'Reduce the spindle speed so V_c is 150–250 m/min.',
      'Reduce the depth of cut or feed until the power is within 7.5 kW.',
      'Run the program to the end and record tool wear and power.',
    ],
  },
  {
    id: 'cnc-groove', lab: 'cnc', level: 'Intermediate', minutes: 20,
    title: 'Grooving and Parting-Off',
    aim: 'Cut a 4 mm wide groove down to Ø26 and part off a 55 mm long component.',
    theory: [
      'A groove wider than the tool is cut in several overlapping plunges.',
      'Grooving and parting tools are weak in bending, so feeds are kept low (0.05–0.1 mm/rev) and a short dwell cleans the bottom of the groove.',
      'Parting is done last and close to the chuck to keep the work rigid.',
    ],
    procedure: [
      'Enable Grooving and Parting.',
      'Set the groove width 4 mm, bottom Ø26, and the part length 55 mm.',
      'Run the program and watch the tool changes (T02, T03) in the G-code.',
      'Confirm the part drops off at the end.',
    ],
  },
  {
    id: 'cnc-thread', lab: 'cnc', level: 'Advanced', minutes: 25,
    title: 'External Threading — M20 × 1.5',
    aim: 'Cut an M20 × 1.5 external thread 18 mm long on the end of a mild-steel shaft using a G92 threading cycle.',
    theory: [
      'Metric thread depth (external) ≈ 0.6134 × pitch; for 1.5 mm pitch that is 0.92 mm per side.',
      'The tool must advance exactly one pitch per revolution, so the feed in mm/min = rpm × pitch — threading is done at reduced speed.',
      'The depth is taken in several passes that get shallower (degressive infeed) to keep the cutting force steady.',
    ],
    procedure: [
      'Turn the end section to Ø20 × 25 and add a chamfer to start the thread.',
      'Enable Threading with pitch 1.5 mm and length 18 mm.',
      'Lower the spindle speed so rpm × pitch ≤ 2000 mm/min.',
      'Run the program and read the G92 passes in the G-code.',
    ],
  },
]

export const mechExp = (id?: string) => MECH_EXPERIMENTS.find(e => e.id === id)
