var torrent = null;
var magnetURI = "";
var interval = null;
var wired = false;
var $body
var $progressBar
var $numPeers
var $downloaded
var $total
var $remaining
var $uploadSpeed
var $downloadSpeed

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