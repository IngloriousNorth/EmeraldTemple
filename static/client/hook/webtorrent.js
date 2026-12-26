function assertOutput(infoHash){
    //add #output_infoHash div, controlled by hero.js
    //$(".output").hide();  

    const prim = $("#output_" + infoHash).length;

    if(prim){
        //$("#output_" + infoHash).show();
    }
    else{
        $("div.webtorrent").remove(".output");
        const output = document.createElement("div");
        $(output).attr("id", "output_" + infoHash);
        $(output).addClass("output");
        $("div.webtorrent").append(output);
        //$(output).show();
    }
    
}

function getTrackOrderKey(fileName) {
    const matches = fileName.match(/\d+/g);
    if (!matches) return null;
    return matches.map((n) => parseInt(n, 10));
}

function compareTrackOrder(aName, bName) {
    const aNums = getTrackOrderKey(aName);
    const bNums = getTrackOrderKey(bName);

    if (aNums && bNums) {
        const len = Math.max(aNums.length, bNums.length);
        for (let i = 0; i < len; i++) {
            const aVal = aNums[i];
            const bVal = bNums[i];
            if (aVal === undefined) return -1;
            if (bVal === undefined) return 1;
            if (aVal !== bVal) return aVal - bVal;
        }
        return 0;
    }
    if (aNums) return -1;
    if (bNums) return 1;
    return 0;
}

function wireSequentialAutoplay(infoHash) {
    const outputEl = document.getElementById("output_" + infoHash);
    if (!outputEl) return;

    const entries = Array.from(outputEl.querySelectorAll(".file-entry"));
    const mediaEntries = entries.filter((entry) => {
        const media = entry.querySelector("video, audio");
        if (!media) return false;
        const name = (entry.dataset.fileName || "").toLowerCase();
        return /\.(mp3|mp4)$/.test(name) || media.tagName === "VIDEO" || media.tagName === "AUDIO";
    });

    mediaEntries.sort((a, b) => compareTrackOrder(a.dataset.fileName || "", b.dataset.fileName || ""));

    mediaEntries.forEach((entry) => outputEl.appendChild(entry));

    const mediaList = mediaEntries.map((entry) => entry.querySelector("video, audio")).filter(Boolean);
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

// Add 'index' as a parameter to ensure uniqueness
function assertFile(file, infoHash, index) {
    // Unique ID combining infoHash and index
    const fileContainerId = `wrapper-${infoHash}-${index}`;
    const statusId = `status-${infoHash}-${index}`; 
    
    let $container = $("#" + fileContainerId);
    const heroInfoHash = $("#hero").find("option:selected").val();

    $container = $("<div class='file-entry' style='margin-bottom: 25px;'></div>")
        .attr("id", fileContainerId)
        .attr("data-file-name", file.name);
    $("#output_" + infoHash).append($container);
    
    const containerNode = document.getElementById(fileContainerId);
    const fileName = file.name.toLowerCase();
    const isVideo = /\.(mp4|webm|ogg|mkv)$/.test(fileName);
    const isAudio = /\.(mp3|flac|wav)$/.test(fileName);

    if (isVideo || isAudio) {
        const element = document.createElement(isVideo ? 'video' : 'audio');
        element.controls = true;
        element.preload = 'metadata';
        element.playsInline = true;
        element.style.width = '100%';
        element.dataset.fileName = file.name;
        containerNode.appendChild(element);

        wireSequentialAutoplay(infoHash);

        if (typeof file.streamTo === 'function') {
            file.streamTo(element);
        } else if (typeof file.render === 'function') {
            file.render(element, (err) => {
                if (err) console.error("Media stream render failed:", err);
            });
        } else {
            (async () => {
                try {
                    const blob = await file.blob();
                    element.src = URL.createObjectURL(blob);
                } catch (err) {
                    console.error("Media render failed:", err);
                }
            })();
        }
    } else {
        (async () => {
            try {
                const blob = await file.blob();
                const url = URL.createObjectURL(blob);
                let element;

                if (fileName.endsWith('.pdf')) {
                    element = document.createElement('embed');
                    element.type = 'application/pdf';
                } else if (fileName.match(/\.(jpg|jpeg|png|gif)$/)) {
                    element = document.createElement('img');
                }

                if (element) {
                    element.src = url;
                    element.style.width = '100%';
                    containerNode.appendChild(element);
                }
            } catch (err) {
                console.error("Media render failed:", err);
            }
        })();
    }

    if (!document.getElementById(statusId)) {
        const statusLabel = document.createElement('div');
        statusLabel.id = statusId;
        statusLabel.innerText = "[ PROCESSING: " + file.name + " ]";
        statusLabel.style.cssText = "display:block; padding:10px; margin-bottom:10px; font-family:'Share Tech Mono', monospace; color:skyblue; border:1px dashed #ffff00; font-size:13px; background:rgba(0,0,0,0.5);";
        $(statusLabel).css({
          'position': 'relative',
          'z-index': 1000
        });
        if(heroInfoHash === infoHash){
            $container.prepend(statusLabel)
        }
    }

    assertButton(file, infoHash, index, $("#hero").find("option:selected").text());
}

let blobFallbackStarted = false;
element.addEventListener("error", async () => {
    if (blobFallbackStarted) return;
    blobFallbackStarted = true;
    const resumeTime = element.currentTime || 0;
    const wasPlaying = !element.paused;
    try {
        const blob = await file.blob();
        const url = URL.createObjectURL(blob);
        element.src = url;
        element.load();
        element.addEventListener("loadedmetadata", () => {
            if (resumeTime > 0) element.currentTime = resumeTime;
            if (wasPlaying) element.play().catch(() => {});
        }, { once: true });
    } catch (err) {
        console.error("Blob fallback failed after 404:", err);
    }
});

function assertButton(file, infoHash, index, apaName) {
    const statusId = `status-${infoHash}-${index}`;
    const $statusElement = $("#" + statusId);
    const $container = $(`#wrapper-${infoHash}-${index}`);
    if (!$container.length) return;

    const existingBtn = $container.find("a.download-button-main");
    if (existingBtn.length > 0) return;

    (async () => {
        try {
            const blob = await file.blob();
            const url = URL.createObjectURL(blob);

            // 1. Get original file extension (.pdf, .mp4, etc.)
            const dotIdx = file.name.lastIndexOf('.');
            const ext = dotIdx !== -1 ? file.name.substring(dotIdx) : '';

            // 2. Format custom APA filename (Sanitize illegal file characters)
            let customFilename = file.name;
            if ((file.ext === '.pdf' || ext.toLowerCase() === '.pdf') && apaName) {
                // Remove characters invalid in Windows/Mac/Linux filenames: \ / : * ? " < > |
                const cleanApa = apaName.replace(/[\\/:*?"<>|]/g, '').trim();
                customFilename = `${cleanApa}${ext}`;
            }

            const btn = document.createElement('a');
            btn.href = url;

            // 3. Set the clean APA filename on download attribute
            btn.download = customFilename;
            btn.innerText = "DL: " + customFilename;
            btn.className = "download-button-main";
            btn.style.cssText = "display:inline-block; padding:10px; margin-bottom:10px; background:#50C777; color:white; border:1px solid #00ccff; text-decoration:none; font-family:monospace; font-size:14px; border-radius:3px; cursor:pointer;";

            btn.onclick = (e) => e.stopPropagation();

            if ($statusElement.length > 0) {
                $statusElement.replaceWith(btn);
            } else {
                $container.prepend(btn);
            }
        } catch (err) {
            console.error("Button swap failed:", err);
            if ($statusElement.length > 0) {
                $statusElement.text("[ ERR: EXTRACTION FAILED ]").css("color", "red");
            }
        }
    })();
}