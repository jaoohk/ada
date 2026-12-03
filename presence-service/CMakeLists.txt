cmake_minimum_required(VERSION 3.20)
project(presence-service CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# httplib.h e json.hpp são baixados no build (Dockerfile) ou colocados aqui.
add_executable(presence-service main.cpp)
target_include_directories(presence-service PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/sdk/include
  ${CMAKE_CURRENT_SOURCE_DIR}
)
target_link_libraries(presence-service PRIVATE
  ${CMAKE_CURRENT_SOURCE_DIR}/sdk/lib/release/libdiscord_partner_sdk.so
  pthread
)
