cmake_minimum_required(VERSION 3.16)
project(inkback_tablet VERSION 0.1.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

# Optional compile-time defaults (empty = require env/config on device).
set(INKBACK_DEFAULT_BASE_URL "" CACHE STRING "Default Inkback server base URL")
set(INKBACK_DEFAULT_BEARER_TOKEN "" CACHE STRING "Default Bearer token (prefer env/config on device)")
set(INKBACK_DEFAULT_CONFIG_PATH "/home/root/inkback.conf" CACHE STRING
    "Default path for inkback.conf on device")

find_package(Qt6 REQUIRED COMPONENTS Quick Network)
qt_standard_project_setup(REQUIRES 6.5)

qt_add_executable(inkback_tablet
    src/main.cpp
    src/Config.cpp
    src/AppController.cpp
)

qt_add_qml_module(inkback_tablet
    URI inkback
    VERSION 1.0
    QML_FILES Main.qml
)

target_include_directories(inkback_tablet PRIVATE src)
target_compile_definitions(inkback_tablet PRIVATE
    INKBACK_DEFAULT_BASE_URL="${INKBACK_DEFAULT_BASE_URL}"
    INKBACK_DEFAULT_BEARER_TOKEN="${INKBACK_DEFAULT_BEARER_TOKEN}"
    INKBACK_DEFAULT_CONFIG_PATH="${INKBACK_DEFAULT_CONFIG_PATH}"
)

target_link_libraries(inkback_tablet PRIVATE Qt6::Quick Qt6::Network)

install(TARGETS inkback_tablet RUNTIME DESTINATION bin)
install(FILES inkback.conf.example DESTINATION share/inkback)
