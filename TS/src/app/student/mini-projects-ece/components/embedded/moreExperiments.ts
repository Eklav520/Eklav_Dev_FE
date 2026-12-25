/* ECE → Embedded Systems Lab: more experiments (same format as ./experiments.ts). */
import type { Dev } from './arduino'
import type { EmbExperiment } from './experiments'

const led = (id: string, pin: number, color: string, label: string): Dev => ({ k: 'led', id, pin, color, label })
const UNO = 'Arduino Uno'

export const MORE_EMB: EmbExperiment[] = [
  {
    id: 'emb-chaser', lab: 'embedded', title: 'LED Chaser (Running Lights)', short: 'LED Chaser', level: 'Basic', minutes: 15,
    aim: 'Drive six LEDs as a back-and-forth running light using an array of pins and for loops.',
    apparatus: [UNO, '6 LEDs', '6 × 220 Ω resistors', 'Breadboard and jumper wires'],
    theory: 'Storing the LED pins in an array lets one for loop handle every LED. Lighting each LED in turn for a fixed time, first forwards and then backwards, makes the light appear to move (the "Knight Rider" effect). One full sweep of 6 LEDs out and 4 back at 100 ms per step takes 1 s, so each end LED blinks once per second.',
    procedure: ['Read the sketch: LEDS[] holds the pins 2–7.', 'Run the simulation and watch the light run out and back.', 'Read the step time of a middle LED in the Simulation tab.', 'Change STEP_MS to 50 and see the sweep get twice as fast.', 'Record the observations and submit.'],
    observe: ['The light moves 2 → 7 and back to 2.', 'One full sweep takes 10 steps × 100 ms = 1 s.'],
    hw: [2, 3, 4, 5, 6, 7].map((p, i) => led(`l${i + 1}`, p, ['#ef4444', '#f97316', '#facc15', '#22c55e', '#3b82f6', '#a855f7'][i], `LED${i + 1}`)),
    code: `const int LEDS[6] = {2, 3, 4, 5, 6, 7};
const int STEP_MS = 100;

void setup() {
  for (int i = 0; i < 6; i++) {
    pinMode(LEDS[i], OUTPUT);
  }
}

void flash(int i) {
  digitalWrite(LEDS[i], HIGH);
  delay(STEP_MS);
  digitalWrite(LEDS[i], LOW);
}

void loop() {
  for (int i = 0; i < 6; i++) flash(i);     // forwards
  for (int i = 4; i > 0; i--) flash(i);     // backwards
}
`,
  },
  {
    id: 'emb-bincount', lab: 'embedded', title: '4-Bit Binary Counter on LEDs', short: 'Binary Counter (LEDs)', level: 'Basic', minutes: 15,
    aim: 'Show a counter 0–15 in binary on four LEDs and step it with a push button.',
    apparatus: [UNO, '4 LEDs + 220 Ω resistors', 'Push button'],
    theory: 'Each LED shows one bit of the count: LED0 is bit 0 (weight 1) and LED3 bit 3 (weight 8). The bit is taken with (count >> i) & 1. The button uses the internal pull-up, so it reads LOW when pressed; the sketch counts the HIGH → LOW change (an edge), not the level, and waits for a short debounce. The count wraps from 15 to 0 because it is kept modulo 16.',
    procedure: ['Read the sketch: showBinary() writes the four bits.', 'Run it: the count also advances by itself every second so you can watch it.', 'Press SW1 and see the count step by one.', 'Compare the LEDs with the binary value printed on the serial monitor.', 'Record the binary patterns for 5, 10 and 15 and submit.'],
    observe: ['5 → 0101, 10 → 1010, 15 → 1111.', 'After 15 the counter wraps to 0.'],
    hw: [led('b0', 8, '#22c55e', 'Bit 0'), led('b1', 9, '#22c55e', 'Bit 1'), led('b2', 10, '#22c55e', 'Bit 2'), led('b3', 11, '#22c55e', 'Bit 3'), { k: 'button', id: 'btn', pin: 2, pull: 'up', label: 'SW1' }],
    code: `const int BIT_PINS[4] = {8, 9, 10, 11};
const int BUTTON = 2;

int count = 0;
int lastButton = HIGH;
unsigned long lastTick = 0;

void showBinary(int n) {
  for (int i = 0; i < 4; i++) {
    digitalWrite(BIT_PINS[i], (n >> i) & 1);
  }
  Serial.print("count = ");
  Serial.print(n);
  Serial.print("  binary = ");
  for (int i = 3; i >= 0; i--) Serial.print((n >> i) & 1);
  Serial.println();
}

void setup() {
  for (int i = 0; i < 4; i++) pinMode(BIT_PINS[i], OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  Serial.begin(9600);
  showBinary(count);
}

void loop() {
  int b = digitalRead(BUTTON);
  bool pressed = (lastButton == HIGH && b == LOW);
  lastButton = b;
  if (pressed || millis() - lastTick >= 1000) {
    lastTick = millis();
    count = (count + 1) % 16;
    showBinary(count);
    delay(30);   // debounce
  }
}
`,
  },
  {
    id: 'emb-reaction', lab: 'embedded', title: 'Reaction Time Tester', short: 'Reaction Timer', level: 'Intermediate', minutes: 20,
    aim: 'Measure a person\'s reaction time: an LED lights after a random delay and the time until the button is pressed is shown in milliseconds.',
    apparatus: [UNO, 'LED + 220 Ω on pin 13', 'Push button on pin 2'],
    theory: 'millis() returns the milliseconds since start-up. The sketch waits a random 1–4 s (random() with randomSeed), lights the LED and stores the time; when the button is pressed it prints the difference. Pressing before the LED lights is a false start. A typical human reaction time is 200–300 ms. If nobody presses within 3 s the round times out, so the program never gets stuck.',
    procedure: ['Run the sketch and read the instructions on the serial monitor.', 'When the LED lights, press SW1 as fast as you can (hold the button in the simulator).', 'Note five reaction times and take the average.', 'Press before the LED lights to see the false-start message.', 'Submit your observations.'],
    observe: ['The LED lights after a random 1–4 s.', 'Reaction time is printed in ms; no press gives "Too slow".'],
    hw: [led('go', 13, '#22c55e', 'GO'), { k: 'button', id: 'btn', pin: 2, pull: 'up', label: 'SW1' }],
    code: `const int LED = 13;
const int BUTTON = 2;

void setup() {
  pinMode(LED, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  Serial.begin(9600);
  randomSeed(analogRead(A5));
  Serial.println("Reaction tester: press SW1 when the LED lights");
}

void loop() {
  digitalWrite(LED, LOW);
  unsigned long wait = random(1000, 4000);
  unsigned long t0 = millis();
  while (millis() - t0 < wait) {
    if (digitalRead(BUTTON) == LOW) {
      Serial.println("False start! Wait for the LED.");
      delay(1000);
      return;
    }
  }
  digitalWrite(LED, HIGH);
  unsigned long start = millis();
  while (digitalRead(BUTTON) == HIGH) {
    if (millis() - start > 3000) {
      Serial.println("Too slow (no press in 3 s)");
      digitalWrite(LED, LOW);
      delay(1000);
      return;
    }
  }
  Serial.print("Reaction time: ");
  Serial.print(millis() - start);
  Serial.println(" ms");
  digitalWrite(LED, LOW);
  delay(1500);
}
`,
  },
  {
    id: 'emb-fan', lab: 'embedded', title: 'Temperature-Controlled Fan (PWM)', short: 'Temperature-Controlled Fan', level: 'Intermediate', minutes: 20,
    aim: 'Control the speed of a fan (shown by a PWM LED) from the temperature measured by an LM35 sensor.',
    apparatus: [UNO, 'LM35 on A0', 'Fan driver (LED on PWM pin 9 stands for the motor)'],
    theory: 'The LM35 gives 10 mV/°C, so T = ADC × 5000 / 1023 / 10. Below 25 °C the fan is off; from 25 °C to 40 °C its speed rises linearly (map() turns the temperature into a PWM value 80–255, because a motor needs a minimum duty to start); above 40 °C it runs at full speed. analogWrite() sets the PWM duty cycle on pin 9. With a real motor a transistor or MOSFET and a flyback diode drive it.',
    procedure: ['Run the sketch and change the temperature with the LM35 slider.', 'Read temperature, PWM value and duty cycle on the serial monitor.', 'Record the duty cycle at 20, 25, 30, 35 and 40 °C.', 'Change the start temperature to 28 °C and repeat one reading.', 'Submit the observations.'],
    observe: ['Fan off below 25 °C.', 'Duty grows from about 31 % at 25 °C to 100 % at 40 °C.'],
    hw: [{ k: 'lm35', id: 'temp', pin: 14, label: 'LM35' }, led('fan', 9, '#38bdf8', 'Fan')],
    code: `const int SENSOR = A0;
const int FAN = 9;   // PWM pin

void setup() {
  pinMode(FAN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int adc = analogRead(SENSOR);
  float tempC = adc * 5000.0 / 1023.0 / 10.0;

  int pwm = 0;
  if (tempC >= 40) pwm = 255;
  else if (tempC >= 25) pwm = map((int)tempC, 25, 40, 80, 255);
  analogWrite(FAN, pwm);

  Serial.print("T = ");
  Serial.print(tempC, 1);
  Serial.print(" C   PWM = ");
  Serial.print(pwm);
  Serial.print("   duty = ");
  Serial.print(pwm * 100 / 255);
  Serial.println(" %");
  delay(500);
}
`,
  },
  {
    id: 'emb-parking', lab: 'embedded', title: 'Car Parking Sensor', short: 'Parking Sensor', level: 'Intermediate', minutes: 20,
    aim: 'Build a parking assistant: an ultrasonic sensor measures the distance and a buzzer beeps faster as the obstacle gets closer.',
    apparatus: [UNO, 'HC-SR04 (trig 9, echo 10)', 'Buzzer on pin 8', 'Red LED on pin 13'],
    theory: 'The HC-SR04 echo time gives the distance d = t × 0.0343 / 2 cm. The beep interval is made proportional to the distance (map 10–100 cm to 100–1000 ms): far away the beeps are slow, near they are fast, and below 10 cm the buzzer sounds continuously with the red LED on. This is how car parking sensors give feedback without the driver looking at a display.',
    procedure: ['Run the sketch and move the obstacle with the distance slider (turn on Sound).', 'Read the distance and the beep interval on the serial monitor.', 'Record the interval at 100, 60, 30 and 15 cm.', 'Check the continuous tone and LED below 10 cm.', 'Submit the observations.'],
    observe: ['Interval about 1000 ms at 100 cm, about 300 ms at 30 cm.', 'Below 10 cm: continuous tone and the LED on.'],
    hw: [{ k: 'sonar', id: 'sonar', trig: 9, echo: 10, label: 'HC-SR04' }, { k: 'buzzer', id: 'bz', pin: 8, label: 'Buzzer' }, led('stop', 13, '#ef4444', 'STOP')],
    code: `const int TRIG = 9;
const int ECHO = 10;
const int BUZZER = 8;
const int STOP_LED = 13;

float readDistance() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  long t = pulseIn(ECHO, HIGH);
  return t * 0.0343 / 2;
}

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(STOP_LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  float d = readDistance();
  Serial.print("Distance: ");
  Serial.print(d, 1);
  if (d < 10) {
    Serial.println(" cm   STOP!");
    digitalWrite(STOP_LED, HIGH);
    tone(BUZZER, 2000);
    delay(200);
    return;
  }
  digitalWrite(STOP_LED, LOW);
  int gap = map(constrain((int)d, 10, 100), 10, 100, 100, 1000);
  Serial.print(" cm   beep every ");
  Serial.print(gap);
  Serial.println(" ms");
  tone(BUZZER, 2000, 80);
  delay(gap);
}
`,
  },
  {
    id: 'emb-lcd-thermo', lab: 'embedded', title: 'Digital Thermometer with LCD', short: 'LCD Thermometer', level: 'Intermediate', minutes: 20,
    aim: 'Measure temperature with an LM35 and show it in °C and °F on a 16×2 LCD, with the minimum and maximum seen.',
    apparatus: [UNO, 'LM35 on A0', '16×2 LCD (RS 12, E 11, D4–D7 5, 4, 3, 2)'],
    theory: 'T(°C) = ADC × 500 / 1023 for the LM35 (10 mV/°C, 5 V reference); T(°F) = T × 9/5 + 32. Keeping the minimum and maximum in global variables makes a min/max thermometer. lcd.setCursor(col, row) places the text; printing a few spaces at the end clears characters left over from a longer previous value.',
    procedure: ['Run the sketch: row 0 shows °C and °F, row 1 the minimum and maximum.', 'Move the LM35 slider up and down and watch min/max update.', 'Check one reading by hand from the ADC value printed on the serial monitor.', 'Submit the observations.'],
    observe: ['30.0 °C is shown as 86.0 °F.', 'Min and max keep the lowest and highest temperature seen.'],
    hw: [{ k: 'lm35', id: 'temp', pin: 14, label: 'LM35' }, { k: 'lcd', id: 'lcd', pins: [12, 11, 5, 4, 3, 2], label: 'LCD 16×2' }],
    code: `#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 5, 4, 3, 2);
float tMin = 1000;
float tMax = -1000;

void setup() {
  lcd.begin(16, 2);
  Serial.begin(9600);
}

void loop() {
  int adc = analogRead(A0);
  float c = adc * 500.0 / 1023.0;
  float f = c * 9.0 / 5.0 + 32.0;
  if (c < tMin) tMin = c;
  if (c > tMax) tMax = c;

  lcd.setCursor(0, 0);
  lcd.print(c, 1);
  lcd.print("C  ");
  lcd.print(f, 1);
  lcd.print("F   ");
  lcd.setCursor(0, 1);
  lcd.print("Lo ");
  lcd.print(tMin, 1);
  lcd.print(" Hi ");
  lcd.print(tMax, 1);
  lcd.print("  ");

  Serial.print("ADC = ");
  Serial.print(adc);
  Serial.print("  T = ");
  Serial.println(c, 1);
  delay(500);
}
`,
  },
  {
    id: 'emb-dice', lab: 'embedded', title: 'Electronic Dice (7-Segment)', short: 'Electronic Dice', level: 'Intermediate', minutes: 15,
    aim: 'Build an electronic dice: pressing the button "rolls" and shows a random number 1–6 on a 7-segment display.',
    apparatus: [UNO, 'Common-cathode 7-segment display (a–g on pins 2–8)', 'Push button on pin 12'],
    theory: 'random(1, 7) returns a whole number from 1 to 6 with equal probability. A short animation of quickly changing numbers makes the roll look real. Each digit is stored as seven segment bits (a–g). Rolling many times and counting how often each face appears checks that the dice is fair: with N rolls each face should come up about N/6 times.',
    procedure: ['Run the sketch: it rolls once every 3 s by itself, or when you press SW1.', 'Read each result on the display and the serial monitor.', 'Let it roll 30 times and count each face from the serial log.', 'Compare the counts with 30 / 6 = 5.', 'Submit the observations.'],
    observe: ['Only the values 1–6 appear.', 'Over many rolls each face appears about equally often.'],
    hw: [{ k: 'seg7', id: 'seg', pins: [2, 3, 4, 5, 6, 7, 8], label: '7-segment' }, { k: 'button', id: 'btn', pin: 12, pull: 'up', label: 'ROLL' }],
    code: `const int SEG[7] = {2, 3, 4, 5, 6, 7, 8};
const int BUTTON = 12;
const byte FACES[7][7] = {
  {0,0,0,0,0,0,0},  // blank
  {0,1,1,0,0,0,0},  // 1
  {1,1,0,1,1,0,1},  // 2
  {1,1,1,1,0,0,1},  // 3
  {0,1,1,0,0,1,1},  // 4
  {1,0,1,1,0,1,1},  // 5
  {1,0,1,1,1,1,1}   // 6
};
int rolls = 0;
unsigned long lastRoll = 0;

void show(int n) {
  for (int s = 0; s < 7; s++) digitalWrite(SEG[s], FACES[n][s]);
}

void roll() {
  for (int i = 0; i < 8; i++) {      // quick animation
    show(random(1, 7));
    delay(60);
  }
  int v = random(1, 7);
  show(v);
  rolls++;
  Serial.print("Roll ");
  Serial.print(rolls);
  Serial.print(": ");
  Serial.println(v);
  lastRoll = millis();
}

void setup() {
  for (int s = 0; s < 7; s++) pinMode(SEG[s], OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
  Serial.begin(9600);
  randomSeed(analogRead(A5));
  show(0);
}

void loop() {
  if (digitalRead(BUTTON) == LOW || millis() - lastRoll > 3000) roll();
}
`,
  },
  {
    id: 'emb-stopwatch', lab: 'embedded', title: 'Stopwatch with LCD', short: 'LCD Stopwatch', level: 'Advanced', minutes: 25,
    aim: 'Build a stopwatch with start/stop and lap on one button, showing minutes, seconds and hundredths on the LCD.',
    apparatus: [UNO, '16×2 LCD', 'Push button on pin 7'],
    theory: 'The elapsed time is millis() − startTime while running; when stopped the value is frozen. It is split into minutes (t / 60000), seconds ((t / 1000) % 60) and hundredths ((t / 10) % 100). Each value is printed with a leading zero so the display does not jump. Detecting the press edge (HIGH → LOW) makes one press toggle the watch only once, however long the button is held.',
    procedure: ['Run the sketch: the watch starts by itself after 1 s for the demo.', 'Press SW1 to stop it and again to continue; the last stop time is shown on row 1.', 'Compare the LCD time with the simulation clock.', 'Add a reset when the button is held for 2 s (extension).', 'Submit the observations.'],
    observe: ['Time is shown as MM:SS.hh.', 'Each press toggles between running and stopped.'],
    hw: [{ k: 'lcd', id: 'lcd', pins: [12, 11, 5, 4, 3, 2], label: 'LCD 16×2' }, { k: 'button', id: 'btn', pin: 7, pull: 'up', label: 'START/STOP' }],
    code: `#include <LiquidCrystal.h>

LiquidCrystal lcd(12, 11, 5, 4, 3, 2);
const int BUTTON = 7;
bool running = false;
unsigned long startTime = 0;
unsigned long elapsed = 0;
int lastButton = HIGH;

void print2(int v) {
  if (v < 10) lcd.print("0");
  lcd.print(v);
}

void showTime(unsigned long t, int row) {
  lcd.setCursor(0, row);
  lcd.print(row == 0 ? "Time " : "Stop ");
  print2(t / 60000);
  lcd.print(":");
  print2((t / 1000) % 60);
  lcd.print(".");
  print2((t / 10) % 100);
}

void toggle() {
  if (running) {
    elapsed = millis() - startTime;
    running = false;
    showTime(elapsed, 1);
    Serial.print("Stopped at ");
    Serial.print(elapsed);
    Serial.println(" ms");
  } else {
    startTime = millis() - elapsed;
    running = true;
    Serial.println("Running");
  }
}

void setup() {
  lcd.begin(16, 2);
  pinMode(BUTTON, INPUT_PULLUP);
  Serial.begin(9600);
  delay(1000);
  toggle();   // start for the demo
}

void loop() {
  int b = digitalRead(BUTTON);
  if (lastButton == HIGH && b == LOW) toggle();
  lastButton = b;
  showTime(running ? millis() - startTime : elapsed, 0);
  delay(20);
}
`,
  },
  {
    id: 'emb-lightmeter', lab: 'embedded', title: 'Light Meter with LED Bar Graph', short: 'Light Meter (Bar Graph)', level: 'Basic', minutes: 15,
    aim: 'Measure the light level with an LDR and show it as a percentage and on a 5-LED bar graph.',
    apparatus: [UNO, 'LDR + 10 kΩ divider on A0', '5 LEDs on pins 3–7'],
    theory: 'An LDR\'s resistance falls as light rises; in a voltage divider the ADC reading rises with light. map() turns 0–1023 into 0–100 % and into the number of LEDs to light (0–5). A bar graph is a quick way to read a level at a glance, as in audio VU meters and battery indicators.',
    procedure: ['Run the sketch and change the light with the LDR slider.', 'Read the ADC value and the percentage on the serial monitor.', 'Count the lit LEDs at dark, room light and bright light.', 'Submit the observations.'],
    observe: ['More light → higher reading → more LEDs on.', 'Each LED stands for about 20 % of the range.'],
    hw: [{ k: 'ldr', id: 'ldr', pin: 14, label: 'LDR' }, ...[3, 4, 5, 6, 7].map((p, i) => led(`bar${i + 1}`, p, i < 3 ? '#22c55e' : i < 4 ? '#facc15' : '#ef4444', `Bar ${i + 1}`))],
    code: `const int LDR = A0;
const int BAR[5] = {3, 4, 5, 6, 7};

void setup() {
  for (int i = 0; i < 5; i++) pinMode(BAR[i], OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(LDR);
  int percent = map(value, 0, 1023, 0, 100);
  int leds = map(value, 0, 1023, 0, 5);
  for (int i = 0; i < 5; i++) {
    digitalWrite(BAR[i], i < leds ? HIGH : LOW);
  }
  Serial.print("ADC = ");
  Serial.print(value);
  Serial.print("   light = ");
  Serial.print(percent);
  Serial.print(" %   LEDs on = ");
  Serial.println(leds);
  delay(300);
}
`,
  },
  {
    id: 'emb-servo-sweep', lab: 'embedded', title: 'Servo Sweep Scanner', short: 'Servo Sweep', level: 'Intermediate', minutes: 20,
    aim: 'Sweep a servo motor from 0° to 180° and back in steps and measure the distance at each angle with an ultrasonic sensor (a simple radar).',
    apparatus: [UNO, 'SG90 servo on pin 6', 'HC-SR04 (trig 9, echo 10)'],
    theory: 'A hobby servo turns to the angle given by the width of a 50 Hz pulse (about 1 ms for 0° and 2 ms for 180°); the Servo library makes the pulses, so servo.write(angle) is enough. Stepping the angle and measuring the distance at each step gives a polar map of the surroundings, which is how a scanning radar or a robot\'s obstacle scan works. Each step waits for the servo to reach the angle before measuring.',
    procedure: ['Run the sketch and watch the servo sweep in 15° steps.', 'Read the angle and distance pairs on the serial monitor.', 'Change the obstacle distance during the sweep and see the readings change.', 'Plot distance against angle from the log.', 'Submit the observations.'],
    observe: ['The servo moves 0° → 180° → 0° in 15° steps.', 'A distance is printed for every angle.'],
    hw: [{ k: 'servo', id: 'servo', pin: 6, label: 'Servo' }, { k: 'sonar', id: 'sonar', trig: 9, echo: 10, label: 'HC-SR04' }],
    code: `#include <Servo.h>

Servo scanner;
const int TRIG = 9;
const int ECHO = 10;

float distanceCm() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  return pulseIn(ECHO, HIGH) * 0.0343 / 2;
}

void scanAt(int angle) {
  scanner.write(angle);
  delay(150);   // let the servo arrive
  Serial.print("angle ");
  Serial.print(angle);
  Serial.print(" deg   distance ");
  Serial.print(distanceCm(), 1);
  Serial.println(" cm");
}

void setup() {
  scanner.attach(6);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  Serial.begin(9600);
}

void loop() {
  for (int a = 0; a <= 180; a += 15) scanAt(a);
  for (int a = 165; a > 0; a -= 15) scanAt(a);
}
`,
  },
  {
    id: 'emb-morse', lab: 'embedded', title: 'Morse Code SOS Beacon', short: 'Morse Code Beacon', level: 'Basic', minutes: 15,
    aim: 'Send SOS in Morse code with an LED and a buzzer using the standard dot, dash and gap timings.',
    apparatus: [UNO, 'LED on pin 13', 'Buzzer on pin 8'],
    theory: 'Morse code timing is based on one unit (here 150 ms): a dot is 1 unit, a dash 3 units, the gap inside a letter 1 unit, between letters 3 units and between words 7 units. SOS is · · ·  − − −  · · ·. Functions dot() and dash() keep the code readable, and a string like "...---..." can be played by looping over its characters.',
    procedure: ['Run the sketch (turn on Sound) and watch the LED.', 'Measure the dot and dash lengths in the Simulation tab (150 ms and 450 ms).', 'Change UNIT to 100 ms and measure again.', 'Change the message to your initials in Morse and submit.'],
    observe: ['Dot = 150 ms, dash = 450 ms.', 'SOS takes 27 units = 4.05 s plus the 7-unit word gap.'],
    hw: [led('led', 13, '#facc15', 'LED'), { k: 'buzzer', id: 'bz', pin: 8, label: 'Buzzer' }],
    code: `const int LED = 13;
const int BUZZER = 8;
const int UNIT = 150;   // ms
String message = "...---...";   // SOS

void signal(int units) {
  digitalWrite(LED, HIGH);
  tone(BUZZER, 800);
  delay(units * UNIT);
  digitalWrite(LED, LOW);
  noTone(BUZZER);
  delay(UNIT);           // gap inside a letter
}

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  Serial.println("Sending SOS");
  for (int i = 0; i < message.length(); i++) {
    char c = message.charAt(i);
    if (c == '.') signal(1);
    else signal(3);
    if (i == 2 || i == 5) delay(2 * UNIT);   // gap between letters (3 units in total)
  }
  delay(6 * UNIT);       // gap between words (7 units in total)
}
`,
  },
]
