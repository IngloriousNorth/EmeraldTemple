function DL(currentFile) {
    assertProgress();
    console.log("[WT] Downloading.");


    if(client.get(currentFile.infoHash){
        client.remove(currentFile.infoHash);
    })
    
    function hexToBytes(hex) {
        if(!hex || hex === "undefined") throw new Error("No Hex");
        var clean = String(hex || "").trim().replace(/^0x/i, "");
        if (!clean || clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) {
            return null;
        }
        var out = new Uint8Array(clean.length / 2);
        for (var i = 0; i < out.length; i++) {
            out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
        }
        return out;
    }

    let torrent;
    try{
        torrent = hexToBytes(currentFile.hex);
    }
    catch(err){
        console.error(err);
        torrent = getMagnetURI(currentFile.infohash);
    }

    console.info(torrent);
    console.info(torrent.announce);
    console.info(currentFile.webseed);
    // intended with public domain, educational use-case --> Open Source = Legal
    // then the website instance must meet DMCA safe-harbor requirements (civil), what is a matter of CONTENT, rather than CODE
    client.add(torrent, {announce : ["wss://tracker.openwebtorrent.com", "wss://tracker.webtorrent.dev"]}, (torrent) => {
        console.info(torrent.urlList);
        assertOutput(torrent.infoHash);

        insertTorrent(torrent.infoHash, torrent);

        console.info(torrent.urlList);

        torrent._progressInterval = setInterval(function () {
            onProgress(torrent);
        }, 500);

        console.log("DOWNLOADED METADATA");

        // Sort files by sequence number
        torrent.files.sort(function (a, b) {
            const matchA = a.name.match(/_(\d+)_/) || a.name.match(/(\d+)/);
            const matchB = b.name.match(/_(\d+)_/) || b.name.match(/(\d+)/);
            const valA = matchA ? parseInt(matchA[1], 10) : 0;
            const valB = matchB ? parseInt(matchB[1], 10) : 0;
            return valA - valB;
        });

        // Initial render of files
        torrent.files.forEach(function (file, index) {
            assertFile(file, torrent.infoHash, index);
        });

        torrent.on("done", function () {
            onDone(torrent);
        });
    });
}

function onDone(torrent) {  
    console.log("TORRENT COMPLETE")       
    onProgress(torrent);
    
    //assertDL(torrent)
    clearInterval(interval);
    // Save the downloaded file handles to the hero option for later cycling
    apa = TEMPEST.paramREC() ? TEMPEST.paramREC().apa : ""
    torrent.files.forEach((file, index) => {
       assertButton(file, torrent.infoHash, index, apa);
    });

   $.post("/rev/" + torrent.infoHash)
}