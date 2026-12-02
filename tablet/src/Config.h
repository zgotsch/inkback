#pragma once

#include <QString>

/**
 * Runtime config for the first-slice tablet app.
 *
 * Resolution order (later wins only when the earlier source left a field empty):
 *   1. Compile-time defaults (CMake -DINKBACK_DEFAULT_*)
 *   2. Config file (INKBACK_CONFIG env, else default path, else ./inkback.conf)
 *   3. Environment: INKBACK_BASE_URL, INKBACK_BEARER_TOKEN
 */
struct Config {
    QString baseUrl;
    QString bearerToken;
    QString configPathUsed;
    QString sourceSummary;

    static Config load();
};
