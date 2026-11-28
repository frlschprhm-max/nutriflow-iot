/*
 * ============================================================================
 * NutriFlow - Firmware ESP32-CAM (Static IP + CORS Live Capture + ExG)
 * ============================================================================
 * Board: AI Thinker ESP32-CAM
 * Library: ArduinoJson
 * Fitur:
 *   1. Mendukung Static IP opsional agar alamat IP mudah diatur di Web Dashboard.
 *   2. Menyediakan HTTP Endpoint dengan header CORS (Access-Control-Allow-Origin: *):
 *        - GET /capture : Paksa ambil foto baru, analisis ExG, upload Supabase, kirim JPEG ke Web
 *        - GET /stream  : Live MJPEG stream untuk pemantauan langsung di halaman Analisis Visual
 *        - GET /status  : Cek status online/offline ESP32-CAM & skor ExG terakhir
 *   3. Membaca ambang harvest_trigger_pct dari Supabase settings (default 90%).
 */

#include "esp_camera.h"
#include "img_converters.h"
#include <WiFi.h>
#include <WebServer.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <ArduinoJson.h>

// --- Konfigurasi WiFi ---
const char* WIFI_SSID = "NutriFlow";
const char* WIFI_PASS = "NutriFlowADMIN";

// --- Konfigurasi Static IP (false = pakai DHCP otomatis agar cocok di semua WiFi/Hotspot) ---
#define USE_STATIC_IP false
IPAddress local_IP(192, 168, 1, 50);
IPAddress gateway(192, 168, 1, 1);
IPAddress subnet(255, 255, 255, 0);
IPAddress primaryDNS(8, 8, 8, 8);

// --- Konfigurasi Supabase ---
const String SUPABASE_URL = "https://sdgdcpwfkwmjhxttxfjb.supabase.co";
const String SUPABASE_ANON_KEY = "sb_publishable_Igvq4nq5i5qQOvLAXqlaRg__5zDI8Wd";
const String STORAGE_BUCKET = "wolffia-images";

#define FLASH_LED_PIN 4

WebServer server(80);
unsigned long lastAutoCaptureMs = 0;
int photosPerDay = 6;
float harvestThresholdPct = 90.0f;

struct ExgMetrics {
  float avgR;
  float avgG;
  float avgB;
  float exgScore;
  float harvestPct;
  float healthPct;
  float yellowPct;
  String status;
};

ExgMetrics lastMetrics = {0, 0, 0, 0, 0, 0, 0, "MENUNGGU"};

void initCamera() {
  camera_config_t config = {};
  config.ledc_channel = LEDC_CHANNEL_0;
  config.ledc_timer   = LEDC_TIMER_0;
  config.pin_d0       = 5;
  config.pin_d1       = 18;
  config.pin_d2       = 19;
  config.pin_d3       = 21;
  config.pin_d4       = 36;
  config.pin_d5       = 39;
  config.pin_d6       = 34;
  config.pin_d7       = 35;
  config.pin_xclk     = 0;
  config.pin_pclk     = 22;
  config.pin_vsync    = 25;
  config.pin_href     = 23;
  config.pin_sccb_sda = 26;
  config.pin_sccb_scl = 27;
  config.pin_pwdn     = 32;
  config.pin_reset    = -1;
  config.xclk_freq_hz = 20000000;
  config.pixel_format = PIXFORMAT_JPEG;
  config.frame_size   = FRAMESIZE_QVGA; // 320x240
  config.jpeg_quality = 12;
  config.fb_count     = 1;
  config.fb_location  = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;

  esp_err_t err = esp_camera_init(&config);
  if (err != ESP_OK) {
    Serial.printf("[CAM ERR] Gagal inisialisasi kamera: 0x%x\n", err);
  } else {
    Serial.printf("[CAM INIT] Kamera siap! PSRAM=%s\n", psramFound() ? "ADA" : "TIDAK ADA");
  }
}

// Implementasi Algoritma Excess Green Index: ExG = 2G - R - B
ExgMetrics analyzeWolffiaExG(camera_fb_t* fb) {
  ExgMetrics m = {0, 0, 0, 0, 0, 0, 0, "MASA TUMBUH"};
  size_t rgbBytes = (size_t)fb->width * fb->height * 3;
  uint8_t* rgb = (uint8_t*)(psramFound() ? ps_malloc(rgbBytes) : malloc(rgbBytes));
  if (!rgb) {
    Serial.println("[EXG ERR] Memori RGB gagal dialokasikan.");
    return m;
  }

  if (!fmt2rgb888(fb->buf, fb->len, PIXFORMAT_JPEG, rgb)) {
    free(rgb);
    return m;
  }

  long totalPixels = (long)fb->width * fb->height;
  long long sumR = 0, sumG = 0, sumB = 0;
  long greenPixels = 0;
  long yellowPixels = 0;

  for (long i = 0; i < totalPixels; i++) {
    int r = rgb[i * 3];
    int g = rgb[i * 3 + 1];
    int b = rgb[i * 3 + 2];

    sumR += r;
    sumG += g;
    sumB += b;

    int exg = (2 * g) - r - b;

    if (exg > 22 && g > r + 8 && g > b + 12) {
      greenPixels++;
    } else if (r > b + 25 && g > b + 20 && abs(r - g) <= 45) {
      yellowPixels++;
    }
  }

  free(rgb);

  m.avgR = (float)sumR / totalPixels;
  m.avgG = (float)sumG / totalPixels;
  m.avgB = (float)sumB / totalPixels;
  m.exgScore = (2.0f * m.avgG) - m.avgR - m.avgB;

  long biomassPixels = greenPixels + yellowPixels;
  float coveragePct = (100.0f * biomassPixels) / totalPixels;

  m.harvestPct = min(100.0f, coveragePct * 1.18f);
  m.healthPct  = (biomassPixels > 0) ? (100.0f * greenPixels / biomassPixels) : 0.0f;
  m.yellowPct  = (biomassPixels > 0) ? (100.0f * yellowPixels / biomassPixels) : 0.0f;
  m.status     = (m.harvestPct >= harvestThresholdPct)
                   ? "SIAP PANEN"
                   : (m.healthPct < 65.0f ? "PERLU NUTRISI" : "MASA TUMBUH");

  return m;
}

void uploadScanToSupabase(camera_fb_t* fb, const ExgMetrics& m) {
  String fileName = "wolffia_" + String(millis()) + ".jpg";
  WiFiClientSecure client;
  client.setInsecure();
  client.setHandshakeTimeout(6);
  client.setTimeout(6);

  HTTPClient uploadHttp;
  uploadHttp.setTimeout(6000);
  uploadHttp.setReuse(false);
  String uploadUrl = SUPABASE_URL + "/storage/v1/object/" + STORAGE_BUCKET + "/" + fileName;
  uploadHttp.begin(client, uploadUrl);
  uploadHttp.addHeader("apikey", SUPABASE_ANON_KEY);
  uploadHttp.addHeader("Authorization", "Bearer " + SUPABASE_ANON_KEY);
  uploadHttp.addHeader("Content-Type", "image/jpeg");
  int uploadCode = uploadHttp.POST(fb->buf, fb->len);
  uploadHttp.end();

  if (uploadCode != 200 && uploadCode != 201) {
    Serial.printf("[CAM] Upload Storage gagal HTTP %d\n", uploadCode);
    return;
  }

  String publicUrl = SUPABASE_URL + "/storage/v1/object/public/" + STORAGE_BUCKET + "/" + fileName;
  char payload[512];
  snprintf(
    payload,
    sizeof(payload),
    "{\"image_url\":\"%s\",\"avg_r\":%.1f,\"avg_g\":%.1f,\"avg_b\":%.1f,"
    "\"exg_score\":%.2f,\"harvest_pct\":%.1f,\"health_pct\":%.1f,"
    "\"yellow_pct\":%.1f,\"harvest_status\":\"%s\"}",
    publicUrl.c_str(), m.avgR, m.avgG, m.avgB,
    m.exgScore, m.harvestPct, m.healthPct, m.yellowPct, m.status.c_str()
  );

  WiFiClientSecure dbClient;
  dbClient.setInsecure();
  dbClient.setHandshakeTimeout(6);
  dbClient.setTimeout(6);
  HTTPClient dbHttp;
  dbHttp.setTimeout(6000);
  dbHttp.setReuse(false);
  dbHttp.begin(dbClient, SUPABASE_URL + "/rest/v1/wolffia_scans");
  dbHttp.addHeader("apikey", SUPABASE_ANON_KEY);
  dbHttp.addHeader("Authorization", "Bearer " + SUPABASE_ANON_KEY);
  dbHttp.addHeader("Content-Type", "application/json");
  int dbCode = dbHttp.POST(payload);
  dbHttp.end();
  Serial.printf("[CAM] Upload DB wolffia_scans HTTP %d | ExG=%.2f Panen=%.1f%%\n",
                dbCode, m.exgScore, m.harvestPct);
}

void addCorsHeaders() {
  server.sendHeader("Access-Control-Allow-Origin", "*");
  server.sendHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  server.sendHeader("Access-Control-Allow-Headers", "*");
  server.sendHeader("Access-Control-Allow-Private-Network", "true");
  server.sendHeader("Access-Control-Expose-Headers", "X-ExG-Score, X-Harvest-Pct, X-Health-Pct, X-Harvest-Status");
}

void fetchScheduleFromCloud() {
  WiFiClientSecure client;
  client.setInsecure();
  HTTPClient http;
  http.begin(client, SUPABASE_URL + "/rest/v1/settings?select=photo_per_day,harvest_trigger_pct&id=eq.1");
  http.addHeader("apikey", SUPABASE_ANON_KEY);
  http.addHeader("Authorization", "Bearer " + SUPABASE_ANON_KEY);

  if (http.GET() == 200) {
    StaticJsonDocument<256> doc;
    if (!deserializeJson(doc, http.getString()) && doc.size() > 0) {
      photosPerDay = max(1, (int)(doc[0]["photo_per_day"] | 6));
      harvestThresholdPct = (float)(doc[0]["harvest_trigger_pct"] | 90.0);
    }
  }
  http.end();
}

void handleCaptureNow() {
  addCorsHeaders();
  fetchScheduleFromCloud();

  digitalWrite(FLASH_LED_PIN, HIGH);
  delay(220);
  camera_fb_t* fb = esp_camera_fb_get();
  digitalWrite(FLASH_LED_PIN, LOW);

  if (!fb) {
    server.send(500, "application/json", "{\"error\":\"Camera capture failed\"}");
    return;
  }

  lastMetrics = analyzeWolffiaExG(fb);
  uploadScanToSupabase(fb, lastMetrics);

  server.sendHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  server.sendHeader("X-ExG-Score", String(lastMetrics.exgScore, 2));
  server.sendHeader("X-Harvest-Pct", String(lastMetrics.harvestPct, 1));
  server.sendHeader("X-Health-Pct", String(lastMetrics.healthPct, 1));
  server.sendHeader("X-Harvest-Status", lastMetrics.status);
  server.send_P(200, "image/jpeg", (const char*)fb->buf, fb->len);

  esp_camera_fb_return(fb);
}

void handleMjpegStream() {
  WiFiClient client = server.client();
  client.println("HTTP/1.1 200 OK");
  client.println("Access-Control-Allow-Origin: *");
  client.println("Content-Type: multipart/x-mixed-replace; boundary=frame");
  client.println();

  while (client.connected()) {
    camera_fb_t* fb = esp_camera_fb_get();
    if (!fb) break;
    client.println("--frame");
    client.println("Content-Type: image/jpeg");
    client.printf("Content-Length: %u\r\n\r\n", fb->len);
    client.write(fb->buf, fb->len);
    client.println();
    esp_camera_fb_return(fb);
    delay(120);
  }
}

void handleStatus() {
  addCorsHeaders();
  char buf[256];
  snprintf(
    buf,
    sizeof(buf),
    "{\"status\":\"online\",\"device\":\"esp32_cam\",\"ip\":\"%s\","
    "\"exg_score\":%.2f,\"harvest_pct\":%.1f,\"health_pct\":%.1f}",
    WiFi.localIP().toString().c_str(),
    lastMetrics.exgScore, lastMetrics.harvestPct, lastMetrics.healthPct
  );
  server.send(200, "application/json", buf);
}

void setup() {
  pinMode(FLASH_LED_PIN, OUTPUT);
  digitalWrite(FLASH_LED_PIN, LOW);
  Serial.begin(115200);
  delay(500);
  Serial.println();
  Serial.println("=== NutriFlow ESP32-CAM Booting ===");

  initCamera();

  if (USE_STATIC_IP) {
    if (!WiFi.config(local_IP, gateway, subnet, primaryDNS)) {
      Serial.println("Konfigurasi Static IP gagal, memakai DHCP.");
    }
  }

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("[WIFI CAM] Menghubungkan ke ");
  Serial.println(WIFI_SSID);
  int tries = 0;
  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
    if (++tries % 30 == 0) {
      Serial.println("\n[WIFI CAM] Belum terhubung! Cek WiFi 2.4GHz & password.");
    }
  }
  Serial.println("\n[WIFI CAM] ESP32-CAM Siap! IP: http://" + WiFi.localIP().toString());

  server.on("/capture", HTTP_GET, handleCaptureNow);
  server.on("/capture", HTTP_OPTIONS, []() { addCorsHeaders(); server.send(204); });
  server.on("/stream", HTTP_GET, handleMjpegStream);
  server.on("/status", HTTP_GET, handleStatus);
  server.on("/status", HTTP_OPTIONS, []() { addCorsHeaders(); server.send(204); });
  server.begin();
  Serial.println("[READY] WebServer ESP32-CAM aktif di port 80.");
}

bool initialCamCaptureDone = false;
unsigned long lastCamHeartbeatMs = 0;

void loop() {
  server.handleClient();

  if (WiFi.status() != WL_CONNECTED) {
    WiFi.reconnect();
    delay(1000);
    return;
  }

  if (millis() - lastCamHeartbeatMs > 8000UL) {
    lastCamHeartbeatMs = millis();
    Serial.printf("[CAM HEARTBEAT] IP=%s | RSSI=%d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
  }

  // Ambil 1 foto awal setelah boot agar status & galeri langsung terisi
  if (!initialCamCaptureDone && millis() > 4000UL) {
    initialCamCaptureDone = true;
    lastAutoCaptureMs = millis();
    digitalWrite(FLASH_LED_PIN, HIGH);
    delay(200);
    camera_fb_t* fb = esp_camera_fb_get();
    digitalWrite(FLASH_LED_PIN, LOW);
    if (fb) {
      lastMetrics = analyzeWolffiaExG(fb);
      uploadScanToSupabase(fb, lastMetrics);
      esp_camera_fb_return(fb);
    }
  }

  unsigned long intervalMs = 86400000UL / (unsigned long)max(1, photosPerDay);
  if (millis() - lastAutoCaptureMs >= intervalMs) {
    lastAutoCaptureMs = millis();
    fetchScheduleFromCloud();

    digitalWrite(FLASH_LED_PIN, HIGH);
    delay(220);
    camera_fb_t* fb = esp_camera_fb_get();
    digitalWrite(FLASH_LED_PIN, LOW);

    if (fb) {
      lastMetrics = analyzeWolffiaExG(fb);
      uploadScanToSupabase(fb, lastMetrics);
      esp_camera_fb_return(fb);
    }
  }
}
