function assertOutput(infoHash) {
    // add #output_infoHash div, controlled by hero.js
    $(".output").hide();

    const prim = $("#output_" + infoHash).length;

    if (prim) {
        $("#output_" + infoHash).show();
    } else {
        const output = document.createElement("div");
        $(output).attr("id", "output_" + infoHash);
        $(output).addClass("output");
        $("div.webtorrent").append(output);
        $(output).show();
    }
}

function attachMediaStream(file, element, label) {
    (async () => {
        try {
            if (typeof file.streamTo === "function") {
                file.streamTo(element);
            } else if (typeof renderTo === "function") {
                renderTo(file, element);
            } else {
                const blob = await file.blob();
                element.src = URL.createObjectURL(blob);
            }
        } catch (err) {
            console.error(label + " stream failed:", err);
        }
    })();
}

// Add 'index' as a parameter to ensure uniqueness
function assertFile(file, infoHash, index) {
    // Unique ID combining infoHash and index
    const fileContainerId = `wrapper-${infoHash}-${index}`;
    const statusId = `status-${infoHash}-${index}`;

    let $container = $("#" + fileContainerId);
    const heroInfoHash = $("#hero").find("option:selected").val();
    const fileName = (file && file.name ? file.name : "").toLowerCase();
    const isMp3 = fileName.endsWith(".mp3");

    if ($container.length === 0) {
        $container = $("<div class='file-entry' style='margin-bottom: 25px;'></div>").attr("id", fileContainerId);
        $("#output_" + infoHash).append($container);

        if (heroInfoHash === infoHash) {
            const containerNode = document.getElementById(fileContainerId);

            if (fileName.endsWith('.pdf')) {
                (async () => {
                    try {
                        const blob = await file.blob();
                        const url = URL.createObjectURL(blob);
                        const element = document.createElement('embed');
                        element.type = 'application/pdf';
                        element.src = url;
                        element.style.width = '100%';
                        containerNode.appendChild(element);
                    } catch (err) {
                        console.error("PDF render failed:", err);
                    }
                })();
            } else if (fileName.match(/\.(mp4|webm|ogg|mkv)$/)) {
                const element = document.createElement('video');
                element.controls = true;
                element.preload = 'metadata';
                element.playsInline = true;
                element.style.width = '100%';
                element.dataset.index = String(index);
                element.dataset.infoHash = infoHash;

                // Show controls immediately while pieces arrive
                containerNode.appendChild(element);
                attachMediaStream(file, element, "Video");
            } else if (fileName.match(/\.(mp3|flac|wav)$/)) {
                const element = document.createElement('audio');
                element.controls = true;
                element.preload = 'metadata';
                element.style.width = '100%';
                element.dataset.index = String(index);
                element.dataset.infoHash = infoHash;

                element.addEventListener('ended', () => {
                    const outputEl = document.getElementById("output_" + infoHash);
                    if (!outputEl) return;

                    const tracks = Array.from(outputEl.querySelectorAll('audio'))
                        .sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index));

                    const currentPos = tracks.indexOf(element);
                    const nextTrack = currentPos >= 0 ? tracks[currentPos + 1] : null;

                    if (nextTrack) {
                        nextTrack.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                        nextTrack.play().catch((err) => {
                            console.warn("Autoplay next track blocked or failed:", err);
                        });
                    }
                });

                // Show controls immediately while pieces download
                containerNode.appendChild(element);
                attachMediaStream(file, element, "Audio");
            } else if (fileName.match(/\.(jpg|jpeg|png|gif)$/)) {
                (async () => {
                    try {
                        const blob = await file.blob();
                        const url = URL.createObjectURL(blob);
                        const element = document.createElement('img');
                        element.src = url;
                        element.style.width = '100%';
                        containerNode.appendChild(element);
                    } catch (err) {
                        console.error("Image render failed:", err);
                    }
                })();
            }
        }
    }

    if (isMp3 && !document.getElementById(statusId)) {
        const statusLabel = document.createElement('div');
        statusLabel.id = statusId;
        statusLabel.innerText = "[ PROCESSING: " + file.name + " ]";
        statusLabel.style.cssText = "display:block; padding:10px; margin-bottom:10px; font-family:'Share Tech Mono', monospace; color:skyblue; border:1px dashed #ffff00; font-size:13px; background:rgba(0,0,0,0.5);";
        $(statusLabel).css({
            'position': 'relative',
            'z-index': 1000
        });
        if (heroInfoHash === infoHash) {
            $container.prepend(statusLabel);
        }
    }
}

function assertButton(file, infoHash, index, apaName) {
    const statusId = `status-${infoHash}-${index}`;
    const $statusElement = $("#" + statusId);

    if ($statusElement.length > 0) {
        (async () => {
            try {
                const blob = await file.blob();
                const url = URL.createObjectURL(blob);

                // 1. Get original file extension (.pdf, .mp4, etc.)
                const lastDot = file.name.lastIndexOf('.');
                const ext = lastDot >= 0 ? file.name.substring(lastDot) : '';

                // 2. Format custom APA filename (Sanitize illegal file characters)
                let customFilename = file.name;
                if (ext.toLowerCase() === '.pdf' && apaName) {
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

                $statusElement.replaceWith(btn);
            } catch (err) {
                console.error("Button swap failed:", err);
                $statusElement.text("[ ERR: EXTRACTION FAILED ]").css("color", "red");
            }
        })();
    }
}