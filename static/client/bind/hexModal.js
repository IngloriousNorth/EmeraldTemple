(function () {
	var hexModalBound = false;
	var currentHexBytes = null;
	var currentHexString = "";
	var currentInfoHash = "";

	function bytesToHex(bytes) {
		if (!bytes) return "";
		var view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
		var out = new Array(view.length);
		for (var i = 0; i < view.length; i++) {
			out[i] = view[i].toString(16).padStart(2, "0");
		}
		return out.join("");
	}

	function bencodeDecode(bytes) {
		var latin1 = new TextDecoder("latin1");
		var pos = 0;
		var STRING_KEYS = {
			"announce": true,
			"comment": true,
			"created by": true,
			"encoding": true,
			"publisher": true,
			"publisher-url": true
		};

		function readLength() {
			var colon = bytes.indexOf(58, pos);
			var len = Number(latin1.decode(bytes.subarray(pos, colon)));
			pos = colon + 1;
			return len;
		}

		function readBytes(len) {
			var slice = bytes.subarray(pos, pos + len);
			pos += len;
			return slice;
		}

		function parseValue(expectedKey) {
			var token = bytes[pos];
			if (token === 100) { // 'd'
				pos++;
				var dict = {};
				while (bytes[pos] !== 101) { // 'e'
					var key = latin1.decode(readBytes(readLength()));
					dict[key] = parseValue(key);
				}
				pos++;
				return dict;
			}
			if (token === 108) { // 'l'
				pos++;
				var list = [];
				while (bytes[pos] !== 101) {
					list.push(parseValue(expectedKey));
				}
				pos++;
				return list;
			}
			if (token === 105) { // 'i'
				pos++;
				var end = bytes.indexOf(101, pos);
				var num = Number(latin1.decode(bytes.subarray(pos, end)));
				pos = end + 1;
				return num;
			}
			var raw = readBytes(readLength());
			if (expectedKey === "url-list" || STRING_KEYS[expectedKey]) {
				return new TextDecoder("utf-8").decode(raw);
			}
			return new Uint8Array(raw);
		}

		return parseValue("");
	}

	function bencodeEncode(value) {
		var encoder = new TextEncoder();
		var chunks = [];

		function writeBytes(b) {
			chunks.push(encoder.encode(b.length + ":"), b);
		}

		function writeValue(v) {
			if (v instanceof Uint8Array) {
				writeBytes(v);
			} else if (typeof v === "number") {
				chunks.push(encoder.encode("i" + Math.trunc(v) + "e"));
			} else if (Array.isArray(v)) {
				chunks.push(encoder.encode("l"));
				v.forEach(writeValue);
				chunks.push(encoder.encode("e"));
			} else if (v && typeof v === "object") {
				chunks.push(encoder.encode("d"));
				Object.keys(v).sort().forEach(function (k) {
					var keyBytes = encoder.encode(k);
					chunks.push(encoder.encode(keyBytes.length + ":"), keyBytes);
					writeValue(v[k]);
				});
				chunks.push(encoder.encode("e"));
			} else {
				writeBytes(encoder.encode(String(v == null ? "" : v)));
			}
		}

		writeValue(value);
		var total = chunks.reduce(function (sum, c) { return sum + c.length; }, 0);
		var out = new Uint8Array(total);
		var offset = 0;
		chunks.forEach(function (c) {
			out.set(c, offset);
			offset += c.length;
		});
		return out;
	}

	function patchUrlList(bytes, webseedUrl) {
		if (!bytes) return bytes;
		var decoded = bencodeDecode(bytes);
		var trimmed = String(webseedUrl || "").trim();
		if (trimmed) {
			decoded["url-list"] = [trimmed];
		} else {
			delete decoded["url-list"];
		}
		return bencodeEncode(decoded);
	}

	function copyTextWithFeedback(text, btn, fallbackInput) {
		if (!text) return;
		var onCopied = function () {
			var original = btn.textContent;
			btn.textContent = "Copied!";
			setTimeout(function () { btn.textContent = original; }, 1500);
		};

		if (navigator.clipboard && navigator.clipboard.writeText) {
			navigator.clipboard.writeText(text).then(onCopied).catch(function () {
				if (fallbackInput) {
					fallbackInput.select();
					document.execCommand("copy");
					onCopied();
				}
			});
		} else if (fallbackInput) {
			fallbackInput.select();
			document.execCommand("copy");
			onCopied();
		}
	}

	function ensureHexModal() {
		var modal = document.getElementById("hexGeneratorModal");
		if (modal) return modal;

		if (!document.getElementById("hexGeneratorModalStyles")) {
			var style = document.createElement("style");
			style.id = "hexGeneratorModalStyles";
			style.textContent = `
				#hexGeneratorModal.hex-modal-backdrop {
					position: fixed;
					inset: 0;
					z-index: 10000;
					display: none;
					align-items: center;
					justify-content: center;
					padding: 20px;
					background: rgba(15, 23, 42, 0.65);
					backdrop-filter: blur(3px);
				}
				#hexGeneratorModal.hex-modal-backdrop.is-open {
					display: flex;
				}
				#hexGeneratorModal .hex-modal-dialog {
					width: min(640px, 100%);
					background: #fff;
					color: #111827;
					border-radius: 12px;
					box-shadow: 0 24px 64px rgba(0, 0, 0, 0.35);
					padding: 24px;
					display: flex;
					flex-direction: column;
					gap: 14px;
					font-family: system-ui, -apple-system, sans-serif;
				}
				#hexGeneratorModal .hex-modal-header {
					display: flex;
					align-items: center;
					justify-content: space-between;
				}
				#hexGeneratorModal .hex-modal-header h3 {
					margin: 0;
					font-size: 18px;
				}
				#hexGeneratorModal .hex-modal-close {
					border: 0;
					background: #f3f4f6;
					color: #111827;
					width: 36px;
					height: 36px;
					border-radius: 8px;
					font-size: 20px;
					cursor: pointer;
				}
				#hexGeneratorModal label {
					display: block;
					margin-bottom: 4px;
					font-size: 13px;
					font-weight: 600;
					color: #374151;
				}
				#hexGeneratorModal input[type="url"],
				#hexGeneratorModal input[type="text"],
				#hexGeneratorModal textarea {
					width: 100%;
					box-sizing: border-box;
					padding: 10px 12px;
					border: 1px solid #d1d5db;
					border-radius: 6px;
					font-size: 13px;
				}
				#hexGeneratorModal .hex-copy-row {
					display: flex;
					gap: 8px;
					align-items: center;
				}
				#hexGeneratorModal .hex-copy-row input {
					flex: 1;
					font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
				}
				#hexGeneratorModal textarea {
					height: 140px;
					font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
					word-break: break-all;
					resize: vertical;
				}
				#hexGeneratorModal .hex-modal-actions {
					display: flex;
					align-items: center;
					gap: 10px;
				}
				#hexGeneratorModal .hex-copy-btn {
					padding: 10px 18px;
					border: 0;
					border-radius: 8px;
					background: #111827;
					color: #fff;
					font-size: 14px;
					font-weight: 600;
					cursor: pointer;
					white-space: nowrap;
				}
				#hexGeneratorModal .hex-copy-btn:disabled {
					opacity: 0.45;
					cursor: not-allowed;
				}
				#hexGeneratorModal .hex-meta {
					font-size: 12px;
					color: #4b5563;
				}
			`;
			document.head.appendChild(style);
		}

		modal = document.createElement("div");
		modal.id = "hexGeneratorModal";
		modal.className = "hex-modal-backdrop";
		modal.setAttribute("role", "dialog");
		modal.setAttribute("aria-modal", "true");
		modal.innerHTML = `
			<div class="hex-modal-dialog">
				<div class="hex-modal-header">
					<h3>Torrent Hex Generator</h3>
					<button type="button" id="closeHexModalBtn" class="hex-modal-close" aria-label="Close">&times;</button>
				</div>
				<div class="hex-meta" id="hexModalStatus">Drop a file to generate torrent hex...</div>
				<div>
					<label for="hexModalInfoHashInput">infoHash</label>
					<div class="hex-copy-row">
						<input type="text" id="hexModalInfoHashInput" readonly placeholder="infoHash will appear here after seeding..." />
						<button type="button" id="hexModalCopyHashBtn" class="hex-copy-btn" disabled>Copy infoHash</button>
					</div>
				</div>
				<div>
					<label for="hexModalWebseed">WebSeed URL (updates hex on the fly)</label>
					<input type="url" id="hexModalWebseed" placeholder="https://example.com/file.pdf" />
				</div>
				<div>
					<label for="hexModalOutput">Torrent Hex (<code>torrent.torrentFile</code>)</label>
					<textarea id="hexModalOutput" readonly placeholder="Hex will appear here after seeding..."></textarea>
				</div>
				<div class="hex-modal-actions">
					<button type="button" id="hexModalCopyBtn" class="hex-copy-btn" disabled>Copy Hex</button>
				</div>
			</div>
		`;

		document.body.appendChild(modal);

		modal.querySelector("#closeHexModalBtn").addEventListener("click", closeHexModal);
		modal.querySelector("#hexModalWebseed").addEventListener("input", refreshPatchedHex);
		modal.querySelector("#hexModalCopyHashBtn").addEventListener("click", function () {
			var input = modal.querySelector("#hexModalInfoHashInput");
			copyTextWithFeedback(currentInfoHash, this, input);
		});
		modal.querySelector("#hexModalCopyBtn").addEventListener("click", function () {
			var ta = modal.querySelector("#hexModalOutput");
			copyTextWithFeedback(currentHexString, this, ta);
		});

		return modal;
	}

	function openHexModal() {
		var modal = ensureHexModal();
		modal.classList.add("is-open");
		document.body.style.overflow = "hidden";
	}

	function closeHexModal() {
		var modal = document.getElementById("hexGeneratorModal");
		if (!modal) return;
		modal.classList.remove("is-open");
		document.body.style.overflow = "";
	}

	function refreshPatchedHex() {
		if (!currentHexBytes) return;
		var modal = ensureHexModal();
		var webseedUrl = modal.querySelector("#hexModalWebseed").value.trim();
		var patched = patchUrlList(currentHexBytes, webseedUrl);
		currentHexString = bytesToHex(patched);

		modal.querySelector("#hexModalOutput").value = currentHexString;
		modal.querySelector("#hexModalCopyBtn").disabled = !currentHexString;
	}

	function seedFilesForHex(fileList) {
		if (!fileList || !fileList.length) return;
		var modal = ensureHexModal();
		var statusEl = modal.querySelector("#hexModalStatus");
		var hashInput = modal.querySelector("#hexModalInfoHashInput");
		var copyHashBtn = modal.querySelector("#hexModalCopyHashBtn");
		var webseedUrl = modal.querySelector("#hexModalWebseed").value.trim();

		currentInfoHash = "";
		hashInput.value = "";
		copyHashBtn.disabled = true;
		statusEl.textContent = "Seeding " + fileList.length + " file(s) and building hex...";
		modal.querySelector("#hexModalCopyBtn").disabled = true;

		var defaultWsTrackers = (window.WebTorrent && window.WebTorrent.WEBTORRENT_ANNOUNCE)
			? window.WebTorrent.WEBTORRENT_ANNOUNCE
			: ["wss://tracker.openwebtorrent.com", "wss://tracker.btorrent.xyz"];

		var allTrackers = defaultWsTrackers.concat([
			"udp://tracker.opentrackr.org:1337/announce",
			"udp://explodie.org:6969/announce",
			"wss://tracker.webtorrent.dev"
		]);

		var seedOptions = { announce: allTrackers };
		if (webseedUrl) {
			seedOptions.urlList = [webseedUrl];
		}

		client.seed(fileList, seedOptions, function (torrent) {
			currentHexBytes = new Uint8Array(torrent.torrentFile);
			currentInfoHash = torrent.infoHash || "";
			statusEl.textContent = "Ready: " + (torrent.name || currentInfoHash);
			hashInput.value = currentInfoHash;
			copyHashBtn.disabled = !currentInfoHash;
			refreshPatchedHex();
		});
	}

	function hasDraggedFiles(e) {
		var dt = e.dataTransfer;
		return Boolean(dt && dt.types && Array.from(dt.types).includes("Files"));
	}

	function bindHexModalDragDrop() {
		if (hexModalBound) return;
		hexModalBound = true;

		document.body.addEventListener("dragenter", function (e) {
			if (!hasDraggedFiles(e)) return;
			e.preventDefault();
			openHexModal();
		});

		document.body.addEventListener("dragover", function (e) {
			if (!hasDraggedFiles(e)) return;
			e.preventDefault();
			if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
		});

		document.body.addEventListener("drop", function (e) {
			if (!hasDraggedFiles(e)) return;
			e.preventDefault();
			var files = e.dataTransfer && e.dataTransfer.files;
			if (!files || !files.length) return;
			openHexModal();
			seedFilesForHex(files);
		});

		document.addEventListener("keydown", function (e) {
			if (e.key === "Escape") closeHexModal();
		});
	}

	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", bindHexModalDragDrop);
	} else {
		bindHexModalDragDrop();
	}

	window.openHexModal = openHexModal;
})();