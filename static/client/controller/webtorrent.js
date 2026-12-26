function DL(infoHash) {
    console.log("[WT] Downloading.");

    // intended with public domain, educational use-case --> Open Source = Legal
    // then the website instance must meet DMCA safe-harbor requirements (civil), what is a matter of CONTENT, rather than CODE
    client.add(getMagnetURI(infoHash), (torrent) => {
        console.info(torrent.urlList);

        try {
            var gong = new Audio("/sound/chime.mp3");
            gong.play().catch(function () {});
        } catch (_) {}

        assertOutput(torrent.infoHash);

        console.info(torrent.urlList);

        torrent._progressInterval = setInterval(function () {
            onProgress(torrent);
        }, 500);

        console.log("DOWNLOADED METADATA");

        // Initial render of files
        torrent.files.forEach(function (file, index) {
            assertFile(file, torrent.infoHash, index);
        });

        torrent.on("done", function () {
            onDone(torrent);
        });
    });
}

function onProgress(torrent) {
    const hash = (torrent.infoHash || "").toLowerCase();
    const pct = Math.max(0, Math.min(100, (torrent.progress || 0) * 100));
    const btns = $(`[id="webtorrent_${hash}"]`);

    btns.text("Peers: " + torrent.numPeers);
    btns.each((_, el) => {
        el.style.setProperty(
            "background",
            `linear-gradient(to right, palegoldenrod ${pct}%, #03fc7c ${pct}%, seagreen ${pct}%)`,
            "important"
        );
    });
}

function onDone(torrent) {  
    console.log("TORRENT COMPLETE")       
    onProgress(torrent);
    
    const color = $("#files").css("color")
    $("#files").css("color", "palegoldenrod");
    setTimeout(function(){
        $("#files").css('color', color)
    })

    //assertDL(torrent)
    clearInterval(interval);
    // Save the downloaded file handles to the hero option for later cycling
    apa = TEMPEST.paramREC() ? TEMPEST.paramREC().apa : ""
    torrent.files.forEach((file, index) => {
       assertButton(file, torrent.infoHash, index, apa);
    });

   $.post("/rev/" + torrent.infoHash)
}