$("html").off("click").on("click", "#files", function(e) {
    e.preventDefault();
    TEMPEST.route("#webtorrent");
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

function wireSequentialAutoplay(infoHash) {
    const outputEl = document.getElementById("output_" + infoHash);
    if (!outputEl) return;

    const mediaList = Array.from(outputEl.querySelectorAll(".file-entry video, .file-entry audio"));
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

function assertFile(file, infoHash, index) {
    const fileContainerId = `wrapper-${infoHash}-${index}`;
    const statusId = `status-${infoHash}-${index}`;

    assertOutput(infoHash);

    let containerNode = document.getElementById(fileContainerId);
    if (!containerNode) {
        const $container = $("<div class='file-entry' style='margin-bottom: 25px;'></div>")
            .attr("id", fileContainerId)
            .attr("data-file-name", file.name);
        $("#output_" + infoHash).append($container);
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
        containerNode.appendChild(statusLabel);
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

    if ($container.find("a.download-button-main").length > 0 || $container.attr("data-btn-pending") === "1") {
        return;
    }
    $container.attr("data-btn-pending", "1");

    const dotIdx = file.name.lastIndexOf(".");
    const ext = dotIdx !== -1 ? file.name.substring(dotIdx) : "";

    let customFilename = file.name;
    if ((file.ext === ".pdf" || ext.toLowerCase() === ".pdf") && apaName) {
        const cleanApa = apaName.replace(/[\\/:*?"<>|]/g, "").trim();
        customFilename = `${cleanApa}${ext}`;
    }

    const btn = document.createElement("a");
    btn.download = customFilename;
    btn.innerText = "DL: " + customFilename;
    btn.className = "download-button-main";
    btn.style.cssText = "display:inline-block; padding:10px; margin-bottom:10px; background:#50C777; color:white; border:1px solid #00ccff; text-decoration:none; font-family:monospace; font-size:14px; border-radius:3px; cursor:pointer; opacity:0.75;";
    btn.dataset.ready = "0";
    btn.onclick = (e) => {
        e.stopPropagation();
        if (btn.dataset.ready !== "1" || !btn.href) {
            e.preventDefault();
        }
    };

    if ($statusElement.length > 0) {
        $statusElement.replaceWith(btn);
    } else {
        $container.prepend(btn);
    }

    file.blob().then((blob) => {
        btn.href = URL.createObjectURL(blob);
        btn.dataset.ready = "1";
        btn.style.opacity = "1";
    }).catch((err) => {
        console.error("Button swap failed:", err);
        btn.innerText = "[ ERR: EXTRACTION FAILED ]";
        btn.style.background = "#992222";
    }).finally(() => {
        $container.removeAttr("data-btn-pending");
    });
}