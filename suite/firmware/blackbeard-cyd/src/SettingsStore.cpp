#include <ArduinoJson.h>
#include <SD.h>
#include <Preferences.h>
#include "SettingsStore.h"
#include "utils.h"


static AppSettings g_settings;
AppSettings& settings() { return g_settings; }

// Blackbeard: NVS/flash persistence so settings (incl. touch calibration) survive
// without an SD card. Upstream stored settings only on SD and skipped loading on
// classic ESP32; this gives a safe, SD-free path.
static Preferences s_prefs;
static bool nvsSave() {
  if (!s_prefs.begin("bbset", false)) return false;
  auto& s = g_settings;
  s_prefs.putUChar("bright", s.brightness);
  s_prefs.putUChar("theme", (uint8_t)s.theme);
  s_prefs.putUChar("accent", s.accentColor);
  s_prefs.putBool("neo", s.neopixelEnabled);
  s_prefs.putBool("awifi", s.autoWifiScan);
  s_prefs.putBool("able", s.autoBleScan);
  s_prefs.putUShort("txmin", s.touchXMin);
  s_prefs.putUShort("txmax", s.touchXMax);
  s_prefs.putUShort("tymin", s.touchYMin);
  s_prefs.putUShort("tymax", s.touchYMax);
  s_prefs.putBool("tset", true);
  s_prefs.end();
  return true;
}
bool settingsLoadNvs() {
  if (!s_prefs.begin("bbset", true)) return false;
  if (!s_prefs.isKey("theme")) { s_prefs.end(); return false; }
  auto& s = g_settings;
  s.brightness      = s_prefs.getUChar("bright", s.brightness);
  s.theme           = (Theme)s_prefs.getUChar("theme", (uint8_t)s.theme);
  s.accentColor     = accentPresetClamp(s_prefs.getUChar("accent", s.accentColor));
  s.neopixelEnabled = s_prefs.getBool("neo", s.neopixelEnabled);
  s.autoWifiScan    = s_prefs.getBool("awifi", s.autoWifiScan);
  s.autoBleScan     = s_prefs.getBool("able", s.autoBleScan);
  if (s_prefs.getBool("tset", false)) {
    s.touchXMin = s_prefs.getUShort("txmin", s.touchXMin);
    s.touchXMax = s_prefs.getUShort("txmax", s.touchXMax);
    s.touchYMin = s_prefs.getUShort("tymin", s.touchYMin);
    s.touchYMax = s_prefs.getUShort("tymax", s.touchYMax);
  }
  s_prefs.end();
  return true;
}

static const AccentOption kAccentPresets[] = {
  {"Red",    0xF800},   // Blackbeard default (bright red)
  {"Green",  0xB721},
  {"Orange", 0xFBE4},
  {"Cyan",   0x07FF},
  {"Purple", 0xF81F},
  {"Yellow", 0xFFE0},
  {"White",  0xFFFF},
};

uint8_t accentPresetClamp(uint8_t preset) {
  if (preset >= ACCENT_PRESET_COUNT) return 0;
  return preset;
}

uint16_t accentColor565(uint8_t preset) {
  return kAccentPresets[accentPresetClamp(preset)].color565;
}

const char* accentPresetName(uint8_t preset) {
  return kAccentPresets[accentPresetClamp(preset)].name;
}

const char* settingsBoardProfileId() {
  return TOUCH_PROFILE_ID;
}

void settingsApplyBoardTouchDefaults() {
  auto& s = g_settings;
  s.touchXMin = TOUCH_X_MIN;
  s.touchXMax = TOUCH_X_MAX;
  s.touchYMin = TOUCH_Y_MIN;
  s.touchYMax = TOUCH_Y_MAX;
}

static bool settingsTouchSavedForBoard(const StaticJsonDocument<512>& doc) {
  JsonObjectConst touch = doc["touch"];
  if (touch.isNull()) {
    return false;
  }
  if (!touch["xMin"].is<uint16_t>() || !touch["xMax"].is<uint16_t>() ||
      !touch["yMin"].is<uint16_t>() || !touch["yMax"].is<uint16_t>()) {
    return false;
  }
  const char* savedBoard = doc["board"] | "";
  if (savedBoard[0] == '\0') {
    return true;
  }
  return strcmp(savedBoard, TOUCH_PROFILE_ID) == 0;
}

static bool sd_mounted = false;
static bool mountSD() {

  if (sd_mounted) {
    if (SD.cardType() != CARD_NONE) return true;
    sd_mounted = false;
  }

  sd_mounted = isSDCardAvailable();
  return sd_mounted;
}

static bool ensureDir(const char* dirPath) {
  if (!mountSD()) return false;
  if (!SD.exists(dirPath)) {
    if (SD.mkdir(dirPath)) return true;

    if (dirPath && dirPath[0] == '/') {
      return SD.mkdir(dirPath + 1);
    }
    return false;
  }
  return true;
}

bool settingsLoad() {
  settingsApplyBoardTouchDefaults();
  sdRetryMount();
  if (!mountSD()) return false;
  if (!SD.exists(SETTINGS_PATH)) return true;

  File f = SD.open(SETTINGS_PATH, FILE_READ);
  if (!f) return false;

  StaticJsonDocument<512> doc;
  DeserializationError err = deserializeJson(doc, f);
  f.close();
  if (err) return false;

  auto& s = g_settings;
  s.brightness      = doc["brightness"]      | s.brightness;
  s.theme           = (Theme)(uint8_t)(doc["theme"] | (uint8_t)s.theme);
  s.accentColor     = accentPresetClamp(doc["accentColor"] | s.accentColor);
  s.neopixelEnabled = doc["neopixelEnabled"] | s.neopixelEnabled;

  s.autoWifiScan    = doc["autoWifiScan"]    | s.autoWifiScan;
  s.autoBleScan     = doc["autoBleScan"]     | s.autoBleScan;

  if (s.autoWifiScan != s.autoBleScan) {
    bool en = (s.autoWifiScan || s.autoBleScan);
    s.autoWifiScan = en;
    s.autoBleScan  = en;
  }

  if (settingsTouchSavedForBoard(doc)) {
    JsonObjectConst touch = doc["touch"];
    s.touchXMin = touch["xMin"] | s.touchXMin;
    s.touchXMax = touch["xMax"] | s.touchXMax;
    s.touchYMin = touch["yMin"] | s.touchYMin;
    s.touchYMax = touch["yMax"] | s.touchYMax;
  } else {
    settingsApplyBoardTouchDefaults();
  }

  return true;
}

bool settingsSave() {
  bool nvs_ok = nvsSave();   // always persist to flash (survives no-SD)
  sdRetryMount();

  if (!ensureDir("/config")) {
    sd_mounted = false;
    if (!ensureDir("/config")) return nvs_ok;
  }

  File f = SD.open(SETTINGS_PATH, FILE_WRITE);
  if (!f) {
    sd_mounted = false;
    if (!mountSD()) return nvs_ok;
    f = SD.open(SETTINGS_PATH, FILE_WRITE);
    if (!f) return nvs_ok;
  }

  auto& s = g_settings;
  StaticJsonDocument<512> doc;
  doc["board"]           = TOUCH_PROFILE_ID;
  doc["brightness"]      = s.brightness;
  doc["theme"]           = (uint8_t)s.theme;
  doc["accentColor"]     = s.accentColor;
  doc["neopixelEnabled"] = s.neopixelEnabled;

  doc["autoWifiScan"]    = s.autoWifiScan;
  doc["autoBleScan"]     = s.autoBleScan;

  JsonObject t = doc.createNestedObject("touch");
  t["xMin"] = s.touchXMin;
  t["xMax"] = s.touchXMax;
  t["yMin"] = s.touchYMin;
  t["yMax"] = s.touchYMax;

  bool ok = serializeJson(doc, f) > 0;
  f.close();
  return ok || nvs_ok;
}
