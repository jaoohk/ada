# Build do serviço de presença (Discord Social SDK, Linux x86_64).
# O diretório ./sdk deve conter o SDK extraído (include/ e lib/release/libdiscord_partner_sdk.so).
# Ele não vai para o repositório; copie do zip oficial antes do build.
FROM debian:bookworm-slim AS build

RUN apt-get update \
  && apt-get install -y --no-install-recommends g++ cmake curl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY sdk /app/sdk
COPY main.cpp CMakeLists.txt /app/

RUN curl -fsSL -o /app/httplib.h https://raw.githubusercontent.com/yhirose/cpp-httplib/master/httplib.h \
  && curl -fsSL -o /app/json.hpp https://raw.githubusercontent.com/nlohmann/json/develop/single_include/nlohmann/json.hpp

RUN cmake -S /app -B /app/build -DCMAKE_BUILD_TYPE=Release \
  && cmake --build /app/build -j"$(nproc)"

FROM debian:bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates libstdc++6 libssl3 libcurl4 \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=build /app/build/presence-service /app/presence-service
COPY --from=build /app/sdk/lib/release/libdiscord_partner_sdk.so /app/libdiscord_partner_sdk.so

ENV LD_LIBRARY_PATH=/app
ENV PORT=8080
EXPOSE 8080

CMD ["/app/presence-service"]
