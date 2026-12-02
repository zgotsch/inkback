#include "AppController.h"

#include <QDateTime>
#include <QDir>
#include <QFile>
#include <QJsonDocument>
#include <QJsonObject>
#include <QNetworkReply>
#include <QNetworkRequest>
#include <QStandardPaths>
#include <QUrl>

AppController::AppController(QObject *parent)
    : QObject(parent)
    , m_config(Config::load())
{
    if (!configured()) {
        setStatus(QStringLiteral(
            "Set INKBACK_BASE_URL + INKBACK_BEARER_TOKEN (env or inkback.conf)"));
    } else {
        setStatus(QStringLiteral("Ready — %1 (%2)")
                      .arg(m_config.baseUrl, m_config.sourceSummary));
    }
}

bool AppController::configured() const
{
    return !m_config.baseUrl.isEmpty() && !m_config.bearerToken.isEmpty();
}

void AppController::setStatus(const QString &text)
{
    if (m_status == text) {
        return;
    }
    m_status = text;
    emit statusChanged();
}

void AppController::setBusy(bool busy)
{
    if (m_busy == busy) {
        return;
    }
    m_busy = busy;
    emit busyChanged();
}

void AppController::setPageUrl(const QString &url)
{
    if (m_pageUrl == url) {
        return;
    }
    m_pageUrl = url;
    emit pageUrlChanged();
}

QString AppController::pageCachePath() const
{
    const QString dir = QStandardPaths::writableLocation(QStandardPaths::TempLocation);
    QDir().mkpath(dir);
    return dir + QStringLiteral("/inkback-page.png");
}

QNetworkRequest AppController::authorizedRequest(const QUrl &url) const
{
    QNetworkRequest req(url);
    req.setRawHeader(
        "Authorization",
        QByteArray("Bearer ") + m_config.bearerToken.toUtf8());
    req.setHeader(QNetworkRequest::UserAgentHeader, QStringLiteral("inkback-tablet/0.1"));
    // Slice stub may be HTTP locally; device uses HTTPS once Vercel is up.
    req.setAttribute(QNetworkRequest::RedirectPolicyAttribute,
                     QNetworkRequest::NoLessSafeRedirectPolicy);
    return req;
}

void AppController::probeHealth()
{
    if (!configured()) {
        setStatus(QStringLiteral("Not configured"));
        return;
    }
    if (m_busy) {
        return;
    }
    setBusy(true);
    setStatus(QStringLiteral("GET /health …"));

    const QUrl url(m_config.baseUrl + QStringLiteral("/health"));
    QNetworkRequest req(url);
    req.setHeader(QNetworkRequest::UserAgentHeader, QStringLiteral("inkback-tablet/0.1"));
    QNetworkReply *reply = m_nam.get(req);
    connect(reply, &QNetworkReply::finished, this, [this, reply]() {
        reply->deleteLater();
        setBusy(false);
        if (reply->error() != QNetworkReply::NoError) {
            setStatus(QStringLiteral("health fail: %1").arg(reply->errorString()));
            return;
        }
        const int code = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        const QByteArray body = reply->readAll();
        setStatus(QStringLiteral("health %1: %2")
                      .arg(code)
                      .arg(QString::fromUtf8(body.left(80))));
    });
}

void AppController::fetchPage()
{
    if (!configured()) {
        setStatus(QStringLiteral("Not configured"));
        return;
    }
    if (m_busy) {
        return;
    }
    setBusy(true);
    setStatus(QStringLiteral("GET /v0/page …"));
    clearStroke();

    const QUrl url(m_config.baseUrl + QStringLiteral("/v0/page"));
    QNetworkReply *reply = m_nam.get(authorizedRequest(url));
    connect(reply, &QNetworkReply::finished, this, [this, reply]() {
        reply->deleteLater();
        setBusy(false);
        if (reply->error() != QNetworkReply::NoError) {
            setStatus(QStringLiteral("page fail: %1").arg(reply->errorString()));
            return;
        }
        const int code = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        if (code != 200) {
            setStatus(QStringLiteral("page HTTP %1: %2")
                          .arg(code)
                          .arg(QString::fromUtf8(reply->readAll().left(120))));
            return;
        }
        m_pageBytes = reply->readAll();
        const QString path = pageCachePath();
        QFile out(path);
        if (!out.open(QIODevice::WriteOnly | QIODevice::Truncate)) {
            setStatus(QStringLiteral("cannot write page cache: %1").arg(path));
            return;
        }
        out.write(m_pageBytes);
        out.close();
        // Bust Image cache
        setPageUrl(QUrl::fromLocalFile(path).toString() + QStringLiteral("?t=")
                   + QString::number(QDateTime::currentMSecsSinceEpoch()));
        setStatus(QStringLiteral("Page loaded (%1 bytes). Draw one stroke, then Send.")
                      .arg(m_pageBytes.size()));
    });
}

void AppController::clearStroke()
{
    m_points = QJsonArray();
    if (m_hasStroke) {
        m_hasStroke = false;
        emit hasStrokeChanged();
    }
}

void AppController::setStrokeJson(const QString &jsonArray)
{
    const QJsonDocument doc = QJsonDocument::fromJson(jsonArray.toUtf8());
    if (!doc.isArray()) {
        setStatus(QStringLiteral("stroke JSON must be an array"));
        return;
    }
    m_points = doc.array();
    const bool has = !m_points.isEmpty();
    if (has != m_hasStroke) {
        m_hasStroke = has;
        emit hasStrokeChanged();
    }
    if (has) {
        setStatus(QStringLiteral("Stroke ready (%1 points). Tap Send.")
                      .arg(m_points.size()));
    }
}

void AppController::sendStroke()
{
    if (!configured()) {
        setStatus(QStringLiteral("Not configured"));
        return;
    }
    if (!m_hasStroke || m_points.isEmpty()) {
        setStatus(QStringLiteral("No stroke to send — draw first"));
        return;
    }
    if (m_busy) {
        return;
    }
    setBusy(true);
    setStatus(QStringLiteral("POST /v0/stroke …"));

    QJsonObject body;
    body.insert(QStringLiteral("pageId"), QStringLiteral("fixture-1"));
    body.insert(QStringLiteral("tDeviceMs"), QDateTime::currentMSecsSinceEpoch());
    body.insert(QStringLiteral("points"), m_points);

    const QUrl url(m_config.baseUrl + QStringLiteral("/v0/stroke"));
    QNetworkRequest req = authorizedRequest(url);
    req.setHeader(QNetworkRequest::ContentTypeHeader, QStringLiteral("application/json"));

    const QByteArray payload = QJsonDocument(body).toJson(QJsonDocument::Compact);
    QNetworkReply *reply = m_nam.post(req, payload);
    connect(reply, &QNetworkReply::finished, this, [this, reply]() {
        reply->deleteLater();
        setBusy(false);
        if (reply->error() != QNetworkReply::NoError) {
            setStatus(QStringLiteral("stroke fail: %1").arg(reply->errorString()));
            return;
        }
        const int code = reply->attribute(QNetworkRequest::HttpStatusCodeAttribute).toInt();
        const QByteArray resp = reply->readAll();
        if (code == 201) {
            setStatus(QStringLiteral("Stroke accepted (201): %1")
                          .arg(QString::fromUtf8(resp.left(80))));
        } else {
            setStatus(QStringLiteral("stroke HTTP %1: %2")
                          .arg(code)
                          .arg(QString::fromUtf8(resp.left(120))));
        }
    });
}
