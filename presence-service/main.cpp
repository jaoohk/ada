// ServiÃ§o de Rich Presence do Ada usando o Discord Social SDK.
// MantÃ©m um Client por usuÃ¡rio, conectado com o access token do OAuth
// (openid sdk.social_layer_presence identify) e publica a atividade.
//
// Endpoints (server-to-server, protegidos por x-service-key):
//   POST /presence  { uid, token, activity }
//   POST /stop      { uid }
//   GET  /status?uid=
//   GET  /health

#include <atomic>
#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <cstdlib>
#include <iostream>
#include <deque>
#include <map>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include "httplib.h"
#include "json.hpp"

#define DISCORDPP_IMPLEMENTATION
#include "discordpp.h"

using json = nlohmann::json;

namespace {

struct ActivitySpec {
  std::string name;
  std::string details;
  std::string state;
  std::string largeImage;
  std::string largeText;
  std::string smallImage;
  std::string smallText;
  std::string buttonLabel;
  std::string buttonUrl;
  int64_t start = 0;
  int type = 0;
};

struct Command {
  enum class Type { Set, Stop } type = Type::Set;
  std::string uid;
  std::string token;
  ActivitySpec activity;
  bool clear = false;
};

struct Session {
  std::shared_ptr<discordpp::Client> client;
  std::string token;
  ActivitySpec activity;
  bool ready = false;
  bool connected = false;
  bool clear = false;
};

std::mutex g_commandsMutex;
std::deque<Command> g_commands;
std::atomic<bool> g_running{true};
std::map<std::string, Session> g_sessions;
std::mutex g_sessionsMutex;
std::string g_serviceKey;

std::string envOr(const char* name, const std::string& fallback) {
  const char* value = std::getenv(name);
  return value && *value ? std::string(value) : fallback;
}

uint64_t applicationId() {
  return static_cast<uint64_t>(std::stoull(envOr("DISCORD_CLIENT_ID", "0")));
}

std::string trim(const std::string& value) {
  const auto first = value.find_first_not_of(" \t\n\r");
  if (first == std::string::npos) return "";
  const auto last = value.find_last_not_of(" \t\n\r");
  return value.substr(first, last - first + 1);
}

ActivitySpec parseActivity(const json& body) {
  ActivitySpec spec;
  if (!body.is_object()) return spec;
  auto str = [&](const char* key) -> std::string {
    return body.contains(key) && body[key].is_string() ? trim(body[key].get<std::string>()) : "";
  };
  spec.name = str("name");
  spec.details = str("details");
  spec.state = str("state");
  spec.largeImage = str("largeImage");
  spec.largeText = str("largeText");
  spec.smallImage = str("smallImage");
  spec.smallText = str("smallText");
  if (body.contains("buttons") && body["buttons"].is_array()) {
    for (const auto& button : body["buttons"]) {
      if (!button.is_object()) continue;
      const auto label = button.value("label", std::string());
      const auto url = button.value("url", std::string());
      if (!label.empty() && !url.empty()) {
        spec.buttonLabel = label;
        spec.buttonUrl = url;
        break;
      }
    }
  }
  if (body.contains("start") && body["start"].is_number()) {
    spec.start = body["start"].get<int64_t>();
  }
  if (body.contains("type") && body["type"].is_number_integer()) {
    spec.type = body["type"].get<int>();
  }
  return spec;
}

void applyPresenceLocked(const std::string& uid) {
  auto it = g_sessions.find(uid);
  if (it == g_sessions.end() || !it->second.client || !it->second.ready) return;

  const auto& spec = it->second.activity;
  if (it->second.clear) {
    it->second.client->ClearRichPresence();
    std::cout << "[presence] clear" << std::endl;
    return;
  }
  std::cout << "[presence] " << spec.name << " | type=" << spec.type << " | large=" << spec.largeImage
            << std::endl;
  discordpp::Activity activity;
  switch (spec.type) {
    case 2:
      activity.SetType(discordpp::ActivityTypes::Listening);
      break;
    case 3:
      activity.SetType(discordpp::ActivityTypes::Watching);
      break;
    case 4:
      activity.SetType(discordpp::ActivityTypes::CustomStatus);
      break;
    case 5:
      activity.SetType(discordpp::ActivityTypes::Competing);
      break;
    default:
      activity.SetType(discordpp::ActivityTypes::Playing);
      break;
  }
  if (!spec.name.empty()) activity.SetName(spec.name);
  if (!spec.details.empty()) activity.SetDetails(spec.details);
  if (!spec.state.empty()) activity.SetState(spec.state);

  if (!spec.largeImage.empty() || !spec.smallImage.empty()) {
    discordpp::ActivityAssets assets;
    if (!spec.largeImage.empty()) {
      assets.SetLargeImage(spec.largeImage);
      if (!spec.largeText.empty()) assets.SetLargeText(spec.largeText);
    }
    if (!spec.smallImage.empty()) {
      assets.SetSmallImage(spec.smallImage);
      if (!spec.smallText.empty()) assets.SetSmallText(spec.smallText);
    }
    activity.SetAssets(assets);
  }

  if (spec.start > 0) {
    discordpp::ActivityTimestamps timestamps;
    timestamps.SetStart(spec.start);
    activity.SetTimestamps(timestamps);
  }

  if (!spec.buttonLabel.empty() && !spec.buttonUrl.empty()) {
    discordpp::ActivityButton button;
    button.SetLabel(spec.buttonLabel);
    button.SetUrl(spec.buttonUrl);
    activity.AddButton(button);
  }

  it->second.client->UpdateRichPresence(activity, [](discordpp::ClientResult result) {
    if (!result.Successful()) {
      std::cerr << "[presence] UpdateRichPresence falhou: " << result.Error() << std::endl;
    }
  });
}

void applyCommand(const Command& command) {
  std::lock_guard<std::mutex> lock(g_sessionsMutex);
  if (command.type == Command::Type::Stop) {
    g_sessions.erase(command.uid);
    return;
  }

  auto it = g_sessions.find(command.uid);
  if (it == g_sessions.end() || it->second.token != command.token) {
    discordpp::Client* raw = nullptr;
    auto client = std::make_shared<discordpp::Client>();
    client->SetApplicationId(applicationId());
    client->AddLogCallback(
        [](auto message, auto severity) {
          std::cout << "[sdk][" << discordpp::EnumToString(severity) << "] " << message << std::endl;
        },
        discordpp::LoggingSeverity::Warning);
    client->SetStatusChangedCallback(
        [uid = command.uid](discordpp::Client::Status status, discordpp::Client::Error error, int32_t detail) {
          auto session = g_sessions.find(uid);
          if (session == g_sessions.end()) return;
          session->second.ready = status == discordpp::Client::Status::Ready;
          session->second.connected = status != discordpp::Client::Status::Disconnected;
          if (status == discordpp::Client::Status::Ready) {
            std::lock_guard<std::mutex> lock(g_sessionsMutex);
            applyPresenceLocked(uid);
          }
          if (error != discordpp::Client::Error::None) {
            std::cerr << "[sdk] status " << discordpp::Client::StatusToString(status)
                      << " erro " << discordpp::Client::ErrorToString(error) << " detalhe " << detail << std::endl;
          }
        });
    raw = client.get();
    Session session;
    session.client = client;
    session.token = command.token;
    session.activity = command.activity;
    session.clear = command.clear;
    g_sessions[command.uid] = session;
    raw->UpdateToken(discordpp::AuthorizationTokenType::Bearer, command.token, [raw](discordpp::ClientResult result) {
      if (result.Successful()) {
        raw->Connect();
      } else {
        std::cerr << "[sdk] UpdateToken falhou: " << result.Error() << std::endl;
      }
    });
    return;
  }

  it->second.activity = command.activity;
  it->second.clear = command.clear;
  applyPresenceLocked(command.uid);
}

void enqueue(Command command) {
  std::lock_guard<std::mutex> lock(g_commandsMutex);
  g_commands.push_back(std::move(command));
}

bool authorized(const httplib::Request& req) {
  if (g_serviceKey.empty()) return true;
  return req.get_header_value("x-service-key") == g_serviceKey;
}

json badRequest(const std::string& message) {
  return json{{"error", message}};
}

}  // namespace

int main() {
  g_serviceKey = envOr("SERVICE_KEY", "");
  const int port = std::stoi(envOr("PORT", "8080"));

  std::thread sdkThread([] {
    while (g_running.load()) {
      std::deque<Command> pending;
      {
        std::lock_guard<std::mutex> lock(g_commandsMutex);
        pending.swap(g_commands);
      }
      for (const auto& command : pending) applyCommand(command);
      discordpp::RunCallbacks();
      std::this_thread::sleep_for(std::chrono::milliseconds(10));
    }
  });

  httplib::Server server;

  server.Get("/health", [](const httplib::Request&, httplib::Response& res) {
    std::lock_guard<std::mutex> lock(g_sessionsMutex);
    res.set_content(json{{"ok", true}, {"sessions", g_sessions.size()}}.dump(), "application/json");
  });

  server.Get("/status", [](const httplib::Request& req, httplib::Response& res) {
    if (!authorized(req)) {
      res.status = 401;
      res.set_content(json{{"error", "unauthorized"}}.dump(), "application/json");
      return;
    }
    std::lock_guard<std::mutex> lock(g_sessionsMutex);
    const auto uid = req.get_param_value("uid");
    const auto it = g_sessions.find(uid);
    if (it == g_sessions.end()) {
      res.set_content(json{{"connected", false}, {"ready", false}}.dump(), "application/json");
      return;
    }
    res.set_content(
        json{{"connected", it->second.connected},
             {"ready", it->second.ready},
             {"name", it->second.activity.name},
             {"type", it->second.activity.type},
             {"largeImage", it->second.activity.largeImage}}
            .dump(),
        "application/json");
  });

  server.Post("/presence", [](const httplib::Request& req, httplib::Response& res) {
    if (!authorized(req)) {
      res.status = 401;
      res.set_content(json{{"error", "unauthorized"}}.dump(), "application/json");
      return;
    }
    auto body = json::parse(req.body, nullptr, false);
    if (body.is_discarded() || !body.is_object()) {
      res.status = 400;
      res.set_content(badRequest("json invÃ¡lido").dump(), "application/json");
      return;
    }
    const auto uid = body.value("uid", std::string());
    const auto token = body.value("token", std::string());
    if (uid.empty() || token.empty()) {
      res.status = 400;
      res.set_content(badRequest("uid e token sÃ£o obrigatÃ³rios").dump(), "application/json");
      return;
    }
    const auto activityJson = body.contains("activity") ? body["activity"] : json(nullptr);
    Command command;
    command.type = Command::Type::Set;
    command.uid = uid;
    command.token = token;
    command.clear = activityJson.is_null();
    command.activity = command.clear ? ActivitySpec{} : parseActivity(activityJson);
    enqueue(std::move(command));
    res.set_content(json{{"ok", true}}.dump(), "application/json");
  });

  server.Post("/stop", [](const httplib::Request& req, httplib::Response& res) {
    if (!authorized(req)) {
      res.status = 401;
      res.set_content(json{{"error", "unauthorized"}}.dump(), "application/json");
      return;
    }
    auto body = json::parse(req.body, nullptr, false);
    const auto uid = body.is_object() ? body.value("uid", std::string()) : std::string();
    if (uid.empty()) {
      res.status = 400;
      res.set_content(badRequest("uid obrigatÃ³rio").dump(), "application/json");
      return;
    }
    Command command;
    command.type = Command::Type::Stop;
    command.uid = uid;
    enqueue(std::move(command));
    res.set_content(json{{"ok", true}}.dump(), "application/json");
  });

  std::cout << "[presence-service] ouvindo em 0.0.0.0:" << port << std::endl;
  server.listen("0.0.0.0", port);
  g_running.store(false);
  sdkThread.join();
  return 0;
}

