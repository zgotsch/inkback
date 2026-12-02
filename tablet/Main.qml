import QtQuick
import QtQuick.Window

Window {
    id: root
    width: Screen.width
    height: Screen.height
    visible: true
    title: "inkback"
    color: "white"

    // Local stroke buffer in image-item coordinates.
    // Best-effort input via MouseArea (finger; stylus if QPA maps it).
    // CSL marker APIs are battery/firmware only — no tip samples in public
    // headers — so pressure defaults to 1.0 for this slice.
    property var strokePoints: []
    property real strokeStartMs: 0

    function addPoint(x, y, pressure) {
        const t = strokeStartMs > 0 ? Date.now() - strokeStartMs : 0
        strokePoints.push({
            x: Math.round(x),
            y: Math.round(y),
            p: pressure > 0 ? pressure : 1.0,
            t: t
        })
    }

    function commitStroke() {
        if (strokePoints.length === 0)
            return
        app.setStrokeJson(JSON.stringify(strokePoints))
    }

    component ToolButton: Rectangle {
        id: btn
        property string label: ""
        property bool enabledBtn: true
        signal activated()

        width: 140
        height: 64
        radius: 4
        color: "white"
        border.color: "black"
        border.width: 2
        opacity: enabledBtn ? 1.0 : 0.4

        Text {
            anchors.centerIn: parent
            text: btn.label
            font.pixelSize: 28
            color: "black"
        }

        MouseArea {
            anchors.fill: parent
            enabled: btn.enabledBtn
            onClicked: btn.activated()
        }
    }

    Rectangle {
        id: toolbar
        anchors.top: parent.top
        anchors.left: parent.left
        anchors.right: parent.right
        height: 96
        color: "white"
        z: 2

        Row {
            anchors.verticalCenter: parent.verticalCenter
            anchors.left: parent.left
            anchors.leftMargin: 16
            spacing: 16

            ToolButton {
                label: "Health"
                enabledBtn: !app.busy
                onActivated: app.probeHealth()
            }
            ToolButton {
                label: "Fetch"
                enabledBtn: !app.busy
                onActivated: {
                    strokePoints = []
                    inkCanvas.requestPaint()
                    app.fetchPage()
                }
            }
            ToolButton {
                label: "Send"
                enabledBtn: !app.busy
                onActivated: {
                    commitStroke()
                    app.sendStroke()
                }
            }
            ToolButton {
                label: "Clear"
                enabledBtn: !app.busy
                onActivated: {
                    strokePoints = []
                    inkCanvas.requestPaint()
                    app.clearStroke()
                }
            }
        }
    }

    Rectangle {
        id: rule
        anchors.top: toolbar.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        height: 2
        color: "black"
        z: 2
    }

    Text {
        id: statusLine
        anchors.top: rule.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        padding: 12
        wrapMode: Text.Wrap
        font.pixelSize: 22
        color: "black"
        text: app.status
        z: 2
    }

    Item {
        id: stage
        anchors.top: statusLine.bottom
        anchors.left: parent.left
        anchors.right: parent.right
        anchors.bottom: parent.bottom

        Image {
            id: pageImage
            anchors.fill: parent
            fillMode: Image.PreserveAspectFit
            asynchronous: true
            source: app.pageUrl
            cache: false
        }

        Canvas {
            id: inkCanvas
            anchors.fill: pageImage

            onPaint: {
                const ctx = getContext("2d")
                ctx.clearRect(0, 0, width, height)
                if (strokePoints.length === 0)
                    return
                if (strokePoints.length === 1) {
                    ctx.fillStyle = "#000000"
                    ctx.beginPath()
                    ctx.arc(strokePoints[0].x, strokePoints[0].y, 2, 0, Math.PI * 2)
                    ctx.fill()
                    return
                }
                ctx.strokeStyle = "#000000"
                ctx.lineWidth = 3
                ctx.lineCap = "round"
                ctx.lineJoin = "round"
                ctx.beginPath()
                ctx.moveTo(strokePoints[0].x, strokePoints[0].y)
                for (let i = 1; i < strokePoints.length; ++i)
                    ctx.lineTo(strokePoints[i].x, strokePoints[i].y)
                ctx.stroke()
            }
        }

        MouseArea {
            anchors.fill: pageImage
            preventStealing: true

            onPressed: function (mouse) {
                strokePoints = []
                strokeStartMs = Date.now()
                addPoint(mouse.x, mouse.y, 1.0)
                inkCanvas.requestPaint()
            }
            onPositionChanged: function (mouse) {
                if (!pressed)
                    return
                addPoint(mouse.x, mouse.y, 1.0)
                inkCanvas.requestPaint()
            }
            onReleased: function (mouse) {
                addPoint(mouse.x, mouse.y, 1.0)
                inkCanvas.requestPaint()
                commitStroke()
            }
        }
    }

    Connections {
        target: app
        function onPageUrlChanged() {
            strokePoints = []
            inkCanvas.requestPaint()
        }
    }
}
