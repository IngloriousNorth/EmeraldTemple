var torrent = null;
var magnetURI = "";
var interval = null;
var wired = false;

function decodeWebseedThreeTimes(rawUrl) {
    var decoded = String(rawUrl || "").trim();
    if (!decoded) return "";

    if (typeof decodeEntities === "function") {
        try { decoded = decodeEntities(decodeEntities(decoded)); } catch (_) {}
    }

    for (var i = 0; i < 3; i++) {
        try {
            var next = decodeURIComponent(decoded);
            if (next === decoded) break;
            decoded = next;
        } catch (_) {
            break;
        }
    }

    return decoded.trim();
}

function getMagnetURI(infoHash, webseed) {
    var trackers = [
        'wss://tracker.webtorrent.dev',
        'wss://tracker.openwebtorrent.com',
        'udp://tracker.opentrackr.org:1337/announce',
        'udp://explodie.org:6969/announce'
    ];

    var trParams = trackers.map(function (tr) {
        return '&tr=' + encodeURIComponent(tr);
    }).join('');

    console.log(webseed);

    var webseedParams = "";
    if (Array.isArray(webseed)) {
        webseedParams = webseed
            .map(function (item) {
                if (!item) return "";
                var normalized = decodeWebseedThreeTimes(item);
                return normalized ? "&ws=" + encodeURIComponent(normalized).replace(/'/g, "%27") : "";
            })
            .filter(Boolean)
            .join("");
    } else if (typeof webseed === "string" && webseed.trim()) {
        var normalizedSingle = decodeWebseedThreeTimes(webseed);
        if (normalizedSingle) {
            webseedParams = "&ws=" + encodeURIComponent(normalizedSingle).replace(/'/g, "%27");
        }
    }

    return "magnet:?xt=urn:btih:" + encodeURIComponent(infoHash) + trParams + webseedParams;
}