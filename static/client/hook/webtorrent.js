function getInfoHashArr() {
    const infoHashes = [];
    client.torrents.forEach(function (torrent) {
        if (torrent && torrent.infoHash) {
            infoHashes.push(torrent.infoHash);
        }
    });
    return infoHashes;
}

function buildInfoHashQuery(infoHashes) {
    const params = new URLSearchParams();
    (infoHashes || []).forEach((hash) => {
        if (hash) params.append("infoHash", hash);
    });
    const qs = params.toString();
    return qs ? `?${qs}` : "";
}


function assertWTButton() {
    $("html").off("click").on("click", "#files", function (e) {
        e.preventDefault();
        const infoHashes = getInfoHashArr();
        const query = buildInfoHashQuery(infoHashes);
        TEMPLE.route(`#webtorrent${query}`);
    });
}