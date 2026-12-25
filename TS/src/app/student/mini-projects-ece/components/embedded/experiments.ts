/* ECE Virtual Labs → Embedded Systems Lab: the experiments (wiring + starter sketch + lab sheet). */
import type { Dev, Hardware, Inputs } from './arduino'
import type { Bench } from './bench'
import { MORE_EMB } from './moreExperiments'

export type EmbExperiment = {
  id: string
  lab: 'embedded'
  title: string
  short: string
  level: 'Basic' | 'Intermediate' | 'Advanced'
  minutes: number
  aim: string
  apparatus: string[]
  theory: string
  procedure: string[]
  observe: string[]
  hw: Dev[]
  code: string
}
/** hw = the experiment whose reference wiring was loaded; bench = the breadboard as the student wired it (defaults to that
    wiring); devs = the devices on it with their Arduino pins (all that older saved designs have) */
export type EmbeddedParams = { kind: 'embedded'; hw: string; code: string; inputs?: Inputs; devs?: Dev[]; bench?: Bench; obs?: Record<string, string> }

const led = (id: string, pin: number, color: string, label: string): Dev => ({ k: 'led', id, pin, color, label })

export const EMB_EXPERIMENTS: EmbExperiment[] = [
  {
    id: 'emb-blink', lab: 'embedded', title: 'LED Blinking (Arduino)', short: 'LED Blinking (Arduino)', level: 'Basic', minutes: 10,
    aim: 'Blink an LED connected to digital pin 13 with a period of 2 seconds and verify the timing.',
    apparatus: ['Arduino Uno', 'Red LED', '220 Ω resistor', 'Breadboard and jumper wires'],
    theory: 'A digital pin configured as OUTPUT drives 5 V (HIGH) or 0 V (LOW). digitalWrite() sets the level and delay() waits for a number of milliseconds, so HIGH for 1000 ms and LOW for 1000 ms gives a 2 s period (0.5 Hz) with a 50 % duty cycle. The series resistor limits the LED current to (5 − 2) V / 220 Ω ≈ 14 mA.',
    procedure: ['Read the sketch: setup() runs once, loop() repeats for ever.', 'Press Run Simulation and watch the LED and the on-board "L" LED.', 'Open the Simulation tab and read the period and duty cycle of pin 13.', 'Change the delays to 200 ms and 800 ms, run again and record the new period and duty cycle.'],
    observe: ['Period = 2.000 s, duty cycle = 50 %', 'With 200 ms / 800 ms: period 1.000 s, duty 20 %'],
    hw: [led('led1', 13, '#ef4444', 'LED1')],
    code: `void setup() {
  pinMode(13, OUTPUT);
}

void loop() {
  digitalWrite(13, HIGH);
  delay(1000);
  digitalWrite(13, LOW);
  delay(1000);
}
`,
  },
  {
    id: 'emb-traffic', lab: 'embedded', title: 'Traffic Light Controller', short: 'Traffic Light Controller', level: 'Basic', minutes: 15,
    aim: 'Build a traffic light sequence (green → yellow → red) with fixed timings and report each state on the serial monitor.',
    apparatus: ['Arduino Uno', 'Red, yellow and green LEDs', '3 × 220 Ω resistors'],
    theory: 'A traffic light is a simple finite-state machine: each state turns one lamp on for a fixed time and then moves to the next state. Here green lasts 5 s, yellow 2 s and red 5 s, so one full cycle takes 12 s. Using a function for each state keeps loop() readable.',
    procedure: ['Run the simulation and follow the lamps and the serial monitor.', 'Measure the cycle time of each pin in the Simulation tab (all three should be 12 s).', 'Add a red + yellow state of 1 s before green (as used in some countries) and run again.'],
    observe: ['Each pin has a period of 12.0 s', 'Green on 42 %, yellow 17 %, red 42 % of the cycle'],
    hw: [{ k: 'traffic', id: 'tl', r: 12, y: 11, g: 10, label: 'Traffic light' }],
    code: `const int RED = 12;
const int YELLOW = 11;
const int GREEN = 10;

void setLights(int r, int y, int g) {
  digitalWrite(RED, r);
  digitalWrite(YELLOW, y);
  digitalWrite(GREEN, g);
}

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(YELLOW, OUTPUT);
  pinMode(GREEN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  Serial.println("GO     (green)");
  setLights(LOW, LOW, HIGH);
  delay(5000);

  Serial.println("SLOW   (yellow)");
  setLights(LOW, HIGH, LOW);
  delay(2000);

  Serial.println("STOP   (red)");
  setLights(HIGH, LOW, LOW);
  delay(5000);
}
`,
  },
  {
    id: 'emb-lcd', lab: 'embedded', title: 'LCD Interfacing (16×2)', short: 'LCD Interfacing (16×2)', level: 'Intermediate', minutes: 20,
    aim: 'Interface a 16×2 character LCD in 4-bit mode and display a message and a running seconds counter.',
    apparatus: ['Arduino Uno', '16×2 LCD (HD44780)', '10 kΩ contrast potentiometer'],
    theory: 'The HD44780 controller accepts commands and characters on a 4- or 8-bit data bus. In 4-bit mode only D4–D7 are used, plus RS (command / data) and E (enable): 6 Arduino pins in total. The LiquidCrystal library handles the timing; setCursor(column, row) moves the cursor (both start at 0) and print() writes text at the cursor.',
    procedure: ['Note the wiring: RS = 12, E = 11, D4 = 5, D5 = 4, D6 = 3, D7 = 2.', 'Run the sketch: line 1 shows the message, line 2 counts seconds.', 'Change the message and use lcd.setCursor() to centre it on the first line.', 'Make the second line show minutes:seconds (for example 01:05).'],
    observe: ['Row 0: "Hello, ECE Lab!"', 'Row 1: "Time: 12 s" after 12 seconds'],
    hw: [{ k: 'lcd', id: 'lcd', pins: [12, 11, 5, 4, 3, 2], label: 'LCD 16×2' }],
    code: `#include <LiquidCrystal.h>

// RS, E, D4, D5, D6, D7
LiquidCrystal lcd(12, 11, 5, 4, 3, 2);

void setup() {
  lcd.begin(16, 2);
  lcd.print("Hello, ECE Lab!");
}

void loop() {
  lcd.setCursor(0, 1);
  lcd.print("Time: ");
  lcd.print(millis() / 1000);
  lcd.print(" s");
  delay(200);
}
`,
  },
  {
    id: 'emb-sensor', lab: 'embedded', title: 'Sensor Interfacing (LM35)', short: 'Sensor Interfacing', level: 'Basic', minutes: 15,
    aim: 'Read an LM35 temperature sensor with the ADC, convert the reading to °C and switch on an alarm LED above 35 °C.',
    apparatus: ['Arduino Uno', 'LM35 temperature sensor', 'Red LED + 220 Ω'],
    theory: 'The LM35 gives 10 mV per °C (250 mV at 25 °C). The Uno’s 10-bit ADC maps 0–5 V to 0–1023, so V = reading × 5 / 1023 and T = V × 100 °C. One ADC step is 4.9 mV ≈ 0.49 °C, which is the resolution of this measurement.',
    procedure: ['Run the sketch and read the temperature on the serial monitor.', 'Move the temperature slider to 20, 30, 40 and 60 °C and record the ADC value and the calculated temperature.', 'Check that the alarm LED turns on above 35 °C.', 'Calculate the error at each point and explain it from the ADC resolution.'],
    observe: ['25 °C → ADC ≈ 51, T ≈ 24.9 °C', '40 °C → ADC ≈ 82, alarm LED ON'],
    hw: [{ k: 'lm35', id: 'temp', pin: 14, label: 'LM35' }, led('alarm', 13, '#ef4444', 'Alarm')],
    code: `const int SENSOR = A0;
const int ALARM = 13;

void setup() {
  pinMode(ALARM, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int reading = analogRead(SENSOR);
  float volts = reading * 5.0 / 1023.0;
  float tempC = volts * 100.0;

  Serial.print("ADC: ");
  Serial.print(reading);
  Serial.print("   Temp: ");
  Serial.print(tempC, 1);
  Serial.println(" C");

  if (tempC > 35.0) {
    digitalWrite(ALARM, HIGH);
  } else {
    digitalWrite(ALARM, LOW);
  }
  delay(1000);
}
`,
  },
  {
    id: 'emb-uart', lab: 'embedded', title: 'UART Communication', short: 'UART Communication', level: 'Intermediate', minutes: 20,
    aim: 'Exchange data with a PC over UART: control an LED with text commands typed in the serial monitor.',
    apparatus: ['Arduino Uno (USB–UART)', 'Green LED + 220 Ω', 'Serial monitor at 9600 baud'],
    theory: 'UART sends each byte as a start bit, 8 data bits and a stop bit (8N1), so at 9600 baud one character takes 10 / 9600 ≈ 1.04 ms. Serial.available() tells how many received bytes are waiting in the 64-byte buffer and Serial.readStringUntil(\'\\n\') reads one line.',
    procedure: ['Run the sketch and open the Serial Monitor tab.', 'Type ON and press Send: the LED turns on. Type OFF to turn it off.', 'Type STATUS and note the reply.', 'Add a BLINK command that blinks the LED 3 times.'],
    observe: ['"ON" → "LED is ON" and the LED lights', 'Unknown commands are rejected with a help message'],
    hw: [led('led', 8, '#22c55e', 'LED')],
    code: `const int LED = 8;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("UART ready. Commands: ON, OFF, STATUS");
}

void loop() {
  if (Serial.available() > 0) {
    String cmd = Serial.readStringUntil('\\n');
    cmd.trim();
    cmd.toUpperCase();

    if (cmd == "ON") {
      digitalWrite(LED, HIGH);
      Serial.println("LED is ON");
    } else if (cmd == "OFF") {
      digitalWrite(LED, LOW);
      Serial.println("LED is OFF");
    } else if (cmd == "STATUS") {
      Serial.print("LED state: ");
      Serial.println(digitalRead(LED) ? "ON" : "OFF");
    } else {
      Serial.print("Unknown command: ");
      Serial.println(cmd);
    }
  }
}
`,
  },
  {
    id: 'emb-interrupt', lab: 'embedded', title: 'Interrupts & Timers', short: 'Interrupts & Timers', level: 'Advanced', minutes: 25,
    aim: 'Use an external interrupt to count button presses while a millis()-based timer blinks an LED without delay().',
    apparatus: ['Arduino Uno', 'Push button on pin 2 (INT0)', 'Two LEDs + 220 Ω'],
    theory: 'An interrupt makes the CPU stop its current work and run an interrupt service routine (ISR) as soon as an event occurs. attachInterrupt(digitalPinToInterrupt(2), isr, FALLING) runs isr() when pin 2 goes from HIGH to LOW. Variables shared with an ISR must be volatile. millis() returns the time since reset, so comparing it with the last toggle time blinks an LED without blocking the program.',
    procedure: ['Run the sketch: the blue LED blinks every 500 ms on its own.', 'Click the button on the board (or press "Press" below it): the count increases at once and the red LED toggles.', 'Note that the blinking never stops, because nothing in loop() waits.', 'Change the interrupt to RISING and compare when the count changes.'],
    observe: ['Pin 13 period 1.000 s, 50 %', 'Every button press increases the count by one immediately'],
    hw: [{ k: 'button', id: 'btn', pin: 2, pull: 'up', label: 'SW1' }, led('toggle', 12, '#ef4444', 'LED1'), led('blink', 13, '#3b82f6', 'LED2')],
    code: `const int BUTTON = 2;      // INT0
const int TOGGLE_LED = 12;
const int BLINK_LED = 13;

volatile int presses = 0;
volatile bool toggled = false;

unsigned long lastBlink = 0;
const unsigned long INTERVAL = 500;
int lastShown = -1;

void onPress() {
  presses++;
  toggled = !toggled;
}

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(TOGGLE_LED, OUTPUT);
  pinMode(BLINK_LED, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(BUTTON), onPress, FALLING);
  Serial.begin(9600);
}

void loop() {
  // timer: toggle the LED every INTERVAL ms without delay()
  unsigned long now = millis();
  if (now - lastBlink >= INTERVAL) {
    lastBlink = now;
    digitalWrite(BLINK_LED, !digitalRead(BLINK_LED));
  }

  digitalWrite(TOGGLE_LED, toggled);
  if (presses != lastShown) {
    lastShown = presses;
    Serial.print("Button presses: ");
    Serial.println(presses);
  }
}
`,
  },
  {
    id: 'emb-button', lab: 'embedded', title: 'Push Button & Debouncing', short: 'Push Button & Debouncing', level: 'Basic', minutes: 15,
    aim: 'Read a push button with the internal pull-up, debounce it in software and count presses.',
    apparatus: ['Arduino Uno', 'Push button', 'LED + 220 Ω'],
    theory: 'With INPUT_PULLUP the pin reads HIGH when the button is open and LOW when it connects the pin to GND (active-low). Mechanical contacts bounce for a few milliseconds, so a press is accepted only if the new state stays stable for longer than the debounce time (50 ms).',
    procedure: ['Run the sketch and press the button a few times: the LED follows the button and the count is printed.', 'Change pinMode to INPUT (no pull-up) and run again: note the warning and the random readings of a floating pin.', 'Make the LED toggle on each press instead of following the button.'],
    observe: ['Button released → pin reads 1 (HIGH)', 'Each press increments the counter by exactly one'],
    hw: [{ k: 'button', id: 'btn', pin: 7, pull: 'up', label: 'SW1' }, led('led', 13, '#facc15', 'LED')],
    code: `const int BUTTON = 7;
const int LED = 13;
const unsigned long DEBOUNCE_MS = 50;

int stableState = HIGH;
int lastReading = HIGH;
unsigned long lastChange = 0;
int count = 0;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
  Serial.println("Press the button");
}

void loop() {
  int reading = digitalRead(BUTTON);
  if (reading != lastReading) {
    lastChange = millis();
    lastReading = reading;
  }
  if (millis() - lastChange > DEBOUNCE_MS && reading != stableState) {
    stableState = reading;
    if (stableState == LOW) {
      count++;
      Serial.print("Pressed ");
      Serial.print(count);
      Serial.println(" times");
    }
  }
  digitalWrite(LED, stableState == LOW ? HIGH : LOW);
}
`,
  },
  {
    id: 'emb-pwm', lab: 'embedded', title: 'PWM LED Fading', short: 'PWM LED Fading', level: 'Basic', minutes: 15,
    aim: 'Fade an LED in and out with pulse-width modulation using analogWrite().',
    apparatus: ['Arduino Uno', 'LED on PWM pin 9', '220 Ω resistor'],
    theory: 'PWM switches the pin between 0 V and 5 V at about 490 Hz. analogWrite(pin, value) sets the duty cycle to value / 255, so the average voltage is 5 × value / 255 V and the LED looks dimmer or brighter. Only pins marked ~ (3, 5, 6, 9, 10, 11) support PWM.',
    procedure: ['Run the sketch and watch the LED fade.', 'In the Simulation tab, follow the PWM level of pin 9 rising and falling.', 'Change the step from 5 to 15: the fade becomes faster.', 'Move the LED to pin 8 (no PWM) and note the warning.'],
    observe: ['One fade up + down takes ≈ 1.53 s (102 steps × 15 ms)', 'Average voltage at value 128 = 2.51 V'],
    hw: [led('led', 9, '#38bdf8', 'LED')],
    code: `const int LED = 9;   // PWM pin (~)
int brightness = 0;
int step = 5;

void setup() {
  pinMode(LED, OUTPUT);
}

void loop() {
  analogWrite(LED, brightness);
  brightness = brightness + step;
  if (brightness <= 0 || brightness >= 255) {
    step = -step;
  }
  delay(15);
}
`,
  },
  {
    id: 'emb-adc', lab: 'embedded', title: 'Potentiometer & ADC', short: 'Potentiometer & ADC', level: 'Basic', minutes: 15,
    aim: 'Read a potentiometer with the 10-bit ADC, convert it to volts and control an LED’s brightness with it.',
    apparatus: ['Arduino Uno', '10 kΩ potentiometer on A0', 'LED on pin 9 + 220 Ω'],
    theory: 'The potentiometer is a voltage divider: its wiper gives 0–5 V. analogRead() converts this to 0–1023 (resolution 5 V / 1024 ≈ 4.9 mV). map(value, 0, 1023, 0, 255) scales it to the 0–255 range of analogWrite().',
    procedure: ['Run the sketch and turn the potentiometer with the slider.', 'Record the ADC value, voltage and PWM value at 0 %, 25 %, 50 %, 75 % and 100 %.', 'Plot voltage against ADC value: it is a straight line through the origin.'],
    observe: ['ADC 512 → 2.50 V → PWM 127', 'ADC 1023 → 5.00 V → PWM 255'],
    hw: [{ k: 'pot', id: 'pot', pin: 14, label: 'POT 10k' }, led('led', 9, '#f97316', 'LED')],
    code: `const int POT = A0;
const int LED = 9;

void setup() {
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(POT);
  float volts = value * (5.0 / 1023.0);
  int pwm = map(value, 0, 1023, 0, 255);
  analogWrite(LED, pwm);

  Serial.print("ADC = ");
  Serial.print(value);
  Serial.print("  V = ");
  Serial.print(volts, 2);
  Serial.print("  PWM = ");
  Serial.println(pwm);
  delay(500);
}
`,
  },
  {
    id: 'emb-7seg', lab: 'embedded', title: '7-Segment Display Counter', short: '7-Segment Display', level: 'Intermediate', minutes: 20,
    aim: 'Drive a common-cathode 7-segment display and count from 0 to 9 once per second.',
    apparatus: ['Arduino Uno', 'Common-cathode 7-segment display', '7 × 220 Ω resistors'],
    theory: 'Each digit is formed by switching on a set of the segments a–g. With a common-cathode display a segment lights when its pin is HIGH. A lookup table stores the segment pattern of each digit (for example 1 = b, c and 7 = a, b, c), so showing a digit is just writing its 7 bits to the 7 pins.',
    procedure: ['Note the wiring: a–g on pins 2–8.', 'Run the sketch and check each digit against the table.', 'Make it count down from 9 to 0.', 'Add the patterns for A, b, C, d, E, F and count in hexadecimal.'],
    observe: ['The display shows 0 → 9, one digit per second', 'Digit 8 lights all 7 segments'],
    hw: [{ k: 'seg7', id: 'seg', pins: [2, 3, 4, 5, 6, 7, 8], label: '7-segment' }],
    code: `// segment pins a, b, c, d, e, f, g
const int SEG[7] = {2, 3, 4, 5, 6, 7, 8};

const byte DIGITS[10][7] = {
  {1,1,1,1,1,1,0},  // 0
  {0,1,1,0,0,0,0},  // 1
  {1,1,0,1,1,0,1},  // 2
  {1,1,1,1,0,0,1},  // 3
  {0,1,1,0,0,1,1},  // 4
  {1,0,1,1,0,1,1},  // 5
  {1,0,1,1,1,1,1},  // 6
  {1,1,1,0,0,0,0},  // 7
  {1,1,1,1,1,1,1},  // 8
  {1,1,1,1,0,1,1}   // 9
};

void showDigit(int d) {
  for (int s = 0; s < 7; s++) {
    digitalWrite(SEG[s], DIGITS[d][s]);
  }
}

void setup() {
  for (int s = 0; s < 7; s++) {
    pinMode(SEG[s], OUTPUT);
  }
  Serial.begin(9600);
}

void loop() {
  for (int d = 0; d <= 9; d++) {
    showDigit(d);
    Serial.println(d);
    delay(1000);
  }
}
`,
  },
  {
    id: 'emb-rgb', lab: 'embedded', title: 'RGB LED Colour Mixing', short: 'RGB LED Colour Mixing', level: 'Basic', minutes: 15,
    aim: 'Mix colours with an RGB LED by setting the PWM level of its red, green and blue channels.',
    apparatus: ['Arduino Uno', 'Common-cathode RGB LED', '3 × 220 Ω'],
    theory: 'An RGB LED has three LEDs in one package. Additive mixing of red, green and blue light gives the other colours: red + green = yellow, green + blue = cyan, red + blue = magenta and all three = white. analogWrite() sets each channel from 0 to 255, giving 256³ ≈ 16.7 million combinations.',
    procedure: ['Run the sketch and note each colour on the serial monitor.', 'Add orange (255, 80, 0) and purple (128, 0, 255) to the sequence.', 'Make a smooth rainbow by changing one channel at a time.'],
    observe: ['Red + green (255, 255, 0) looks yellow', 'All three at 255 → white'],
    hw: [{ k: 'rgb', id: 'rgb', r: 9, g: 10, b: 11, label: 'RGB LED' }],
    code: `const int R = 9, G = 10, B = 11;

void setColor(int r, int g, int b, String name) {
  analogWrite(R, r);
  analogWrite(G, g);
  analogWrite(B, b);
  Serial.println(name);
  delay(1500);
}

void setup() {
  Serial.begin(9600);
}

void loop() {
  setColor(255, 0, 0, "Red");
  setColor(0, 255, 0, "Green");
  setColor(0, 0, 255, "Blue");
  setColor(255, 255, 0, "Yellow");
  setColor(0, 255, 255, "Cyan");
  setColor(255, 0, 255, "Magenta");
  setColor(255, 255, 255, "White");
}
`,
  },
  {
    id: 'emb-buzzer', lab: 'embedded', title: 'Buzzer & Tone Generation', short: 'Buzzer & Tones', level: 'Basic', minutes: 15,
    aim: 'Generate musical notes with tone() and play a short melody on a piezo buzzer.',
    apparatus: ['Arduino Uno', 'Piezo buzzer on pin 8'],
    theory: 'tone(pin, frequency, duration) makes a square wave of the given frequency on the pin; the buzzer turns it into sound. The notes of the octave above middle C are C5 = 523 Hz, D5 = 587 Hz, E5 = 659 Hz, F5 = 698 Hz, G5 = 784 Hz, A5 = 880 Hz, B5 = 988 Hz; each octave doubles the frequency.',
    procedure: ['Run the sketch (turn on Sound to hear it) and read each note on the serial monitor.', 'Change the tempo by changing the note duration.', 'Play your own melody by editing the two arrays.'],
    observe: ['8 notes from 523 Hz to 1047 Hz (one octave)', 'The last note is exactly twice the first'],
    hw: [{ k: 'buzzer', id: 'bz', pin: 8, label: 'Buzzer' }],
    code: `const int BUZZER = 8;

int melody[] = {523, 587, 659, 698, 784, 880, 988, 1047};
String names[] = {"C5", "D5", "E5", "F5", "G5", "A5", "B5", "C6"};
const int NOTES = 8;

void setup() {
  Serial.begin(9600);
}

void loop() {
  for (int i = 0; i < NOTES; i++) {
    Serial.print(names[i]);
    Serial.print(" = ");
    Serial.print(melody[i]);
    Serial.println(" Hz");
    tone(BUZZER, melody[i], 300);
    delay(400);
  }
  noTone(BUZZER);
  delay(1500);
}
`,
  },
  {
    id: 'emb-servo', lab: 'embedded', title: 'Servo Motor Control', short: 'Servo Motor Control', level: 'Intermediate', minutes: 20,
    aim: 'Control the angle of a servo motor with a potentiometer using the Servo library.',
    apparatus: ['Arduino Uno', 'SG90 servo on pin 9', '10 kΩ potentiometer on A0'],
    theory: 'A hobby servo reads a 50 Hz pulse: about 1 ms gives 0°, 1.5 ms gives 90° and 2 ms gives 180°. The Servo library generates these pulses; write(angle) sets the angle. Mapping the 0–1023 ADC reading to 0–180° makes the servo follow the knob.',
    procedure: ['Run the sketch and turn the potentiometer: the servo horn follows it.', 'Record the ADC value and angle at five knob positions.', 'Replace the potentiometer control with a sweep from 0° to 180° and back.'],
    observe: ['ADC 512 → 90°', 'ADC 1023 → 180°'],
    hw: [{ k: 'pot', id: 'pot', pin: 14, label: 'POT 10k' }, { k: 'servo', id: 'servo', pin: 9, label: 'Servo' }],
    code: `#include <Servo.h>

Servo motor;
const int POT = A0;

void setup() {
  motor.attach(9);
  Serial.begin(9600);
}

void loop() {
  int value = analogRead(POT);
  int angle = map(value, 0, 1023, 0, 180);
  motor.write(angle);

  Serial.print("ADC = ");
  Serial.print(value);
  Serial.print("  angle = ");
  Serial.println(angle);
  delay(200);
}
`,
  },
  {
    id: 'emb-ultrasonic', lab: 'embedded', title: 'Ultrasonic Distance Measurement', short: 'Ultrasonic Distance', level: 'Intermediate', minutes: 20,
    aim: 'Measure distance with an HC-SR04 ultrasonic sensor and warn with an LED when an object is closer than 20 cm.',
    apparatus: ['Arduino Uno', 'HC-SR04 (trig 9, echo 10)', 'LED + 220 Ω on pin 13'],
    theory: 'A 10 µs pulse on TRIG makes the sensor send a 40 kHz burst. ECHO stays HIGH for the time the sound takes to reach the object and come back. With the speed of sound 343 m/s = 0.0343 cm/µs, distance = duration × 0.0343 / 2 (about duration / 58 cm). pulseIn() measures the HIGH time in microseconds.',
    procedure: ['Run the sketch and move the object with the distance slider.', 'Record the echo time and the distance at 10, 50, 100 and 200 cm.', 'Check that the warning LED turns on below 20 cm.'],
    observe: ['100 cm → echo ≈ 5830 µs', '15 cm → warning LED ON'],
    hw: [{ k: 'sonar', id: 'sonar', trig: 9, echo: 10, label: 'HC-SR04' }, led('warn', 13, '#ef4444', 'Warning')],
    code: `const int TRIG = 9;
const int ECHO = 10;
const int WARN = 13;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(WARN, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);

  long duration = pulseIn(ECHO, HIGH);
  float distance = duration * 0.0343 / 2;

  Serial.print("Echo: ");
  Serial.print(duration);
  Serial.print(" us   Distance: ");
  Serial.print(distance, 1);
  Serial.println(" cm");

  digitalWrite(WARN, distance < 20 ? HIGH : LOW);
  delay(500);
}
`,
  },
  {
    id: 'emb-ldr', lab: 'embedded', title: 'Automatic Night Lamp (LDR)', short: 'Automatic Night Lamp (LDR)', level: 'Basic', minutes: 15,
    aim: 'Switch a lamp on automatically in the dark using an LDR voltage divider and a threshold with hysteresis.',
    apparatus: ['Arduino Uno', 'LDR + 10 kΩ resistor on A0', 'White LED + 220 Ω on pin 8'],
    theory: 'An LDR’s resistance falls as light increases (about 200 kΩ in the dark to 2 kΩ in bright light). With the LDR to 5 V and 10 kΩ to GND, the voltage on A0 rises with light. Two thresholds (hysteresis) stop the lamp from flickering when the light level is near the switching point.',
    procedure: ['Run the sketch and move the light slider from bright to dark.', 'Find the light level where the lamp turns on and where it turns off again.', 'Change the thresholds and observe how the band between them changes.'],
    observe: ['Bright (80 %) → ADC ≈ 680, lamp OFF', 'Dark (10 %) → ADC ≈ 75, lamp ON'],
    hw: [{ k: 'ldr', id: 'ldr', pin: 14, label: 'LDR' }, led('lamp', 8, '#f8fafc', 'Lamp')],
    code: `const int LDR = A0;
const int LAMP = 8;
const int DARK = 300;    // lamp on below this
const int LIGHT = 400;   // lamp off above this
bool lampOn = false;

void setup() {
  pinMode(LAMP, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  int light = analogRead(LDR);
  if (!lampOn && light < DARK) lampOn = true;
  if (lampOn && light > LIGHT) lampOn = false;
  digitalWrite(LAMP, lampOn ? HIGH : LOW);

  Serial.print("Light = ");
  Serial.print(light);
  Serial.println(lampOn ? "  -> lamp ON" : "  -> lamp OFF");
  delay(500);
}
`,
  },
]

export const DEFAULT_INPUTS = (devs: Dev[]): Inputs => {
  const o: Inputs = {}
  for (const d of devs) {
    if (d.k === 'pot') o[d.id] = 512
    else if (d.k === 'lm35') o[d.id] = 25
    else if (d.k === 'ldr') o[d.id] = 70
    else if (d.k === 'sonar') o[d.id] = 100
    else if (d.k === 'button') o[d.id] = 0
  }
  return o
}
export const hardwareOf = (id: string): Hardware => {
  const e = EMB_EXPERIMENTS.find(x => x.id === id) || EMB_EXPERIMENTS[0]
  return { id: e.id, name: e.title, devs: e.hw }
}
export const embParams = (e: EmbExperiment): EmbeddedParams => ({ kind: 'embedded', hw: e.id, code: e.code })

// the extra experiments (Intern Project ECE has about 100 in all)
EMB_EXPERIMENTS.push(...MORE_EMB)
