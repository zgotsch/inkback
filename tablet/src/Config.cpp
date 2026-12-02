#include "Config.h"

#include <QFile>
#include <QTextStream>
#include <QtGlobal>

#ifndef INKBACK_DEFAULT_BASE_URL
#define INKBACK_DEFAULT_BASE_URL ""
#endif
#ifndef INKBACK_DEFAULT_BEARER_TOKEN
#define INKBACK_DEFAULT_BEARER_TOKEN ""
#endif
#ifndef INKBACK_DEFAULT_CONFIG_PATH
#define INKBACK_DEFAULT_CONFIG_PATH "/home/root/inkback.conf"
#endif

namespace {

QString trimTrailingSlash(QString url)
{
    while (url.endsWith(QLatin1Char('/'))) {
        url.chop(1);
    }
    return url;
}

void applyKeyValue(Config &cfg, const QString &key, const QString &value)
{
    const QString k = key.trimmed();
    const QString v = value.trimmed();
    if (v.isEmpty()) {
        return;
    }
    if (k == QLatin1String("base_url") || k == QLatin1String("INKBACK_BASE_URL")) {
        cfg.baseUrl = trimTrailingSlash(v);
    } else if (k == QLatin1String("bearer_token")
               || k == QLatin1String("INKBACK_BEARER_TOKEN")) {
        cfg.bearerToken = v;
    }
}

bool loadIniLikeFile(const QString &path, Config &cfg)
{
    QFile file(path);
    if (!file.open(QIODevice::ReadOnly | QIODevice::Text)) {
        return false;
    }
    QTextStream in(&file);
    while (!in.atEnd()) {
        QString line = in.readLine().trimmed();
        if (line.isEmpty() || line.startsWith(QLatin1Char('#'))) {
            continue;
        }
        const int eq = line.indexOf(QLatin1Char('='));
        if (eq <= 0) {
            continue;
        }
        applyKeyValue(cfg, line.left(eq), line.mid(eq + 1));
    }
    cfg.configPathUsed = path;
    return true;
}

} // namespace

Config Config::load()
{
    Config cfg;
    cfg.baseUrl = QString::fromUtf8(INKBACK_DEFAULT_BASE_URL);
    cfg.bearerToken = QString::fromUtf8(INKBACK_DEFAULT_BEARER_TOKEN);
    QStringList sources;
    if (!cfg.baseUrl.isEmpty() || !cfg.bearerToken.isEmpty()) {
        sources << QStringLiteral("cmake-defaults");
    }

    const QByteArray configEnv = qgetenv("INKBACK_CONFIG");
    QStringList candidates;
    if (!configEnv.isEmpty()) {
        candidates << QString::fromUtf8(configEnv);
    }
    candidates << QString::fromUtf8(INKBACK_DEFAULT_CONFIG_PATH);
    candidates << QStringLiteral("./inkback.conf");

    for (const QString &path : candidates) {
        if (path.isEmpty()) {
            continue;
        }
        if (loadIniLikeFile(path, cfg)) {
            sources << QStringLiteral("file:%1").arg(path);
            break;
        }
    }

    const QString envUrl = qEnvironmentVariable("INKBACK_BASE_URL");
    const QString envToken = qEnvironmentVariable("INKBACK_BEARER_TOKEN");
    if (!envUrl.isEmpty()) {
        cfg.baseUrl = trimTrailingSlash(envUrl.trimmed());
        sources << QStringLiteral("env:INKBACK_BASE_URL");
    }
    if (!envToken.isEmpty()) {
        cfg.bearerToken = envToken.trimmed();
        sources << QStringLiteral("env:INKBACK_BEARER_TOKEN");
    }

    cfg.baseUrl = trimTrailingSlash(cfg.baseUrl.trimmed());
    cfg.sourceSummary = sources.isEmpty()
        ? QStringLiteral("none")
        : sources.join(QLatin1Char(','));
    return cfg;
}
