/*
 * ESP32 tipping-bucket rain gauge  →  POST /api/readings
 *
 * Wiring (typical reed-switch gauge): one wire to GPIO 27, other to GND (internal pull-up used).
 * Each bucket tip ≈ MM_PER_TIP of rain (check your gauge's datasheet; 0.2794 mm is common).
 * Copy secrets.example.h to secrets.h and fill it in. Do NOT commit secrets.h.
 */
#include <WiFi.h>
#include <HTTPClient.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASSWORD, SERVER_URL, DEVICE_KEY, DEVICE_ID

const int   RAIN_PIN = 27;
const float MM_PER_TIP = 0.2794;
const unsigned long REPORT_MS = 60000;   // report every minute

volatile uint32_t tips = 0;
volatile unsigned long lastTipMs = 0;
unsigned long lastReport = 0;

void IRAM_ATTR onTip() {                  // debounce 50 ms
  unsigned long now = millis();
  if (now - lastTipMs > 50) { tips++; lastTipMs = now; }
}

void setup() {
  Serial.begin(115200);
  pinMode(RAIN_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(RAIN_PIN), onTip, FALLING);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  while (WiFi.status() != WL_CONNECTED) delay(500);
}

void loop() {
  if (millis() - lastReport < REPORT_MS) return;
  lastReport = millis();

  noInterrupts(); uint32_t n = tips; tips = 0; interrupts();
  float rainMm = n * MM_PER_TIP;
  // TODO: add ultrasonic water level (water_level_m) and flow estimate (flow_ls) here.

  if (WiFi.status() != WL_CONNECTED) WiFi.reconnect();
  HTTPClient http;
  http.begin(String(SERVER_URL) + "/api/readings");
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);
  String body = String("{\"device_id\":\"") + DEVICE_ID + "\",\"rain_mm\":" + String(rainMm, 3) + "}";
  int code = http.POST(body);
  Serial.printf("POST %d (%.3f mm)\n", code, rainMm);
  http.end();
  // TODO: if code != 201, keep rainMm and add it to the next report so data isn't lost.
}
