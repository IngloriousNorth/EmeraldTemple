const infoHashes = [];
let interval;

function getMagnetURI(infoHash) {
    var trackers = [
        'wss://tracker.openwebtorrent.com',
        'udp://tracker.opentrackr.org:1337/announce',
    ];

    var trParams = trackers.map(function (tr) {
        return '&tr=' + encodeURIComponent(tr);
    }).join('');

    return "magnet:?xt=urn:btih:" + encodeURIComponent(infoHash) + trParams
}