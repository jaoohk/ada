# presence-service

Serviço de Rich Presence do Ada usando o **Discord Social SDK**. Mantém um
`Client` por usuário conectado com o access token OAuth
(`openid sdk.social_layer_presence identify`) e publica a atividade no perfil.

É o equivalente ao serviço que a bya mantém: o navegador não fala com o Discord;
o site manda a atividade para este processo, que mantém a conexão.

## Variáveis

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DISCORD_CLIENT_ID` | sim | Application ID do app Ada (`1577745822131556352`) |
| `SERVICE_KEY` | recomendado | Chave compartilhada com o backend do site (`x-service-key`) |
| `PORT` | não | Porta HTTP (padrão `8080`) |

## SDK

O SDK C++ do Discord Social SDK não vai para o repositório. Baixe em
Developer Portal → seu app → **Discord Social SDK → Downloads** e extraia de
forma que fique:

```
presence-service/sdk/include/discordpp.h
presence-service/sdk/include/cdiscord.h
presence-service/sdk/lib/release/libdiscord_partner_sdk.so
```

## Build e execução (Linux x86_64)

```bash
sudo apt update && sudo apt install -y g++ cmake curl
cd presence-service
curl -fsSL -o httplib.h https://raw.githubusercontent.com/yhirose/cpp-httplib/master/httplib.h
curl -fsSL -o json.hpp https://raw.githubusercontent.com/nlohmann/json/develop/single_include/nlohmann/json.hpp
cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j"$(nproc)"
DISCORD_CLIENT_ID=1577745822131556352 SERVICE_KEY=troque-esta-chave ./build/presence-service
```

Ou via Docker:

```bash
docker build -t ada-presence .
docker run -p 8080:8080 -e DISCORD_CLIENT_ID=1577745822131556352 -e SERVICE_KEY=... ada-presence
```

## Endpoints

Todos exigem `x-service-key` quando `SERVICE_KEY` está definido.

- `POST /presence` — `{ "uid": "...", "token": "...", "activity": { "name", "details", "state", "largeImage", "largeText", "smallImage", "smallText", "buttons": [{ "label", "url" }], "start" } }`
- `POST /stop` — `{ "uid": "..." }`
- `GET /status?uid=...` — `{ connected, ready }`
- `GET /health` — `{ ok, sessions }`

## Produção

VM gratuita (Oracle Cloud Always Free AMD micro ou Google Cloud e2-micro,
x86_64). Instale o systemd unit:

```ini
[Unit]
Description=Ada presence service
After=network.target

[Service]
WorkingDirectory=/opt/ada/presence-service
Environment=DISCORD_CLIENT_ID=1577745822131556352
Environment=SERVICE_KEY=troque-esta-chave
ExecStart=/opt/ada/presence-service/build/presence-service
Restart=always

[Install]
WantedBy=multi-user.target
```

No site (Vercel), configure:

```
SDK_SERVICE_URL=http://IP_DA_VM:8080
SDK_SERVICE_KEY=a-mesma-chave
```
