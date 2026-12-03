#!/usr/bin/env bash
set -e

if [ ! -f /swapfile ]; then
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
fi

sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y g++ cmake curl libasound2-dev libpulse-dev libssl-dev

cd "$HOME/presence-service"
curl -fsSL -o httplib.h https://raw.githubusercontent.com/yhirose/cpp-httplib/master/httplib.h
curl -fsSL -o json.hpp https://raw.githubusercontent.com/nlohmann/json/develop/single_include/nlohmann/json.hpp

cmake -S . -B build -DCMAKE_BUILD_TYPE=Release
cmake --build build -j2

echo "BUILD_OK"
