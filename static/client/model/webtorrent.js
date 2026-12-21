var torrent = null;
var magnetURI = ""
var interval = null;
var wired = false;


function getMagnetURI(infoHash, webseed, APA) {
    var trackers = [
        'wss://tracker.webtorrent.dev',
        'wss://tracker.openwebtorrent.com',
        'udp://tracker.opentrackr.org:1337/announce',
        'udp://explodie.org:6969/announce'
    ];

    var trParams = trackers.map(function(tr) {
        return '&tr=' + encodeURIComponent(tr);
    }).join('');

    var wsParams = '';
    var seeds = Array.isArray(webseed) ? webseed : (webseed ? [webseed] : []);
    seeds.forEach(function(url) {
        var trimmed = (url || '').trim();
        if (trimmed) {
            wsParams += '&ws=' + encodeURIComponent(trimmed);
        }
    });

    console.info(APA);

    return 'magnet:?xt=urn:btih:' + encodeURIComponent(infoHash) + trParams + wsParams + "&dn=" + APA;
}