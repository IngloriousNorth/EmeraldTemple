const DOWNLOAD_ICON_SVG = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="vertical-align:-2px; margin-right:6px;"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>`;

function getInfoHashArr() {
    const infoHashes = [];
    client.torrents.forEach(function(torrent) {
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

$("html").off("click").on("click", "#files", function(e) {
    e.preventDefault();
    const infoHashes = getInfoHashArr();
    const query = buildInfoHashQuery(infoHashes);
    TEMPEST.route(`#webtorrent${query}`);
});

function assertOutput(infoHash) {
    const prim = $("#output_" + infoHash).length;

    if (prim) {
        $("#output_" + infoHash).show();
    } else {
        $("div.webtorrent").remove(".output");
        const output = document.createElement("div");
        $(output).attr("id", "output_" + infoHash);
        $(output).addClass("output");
        $("div.webtorrent").append(output);
    }
}

function getMediaOrderKey(fileName) {
    const base = String(fileName || "")
        .replace(/\\/g, "/")
        .replace(/\.[^.]+$/, "")
        .replace(/_(64|128|192|256|320)?kb(?:ps)?$/i, "");

    const tokens = base.match(/\d+(?:[._-]\d+)*/g);
    if (!tokens) return null;

    return tokens.flatMap((token) =>
        token.split(/[._-]/).map((n) => parseInt(n, 10))
    );
}

function compareMediaOrder(aName, bName) {
    const aKey = getMediaOrderKey(aName);
    const bKey = getMediaOrderKey(bName);

    if (aKey && bKey) {
        const len = Math.max(aKey.length, bKey.length);
        for (let i = 0; i < len; i++) {
            const aVal = aKey[i];
            const bVal = bKey[i];
            if (aVal === undefined) return -1;
            if (bVal === undefined) return 1;
            if (aVal !== bVal) return aVal - bVal;
        }
        return String(aName || "").localeCompare(String(bName || ""), undefined, {
            numeric: true,
            sensitivity: "base"
        });
    }
    if (aKey) return -1;
    if (bKey) return 1;
    return String(aName || "").localeCompare(String(bName || ""), undefined, {
        numeric: true,
        sensitivity: "base"
    });
}

function sortTorrentFilesForPlayback(files) {
    if (!Array.isArray(files)) return [];
    return files
        .map((file, origIndex) => ({ file, origIndex }))
        .sort((a, b) => {
            const aName = (a.file && (a.file.path || a.file.name)) || "";
            const bName = (b.file && (b.file.path || b.file.name)) || "";
            const cmp = compareMediaOrder(aName, bName);
            return cmp !== 0 ? cmp : a.origIndex - b.origIndex;
        });
}

function isMp3OrMp4Entry(entry) {
    const media = entry.querySelector("video, audio");
    const name = (entry.dataset.fileName || "").toLowerCase();
    return /\.(mp3|mp4)$/.test(name) || (media && (media.tagName === "VIDEO" || media.tagName === "AUDIO"));
}

function sortMediaEntriesInOutput(outputEl) {
    const entries = Array.from(outputEl.querySelectorAll(".file-entry"));
    const mediaEntries = entries.filter(isMp3OrMp4Entry);
    if (mediaEntries.length < 2) return mediaEntries;

    const sortedMedia = [...mediaEntries].sort((a, b) =>
        compareMediaOrder(a.dataset.fileName || "", b.dataset.fileName || "")
    );

    const mediaPositions = mediaEntries.map((entry) => entry.nextSibling);
    const anchor = document.createElement("span");
    outputEl.appendChild(anchor);

    mediaEntries.forEach((entry) => outputEl.insertBefore(entry, anchor));
    sortedMedia.forEach((entry, idx) => {
        const target = mediaPositions[idx];
        if (target && target.parentNode === outputEl) {
            outputEl.insertBefore(entry, target);
        } else {
            outputEl.insertBefore(entry, anchor);
        }
    });
    anchor.remove();

    return sortedMedia;
}

function wireSequentialAutoplay(infoHash) {
    const outputEl = document.getElementById("output_" + infoHash);
    if (!outputEl) return;

    const sortedMediaEntries = sortMediaEntriesInOutput(outputEl);
    const mediaList = sortedMediaEntries
        .map((entry) => entry.querySelector("video, audio"))
        .filter(Boolean);

    mediaList.forEach((media, idx) => {
        media.dataset.playlistIndex = String(idx);
        media.onended = () => {
            const nextMedia = mediaList[idx + 1];
            if (!nextMedia) return;
            nextMedia.currentTime = 0;
            const playPromise = nextMedia.play();
            if (playPromise && typeof playPromise.catch === "function") {
                playPromise.catch((err) => console.warn("Next autoplay blocked:", err));
            }
        };
    });
}

function formatApaFilename(file, apaName) {
    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx !== -1 ? file.name.substring(dotIdx) : "";
    const isPdf = file.ext === ".pdf" || ext.toLowerCase() === ".pdf";
    const cleanApa = (apaName || "").replace(/[\\/:*?"<>|]/g, "").trim();

    if (isPdf && cleanApa) {
        return `${cleanApa}${ext}`;
    }
    return file.name;
}

function assertFile(file, infoHash, index) {
    const fileContainerId = `wrapper-${infoHash}-${index}`;
    const statusId = `status-${infoHash}-${index}`;

    assertOutput(infoHash);

    let containerNode = document.getElementById(fileContainerId);
    if (!containerNode) {
        const $container = $("<div class='file-entry' style='margin-bottom: 25px;'></div>")
            .attr("id", fileContainerId)
            .attr("data-file-name", file.name);

        const $output = $("#output_" + infoHash);
        const existingEntries = $output.children(".file-entry").toArray();
        const nextEntry = existingEntries.find(
            (el) => compareMediaOrder(file.name, el.dataset.fileName || "") < 0
        );

        if (nextEntry) {
            $container.insertBefore(nextEntry);
        } else {
            $output.append($container);
        }
        containerNode = document.getElementById(fileContainerId);
    }

    const fileName = file.name.toLowerCase();
    const isVideo = /\.(mp4|webm|ogg|mkv)$/.test(fileName);
    const isAudio = /\.(mp3|flac|wav)$/.test(fileName);

    if (!document.getElementById(statusId)) {
        const statusLabel = document.createElement("div");
        statusLabel.id = statusId;
        statusLabel.innerText = "[ PROCESSING: " + file.name + " ]";
        statusLabel.style.cssText = "display:block; padding:10px; margin-bottom:10px; font-family:'Share Tech Mono', monospace; color:skyblue; border:1px dashed #ffff00; font-size:13px; background:rgba(0,0,0,0.5); position:relative; z-index:1000;";
        containerNode.prepend(statusLabel);
    }

    if ((isVideo || isAudio) && !containerNode.querySelector("video, audio")) {
        const element = document.createElement(isVideo ? "video" : "audio");
        element.controls = true;
        element.preload = "metadata";
        element.playsInline = true;
        element.style.width = "100%";
        element.dataset.fileName = file.name;
        containerNode.appendChild(element);

        wireSequentialAutoplay(infoHash);

        if (typeof file.streamTo === "function") {
            file.streamTo(element, (err) => {
                if (err) {
                    file.blob().then((blob) => {
                        element.src = URL.createObjectURL(blob);
                    }).catch((bErr) => console.error("Media render failed:", bErr));
                }
            });
        } else if (typeof file.render === "function") {
            file.render(element, (err) => {
                if (err) console.error("Media stream render failed:", err);
            });
        } else {
            file.blob().then((blob) => {
                element.src = URL.createObjectURL(blob);
            }).catch((err) => console.error("Media render failed:", err));
        }
    } else if (!isVideo && !isAudio && !containerNode.querySelector("embed, img")) {
        file.blob().then((blob) => {
            const url = URL.createObjectURL(blob);
            let element;

            if (fileName.endsWith(".pdf")) {
                element = document.createElement("embed");
                element.type = "application/pdf";
            } else if (fileName.match(/\.(jpg|jpeg|png|gif)$/)) {
                element = document.createElement("img");
            }

            if (element) {
                element.src = url;
                element.style.width = "100%";
                containerNode.appendChild(element);
            }
        }).catch((err) => console.error("Media render failed:", err));
    }

    assertButton(file, infoHash, index, $("#hero").find("option:selected").text());
}

function assertButton(file, infoHash, index, apaName) {
    const statusId = `status-${infoHash}-${index}`;
    const $statusElement = $("#" + statusId);
    const $container = $(`#wrapper-${infoHash}-${index}`);
    if (!$container.length) return;

    const existingBtn = $container.find("a.download-button-main");
    if (existingBtn.length > 0 || $container.attr("data-btn-pending") === "1") {
        return;
    }
    $container.attr("data-btn-pending", "1");

    const customFilename = formatApaFilename(file, apaName);

    const btn = document.createElement("a");
    btn.className = "download-button-main";
    btn.innerText = `[ PROCESSING: ${file.name} ]`;
    btn.dataset.ready = "0";
    btn.removeAttribute("href");
    btn.style.cssText = "display:inline-flex; align-items:center; gap:6px; padding:10px; margin-bottom:10px; background:rgba(0,0,0,0.65); color:skyblue; border:1px dashed #ffff00; text-decoration:none; font-family:'Share Tech Mono', monospace; font-size:13px; border-radius:3px; cursor:wait; opacity:0.9;";
    btn.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
    };

    if ($statusElement.length > 0) {
        $statusElement.replaceWith(btn);
    } else {
        $container.prepend(btn);
    }

    file.blob().then((blob) => {
        const url = URL.createObjectURL(blob);
        btn.href = url;
        btn.download = customFilename;
        btn.innerHTML = `${DOWNLOAD_ICON_SVG}<span>DL: ${customFilename}</span>`;
        btn.dataset.ready = "1";
        btn.style.cssText = "display:inline-flex; align-items:center; gap:6px; padding:10px; margin-bottom:10px; background:#50C777; color:white; border:1px solid #00ccff; text-decoration:none; font-family:monospace; font-size:14px; border-radius:3px; cursor:pointer; opacity:1;";
        btn.onclick = (e) => {
            e.stopPropagation();
        };
    }).catch((err) => {
        console.error("Button swap failed:", err);
        btn.removeAttribute("href");
        btn.dataset.ready = "0";
        btn.innerText = "[ ERR: EXTRACTION FAILED ]";
        btn.style.background = "#992222";
        btn.style.color = "white";
        btn.style.border = "1px solid #ff6666";
        btn.style.cursor = "not-allowed";
    }).finally(() => {
        $container.removeAttr("data-btn-pending");
    });
}