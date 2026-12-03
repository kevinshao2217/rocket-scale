const uint8_t PIN_DT  = 2;
const uint8_t PIN_SCK = 3;

// ===== 可調參數 =====
float CAL = 101;
const uint8_t AVG_N = 1;
// ====================

long offset = 0;
long buf[AVG_N];
uint8_t idx = 0;
bool filled = false;
long m3[3];                
bool paused = false;       

long readHX711() {
  while (digitalRead(PIN_DT) == HIGH);
  unsigned long v = 0;
  for (uint8_t i = 0; i < 24; i++) {
    digitalWrite(PIN_SCK, HIGH);
    delayMicroseconds(1);
    v = (v << 1) | digitalRead(PIN_DT);
    digitalWrite(PIN_SCK, LOW);
    delayMicroseconds(1);
  }
  digitalWrite(PIN_SCK, HIGH);
  delayMicroseconds(1);
  digitalWrite(PIN_SCK, LOW);
  if (v & 0x800000) v |= 0xFF000000;
  return (long)v;
}

long median3(long a, long b, long c) {
  if (a > b) { long t = a; a = b; b = t; }
  if (b > c) { long t = b; b = c; c = t; }
  if (a > b) { long t = a; a = b; b = t; }
  return b;
}

// 取中位數後的單筆
long readFiltered() {
  m3[0] = m3[1]; m3[1] = m3[2]; m3[2] = readHX711();
  return median3(m3[0], m3[1], m3[2]);
}

void tare() {
  Serial.println("# taring...");
  for (uint8_t i = 0; i < 3; i++) m3[i] = readHX711();
  long long sum = 0;
  for (uint8_t i = 0; i < 40; i++) sum += readFiltered();
  offset = sum / 40;
  filled = false; idx = 0;
  Serial.print("# offset = "); Serial.println(offset);
}

void calibrate(float knownGrams) {
  if (knownGrams <= 0) { Serial.println("# usage: c<grams>, e.g. c50"); return; }
  Serial.println("# calibrating, don't touch...");
  long long sum = 0;
  for (uint8_t i = 0; i < 40; i++) sum += readFiltered();
  float net = (float)(sum / 40 - offset);
  CAL = net / knownGrams;
  filled = false; idx = 0;
  paused = true;
  Serial.println();
  Serial.println("#################################");
  Serial.print("#  net = "); Serial.println(net, 0);
  Serial.print("#  CAL = "); Serial.println(CAL, 3);
  Serial.println("#  輸入 p 繼續");
}

void setup() {
  pinMode(PIN_DT, INPUT);
  pinMode(PIN_SCK, OUTPUT);
  digitalWrite(PIN_SCK, LOW);
  Serial.begin(115200);
  tare();
  Serial.println("# 指令: t=歸零  c<克>=校正(例 c1000)  p=暫停/繼續輸出");
}

void loop() {
  if (Serial.available()) {
    char c = Serial.read();
    if (c == 't') tare();
    if (c == 'c') calibrate(Serial.parseFloat());
    if (c == 'p') {
      paused = !paused;
      Serial.println(paused ? "輸入 p 繼續" : "# 繼續輸出");
    }
  }

  long raw = readFiltered();
  buf[idx] = raw - offset;
  idx = (idx + 1) % AVG_N;
  if (idx == 0) filled = true;

  uint8_t n = filled ? AVG_N : idx;
  long long sum = 0;
  for (uint8_t i = 0; i < n; i++) sum += buf[i];
  float net = (float)sum / n;
  float grams = net / CAL;
  float newton = grams * 0.00980665;

  if (paused) return;

  Serial.print("raw: ");  Serial.print(raw);
  Serial.print("\tg: ");  Serial.print(grams, 1);
  Serial.print("\tN: ");  Serial.println(newton, 3);

}