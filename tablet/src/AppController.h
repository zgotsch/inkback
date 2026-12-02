#pragma once

#include "Config.h"

#include <QByteArray>
#include <QJsonArray>
#include <QObject>
#include <QString>
#include <QNetworkAccessManager>

/**
 * First-slice network controller: GET /health, GET /v0/page, POST /v0/stroke.
 * Exposes status + local page file path to QML.
 */
class AppController : public QObject
{
    Q_OBJECT
    Q_PROPERTY(QString status READ status NOTIFY statusChanged)
    Q_PROPERTY(QString pageUrl READ pageUrl NOTIFY pageUrlChanged)
    Q_PROPERTY(bool busy READ busy NOTIFY busyChanged)
    Q_PROPERTY(bool configured READ configured NOTIFY configuredChanged)
    Q_PROPERTY(QString baseUrl READ baseUrl NOTIFY configuredChanged)
    Q_PROPERTY(bool hasStroke READ hasStroke NOTIFY hasStrokeChanged)

public:
    explicit AppController(QObject *parent = nullptr);

    QString status() const { return m_status; }
    QString pageUrl() const { return m_pageUrl; }
    bool busy() const { return m_busy; }
    bool configured() const;
    QString baseUrl() const { return m_config.baseUrl; }
    bool hasStroke() const { return m_hasStroke; }

    Q_INVOKABLE void probeHealth();
    Q_INVOKABLE void fetchPage();
    Q_INVOKABLE void clearStroke();
    /** Accept stroke points as a JSON array string from QML. */
    Q_INVOKABLE void setStrokeJson(const QString &jsonArray);
    Q_INVOKABLE void sendStroke();

signals:
    void statusChanged();
    void pageUrlChanged();
    void busyChanged();
    void configuredChanged();
    void hasStrokeChanged();

private:
    void setStatus(const QString &text);
    void setBusy(bool busy);
    void setPageUrl(const QString &url);
    QNetworkRequest authorizedRequest(const QUrl &url) const;
    QString pageCachePath() const;

    Config m_config;
    QNetworkAccessManager m_nam;
    QString m_status;
    QString m_pageUrl;
    bool m_busy = false;
    bool m_hasStroke = false;
    QJsonArray m_points;
    QByteArray m_pageBytes;
};
