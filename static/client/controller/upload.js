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
			edition_img: "",
			edition_publisher: "",
			edition_no: "",
			edition_pages: "",
			edition_uuid: null
		},
		torrent: {
			infoHash: "",
			name: "",
			media: "",
			format: "",
			res: "",
			size: 0,
			webseed: "",
			hex: "",
			rawBytes: null
		}
	};
}

function extractAutocompleteUuid(item, $input) {
	if (item) {
		if (item.value) return item.value;
		if (item.uuid) return item.uuid;
		if (item.id) return item.id;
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

function extractSourceCoverUrl(data, record) {
	var editions = (record && Array.isArray(record._fields) && Array.isArray(record._fields[4]))
		? record._fields[4]
		: [];
	var firstEdition = editions[0] || {};
	var candidate =
		(data && (data.coverUrl || data.edition_img || data.img)) ||
		(record && (record.coverUrl || record.edition_img || record.img)) ||
		(record && Array.isArray(record._fields) && (record._fields[5] || record._fields[7])) ||
		firstEdition.img ||
		firstEdition.edition_img ||
		firstEdition.coverUrl ||
		"";
	if (typeof candidate !== "string") return "";
	var trimmed = candidate.trim();
	if (!trimmed || trimmed === "null" || trimmed === "undefined") return "";
	try {
		return decodeEntities(decodeEntities(trimmed));
	} catch (_) {
		return trimmed;
	}
}

function setEditionSectionVisible(show, showNewEdition) {
	var $edition = $("#uploadModal #edition");
	var $newEdition = $("#uploadModal #newEdition");
	var $existing = $("#uploadModal .existing_edition");
	var $select = $("#uploadModal #edition_select");

	if (show) {
		$edition.css("display", "block").show();
		if ($select.children("option").length > 0) {
			$existing.show();
			$select.show();
		}
		if (showNewEdition !== false) {
			$newEdition.css("display", "block").show();
		} else {
			$newEdition.hide();
		}
	} else {
		$newEdition.hide();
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
				background: goldenrod;
				color: whitesmoke;
				font-size: 14px;
				font-weight: 600;
				cursor: pointer;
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
					<button type="button" id="create_author">Create Author</button>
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
					</div>
				</div>

				<input type="url" id="webseed" placeholder="WebSeed URL (optional, https://example.com/file.pdf)" />
				<input type="url" id="edition_img" placeholder="Cover image URL (https://...)" />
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
	var existing = document.getElementById("uploadModal");
	if (existing) {
		existing.remove();
	}
	initialized = false;
	openUploadModal(sourceUuid);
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

function hexToBytes(hexStr) {
	var clean = String(hexStr || "").trim().replace(/^0x/i, "");
	if (!clean || clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) {
		return null;
	}
	var out = new Uint8Array(clean.length / 2);
	for (var i = 0; i < out.length; i++) {
		out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
}

// Bencode helpers that preserve raw binary values (like `info` and `pieces`)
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
			while (bytes[pos] !== 101) { // 'e'
				list.push(parseValue(expectedKey));
			}
			pos++;
			return list;
		}
		if (token === 105) { // 'i'
			pos++;
			var end = bytes.indexOf(101, pos); // 'e'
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

	function readLength() {
		var colon = bytes.indexOf(58, pos); // ':'
		var len = Number(latin1.decode(bytes.subarray(pos, colon)));
		pos = colon + 1;
		return len;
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

function patchTorrentUrlListOnTheFly(torrentMeta, webseedVal, cleanApa) {
	var sourceBytes = torrentMeta.rawBytes || hexToBytes(torrentMeta.hex);
	if (!sourceBytes) return;

	var decoded = bencodeDecode(sourceBytes);
	var trimmedSeed = String(webseedVal || "").trim();
	var resolvedName = String(cleanApa || torrentMeta.name || torrentMeta.infoHash || "torrent").trim();

	if (trimmedSeed) {
		decoded["url-list"] = [trimmedSeed];
	} else {
		delete decoded["url-list"];
	}

	var patchedBytes = bencodeEncode(decoded);
	torrentMeta.name = resolvedName;
	torrentMeta.rawBytes = patchedBytes;
	torrentMeta.hex = hex(patchedBytes);

	var prevUrl = $("#MG").data("torrentBlobUrl");
	if (prevUrl) {
		URL.revokeObjectURL(prevUrl);
	}
	var torrentBlob = new Blob([patchedBytes], { type: "application/x-bittorrent" });
	var torrentBlobURL = URL.createObjectURL(torrentBlob);
	var safeFileName = resolvedName.replace(/[<>:"/\\|?*]+/g, "_") + ".torrent";

	var magnetHref = (typeof getMagnetURI === "function" && getMagnetURI.length >= 3)
		? getMagnetURI(torrentMeta.infoHash, trimmedSeed, resolvedName)
		: (typeof getMagnetURI === "function" ? getMagnetURI(torrentMeta.infoHash, trimmedSeed) : "#");

	$("#MG")
		.data("torrentBlobUrl", torrentBlobURL)
		.empty()
		.append('<br><a href="' + torrentBlobURL + '" download="' + safeFileName + '">[Torrent]</a>')
		.append("&nbsp;<a href='" + magnetHref + "'>[magnetURI]</a>")
		.append("<br>Please download and seed the MagnetURI or .Torrent on the subsequent page, using a WebTorrent-enabled Desktop client.");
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

	var webseedVal = ($("#webseed").val() || "").trim();
	uploadModel.torrent.webseed = webseedVal;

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

	var allTrackers = defaultWsTrackers.concat(udpTrackers, [
		"wss://tracker.webtorrent.dev"
	]);

	var seedOptions = { announce: allTrackers };
	if (webseedVal) {
		seedOptions.urlList = [webseedVal];
	}

	client.seed(fileList, seedOptions, function (torrent) {
		var currentWebseed = ($("#webseed").val() || "").trim() || webseedVal;
		var rawBytes = torrent.torrentFile ? new Uint8Array(torrent.torrentFile) : null;
		var cleanApa = buildUploadCleanApa() || torrent.name || torrent.infoHash;

		uploadModel.torrent.infoHash = torrent.infoHash;
		uploadModel.torrent.name = cleanApa;
		uploadModel.torrent.webseed = currentWebseed;
		uploadModel.torrent.rawBytes = rawBytes;
		uploadModel.torrent.hex = hex(rawBytes);

		patchTorrentUrlListOnTheFly(uploadModel.torrent, currentWebseed, cleanApa);
	});
}

function submitUploadPost() {
	var targetUuid = uploadModel.uuid || "undefined";
	var webseedVal = ($("#webseed").val() || "").trim();
	var coverUrl = ($("#edition_img").val() || "").trim();

	window.uploadModel = window.uploadModel || createEmptyUploadModel();
	uploadModel.torrent = uploadModel.torrent || {};
	uploadModel.edition = uploadModel.edition || {};

	uploadModel.torrent.webseed = webseedVal;
	uploadModel.edition.edition_img = coverUrl;
	uploadModel.coverUrl = coverUrl;

	var cleanApa = buildUploadCleanApa() || uploadModel.torrent.name || uploadModel.torrent.infoHash;
	uploadModel.torrent.name = cleanApa;
	uploadModel.torrent.webseed = webseedVal;

	patchTorrentUrlListOnTheFly(uploadModel.torrent, webseedVal, cleanApa);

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
		$("#type").val(record._fields[6]);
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
			if (!data || !data.record) {
				resetUpload();
				return;
			}

			window._lastUploadRecord = data.record;

			$("#newUploadHeader a")
				.text(" " + toTitleCase(decodeEntities(decodeEntities(data.record._fields[0]))))
				.attr("href", "#node?label=source&uuid=" + uploadModel.uuid)
				.addClass("TEMPEST source")
				.off("click")
				.on("click", function (e) {
					e.preventDefault();
					TEMPEST.route("#source?uuid=" + uploadModel.uuid);
				});

			$("#title").val(decodeEntities(decodeEntities(data.record._fields[0]))).trigger("change");
			$("#date").val(decodeEntities(decodeEntities(data.record._fields[3]))).trigger("change");

			var matchedCoverUrl = extractSourceCoverUrl(data, data.record);
			uploadModel.coverUrl = matchedCoverUrl;
			uploadModel.edition.edition_img = matchedCoverUrl;
			$("#edition_img").val(matchedCoverUrl).trigger("change");

			$("#authors_area").empty();
			uploadModel.authors = [];
			authorCount = 0;
			(data.record._fields[1] || []).forEach(function (author) {
				addAuthor(author);
			});

			if (data.record._fields[2] && data.record._fields[2].length > 0) {
				$("#classes_input").val(data.record._fields[2].join(", ")).trigger("change");
			}

			$("#edition_check").prop("checked", true);
			$("#edition_select").empty();
			uploadModel.editions = [];
			$("#edition_select").append("<option value='new'>New Edition</option>").val("new").trigger("change");
			setEditionSectionVisible(true, true);

			(data.record._fields[4] || []).forEach(function (edition) {
				var option = document.createElement("option");
				var publisherHtml = edition.publisher ? decodeEntities(decodeEntities(edition.publisher)) : "";
				var editionField = "";

				(data.record._fields[1] || []).forEach(function (field, i) {
					editionField += field.name ? decodeEntities(decodeEntities(field.name)) : "";
					if (data.record._fields[1][i + 1]) {
						editionField += ", ";
					} else if (field.name && !field.name.endsWith(".")) {
						editionField += ". ";
					} else {
						editionField += " ";
					}
				});

				editionField += data.record._fields[3]
					? "(" + decodeEntities(decodeEntities(data.record._fields[3])) + (edition.date ? "-" + decodeEntities(decodeEntities(edition.date)) + "). " : "). ")
					: "";
				editionField += decodeEntities(decodeEntities(data.record._fields[0])) + ". ";

				if (edition.title) {
					editionField += decodeEntities(decodeEntities(edition.title)) + (!edition.title.endsWith(".") ? ". " : " ");
				}
				editionField += publisherHtml;
				if (edition.no) {
					editionField += "(" + decodeEntities(decodeEntities(edition.no)) + ")";
					if (edition.pages) editionField += ", ";
				}
				if (edition.pages) {
					editionField += decodeEntities(decodeEntities(edition.pages)) + ".";
				}

				$(option).val(editionField).text(editionField);
				$("#edition_select").append(option);
				uploadModel.editions.push(edition);
			});

			$("#edition_select").off("change").on("change", function () {
				var selectedVal = $(this).val();
				if (selectedVal !== "new") {
					var pos = $("#edition_select").prop("selectedIndex") - 1;
					var targetEdition = data.record._fields[4][pos];
					uploadModel.edition.edition_uuid = targetEdition.uuid;
					uploadModel.edition.edition_img = targetEdition.img || targetEdition.edition_img || matchedCoverUrl || "";
					uploadModel.coverUrl = uploadModel.edition.edition_img;
					$("#edition_title").val(decodeEntities(targetEdition.title || "")).trigger("change");
					$("#edition_no").val(decodeEntities(targetEdition.no || "")).trigger("change");
					$("#edition_date").val(decodeEntities(targetEdition.date || "")).trigger("change");
					$("#edition_publisher").val(decodeEntities(targetEdition.publisher || "")).trigger("change");
					$("#edition_pages").val(decodeEntities(targetEdition.pages || "")).trigger("change");
					$("#edition_img").val(decodeEntities(uploadModel.edition.edition_img)).trigger("change");
					setEditionSectionVisible(true, false);
				} else {
					uploadModel.edition = {
						edition_uuid: null,
						edition_title: "",
						edition_no: "",
						edition_date: "",
						edition_publisher: "",
						edition_pages: "",
						edition_img: matchedCoverUrl || ""
					};
					uploadModel.coverUrl = matchedCoverUrl || "";
					$("#edition_title, #edition_no, #edition_date, #edition_publisher, #edition_pages").val("").trigger("change");
					$("#edition_img").val(matchedCoverUrl || "").trigger("change");
					setEditionSectionVisible(true, true);
				}
			});

			populateSelectOptions(data.record);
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
	$(a).text(decodeEntities(decodeEntities(author)) + " ");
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
		uploadModel.torrent.webseed = $(this).val().trim();
	});

	$("#edition_img").off("change input").on("change input", function () {
		var val = $(this).val().trim();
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
		$(".resolutions").hide();

		switch (selectedFormat) {
			case "mp3":
			case "FLAC":
				$("#music_resolutions").show();
				break;
			case "mp4":
			case "mkv (x264)":
			case "mkv":
				$("#video_resolutions").show();
				break;
			case "png":
			case "JPEG":
				$("#image_resolutions").show();
				break;
			case "PDF":
				$("#pdf_resolutions").show();
				break;
		}
		uploadModel.torrent.res = $(".resolutions:visible").val();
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

	$("#classes_input").off("change").on("change", function () {
		uploadModel.classes = $("#classes_input").val().split(",").map(function (s) { return s.trim(); }).filter(Boolean);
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

	$("#uuid, #title, #date, #author_input, #classes_input, #publisher, #webseed, #edition_publisher, #edition_pages, #edition_title, #edition_date, #edition_img, #edition_no, #image_resolutions")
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

	$("#edition_title, #edition_date, #edition_no, #edition_publisher, #edition_pages").prop("disabled", false);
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