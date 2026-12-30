function h3(filename) {
    const heading = document.createElement("h3");
    heading.textContent = filename || "";
    return heading;
}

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

        const target = document.querySelector("div.webtorrent");

        torrent._progressInterval = setInterval(function () {
            onProgress(torrent);
        }, 500);

        console.log("DOWNLOADED METADATA");

        torrent.files.forEach(function (file) {
        if (!target) return;
        const name = (file.name || "").toLowerCase();
        const box = document.createElement("div");
        $(box).addClass("file-entry");
        box.append(h3(file.name));
        target.appendChild(box);

        // new webtorrent doesnt let you stream PDFs :/, it used to be simply appendTo() but streamTo broke PDF
        if (name.endsWith(".pdf")) {
            file.blob().then(function (blob) {
                const url = URL.createObjectURL(blob);
                const embed = document.createElement("embed");
                embed.type = "application/pdf";
                embed.src = url;
                embed.dataset.blobUrl = url;
                embed.style.width = "100%";
                embed.style.height = "80vh";
                box.appendChild(embed);
            }).catch(function (err) {
                console.error("PDF render failed:", err);
            });
        } else if (/\.(mp4|mkv|webm|ogg)$/.test(name)) {
            const el = document.createElement("video");
            el.controls = true;
            el.preload = "metadata";
            el.playsInline = true;
            el.style.width = "100%";
            box.appendChild(el);
            file.streamTo(el);
        } else if (/\.(mp3|wav|flac)$/.test(name)) {
            const el = document.createElement("audio");
            el.controls = true;
            el.preload = "metadata";
            el.style.width = "100%";
            box.appendChild(el);
            file.streamTo(el);
        } else if (/\.(jpe?g|png|gif|webp)$/.test(name)) {
            const el = document.createElement("img");
            el.style.width = "100%";
            box.appendChild(el);
            file.streamTo(el);
        }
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
            `linear-gradient(to right, palegoldenrod ${pct}%, lightseagreen ${pct}%)`,
            "important"
        );
    });
}

function onDone(torrent) {
    console.log("TORRENT COMPLETE");
    onProgress(torrent);

    const color = $("#files").css("color");
    $("#files").css("color", "palegoldenrod");
    setTimeout(function () {
        $("#files").css("color", color);
    }, 555);

    clearInterval(torrent._progressInterval);

    $.post("/rev/" + torrent.infoHash);
}