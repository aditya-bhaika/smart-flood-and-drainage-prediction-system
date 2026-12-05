/*
 * ESP32 tipping-bucket rain gauge  →  POST /api/readings
 *
 * Wiring (typical reed-switch gauge): one wire to GPIO 27, other to GND (internal pull-up used).
 * Each bucket tip ≈ MM_PER_TIP of rain (check your gauge's datasheet; 0.2794 mm is common).
 * Fill in secrets.h (template: secrets.example.h). Do NOT commit secrets.h.
 * Build with the "esp32 by Espressif Systems" board package (WiFi.h and HTTPClient.h come with it).
 */
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <math.h>
#include "secrets.h"   // WIFI_SSID, WIFI_PASSWORD, SERVER_URL, DEVICE_KEY, DEVICE_ID

const int      RAIN_PIN = 27;
const float    MM_PER_TIP = 0.2794f;
const float    MAX_MM_PER_REPORT = 200.0f;    // server rejects larger values
const uint32_t DEBOUNCE_MS = 50;
const uint32_t REPORT_MS = 60000;             // report every minute
const uint32_t WIFI_TIMEOUT_MS = 15000;
const uint16_t HTTP_TIMEOUT_MS = 5000;

volatile uint32_t tips = 0;
volatile uint32_t lastTipMs = 0;
uint32_t lastReport = 0;
float pendingMm = 0.0f;                       // rain not yet accepted by the server (lost on reboot)

void IRAM_ATTR onTip() {
  uint32_t now = millis();
  if (now - lastTipMs > DEBOUNCE_MS) { tips = tips + 1; lastTipMs = now; }
}

// Gives up after a timeout so loop() keeps running while the network is down.
void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  uint32_t start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < WIFI_TIMEOUT_MS) delay(250);
}

// API-INTEGRATION [SENSOR]: return real values here. NAN = sensor not fitted (field is not sent).
float readWaterLevelM() { return NAN; }       // e.g. ultrasonic sensor
float readFlowLs()      { return NAN; }       // e.g. flow estimate

// API-INTEGRATION [DEVICE-UPLOAD]: POST {SERVER_URL}/api/readings, header X-Device-Key.
bool sendReading(float rainMm) {
  String body = String("{\"device_id\":\"") + DEVICE_ID + "\",\"rain_mm\":" + String(rainMm, 4);
  float level = readWaterLevelM();
  float flow = readFlowLs();
  if (!isnan(level)) body += String(",\"water_level_m\":") + String(level, 3);
  if (!isnan(flow))  body += String(",\"flow_ls\":") + String(flow, 2);
  body += "}";

  HTTPClient http;
  if (!http.begin(String(SERVER_URL) + "/api/readings")) return false;
  http.setTimeout(HTTP_TIMEOUT_MS);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Key", DEVICE_KEY);
  int code = http.POST(body);
  http.end();
  Serial.printf("POST %d (%.4f mm)\n", code, rainMm);
  return code == 201;
}

void setup() {
  Serial.begin(115200);
  pinMode(RAIN_PIN, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(RAIN_PIN), onTip, FALLING);
  connectWiFi();
}

void loop() {
  if (millis() - lastReport < REPORT_MS) { delay(10); return; }
  lastReport = millis();

  noInterrupts();
  uint32_t n = tips;
  tips = 0;
  interrupts();
  pendingMm += n * MM_PER_TIP;

  if (WiFi.status() != WL_CONNECTED) connectWiFi();
  if (WiFi.status() != WL_CONNECTED) return;  // keep pendingMm for the next attempt

  float chunk = pendingMm > MAX_MM_PER_REPORT ? MAX_MM_PER_REPORT : pendingMm;
  if (sendReading(chunk)) pendingMm -= chunk;
}
