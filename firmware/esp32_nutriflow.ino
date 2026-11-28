/*
 * ============================================================================
 * NutriFlow - Firmware ESP32 Utama (Pinout Final, Harvest FSM & Servo 360)
 * ============================================================================
 * Library Arduino IDE:
 *   1. ArduinoJson (by Benoit Blanchon)
 *   2. ESP32Servo  (by Kevin Harrington)
 * Board: ESP32 Dev Module
 * Catatan: Relay diset aktif HIGH (HIGH = ON, LOW = OFF). Ubah RELAY_ACTIVE_LOW ke true jika modul relay Anda aktif LOW.
 *
 * PEMETAAN PIN FINAL:
 *   - GPIO 32 : Relay 1 -> Pompa Inflow
 *   - GPIO 33 : Relay 2 -> Pompa Outflow
 *   - GPIO 25 : Relay 3 -> Pompa Celup Sirkulasi
 *   - GPIO 26 : Relay 4 -> Pompa Panen (Wolffia -> Saringan)
 *   - GPIO 27 : Relay 5 -> Pompa Feed / Pakan
 *   - GPIO 14 : Relay 6 -> Grow Light LED
 *   - GPIO 12 : Relay 7 -> Lampu Pijar Pengering
 *   - GPIO 13 : Aerator Kolam Lele
 *   - GPIO 18 : Servo 360° PWM Hitam (Penyapu Saringan / Panen)
 *   - GPIO 23 : Servo Pakan PWM Biru SG90 (Dispenser Pakan)
 *   - GPIO 19 : Ultrasonic Trigger (HC-SR04)
 *   - GPIO 21 : Ultrasonic Echo (HC-SR04)
 *   - GPIO 35 : Sensor Turbidity Optik (Analog ADC1)
 */

#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>
#include <ESP32Servo.h>
#include <time.h>

// --- Konfigurasi WiFi & Supabase ---
const char* WIFI_SSID = "NutriFlow";
const char* WIFI_PASS = "NutriFlowADMIN";

#define USE_STATIC_IP false
IPAddress local_IP(192, 168, 1, 51);
IPAddress gateway(192, 168, 1, 1);
IPAddress subnet(255, 255, 255, 0);
IPAddress primaryDNS(8, 8, 8, 8);

const String SUPABASE_URL = "https://sdgdcpwfkwmjhxttxfjb.supabase.co";
const String SUPABASE_ANON_KEY = "sb_publishable_Igvq4nq5i5qQOvLAXqlaRg__5zDI8Wd";

// --- Pengaturan Logika Relay (false = Aktif HIGH, true = Aktif LOW) ---
#define RELAY_ACTIVE_LOW false
#define RELAY_ON  (RELAY_ACTIVE_LOW ? LOW : HIGH)
#define RELAY_OFF (RELAY_ACTIVE_LOW ? HIGH : LOW)

// --- Pin Sensor ---
#define PIN_TRIG 19
#define PIN_ECHO 21
#define PIN_TURB 35

// --- Pemetaan 10 Aktuator (8 Relay/Output + 2 Servo) ---
struct Actuator {
  const char* id;
  int pin;
  bool isServo;
  bool state;
};

Actuator actuators[] = {
  {"inflow",        32, false, false},
  {"outflow",       33, false, false},
  {"circ",          25, false, true},
  {"harvestpump",   26, false, false},
  {"feedpump",      27, false, false},
  {"growlight",     14, false, true},
  {"heater",        12, false, false},
  {"aerator",       13, false, true},
  {"servo_harvest", 18, true,  false}, // Servo 360 Hitam (Stop = 90)
  {"servo_feed",    23, true,  false}  // Servo SG90 Biru (0 <-> 90)
};
const int ACTUATOR_COUNT = sizeof(actuators) / sizeof(actuators[0]);

Servo servoHarvest360;
Servo servoFeed;
WebServer server(80);

// --- Pengaturan Sinkronisasi Cloud ---
String opMode = "auto";
int sensorIntervalMin = 5;
String growlightOnHM = "06:00";
String growlightOffHM = "18:00";
float harvestTriggerPct = 90.0f;
int harvestPumpSec = 10;
int heaterDurationMin = 60;
float servoHarvestSec = 3.0f;
float servoHarvestBackSec = 3.0f;
bool servoHarvestReverse = false;
int servoFeedOpenDeg = 90;
int servoFeedCloseDeg = 0;
int servoFeedSec = 3;

// --- State Machine Siklus Panen Otomatis ---
enum HarvestPhase {
  HARVEST_IDLE,
  HARVEST_SUCTION,     // Pompa panen aktif (seluruh pompa lain + growlight WAJIB mati)
  HARVEST_DRYING,      // Pompa normal & growlight kembali normal + Lampu Pijar ON
  HARVEST_SWEEP_FWD,   // Servo 360 putar maju menjatuhkan Wolffia kering
  HARVEST_SWEEP_BACK   // Servo 360 putar balik ke posisi awal
};

HarvestPhase harvestPhase = HARVEST_IDLE;
unsigned long phaseStartMs = 0;
long lastTriggeredScanId = -1;

String lastTriggeredMinute = "";
unsigned long lastPollMs = 0;
unsigned long lastSensorMs = 0;
float lastWaterLevel = 0.0f, lastTurbidity = 0.0f, lastAmmonia = 0.0f;

// --- Header CORS + Private Network Access ---
void sendCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "*");
  server.sendHeader("Access-Control-Allow-Private-Network", "true");
}

String supabaseRequest(const String& path, const String& method, const String& body = "") {
  server.handleClient();
  WiFiClientSecure client;
  client.setInsecure();
  client.setHandshakeTimeout(6);
  client.setTimeout(6);

  HTTPClient http;
  http.setTimeout(6000);
  http.setReuse(false);
  http.begin(client, SUPABASE_URL + path);
  http.addHeader("apikey", SUPABASE_ANON_KEY);
  http.addHeader("Authorization", "Bearer " + SUPABASE_ANON_KEY);
  http.addHeader("Content-Type", "application/json");
  if (method == "PATCH") http.addHeader("Prefer", "return=minimal");

  int code = -1;
  if (method == "POST") code = http.POST(body);
  else if (method == "PATCH") code = http.PATCH(body);
  else code = http.GET();

  String response = (code > 0) ? http.getString() : "";
  if (code <= 0 || code >= 400) {
    Serial.printf("[SB ERR %d] %s %s -> %s\n", code, method.c_str(), path.c_str(), response.c_str());
  }
  http.end();
  server.handleClient();
  return response;
}

void stopServo360Pin() {
  if (servoHarvest360.attached()) {
    servoHarvest360.writeMicroseconds(1500);
    delay(80);
    servoHarvest360.detach();
  }
  pinMode(18, OUTPUT);
  digitalWrite(18, LOW); // Pastikan pin tidak floating agar servo 360 tidak jalan sendiri
}

void runServo360SweepCycle() {
  int fwdUs = servoHarvestReverse ? 1000 : 2000;
  int backUs = servoHarvestReverse ? 2000 : 1000;
  unsigned long fwdMs = (unsigned long)(max(0.1f, servoHarvestSec) * 1000.0f);
  unsigned long backMs = (unsigned long)(max(0.1f, servoHarvestBackSec) * 1000.0f);

  Serial.printf("[SERVO 360] Putar maju (%d us) selama %.1f detik...\n", fwdUs, servoHarvestSec);
  actuators[8].state = true;
  servoHarvest360.setPeriodHertz(50);
  servoHarvest360.attach(18, 500, 2500);
  servoHarvest360.writeMicroseconds(fwdUs);
  delay(fwdMs);

  servoHarvest360.writeMicroseconds(1500);
  delay(250);

  Serial.printf("[SERVO 360] Putar mundur (%d us) selama %.1f detik...\n", backUs, servoHarvestBackSec);
  servoHarvest360.writeMicroseconds(backUs);
  delay(backMs);

  stopServo360Pin();
  actuators[8].state = false;
  supabaseRequest("/rest/v1/actuator_controls?id=eq.servo_harvest", "PATCH", "{\"state\":false}");
  Serial.println("[SERVO 360] Selesai & panel dikembalikan OFF.");
}

void runServoFeedCycle(int durationSec) {
  int sec = max(1, durationSec);
  Serial.printf("[SERVO PAKAN] Buka (%d deg) selama %d detik -> Tutup (%d deg)\n",
                servoFeedOpenDeg, sec, servoFeedCloseDeg);
  actuators[9].state = true;
  servoFeed.write(servoFeedOpenDeg);
  delay((unsigned long)sec * 1000UL);
  servoFeed.write(servoFeedCloseDeg);
  actuators[9].state = false;
  supabaseRequest("/rest/v1/actuator_controls?id=eq.servo_feed", "PATCH", "{\"state\":false}");
}

void setActuatorState(const char* id, bool on, bool syncToCloud = false) {
  for (int i = 0; i < ACTUATOR_COUNT; i++) {
    if (strcmp(actuators[i].id, id) == 0) {
      if (actuators[i].state == on) return;
      actuators[i].state = on;

      if (actuators[i].isServo) {
        if (strcmp(id, "servo_feed") == 0) {
          if (on) {
            runServoFeedCycle(servoFeedSec);
          } else {
            servoFeed.write(servoFeedCloseDeg);
          }
        } else if (strcmp(id, "servo_harvest") == 0) {
          if (on) {
            runServo360SweepCycle();
          } else {
            stopServo360Pin();
          }
        }
      } else {
        int level = on ? RELAY_ON : RELAY_OFF;
        digitalWrite(actuators[i].pin, level);
        Serial.printf("[AKTUATOR] %s (GPIO %d) -> %s (%s)\n",
                      id, actuators[i].pin, on ? "ON" : "OFF", level == HIGH ? "HIGH" : "LOW");
      }

      if (syncToCloud && !actuators[i].isServo) {
        String payload = String("{\"state\":") + (on ? "true" : "false") + "}";
        supabaseRequest("/rest/v1/actuator_controls?id=eq." + String(id), "PATCH", payload);
      }
      break;
    }
  }
}

void startHarvestSequence() {
  if (harvestPhase != HARVEST_IDLE) return;
  Serial.println("[HARVEST] Memulai siklus panen: semua pompa & growlight dimatikan, pompa panen ON.");

  // Selama pengisapan: seluruh pompa lain + growlight WAJIB mati
  setActuatorState("inflow", false, true);
  setActuatorState("outflow", false, true);
  setActuatorState("circ", false, true);
  setActuatorState("feedpump", false, true);
  setActuatorState("growlight", false, true);
  setActuatorState("harvestpump", true, true);

  harvestPhase = HARVEST_SUCTION;
  phaseStartMs = millis();
}

void updateHarvestStateMachine() {
  if (harvestPhase == HARVEST_IDLE) return;
  unsigned long elapsed = millis() - phaseStartMs;

  if (harvestPhase == HARVEST_SUCTION) {
    if (elapsed >= (unsigned long)max(1, harvestPumpSec) * 1000UL) {
      Serial.println("[HARVEST] Pengisapan selesai -> Pompa normal kembali, Lampu Pijar ON.");
      setActuatorState("harvestpump", false, true);
      setActuatorState("circ", true, true);
      setActuatorState("heater", true, true);
      harvestPhase = HARVEST_DRYING;
      phaseStartMs = millis();
    }
  } else if (harvestPhase == HARVEST_DRYING) {
    if (elapsed >= (unsigned long)max(1, heaterDurationMin) * 60000UL) {
      Serial.println("[HARVEST] Pengeringan selesai -> Lampu Pijar OFF, memicu Servo 360°.");
      setActuatorState("heater", false, true);
      int fwdUs = servoHarvestReverse ? 1000 : 2000;
      actuators[8].state = true;
      servoHarvest360.attach(18, 500, 2500);
      servoHarvest360.writeMicroseconds(fwdUs);
      harvestPhase = HARVEST_SWEEP_FWD;
      phaseStartMs = millis();
    }
  } else if (harvestPhase == HARVEST_SWEEP_FWD) {
    if (elapsed >= (unsigned long)(max(0.1f, servoHarvestSec) * 1000.0f)) {
      servoHarvest360.writeMicroseconds(1500);
      delay(250);
      int backUs = servoHarvestReverse ? 2000 : 1000;
      servoHarvest360.writeMicroseconds(backUs);
      harvestPhase = HARVEST_SWEEP_BACK;
      phaseStartMs = millis();
    }
  } else if (harvestPhase == HARVEST_SWEEP_BACK) {
    if (elapsed >= (unsigned long)(max(0.1f, servoHarvestBackSec) * 1000.0f)) {
      stopServo360Pin();
      actuators[8].state = false;
      supabaseRequest("/rest/v1/actuator_controls?id=eq.servo_harvest", "PATCH", "{\"state\":false}");
      harvestPhase = HARVEST_IDLE;
      Serial.println("[HARVEST] Siklus panen selesai! Kembali ke mode normal.");
    }
  }
}

void handleStatusEndpoint() {
  sendCorsHeaders();
  char buf[260];
  snprintf(
    buf,
    sizeof(buf),
    "{\"status\":\"online\",\"device\":\"esp32_main\",\"ip\":\"%s\",\"mode\":\"%s\","
    "\"harvest_phase\":%d,\"water_level\":%.1f,\"turbidity\":%.1f,\"ammonia\":%.3f}",
    WiFi.localIP().toString().c_str(), opMode.c_str(), (int)harvestPhase,
    lastWaterLevel, lastTurbidity, lastAmmonia
  );
  server.send(200, "application/json", buf);
}

void handleTestServoEndpoint() {
  sendCorsHeaders();
  server.send(200, "application/json", "{\"ok\":true,\"message\":\"Servo 360 sweep triggered\"}");
  runServo360SweepCycle();
}

void handleTestFeedServoEndpoint() {
  sendCorsHeaders();
  server.send(200, "application/json", "{\"ok\":true,\"message\":\"Servo feed test triggered\"}");
  runServoFeedCycle(servoFeedSec);
}

void handleTriggerHarvestEndpoint() {
  sendCorsHeaders();
  startHarvestSequence();
  server.send(200, "application/json", "{\"ok\":true,\"message\":\"Harvest sequence started\"}");
}

void handleActuatorEndpoint() {
  sendCorsHeaders();
  if (!server.hasArg("id") || !server.hasArg("state")) {
    server.send(400, "application/json", "{\"error\":\"Missing id or state\"}");
    return;
  }
  String id = server.arg("id");
  bool on = (server.arg("state") == "1" || server.arg("state") == "true");
  opMode = "manual";
  Serial.printf("[LAN CMD] %s -> %s\n", id.c_str(), on ? "ON" : "OFF");
  server.send(200, "application/json", "{\"ok\":true}");
  setActuatorState(id.c_str(), on, false);
}

void handleModeEndpoint() {
  sendCorsHeaders();
  if (server.hasArg("value")) {
    opMode = server.arg("value");
    Serial.println("[LAN MODE] -> " + opMode);
  }
  server.send(200, "application/json", "{\"ok\":true}");
}

float readWaterLevelCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);
  long duration = pulseIn(PIN_ECHO, HIGH, 30000);
  float distanceCm = duration * 0.0343f / 2.0f;
  return max(0.0f, 35.0f - distanceCm);
}

float readAveragedAdc(int pin) {
  long sum = 0;
  for (int i = 0; i < 20; i++) {
    sum += analogRead(pin);
    delay(2);
  }
  return sum / 20.0f;
}

void readAndUploadSensors() {
  float waterLevel = readWaterLevelCm();
  float turbidity  = max(0.0f, (1.0f - readAveragedAdc(PIN_TURB) / 4095.0f) * 120.0f);
  // Estimasi Amonia NH3 (ppm) dari korelasi kekeruhan limbah organik
  float ammonia    = turbidity * 0.0068f;

  lastWaterLevel = waterLevel;
  lastTurbidity  = turbidity;
  lastAmmonia    = ammonia;

  char payload[160];
  snprintf(
    payload,
    sizeof(payload),
    "{\"water_level\":%.1f,\"turbidity\":%.1f,\"ammonia\":%.3f}",
    waterLevel, turbidity, ammonia
  );

  supabaseRequest("/rest/v1/sensor_logs", "POST", payload);
  Serial.printf("[SENSOR] Air=%.1fcm Turb=%.1fNTU Est.NH3=%.3fppm\n",
                waterLevel, turbidity, ammonia);

  // Jika tidak sedang fase pengisapan pompa panen, jalankan kontrol level air & aerator otomatis
  if (opMode == "auto" && harvestPhase != HARVEST_SUCTION) {
    bool needInflow  = waterLevel < 18.0f;
    bool needOutflow = (waterLevel > 28.0f) || (ammonia > 0.50f);
    setActuatorState("inflow", needInflow, true);
    setActuatorState("outflow", needOutflow, true);
    setActuatorState("circ", true, true);
    setActuatorState("aerator", true, true);
  }
}

void triggerFeedingCycle(int durationSec, const String& feedType) {
  if (harvestPhase == HARVEST_SUCTION) return;
  if (feedType == "wolffia") {
    Serial.printf("[PAKAN WOLFFIA] Pompa Feed (GPIO 27) aktif %d detik\n", durationSec);
    setActuatorState("feedpump", true, true);
    delay((unsigned long)max(1, durationSec) * 1000UL);
    setActuatorState("feedpump", false, true);
  } else {
    Serial.printf("[PAKAN PELET] Servo Pakan (GPIO 23) buka %d deg selama %d detik\n", servoFeedOpenDeg, durationSec);
    runServoFeedCycle(durationSec);
  }
}

int hmToMinutes(const String& hm) {
  if (hm.length() < 5) return 0;
  return hm.substring(0, 2).toInt() * 60 + hm.substring(3, 5).toInt();
}

void pollCloudState() {
  static unsigned long lastHeartbeatMs = 0;
  // 1. Ambil seluruh konfigurasi settings dari Supabase (pakai select=* agar tetap aman walau kolom baru belum dibuat)
  String settingsJson = supabaseRequest("/rest/v1/settings?id=eq.1&select=*", "GET");
  if (settingsJson.length() > 2) {
    DynamicJsonDocument doc(2048);
    DeserializationError err = deserializeJson(doc, settingsJson);
    if (err) {
      Serial.printf("[JSON ERR settings] %s | raw=%s\n", err.c_str(), settingsJson.c_str());
    } else if (doc.is<JsonArray>() && doc.size() > 0) {
      JsonObject s = doc[0];
      String nextMode     = String((const char*)(s["mode"] | "auto"));
      if (nextMode != opMode) {
        Serial.println("[MODE] Berubah ke: " + nextMode);
      }
      float prevServoSec = servoHarvestSec;
      float prevServoBackSec = servoHarvestBackSec;
      bool prevRev = servoHarvestReverse;
      int prevPumpSec = harvestPumpSec;
      int prevHeaterMin = heaterDurationMin;
      int prevFeedOpen = servoFeedOpenDeg;
      int prevFeedClose = servoFeedCloseDeg;
      int prevFeedSec = servoFeedSec;

      opMode              = nextMode;
      sensorIntervalMin   = max(1, (int)(s["sensor_interval_min"] | 5));
      growlightOnHM       = String((const char*)(s["growlight_on"] | "06:00"));
      growlightOffHM      = String((const char*)(s["growlight_off"] | "18:00"));
      harvestTriggerPct   = (float)(s["harvest_trigger_pct"] | 90.0);
      harvestPumpSec      = max(1, (int)(s["harvest_pump_sec"] | 10));
      heaterDurationMin   = max(1, (int)(s["heater_duration_min"] | 60));
      servoHarvestSec     = max(0.1f, (float)(s["servo_harvest_sec"] | 3.0f));
      servoHarvestBackSec = max(0.1f, (float)(s["servo_harvest_back_sec"] | servoHarvestSec));
      servoHarvestReverse = (bool)(s["servo_harvest_reverse"] | false);
      servoFeedOpenDeg    = constrain((int)(s["servo_feed_open_deg"] | 90), 0, 180);
      servoFeedCloseDeg   = constrain((int)(s["servo_feed_close_deg"] | 0), 0, 180);
      servoFeedSec        = max(1, (int)(s["servo_feed_sec"] | 3));

      if (prevFeedClose != servoFeedCloseDeg && !actuators[9].state) {
        servoFeed.write(servoFeedCloseDeg);
      }

      if (fabs(prevServoSec - servoHarvestSec) > 0.05f || fabs(prevServoBackSec - servoHarvestBackSec) > 0.05f ||
          prevRev != servoHarvestReverse || prevPumpSec != harvestPumpSec ||
          prevHeaterMin != heaterDurationMin || prevFeedOpen != servoFeedOpenDeg ||
          prevFeedClose != servoFeedCloseDeg || prevFeedSec != servoFeedSec) {
        Serial.printf("[SETTINGS] Servo360 Maju=%.1fs Mundur=%.1fs Rev=%d | Pakan=%d->%d deg (%ds) | Panen=%ds | Pijar=%dm\n",
                      servoHarvestSec, servoHarvestBackSec, servoHarvestReverse ? 1 : 0,
                      servoFeedCloseDeg, servoFeedOpenDeg, servoFeedSec,
                      harvestPumpSec, heaterDurationMin);
      }

      if ((bool)(s["servo_test_requested"] | false)) {
        Serial.println("[CLOUD CMD] Menjalankan Tes Servo 360°...");
        supabaseRequest("/rest/v1/settings?id=eq.1", "PATCH", "{\"servo_test_requested\":false}");
        runServo360SweepCycle();
      }
      if ((bool)(s["servo_feed_test_requested"] | false)) {
        Serial.println("[CLOUD CMD] Menjalankan Tes Servo Pakan SG90...");
        supabaseRequest("/rest/v1/settings?id=eq.1", "PATCH", "{\"servo_feed_test_requested\":false}");
        runServoFeedCycle(servoFeedSec);
      }
    } else {
      Serial.println("[POLL] Tabel settings kosong atau bukan array: " + settingsJson);
    }
  } else {
    Serial.println("[POLL] settingsJson kosong: " + settingsJson);
  }

  if (millis() - lastHeartbeatMs > 12000UL) {
    lastHeartbeatMs = millis();
    supabaseRequest("/rest/v1/settings?id=eq.1", "PATCH", "{\"esp32_last_seen\":\"now\"}");
    Serial.printf("[HEARTBEAT] Mode=%s | IP=%s | Heap=%u\n",
                  opMode.c_str(), WiFi.localIP().toString().c_str(), ESP.getFreeHeap());
  }

  // 2. Mode Manual: Sinkronisasi status 10 aktuator dari Dashboard
  if (opMode == "manual") {
    String actJson = supabaseRequest("/rest/v1/actuator_controls?select=id,state", "GET");
    if (actJson.length() > 2) {
      DynamicJsonDocument doc(2048);
      DeserializationError err = deserializeJson(doc, actJson);
      if (err) {
        Serial.printf("[JSON ERR actuators] %s\n", err.c_str());
      } else if (doc.is<JsonArray>()) {
        for (JsonObject row : doc.as<JsonArray>()) {
          const char* id = row["id"] | "";
          bool st = row["state"] | false;
          setActuatorState(id, st, false);
        }
      }
    }
    return;
  }

  // 3. Mode Otomatis: Cek Jadwal Growlight & Jadwal Pakan (timeout 10ms agar tidak memblokir web server!)
  struct tm timeinfo;
  if (getLocalTime(&timeinfo, 10) && harvestPhase != HARVEST_SUCTION) {
    char currentHM[6];
    strftime(currentHM, sizeof(currentHM), "%H:%M", &timeinfo);

    int nowMin = timeinfo.tm_hour * 60 + timeinfo.tm_min;
    int onMin  = hmToMinutes(growlightOnHM);
    int offMin = hmToMinutes(growlightOffHM);
    bool glowOn = (onMin <= offMin) ? (nowMin >= onMin && nowMin < offMin)
                                    : (nowMin >= onMin || nowMin < offMin);
    setActuatorState("growlight", glowOn, true);

    if (lastTriggeredMinute != String(currentHM)) {
      String schedJson = supabaseRequest("/rest/v1/schedules?enabled=eq.true&select=feed_time,duration_sec,feed_type", "GET");
      if (schedJson.length() > 2) {
        DynamicJsonDocument sDoc(1024);
        if (!deserializeJson(sDoc, schedJson)) {
          for (JsonObject row : sDoc.as<JsonArray>()) {
            const char* ft = row["feed_time"] | "";
            if (strcmp(ft, currentHM) == 0) {
              lastTriggeredMinute = String(currentHM);
              int dur = row["duration_sec"] | 5;
              String ftype = String((const char*)(row["feed_type"] | "pelet"));
              triggerFeedingCycle(dur, ftype);
              break;
            }
          }
        }
      }
    }
  }

  // 4. Cek hasil scan Wolffia terbaru -> trigger siklus panen otomatis jika >= harvestTriggerPct
  if (harvestPhase == HARVEST_IDLE) {
    String scanJson = supabaseRequest("/rest/v1/wolffia_scans?select=id,harvest_pct&order=created_at.desc&limit=1", "GET");
    if (scanJson.length() > 2) {
      StaticJsonDocument<256> sDoc;
      if (!deserializeJson(sDoc, scanJson) && sDoc.size() > 0) {
        long scanId = sDoc[0]["id"] | -1;
        float pct = sDoc[0]["harvest_pct"] | 0.0f;
        if (scanId > 0 && scanId != lastTriggeredScanId && pct >= harvestTriggerPct) {
          lastTriggeredScanId = scanId;
          Serial.printf("[AUTO HARVEST] Kepadatan %.1f%% >= %.1f%%!\n", pct, harvestTriggerPct);
          startHarvestSequence();
        }
      }
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("=== NutriFlow ESP32 Booting ===");

  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);

  for (int i = 0; i < ACTUATOR_COUNT; i++) {
    if (!actuators[i].isServo) {
      pinMode(actuators[i].pin, OUTPUT);
      digitalWrite(actuators[i].pin, actuators[i].state ? RELAY_ON : RELAY_OFF);
    }
  }
  Serial.println("[INIT] Pin sensor & relay selesai.");

  // Pastikan pin GPIO 18 ditarik LOW (tidak floating) saat Servo 360 diam
  stopServo360Pin();
  servoFeed.setPeriodHertz(50);
  servoFeed.attach(23, 500, 2500);
  servoFeed.write(servoFeedCloseDeg); // Posisi tutup Servo Pakan SG90

  if (USE_STATIC_IP) {
    WiFi.config(local_IP, gateway, subnet, primaryDNS);
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("[WIFI] Menghubungkan ke ");
  Serial.println(WIFI_SSID);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    if (++tries % 30 == 0) {
      Serial.println("\n[WIFI] Belum terhubung! Pastikan WiFi 2.4GHz & password benar.");
    }
  }
  Serial.println("\n[WIFI] Terhubung! IP ESP32: " + WiFi.localIP().toString());

  server.on("/status", HTTP_GET, handleStatusEndpoint);
  server.on("/status", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.on("/test-servo", HTTP_GET, handleTestServoEndpoint);
  server.on("/test-servo", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.on("/test-servo-feed", HTTP_GET, handleTestFeedServoEndpoint);
  server.on("/test-servo-feed", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.on("/trigger-harvest", HTTP_GET, handleTriggerHarvestEndpoint);
  server.on("/trigger-harvest", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.on("/actuator", HTTP_GET, handleActuatorEndpoint);
  server.on("/actuator", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.on("/mode", HTTP_GET, handleModeEndpoint);
  server.on("/mode", HTTP_OPTIONS, []() { sendCorsHeaders(); server.send(204); });
  server.begin();

  configTime(7 * 3600, 0, "pool.ntp.org", "time.google.com");
  Serial.println("[READY] WebServer aktif! Memulai loop...");
  // Biarkan loop() berjalan duluan agar WebServer langsung responsif
  lastPollMs = millis() - 2500UL;
  lastSensorMs = millis();
}

bool initialSensorSent = false;

void loop() {
  server.handleClient();
  updateHarvestStateMachine();

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    delay(1000);
    return;
  }

  unsigned long now = millis();
  if (now - lastPollMs >= 3000UL) {
    lastPollMs = now;
    pollCloudState();

    // Kirim sensor pertama kali setelah mode cloud selesai dibaca
    if (!initialSensorSent) {
      initialSensorSent = true;
      lastSensorMs = now;
      readAndUploadSensors();
    }
  }

  if (initialSensorSent && (now - lastSensorMs >= (unsigned long)sensorIntervalMin * 60000UL)) {
    lastSensorMs = now;
    readAndUploadSensors();
  }
}
