/* Step-by-step guidance for the CAD experiments. Each list lines up one-to-one with the
   checklist from cadChecks(): step k is complete when check k passes. `target` names the
   buttons to make glow while the step is the current one. */

export type StepTarget =
  | 'lib:gear' | 'lib:bevel' | 'lib:shaft' | 'lib:bearing' | 'lib:bolt' | 'lib:nut' | 'lib:washer'
  | 'sk:line' | 'sk:rect' | 'sk:circle' | 'cr:extrude' | 'cr:revolve' | 'tab:assembly' | 'props'

export interface CadStep { title: string; how: string; why: string; target?: StepTarget[] }

export const CAD_STEPS: Record<string, CadStep[]> = {
  'cad-spur': [
    { title: 'Add a spur gear', target: ['lib:gear'], how: 'In the Components Library, click Gear. The gear appears in the viewport and is selected.', why: 'Library parts are parametric: the involute tooth shape is generated from the module m and the number of teeth Z.' },
    { title: 'Set module 2 mm and 24 teeth', target: ['props'], how: 'With the gear selected, set Module (m) = 2 and Teeth (Z) = 24 in Model Properties.', why: 'Pitch diameter d = m × Z = 2 × 24 = 48 mm.' },
    { title: 'Set the face width to 20 mm', target: ['props'], how: 'Set Face width = 20 in the Dimensions list.', why: 'Face width is usually 8–12 × module; 20 mm = 10 m.' },
    { title: 'Set the bore to 20 mm', target: ['props'], how: 'Set Bore dia = 20. Then open the Analysis tab to read the gear diameters.', why: 'The bore is the hole that fits the 20 mm shaft.' },
  ],
  'cad-bracket': [
    { title: 'Sketch the outline and extrude it', target: ['sk:rect', 'cr:extrude'], how: 'Click Sketch → Rect and drag on the grid (or use Line for an L-shape). Click Finish to extrude it.', why: 'A prismatic part = closed 2-D profile × extrude depth.' },
    { title: 'Add two bolt holes', target: ['sk:circle'], how: 'Select the part → Edit sketch, choose Circle and draw two circles inside the outline, then Finish.', why: 'Closed shapes inside the outline become through-holes.' },
    { title: 'Extrude at least 5 mm deep', target: ['props'], how: 'Select the part and set Extrude depth to 5 mm or more.', why: 'Volume = profile area × depth, so mass = ρ × A × t.' },
  ],
  'cad-shaft': [
    { title: 'Sketch a half-profile and revolve it', target: ['cr:revolve'], how: 'Click Create → Revolve: a sketch opens with the Line tool. Start on the axis (X = 0), draw the outline of one half of the shaft and close it back to the axis. Click Finish.', why: 'Shafts, pulleys and bushes are axisymmetric: revolve a half-section about the axis.' },
    { title: 'Give it at least two diameters', target: ['sk:line'], how: 'The profile needs steps: at least two different X values (radii) along its length. Use Edit sketch if needed.', why: 'Shoulders locate bearings and gears; keep D/d below about 1.2–1.5.' },
    { title: 'Revolve a full 360°', target: ['props'], how: 'Select the part and set Revolve angle = 360.', why: 'A partial revolve gives a sector, not a complete shaft.' },
  ],
  'cad-bevel': [
    { title: 'Add a bevel gear', target: ['lib:bevel'], how: 'Click Bevel in the Components Library. Keep m = 2, Z = 24 and cone angle 45°.', why: 'A 45° cone angle on both gears gives a 1 : 1 pair at 90° (mitre gears).' },
    { title: 'Shaft is present', target: ['lib:shaft'], how: 'The base frame already has a Ø20 mm shaft between the two supports.', why: 'The shaft carries the gear and runs in the two bearings.' },
    { title: 'Add two ball bearings', target: ['lib:bearing'], how: 'Click Bearing twice. Bearing 6204 is d 20 × D 47 × B 14 mm — the default size.', why: 'One bearing in each support holds the shaft and lets it turn freely.' },
    { title: 'Match the gear bore to the shaft', target: ['props'], how: 'Select the bevel gear and set Bore dia = 20 mm (the shaft diameter).', why: 'The gear is fitted to the shaft and held by a key.' },
    { title: 'Match the bearing bores to the shaft', target: ['props'], how: 'Select each bearing and check Bore (d) = 20 mm.', why: 'Bearing bore = shaft diameter, or the bearing will not fit.' },
    { title: 'Put the gear and bearings on the shaft axis', target: ['tab:assembly'], how: 'Open the Assembly tab, select a part and click Coaxial next to Shaft. Then slide it along X: bearings at X = −95 and X = 25 (inside the supports), the gear at X = 80.', why: 'Coaxial parts share the same centre line, so the shaft can pass through all of them.' },
  ],
  'cad-fasteners': [
    { title: 'Add a bolt, washer and nut', target: ['lib:bolt', 'lib:washer', 'lib:nut'], how: 'Click Bolt, Washer and Nut in the Components Library. The two plates to clamp are already in place.', why: 'A bolted joint clamps the plates between the bolt head and the nut.' },
    { title: 'Match the nut to the bolt', target: ['props'], how: 'Select the nut and set Nominal dia (M) = 10, the same as the bolt.', why: 'An M10 nut only fits an M10 bolt.' },
    { title: 'Give the washer a clearance fit', target: ['props'], how: 'Select the washer and set Inner dia = 10.5 mm (bolt + 0.5 mm, at most + 1.5 mm).', why: 'The washer hole is slightly bigger than the bolt so it slides on.' },
    { title: 'Put the washer and nut on the bolt axis', target: ['tab:assembly'], how: 'First put the bolt through the plate holes: select it and set X = 0, Y = 0, Z = 0. Then in the Assembly tab select the washer → Coaxial with the bolt and set Z = 26.5 (top of the plates); do the same for the nut at Z = 28.5.', why: 'All three parts must share the bolt axis for the joint to assemble.' },
  ],
}
