var upload;
var initialized;
var caller;
var uploadModalControllerBound = false;
var uploadBodyDragDepth = 0;
var authorCount = 0;

function getTorrentModelArrays() {
	var tm = (typeof torrentModel !== "undefined" && torrentModel) ? torrentModel : {};
	return {
		types: tm.types || (typeof types !== "undefined" ? types : []),
		media: tm.media || (typeof media !== "undefined" ? media : []),
		formats: tm.formats || (typeof formats !== "undefined" ? formats : []),
		music_resolutions: tm.music_resolutions || (typeof music_resolutions !== "undefined" ? music_resolutions : []),
		video_resolutions: tm.video_resolutions || (typeof video_resolutions !== "undefined" ? video_resolutions : []),
		pdf_resolutions: tm.pdf_resolutions || (typeof pdf_resolutions !== "undefined" ? pdf_resolutions : [])
	};
}

function createEmptyUploadModel() {
	return {
		uuid: undefined,
		title: "",
		date: "",
		type: "",
		publisher: "",
		coverUrl: "",
		authors: [],
		classes: [],
		editions: [],
		edition: {
			edition_date: "",
			edition_title: "",
			edition_publisher: "",
			edition_no: "",
			edition_pages: "",
			edition_uuid: null,
			edition_img: ""
		},
		torrent: {
			infoHash: "",
			name: "",
			media: "",
			format: "",
			res: "",
			size: 0,
			hex: "",
			rawBytes: null,
			webseed: ""
		}
	};
}

function extractAutocompleteUuid(item, $input) {
	if (item) {
		if (item.uuid) return item.uuid;
		if (item.id) return item.id;
		if (item.value && /^[0-9a-f-]{8,}$/i.test(String(item.value))) return item.value;
	}
	return ($input && ($input.attr("data-uuid") || $input.data("uuid"))) || "";
}

function isInsideUploadModal(el) {
	return Boolean(el && el.closest && el.closest("#uploadModal"));
}

function isHeaderAutocompleteInput($input) {
	if (!$input || !$input.length) return false;
	if ($input.attr("data-autocomplete-owner") === "header") return true;
	var el = $input[0];
	if (!el || !el.closest) return false;
	return Boolean(el.closest("header, .header, #header, .top_bar, .navbar, nav"));
}

function safeDestroyAutocomplete($el) {
	$el.each(function () {
		var $input = $(this);
		if (isHeaderAutocompleteInput($input)) return;
		if ($input.data("ui-autocomplete")) {
			try {
				$input.autocomplete("destroy");
			} catch (_) {}
		}
	});
}

function setEditionSectionVisible(show, showNewEdition) {
	var $edition = $("#uploadModal #edition");
	var $newEdition = $("#uploadModal #newEdition");
	var $existing = $("#uploadModal .existing_edition");
	var $select = $("#uploadModal #edition_select");

	if (show) {
		$edition.css("display", "block").show();
		if ($select.children("option").length > 1) {
			$existing.css("display", "block").show();
			$select.css("display", "block").show();
		} else {
			$existing.hide();
			$select.hide();
		}
		if (showNewEdition !== false) {
			$newEdition.css("display", "block").show();
		} else {
			$newEdition.hide();
		}
	} else {
		$newEdition.hide();
		$existing.hide();
		$select.hide();
		$edition.hide();
	}
}

function ensureUploadModal() {
	var modal = document.getElementById("uploadModal");
	if (modal) return modal;

	if (!document.getElementById("uploadModalStyles")) {
		var style = document.createElement("style");
		style.id = "uploadModalStyles";
		style.textContent = `
			#uploadModal.upload-modal-backdrop {
				position: fixed;
				inset: 0;
				z-index: 9999;
				display: none;
				align-items: center;
				justify-content: center;
				padding: 20px;
				background: rgba(15, 23, 42, 0.65);
				backdrop-filter: blur(3px);
				overflow: hidden;
			}
			#uploadModal.upload-modal-backdrop.is-open {
				display: flex;
			}
			#uploadModal .upload-modal-dialog {
				flex: 0 0 auto;
				width: min(860px, 100%);
				max-height: 90vh;
				overflow-y: auto;
				overflow-x: hidden;
				background: #fff;
				color: #111827;
				border-radius: 12px;
				box-shadow: 0 24px 64px rgba(0, 0, 0, 0.35);
				padding: 28px;
				position: relative;
				transform: translateZ(0);
			}
			.ui-autocomplete,
			.ui-autocomplete.ui-front {
				position: fixed !important;
				z-index: 10050 !important;
				max-height: 280px;
				overflow-y: auto;
				padding: 6px !important;
				border-radius: 8px !important;
			}
			.ui-autocomplete .ui-menu-item-wrapper {
				padding: 10px 14px !important;
				border-radius: 6px;
				line-height: 1.35;
			}
			#uploadModal .upload-modal-header {
				display: flex;
				align-items: center;
				justify-content: space-between;
				gap: 12px;
				margin-bottom: 18px;
			}
			#uploadModal button {
				padding: 12px 20px;
				border: 0;
				border-radius: 8px;
				background: seagreen;
				color: whitesmoke;
				font-size: 14px;
				font-weight: 600;
				cursor: pointer;
			}
			#uploadModal button:hover {
				border: 2px solid gold;
			}
			#uploadModal .upload-modal-close {
				border: 0;
				background: #f3f4f6;
				color: #111827;
				padding: 8px 14px;
				min-width: 40px;
				height: 40px;
				border-radius: 8px;
				font-size: 20px;
				line-height: 1;
				cursor: pointer;
			}
			#uploadModal #uploadForm {
				display: flex;
				flex-direction: column;
				gap: 12px;
			}
			#uploadModal #uploadForm input[type="text"],
			#uploadModal #uploadForm input[type="url"],
			#uploadModal #uploadForm select {
				padding: 10px 12px;
				border: 1px solid #d1d5db;
				border-radius: 6px;
				font-size: 14px;
			}
			#uploadModal .author-row {
				display: flex;
				gap: 10px;
				align-items: center;
			}
			#uploadModal .author-row input {
				flex: 1;
			}
			#uploadModal #authors_area {
				display: flex;
				flex-direction: column;
				gap: 6px;
			}
			#uploadModal .author_entry {
				display: flex;
				align-items: center;
				gap: 8px;
				flex-wrap: wrap;
			}
			#uploadModal #uuid {
				display: none;
			}
		`;
		document.head.appendChild(style);
	}

	modal = document.createElement("div");
	modal.id = "uploadModal";
	modal.className = "upload-modal-backdrop";
	modal.setAttribute("role", "dialog");
	modal.setAttribute("aria-modal", "true");
	modal.setAttribute("aria-hidden", "true");

	modal.innerHTML = `
		<div class="upload-modal-dialog">
			<div class="upload-modal-header">
				<div id="uploadHeading"><a href="#upload">Upload</a></div>
				<button type="button" id="closeUploadModalBtn" class="upload-modal-close" aria-label="Close">&times;</button>
			</div>
			<div id="errorsDiv"></div>
			<div id="newUploadHeader"><a></a></div>
			<form id="uploadForm">
				<input type="text" id="uuid" style="display:none;" placeholder="Source UUID (auto-filled when editing)" />
				<input type="text" id="title" class="search_upload_sources_input" placeholder="Title (e.g., The Republic)" />
				<input type="text" id="date" placeholder="Original publication year (e.g., 1968)" />

				<div class="author-row">
					<input type="text" id="author_input" class="search_upload_authors_input" placeholder="Author (Last name, Initials)" />
					<button style="background: goldenrod; !important" type="button" id="create_author">Create Author</button>
				</div>
				<div id="authors_area"></div>

				<input type="text" id="classes_input" class="search_upload_classes_input" placeholder="Classes / tags (comma-separated, e.g., Philosophy, History)" />

				<select id="type"></select>
				<select id="media"></select>
				<select id="format"></select>
				<select id="pdf_resolutions" class="resolutions"></select>
				<select id="music_resolutions" class="resolutions"></select>
				<select id="video_resolutions" class="resolutions"></select>
				<input type="text" id="image_resolutions" class="resolutions" placeholder="Image resolution (e.g., 1920x1080)" />

				<label>
					<input type="checkbox" id="edition_check" />
					Include edition details
				</label>
				<div id="edition">
					<div class="existing_edition">
						<select id="edition_select"></select>
					</div>
					<div id="newEdition">
						<input type="text" id="publisher" class="search_upload_publishers_input" placeholder="Publisher (e.g., Penguin Classics)" />
						<input type="text" id="edition_title" placeholder="Ed./Trans./Vol." />
						<input type="text" id="edition_no" placeholder="No. (e.g. No. 3)" />
						<input type="text" id="edition_date" placeholder="Edition year (e.g., 2021)" />
						<input type="text" id="edition_pages" placeholder="Page range (e.g., 416 pp. or 12–45)" />
						<input type="url" id="edition_img" placeholder="Cover art URL (e.g., https://.../cover.jpg)" />
					</div>
				</div>

				<input type="url" id="webseed" placeholder="WebSeed URL (e.g., https://example.org/file.pdf)" />
				<input type="file" id="upload_files" multiple />
				<div class="torrentArea"></div>
				<div id="MG"></div>

				<div class="DMCA">DMCA: Only public domain ebooks, anything on Internet Archive OR Project Gutenberg, and any US-based .edu files are allowed.</div>
				<div class="newUpload"></div>
				<button type="submit" id="up_submit">Preserve the Knowledge.</button>
			</form>
		</div>
	`;

	document.body.appendChild(modal);
	uploadAutocomplete();

	return modal;
}

function openUploadModal(overrideUuid) {
	var modal = ensureUploadModal();
	var selectedUuid = overrideUuid || undefined;

	window.uploadModel = window.uploadModel || createEmptyUploadModel();
	uploadModel.uuid = selectedUuid;

	if (!initialized) {
		initializeUpload(selectedUuid);
	} else if (selectedUuid) {
		loadSourceForUploadModal(selectedUuid);
	} else {
		$("#uuid").val("").hide();
		uploadModel.uuid = undefined;
	}

	modal.classList.add("is-open");
	modal.setAttribute("aria-hidden", "false");
	document.body.style.overflow = "hidden";
}

function openSourceUploadModal(sourceUuid) {
	if (!sourceUuid) return;
	var modal = ensureUploadModal();
	window.uploadModel = window.uploadModel || createEmptyUploadModel();

	if (!initialized) {
		initializeUpload(sourceUuid);
	} else {
		loadSourceForUploadModal(sourceUuid);
	}

	modal.classList.add("is-open");
	modal.setAttribute("aria-hidden", "false");
	document.body.style.overflow = "hidden";
}

function closeUploadModal() {
	var modal = document.getElementById("uploadModal");
	if (!modal) return;
	if (caller) {
		clearTimeout(caller);
		caller = null;
	}
	uploadBodyDragDepth = 0;
	modal.classList.remove("is-open");
	modal.setAttribute("aria-hidden", "true");
	document.body.style.overflow = "";
}

function hasDraggedFiles(e) {
	var dt = e.dataTransfer;
	return Boolean(dt && dt.types && Array.from(dt.types).includes("Files"));
}

function syncUploadFileInput(fileList) {
	var input = document.getElementById("upload_files");
	if (!input || typeof DataTransfer === "undefined") return;
	try {
		var dt = new DataTransfer();
		Array.from(fileList).forEach(function (file) {
			dt.items.add(file);
		});
		input.files = dt.files;
	} catch (_) {}
}

function hex(torrentFile) {
	function bytesToHex(bytes) {
		if (!bytes) return "";
		var view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
		var out = new Array(view.length);
		for (var i = 0; i < view.length; i++) {
			out[i] = view[i].toString(16).padStart(2, "0");
		}
		return out.join("");
	}

	return bytesToHex(torrentFile);
}

function resolveWebTorrentClient() {
	if (typeof client !== "undefined" && client && typeof client.seed === "function") {
		return client;
	}
	if (window.client && typeof window.client.seed === "function") {
		return window.client;
	}
	if (window.wtClient && typeof window.wtClient.seed === "function") {
		return window.wtClient;
	}
	return null;
}

function renderTorrentLinks(torrentMeta) {
	var prevUrl = $("#MG").data("torrentBlobUrl");
	if (prevUrl) {
		URL.revokeObjectURL(prevUrl);
		$("#MG").removeData("torrentBlobUrl");
	}

	var resolvedName = String(torrentMeta.name || torrentMeta.infoHash || "torrent").trim();
	var safeFileName = resolvedName.replace(/[<>:"/\\|?*]+/g, "_") + ".torrent";
	var magnetHref = typeof getMagnetURI === "function"
		? getMagnetURI(torrentMeta.infoHash, resolvedName)
		: "#";

	var $mg = $("#MG").empty();
	if (torrentMeta.infoHash) {
		$mg.append('<div class="infohash-readout">infoHash: <code>' + torrentMeta.infoHash + "</code></div>");
	}

	if (torrentMeta.rawBytes) {
		var torrentBlob = new Blob([torrentMeta.rawBytes], { type: "application/x-bittorrent" });
		var torrentBlobURL = URL.createObjectURL(torrentBlob);
		$mg
			.data("torrentBlobUrl", torrentBlobURL)
			.append('<br><a href="' + torrentBlobURL + '" download="' + safeFileName + '">[Torrent]</a>');
	}

	$mg
		.append("&nbsp;<a href='" + magnetHref + "'>[magnetURI]</a>")
		.append("<br>Please download and seed the MagnetURI or .Torrent here, or on the subsequent page, using a WebTorrent-enabled Desktop client.");
}

function seedUploadFiles(fileList) {
	if (!fileList || !fileList.length) return;

	var totalSize = 0;
	for (var i = 0; i < fileList.length; i++) {
		totalSize += fileList[i].size;
	}

	window.uploadModel = window.uploadModel || createEmptyUploadModel();
	uploadModel.torrent = uploadModel.torrent || {};
	uploadModel.torrent.size = totalSize;
	uploadModel.torrent.infoHash = "";
	uploadModel.torrent.hex = "";
	uploadModel.torrent.rawBytes = null;

	var webseedVal = ($("#webseed").val() || "").trim();
	uploadModel.torrent.webseed = webseedVal;

	if (fileList.length === 1 && /\.torrent$/i.test(fileList[0].name)) {
		fileList[0].arrayBuffer().then(function (buf) {
			var bytes = new Uint8Array(buf);
			uploadModel.torrent.rawBytes = bytes;
			uploadModel.torrent.hex = hex(bytes);

			var wt = resolveWebTorrentClient();
			if (!wt) {
				renderTorrentLinks(uploadModel.torrent);
				$("#MG").append("<br>WebTorrent client missing — could not extract infoHash from .torrent");
				return;
			}

			$("#MG").text("Parsing .torrent file…");

			var parsed = false;
			var tempTorrent = null;

			function finishParse(t) {
				if (parsed) return;
				parsed = true;
				try {
					uploadModel.torrent.infoHash = t.infoHash || "";
					renderTorrentLinks(uploadModel.torrent);
				} finally {
					try { t.destroy({ destroyStore: true }); } catch (_) {}
				}
			}

			try {
				tempTorrent = wt.add(bytes, { destroyStoreOnDestroy: true });
				if (tempTorrent && tempTorrent.infoHash) {
					finishParse(tempTorrent);
				} else if (tempTorrent) {
					tempTorrent.once("metadata", function () {
						finishParse(tempTorrent);
					});
					tempTorrent.once("error", function (err) {
						$("#MG").text("Failed to parse .torrent: " + (err && err.message ? err.message : err));
						try { tempTorrent.destroy({ destroyStore: true }); } catch (_) {}
					});
				}
			} catch (err) {
				$("#MG").text("Error parsing .torrent: " + (err && err.message ? err.message : err));
			}
		});
		return;
	}

	var wt = resolveWebTorrentClient();
	if (!wt) {
		$("#MG").text("WebTorrent client is not initialized yet—cannot compute infoHash.");
		return;
	}

	$("#MG").text("Hashing files & generating infoHash...");

	var defaultWsTrackers = (window.WebTorrent && window.WebTorrent.WEBTORRENT_ANNOUNCE)
		? window.WebTorrent.WEBTORRENT_ANNOUNCE
		: [
			"wss://tracker.openwebtorrent.com",
			"wss://tracker.btorrent.xyz"
		];

	var udpTrackers = [
		"udp://tracker.opentrackr.org:1337/announce",
		"udp://explodie.org:6969/announce"
	];

	var seedOptions = {
		announce: defaultWsTrackers.concat(udpTrackers, ["wss://tracker.webtorrent.dev"])
	};
	if (webseedVal) {
		seedOptions.urlList = [webseedVal];
	}

	try {
		wt.seed(fileList, seedOptions, function (torrent) {
			if (!torrent || !torrent.infoHash) {
				$("#MG").text("Failed to generate infoHash.");
				return;
			}

			var rawBytes = torrent.torrentFile ? new Uint8Array(torrent.torrentFile) : null;

			uploadModel.torrent.name = torrent.name;
			uploadModel.torrent.infoHash = torrent.infoHash;
			uploadModel.torrent.rawBytes = rawBytes;
			uploadModel.torrent.hex = rawBytes ? hex(rawBytes) : "";
			uploadModel.torrent.webseed = ($("#webseed").val() || "").trim() || webseedVal;

			renderTorrentLinks(uploadModel.torrent);
		});
	} catch (err) {
		$("#MG").text("Error seeding files: " + (err && err.message ? err.message : err));
	}
}

function submitUploadPost() {
	try {
		var gong = new Audio("/sound/gong.mp3");
		gong.play().catch(function () {});
	} catch (_) {}

	var targetUuid = uploadModel.uuid || "undefined";
	var webseedVal = ($("#webseed").val() || "").trim();
	var coverUrl = ($("#edition_img").val() || "").trim();

	window.uploadModel = window.uploadModel || createEmptyUploadModel();
	uploadModel.torrent = uploadModel.torrent || {};
	uploadModel.edition = uploadModel.edition || {};

	uploadModel.torrent.webseed = webseedVal;
	uploadModel.edition.edition_img = coverUrl;
	uploadModel.coverUrl = coverUrl;

	var torrentPayload = Object.assign({}, uploadModel.torrent);
	delete torrentPayload.rawBytes;

	$("#up_submit").prop("disabled", true);
	$("body").css("cursor", "progress");

	$.post("/upload/" + targetUuid, {
		size: uploadModel.torrent.size,
		webseed: webseedVal,
		coverUrl: coverUrl,
		edition_img: coverUrl,
		type: uploadModel.type,
		edition_pages: uploadModel.edition.edition_pages,
		edition_publisher: uploadModel.edition.edition_publisher,
		date: uploadModel.date,
		title: uploadModel.title,
		authors: JSON.stringify(uploadModel.authors),
		torrent: JSON.stringify(torrentPayload),
		edition_date: $("#edition_date").val(),
		edition_uuid: uploadModel.edition.edition_uuid,
		edition_title: uploadModel.edition.edition_title,
		edition_no: uploadModel.edition.edition_no,
		classes: JSON.stringify(uploadModel.classes)
	}, function (data) {
		$("body").css("cursor", "default");
		if (data && data.errors && data.errors.length > 0) {
			alert(data.errors[0].msg);
			$("#up_submit").prop("disabled", false);
			return;
		}
		resetUpload();
		closeUploadModal();
		if (data && data.uuid) {
			TEMPEST.route("#node?label=source&uuid=" + data.uuid);
		}
	}).fail(function () {
		$("body").css("cursor", "default");
		$("#up_submit").prop("disabled", false);
	});
}

function bindUploadModalController() {
	if (uploadModalControllerBound) return;
	uploadModalControllerBound = true;

	ensureUploadModal();

	document.body.addEventListener("dragenter", function (e) {
		if (!hasDraggedFiles(e)) return;
		e.preventDefault();
		uploadBodyDragDepth++;
		openUploadModal();
	});

	document.body.addEventListener("dragover", function (e) {
		if (!hasDraggedFiles(e)) return;
		e.preventDefault();
		if (e.dataTransfer) {
			e.dataTransfer.dropEffect = "copy";
		}
	});

	document.body.addEventListener("dragleave", function (e) {
		if (!hasDraggedFiles(e)) return;
		if (e.relatedTarget === null || !document.body.contains(e.relatedTarget)) {
			uploadBodyDragDepth = 0;
			return;
		}
		uploadBodyDragDepth = Math.max(0, uploadBodyDragDepth - 1);
	});

	document.body.addEventListener("drop", function (e) {
		if (!hasDraggedFiles(e)) return;
		e.preventDefault();
		uploadBodyDragDepth = 0;

		var files = e.dataTransfer && e.dataTransfer.files;
		if (!files || !files.length) return;

		openUploadModal();
		syncUploadFileInput(files);
		seedUploadFiles(files);
	});

	$(document).on("click", "#closeUploadModalBtn", function () {
		closeUploadModal();
	});

	$(document).on("keydown", function (e) {
		if (e.key === "Escape" && $("#uploadModal").hasClass("is-open")) {
			closeUploadModal();
		}
	});
}

function decodeField(val) {
	if (val === undefined || val === null) return "";
	var str = String(val);
	if (typeof decodeEntities === "function") {
		try { str = decodeEntities(decodeEntities(str)); } catch (_) {}
	}
	return str.trim();
}

function normalizeClassesList(rawClasses) {
	if (!rawClasses) return [];
	var items = Array.isArray(rawClasses) ? rawClasses : [rawClasses];
	var out = [];

	items.forEach(function (entry) {
		if (entry === undefined || entry === null) return;
		if (Array.isArray(entry)) {
			out = out.concat(normalizeClassesList(entry));
			return;
		}
		var label = "";
		if (typeof entry === "object") {
			var props = (entry.properties && typeof entry.properties === "object") ? entry.properties : entry;
			label = props.name || props.label || props.title || props.value || "";
		} else {
			label = entry;
		}
		var decoded = decodeField(label);
		if (!decoded) return;
		decoded.split(",").forEach(function (part) {
			var trimmed = part.trim();
			if (trimmed && out.indexOf(trimmed) === -1) {
				out.push(trimmed);
			}
		});
	});

	return out;
}

function showResolutionInputForFormat(selectedFormat, targetRes) {
	$(".resolutions").hide();
	var $active = null;

	switch (selectedFormat) {
		case "mp3":
		case "FLAC":
			$active = $("#music_resolutions");
			break;
		case "mp4":
		case "mkv (x264)":
		case "mkv":
			$active = $("#video_resolutions");
			break;
		case "png":
		case "JPEG":
			$active = $("#image_resolutions");
			break;
		case "PDF":
			$active = $("#pdf_resolutions");
			break;
		default:
			$active = $("#pdf_resolutions");
			break;
	}

	if ($active && $active.length) {
		$active.show();
		if (targetRes) {
			if ($active.is("select")) {
				if (!$active.find("option").filter(function () { return $(this).val() === targetRes; }).length) {
					$active.append(new Option(targetRes, targetRes));
				}
				$active.val(targetRes);
			} else {
				$active.val(targetRes);
			}
		}
		return $active.val() || "";
	}
	return "";
}

function extractSourceTorrentMeta(record, editionsList) {
	var fields = (record && Array.isArray(record._fields)) ? record._fields : [];
	var meta = { type: "", media: "", format: "", res: "" };

	if (fields[6]) meta.type = decodeField(fields[6]);

	var candidates = [];
	if (Array.isArray(fields[5])) candidates = candidates.concat(fields[5]);
	if (fields[5] && typeof fields[5] === "object") candidates.push(fields[5]);
	if (Array.isArray(fields[7])) candidates = candidates.concat(fields[7]);
	if (fields[7] && typeof fields[7] === "object") candidates.push(fields[7]);
	if (record && record.torrent && typeof record.torrent === "object") candidates.push(record.torrent);

	if (Array.isArray(editionsList)) {
		editionsList.forEach(function (ed) {
			if (!ed) return;
			candidates.push(ed);
			if (ed.torrent && typeof ed.torrent === "object") candidates.push(ed.torrent);
			if (Array.isArray(ed.torrents)) candidates = candidates.concat(ed.torrents);
		});
	}

	for (var i = 0; i < candidates.length; i++) {
		var c = candidates[i];
		if (!c || typeof c !== "object") continue;
		var props = (c.properties && typeof c.properties === "object") ? c.properties : c;

		if (!meta.type) meta.type = decodeField(props.type || c.type);
		if (!meta.media) meta.media = decodeField(props.media || c.media);
		if (!meta.format) meta.format = decodeField(props.format || c.format);
		if (!meta.res) meta.res = decodeField(props.res || props.resolution || c.res || c.resolution);

		if (meta.type && meta.media && meta.format && meta.res) break;
	}

	return meta;
}

function setSelectWithFallback($select, val) {
	if (!$select || !$select.length || !val) return;
	var exists = $select.find("option").filter(function () {
		return $(this).val() === val;
	}).length > 0;
	if (!exists) {
		$select.append(new Option(val, val));
	}
	$select.val(val);
}

function applySourceTorrentDefaults(record, editionsList) {
	var meta = extractSourceTorrentMeta(record, editionsList);

	window.uploadModel = window.uploadModel || createEmptyUploadModel();
	uploadModel.torrent = uploadModel.torrent || {};

	if (meta.type) {
		setSelectWithFallback($("#type"), meta.type);
		uploadModel.type = $("#type").val() || meta.type;
	}
	if (meta.media) {
		setSelectWithFallback($("#media"), meta.media);
		uploadModel.torrent.media = $("#media").val() || meta.media;
	}
	if (meta.format) {
		setSelectWithFallback($("#format"), meta.format);
		uploadModel.torrent.format = $("#format").val() || meta.format;
	}

	var activeFormat = $("#format").val() || meta.format || "PDF";
	var appliedRes = showResolutionInputForFormat(activeFormat, meta.res);
	uploadModel.torrent.res = meta.res || appliedRes || uploadModel.torrent.res || "";
}

function populateSelectOptions(record) {
	var tm = getTorrentModelArrays();
	$("#type, #media, #format, #pdf_resolutions, #music_resolutions, #video_resolutions").empty();

	tm.types.forEach(function (val) {
		var option = document.createElement("option");
		$(option).val(val);
		$(option).text(decodeEntities(decodeEntities(val)));
		$("#type").append(option);
	});
	if (record && record._fields && record._fields[6]) {
		setSelectWithFallback($("#type"), decodeField(record._fields[6]));
	}
	uploadModel.type = $("#type").val();

	tm.media.forEach(function (val) {
		var option = document.createElement("option");
		$(option).val(val);
		$(option).text(decodeEntities(decodeEntities(val)));
		$("#media").append(option);
	});
	uploadModel.torrent.media = $("#media").val();

	tm.formats.forEach(function (val) {
		var option = document.createElement("option");
		$(option).val(val);
		$(option).text(decodeEntities(decodeEntities(val)));
		$("#format").append(option);
	});
	uploadModel.torrent.format = $("#format").val();

	tm.pdf_resolutions.forEach(function (val) {
		$("#pdf_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
	});
	tm.music_resolutions.forEach(function (val) {
		$("#music_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
	});
	tm.video_resolutions.forEach(function (val) {
		$("#video_resolutions").append(new Option(decodeEntities(decodeEntities(val)), val));
	});

	uploadModel.torrent.res = $(".resolutions:visible").val() || $("#pdf_resolutions").val();
}

function loadSourceForUploadModal(sourceUuid) {
	if (!sourceUuid) return;

	uploadModel.uuid = sourceUuid;
	$("#uploadHeading a").text("Editing");
	$("#uploadHeading a").attr("href", "#upload?uuid=" + uploadModel.uuid);
	$("#uuid").val(uploadModel.uuid).prop("disabled", true).hide();

	$(".DMCA, .merge_source").show();
	$(".newUpload").hide();

	if (caller) clearTimeout(caller);
	caller = setTimeout(function () {
		$.get("/upload/" + uploadModel.uuid, function (data) {
			$("#up_submit").prop("disabled", false);
			if (!data || !data.record || !Array.isArray(data.record._fields)) {
				resetUpload();
				return;
			}

			window._lastUploadRecord = data.record;
			var fields = data.record._fields;

			var titleVal = fields[0] ? decodeEntities(decodeEntities(String(fields[0]))) : "";
			var dateVal = fields[3] ? decodeEntities(decodeEntities(String(fields[3]))) : "";
			var authorsList = Array.isArray(fields[1]) ? fields[1] : [];
			var classesList = normalizeClassesList(
				(Array.isArray(fields[2]) && fields[2].length) ? fields[2] : (data.classes || data.record.classes)
			);
			var editionsList = Array.isArray(fields[4]) ? fields[4] : [];

			$("#newUploadHeader a")
				.text(" " + toTitleCase(titleVal))
				.attr("href", "#node?label=source&uuid=" + uploadModel.uuid)
				.addClass("TEMPEST source")
				.off("click")
				.on("click", function (e) {
					e.preventDefault();
					TEMPEST.route("#source?uuid=" + uploadModel.uuid);
				});

			uploadModel.title = titleVal;
			uploadModel.date = dateVal;
			$("#title").val(titleVal).trigger("change");
			$("#date").val(dateVal).trigger("change");

			$("#authors_area").empty();
			uploadModel.authors = [];
			authorCount = 0;
			authorsList.forEach(function (author) {
				addAuthor(author);
			});

			uploadModel.classes = classesList;
			$("#classes_input").val(classesList.join(", "));

			$("#edition_check").prop("checked", true);
			$("#edition_select").empty().off("change");
			uploadModel.editions = [];
			$("#edition_select").append($("<option></option>").attr("value", "new").text("New Edition"));

			editionsList.forEach(function (edition) {
				var publisherHtml = edition.publisher ? decodeEntities(decodeEntities(String(edition.publisher))) : "";
				var editionField = "";

				authorsList.forEach(function (field, i) {
					editionField += field && field.name ? decodeEntities(decodeEntities(String(field.name))) : "";
					if (authorsList[i + 1]) {
						editionField += ", ";
					} else if (field && field.name && !String(field.name).endsWith(".")) {
						editionField += ". ";
					} else {
						editionField += " ";
					}
				});

				editionField += dateVal
					? "(" + dateVal + (edition.date ? "-" + decodeEntities(decodeEntities(String(edition.date))) + "). " : "). ")
					: "";
				editionField += titleVal + ". ";

				if (edition.title) {
					var edTitle = decodeEntities(decodeEntities(String(edition.title)));
					editionField += edTitle + (!edTitle.endsWith(".") ? ". " : " ");
				}
				editionField += publisherHtml;
				if (edition.no) {
					editionField += "(" + decodeEntities(decodeEntities(String(edition.no))) + ")";
					if (edition.pages) editionField += ", ";
				}
				if (edition.pages) {
					editionField += decodeEntities(decodeEntities(String(edition.pages))) + ".";
				}

				var option = document.createElement("option");
				$(option).val(edition.uuid || editionField).text(editionField);
				$("#edition_select").append(option);
				uploadModel.editions.push(edition);
			});

			$("#edition_select").on("change", function () {
				var selectedVal = $(this).val();
				var selectedIndex = $(this).prop("selectedIndex");
				if (selectedVal !== "new" && selectedIndex > 0) {
					var targetEdition = editionsList[selectedIndex - 1] || {};
					var targetImg = targetEdition.img || targetEdition.edition_img || "";
					uploadModel.edition.edition_uuid = targetEdition.uuid || null;
					uploadModel.edition.edition_title = targetEdition.title || "";
					uploadModel.edition.edition_no = targetEdition.no || "";
					uploadModel.edition.edition_date = targetEdition.date || "";
					uploadModel.edition.edition_publisher = targetEdition.publisher || "";
					uploadModel.edition.edition_pages = targetEdition.pages || "";
					uploadModel.edition.edition_img = targetImg;
					uploadModel.coverUrl = targetImg;
					$("#edition_title").val(decodeEntities(String(targetEdition.title || ""))).trigger("change");
					$("#edition_no").val(decodeEntities(String(targetEdition.no || ""))).trigger("change");
					$("#edition_date").val(decodeEntities(String(targetEdition.date || ""))).trigger("change");
					$("#edition_publisher").val(decodeEntities(String(targetEdition.publisher || ""))).trigger("change");
					$("#edition_pages").val(decodeEntities(String(targetEdition.pages || ""))).trigger("change");
					$("#edition_img").val(decodeEntities(String(targetImg))).trigger("change");

					var edTorrent = targetEdition.torrent || (Array.isArray(targetEdition.torrents) && targetEdition.torrents[0]) || null;
					if (edTorrent) {
						if (edTorrent.media) {
							setSelectWithFallback($("#media"), decodeField(edTorrent.media));
							uploadModel.torrent.media = $("#media").val() || decodeField(edTorrent.media);
						}
						if (edTorrent.format) {
							setSelectWithFallback($("#format"), decodeField(edTorrent.format));
							uploadModel.torrent.format = $("#format").val() || decodeField(edTorrent.format);
						}
						var edRes = decodeField(edTorrent.res || edTorrent.resolution);
						var activeFmt = $("#format").val() || uploadModel.torrent.format || "PDF";
						uploadModel.torrent.res = showResolutionInputForFormat(activeFmt, edRes);
					}

					setEditionSectionVisible(true, false);
				} else {
					uploadModel.edition = {
						edition_uuid: null,
						edition_title: "",
						edition_no: "",
						edition_date: "",
						edition_publisher: "",
						edition_pages: "",
						edition_img: ""
					};
					uploadModel.coverUrl = "";
					$("#edition_title, #edition_no, #edition_date, #edition_publisher, #edition_pages, #edition_img").val("").trigger("change");
					setEditionSectionVisible(true, true);
				}
			});

			$("#edition_select").val("new");
			setEditionSectionVisible(true, true);

			populateSelectOptions(data.record);
			applySourceTorrentDefaults(data.record, editionsList);
		});
	}, 100);
}

function initializeUpload(overrideUuid) {
	bindUploadModalController();
	htmlUpload();
	$("#errorsDiv").empty();

	var targetUuid = overrideUuid || undefined;
	$("#uuid").val("").hide();

	if (targetUuid) {
		loadSourceForUploadModal(targetUuid);
	} else {
		uploadModel.uuid = undefined;
		populateSelectOptions(null);
	}
}

function addAuthorArea(id, author, cb) {
	var a = document.createElement("a");
	$(a).text(decodeEntities(decodeEntities(String(author))) + " ");
	$(a).attr("href", "#node?label=author&uuid=" + encodeURIComponent(id));
	$(a).on("click", function (e) {
		e.preventDefault();
		if (window.TEMPEST && TEMPEST.route) {
			TEMPEST.route("#node?label=author&uuid=" + encodeURIComponent(id));
		}
	});

	var div = document.createElement("div");
	div.className = "author_entry";
	div.setAttribute("data-id", id);

	if (authorCount === 0) {
		$(div).append("<label class='authors_grid grid_0'>Authors: </label>");
	}
	$("#authors_area").append(div);
	authorCount++;

	$(div).append(a);

	$("#author_input").val("");

	var remove = document.createElement("a");
	$(remove).addClass("removeAuthor");
	$(remove).text("[RM]");
	$(remove).attr("href", "javascript:;");
	$(div).append(remove);

	if (typeof cb === "function") {
		cb(null, div, remove, id);
	}
}

function removeAuthorArea(div, _id) {
	$(div).remove();
	if ($("#authors_area .author_entry").length === 0) {
		authorCount = 0;
	}
}

function addAuthor(data) {
	if (!data || !data.name) return false;
	var exists = uploadModel.authors.some(function (obj) {
		return obj.uuid && data.uuid && obj.uuid === data.uuid;
	});
	if (exists) return false;

	uploadModel.authors.push({ uuid: data.uuid, name: data.name });

	addAuthorArea(data.uuid, data.name, function (_err, div, remove, id) {
		$(remove).on("click", function () {
			removeAuthorArea(div, id);
			uploadModel.authors = uploadModel.authors.filter(function (obj) {
				return obj.uuid !== data.uuid;
			});
		});
	});
	return false;
}

function htmlUpload() {
	ensureUploadModal();
	resetUpload();
	if (window.TEMPEST && typeof TEMPEST.DOM === "function") {
		TEMPEST.DOM();
	}
	uploadAutocomplete();

	setEditionSectionVisible(false, false);
	$("#edition_select, #author_importance").hide();

	$("#publisher").off("change input").on("change input", function () {
		var val = $(this).val().trim();
		uploadModel.publisher = val;
		uploadModel.edition.edition_publisher = val;
	});

	$("#edition_check").off("change").on("change", function () {
		var isChecked = $(this).is(":checked");
		var isNewEdition = !$("#edition_select").length || ($("#edition_select").val() || "new") === "new";
		setEditionSectionVisible(isChecked, isNewEdition);
	});

	$("input:file").off("change").on("change", function () {
		seedUploadFiles(this.files);
	});

	$("#webseed").off("change input").on("change input", function () {
		var val = $(this).val().trim();
		uploadModel.torrent = uploadModel.torrent || {};
		uploadModel.torrent.webseed = val;
	});

	$("#edition_img").off("change input").on("change input", function () {
		var val = $(this).val().trim();
		uploadModel.edition = uploadModel.edition || {};
		uploadModel.edition.edition_img = val;
		uploadModel.coverUrl = val;
	});

	$("#title").off("change").on("change", function () { uploadModel.title = $("#title").val(); });
	$("#date").off("change").on("change", function () { uploadModel.date = $("#date").val(); });
	$("#type").off("change").on("change", function () { uploadModel.type = $("#type").val(); });
	$("#media").off("change").on("change", function () { uploadModel.torrent.media = $("#media").val(); });

	$("#format").off("change").on("change", function () {
		var selectedFormat = $(this).val();
		uploadModel.torrent.format = selectedFormat;
		uploadModel.torrent.res = showResolutionInputForFormat(selectedFormat, "");
	});

	$(".resolutions").off("change").on("change", function () {
		uploadModel.torrent.res = $(this).val();
	});

	$("#edition_publisher").off("change").on("change", function () { uploadModel.edition.edition_publisher = $("#edition_publisher").val(); });
	$("#edition_title").off("change").on("change", function () { uploadModel.edition.edition_title = $("#edition_title").val(); });
	$("#edition_date").off("change").on("change", function () { uploadModel.edition.edition_date = $("#edition_date").val(); });
	$("#edition_pages").off("change").on("change", function () { uploadModel.edition.edition_pages = $("#edition_pages").val(); });
	$("#edition_no").off("change").on("change", function () { uploadModel.edition.edition_no = $("#edition_no").val(); });

	$("#create_author").off("click").on("click", function (e) {
		e.preventDefault();
		var nameVal = ($("#author_input").val() || "").trim();
		if (!nameVal) return false;
		$("body").css("cursor", "progress");
		var retVal = confirm("Are you sure this author does not exist? Please create Author using APA format: Last name, Initials");
		if (retVal === false) {
			$("body").css("cursor", "default");
			return false;
		}
		$.post("/create_author", { name: nameVal }, function (data) {
			$("body").css("cursor", "default");
			addAuthor(data);
		});
	});

	$("#classes_input").off("change input").on("change input", function () {
		uploadModel.classes = normalizeClassesList($("#classes_input").val());
	});

	$("#up_submit").off("click").on("click", function (e) {
		e.preventDefault();
		submitUploadPost();
	});

	initialized = true;
}

function resetUpload() {
	$(".resolutions").hide();
	$("#pdf_resolutions").show();
	$(".newUpload").show();
	$("#newUploadHeader a").text("").removeAttr("href");
	authorCount = 0;

	$("#errorsDiv").empty();
	$("#authors_area").empty();
	$("#edition_select").empty().off("change").hide();
	$(".torrentArea").empty();

	window.uploadModel = createEmptyUploadModel();

	$(".merge_source, .existing_edition").hide();
	setEditionSectionVisible(false, false);
	$("#merge_source_input, #MG").removeData("torrentBlobUrl").empty();
	$("#uploadHeading a").text("Upload").attr("href", "#upload");
	$(".torrent_a, .author_break, .break").remove();

	$("#uuid, #title, #date, #author_input, #classes_input, #publisher, #edition_publisher, #edition_pages, #edition_title, #edition_date, #edition_no, #edition_img, #webseed, #image_resolutions")
		.val("")
		.removeAttr("data-uuid")
		.css("color", "");
	$("#uuid").hide();

	var fileInput = document.getElementById("upload_files");
	if (fileInput) {
		try {
			fileInput.value = "";
			if (typeof DataTransfer !== "undefined") {
				fileInput.files = new DataTransfer().files;
			}
		} catch (_) {}
	}

	$("#edition_title, #edition_date, #edition_no, #edition_publisher, #edition_pages, #edition_img").prop("disabled", false);
	$("#edition_check").prop("checked", false);
	$("#up_submit").prop("disabled", false);

	populateSelectOptions(null);
}

function attachStyledAutocomplete($selector, appendTarget, ajaxConfig, colorCss, fontWeight, onSelect) {
	var $targets = $($selector).filter(function () {
		return !isHeaderAutocompleteInput($(this));
	});
	if (!$targets.length || !$.fn.autocomplete) return;

	safeDestroyAutocomplete($targets);
	$targets.css("color", colorCss);

	$targets.each(function () {
		var $input = $(this);
		var instance = $input.autocomplete({
			scroll: true,
			appendTo: appendTarget,
			minLength: 1,
			source: function (request, response) {
				$.ajax({
					data: ajaxConfig.getParams(request, $input),
					url: ajaxConfig.url,
					type: "get",
					success: function (data) {
						response($.map(data || [], function (item) {
							return {
								label: ajaxConfig.formatLabel(item),
								value: item.value,
								uuid: item.uuid,
								id: item.id
							};
						}));
					}
				});
			},
			focus: function (_event, ui) {
				var uuid = extractAutocompleteUuid(ui && ui.item, $input);
				if (uuid) {
					$input.attr("data-uuid", uuid);
				}
				return false;
			},
			select: function (event, ui) {
				$(".mobile_menu").hide();
				var uuid = extractAutocompleteUuid(ui && ui.item, $input);
				if (uuid) {
					$input.attr("data-uuid", uuid);
				}
				return onSelect(event, ui, $input, uuid);
			}
		}).autocomplete("instance");

		if (instance) {
			instance._renderItem = function (ul, item) {
				var weightStyle = fontWeight ? "font-weight: " + fontWeight + ";" : "";
				var uuid = extractAutocompleteUuid(item, $input);
				return $("<li>")
					.attr("data-uuid", uuid || "")
					.append('<div class="ui-menu-item-wrapper" style="color: ' + colorCss + " !important; " + weightStyle + '">' + item.label + "</div>")
					.appendTo(ul);
			};
		}
	});
}

function uploadAutocomplete() {
	var appendTarget = $("body");

	attachStyledAutocomplete(
		"#uploadModal #edition_publisher",
		appendTarget,
		{
			url: "/search?field=search_publishers",
			getParams: function (request) { return { term: request.term }; },
			formatLabel: function (item) { return toTitleCase(decodeEntities(decodeEntities(item.label))); }
		},
		"darkviolet",
		"bold",
		function (_event, ui, $input) {
			$input.val(ui.item.label).css("color", "darkviolet").trigger("change");
			uploadModel.edition.edition_publisher = ui.item.label;
			return false;
		}
	);

	attachStyledAutocomplete(
		"#uploadModal #publisher, #uploadModal .search_upload_publishers_input",
		appendTarget,
		{
			url: "/search?field=search_publishers",
			getParams: function (request) { return { term: request.term }; },
			formatLabel: function (item) { return toTitleCase(decodeEntities(decodeEntities(item.label))); }
		},
		"darkviolet",
		"bold",
		function (_event, ui) {
			var $pubs = $("#uploadModal #publisher, #uploadModal .search_upload_publishers_input");
			$pubs.val(ui.item.label).css("color", "darkviolet").trigger("change");
			uploadModel.edition.edition_publisher = ui.item.label;
			uploadModel.publisher = ui.item.label;
			return false;
		}
	);

	attachStyledAutocomplete(
		"#uploadModal .search_upload_sources_input",
		appendTarget,
		{
			url: "/search?field=search_sources",
			getParams: function (request) { return { term: request.term }; },
			formatLabel: function (item) { return decodeEntities(decodeEntities(item.label)); }
		},
		"#000",
		null,
		function (_event, ui, $input, uuid) {
			$input.val(ui.item.label).css("color", "#000");
			uploadModel.title = ui.item.label;
			var targetUuid = uuid || extractAutocompleteUuid(ui && ui.item, $input);
			if (targetUuid) {
				setTimeout(function () {
					openSourceUploadModal(targetUuid);
				}, 0);
			}
			return false;
		}
	);

	$("#uploadModal #title")
		.off("autocompleteselect.uploadSource")
		.on("autocompleteselect.uploadSource", function (_event, ui) {
			var $input = $(this);
			var targetUuid = extractAutocompleteUuid(ui && ui.item, $input);
			if (targetUuid) {
				setTimeout(function () {
					openSourceUploadModal(targetUuid);
				}, 0);
			}
		});

	attachStyledAutocomplete(
		"#uploadModal .search_upload_authors_input",
		appendTarget,
		{
			url: "/search?field=search_authors&upload=true",
			getParams: function (request) { return { term: (request.term || "").split(",")[0] }; },
			formatLabel: function (item) { return decodeEntities(decodeEntities(item.label)); }
		},
		"goldenrod",
		null,
		function (_event, ui, _input, uuid) {
			$("#uploadModal .search_upload_authors_input").val("").removeAttr("data-uuid").css("color", "goldenrod");
			addAuthor({ uuid: uuid || ui.item.value, name: ui.item.label });
			return false;
		}
	);

	attachStyledAutocomplete(
		"#uploadModal .search_upload_classes_input",
		appendTarget,
		{
			url: "/search?field=search_classes",
			getParams: function (request) {
				if (typeof getCommaSplice === "function") {
					return { term: getCommaSplice("#uploadModal .search_upload_classes_input", request.term) };
				}
				var parts = (request.term || "").split(",");
				return { term: parts[parts.length - 1].trim() };
			},
			formatLabel: function (item) { return decodeEntities(decodeEntities(item.label)); }
		},
		"cyan",
		null,
		function (_event, ui, $input) {
			var raw = $input.val() || "";
			var parts = raw.split(",");
			parts[parts.length - 1] = (parts.length > 1 ? " " : "") + ui.item.label;
			$input.val(parts.join(",")).css("color", "cyan").trigger("change");
			return false;
		}
	);
}

function buildUploadCleanApa() {
	if (typeof assertAPACitation === "function" && window._lastUploadRecord && window._lastUploadEditionTorrent) {
		try {
			var fromRecord = assertAPACitation(window._lastUploadRecord, window._lastUploadEditionTorrent);
			if (fromRecord && String(fromRecord).trim()) {
				return String(fromRecord).replace(/<[^>]*>?/gm, "").trim();
			}
		} catch (_) {}
	}

	var model = window.uploadModel || {};
	var edition = model.edition || {};
	var authors = Array.isArray(model.authors) ? model.authors : [];

	var authorStr = authors
		.map(function (a) { return (a && a.name ? String(a.name) : "").trim(); })
		.filter(Boolean)
		.join(", ");

	var year = (model.date || $("#date").val() || edition.edition_date || $("#edition_date").val() || "").trim();
	var title = (model.title || $("#title").val() || "").trim();
	var publisher = (edition.edition_publisher || model.publisher || $("#publisher").val() || "").trim();

	var parts = [];
	if (authorStr) parts.push(authorStr);
	if (year) parts.push("(" + year + ").");
	if (title) parts.push(title.endsWith(".") ? title : title + ".");
	if (publisher) parts.push(publisher.endsWith(".") ? publisher : publisher + ".");

	return parts.join(" ").replace(/\s+/g, " ").trim();
}

$(function () {
	bindUploadModalController();
});