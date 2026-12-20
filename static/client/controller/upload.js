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

function safeDestroyAutocomplete($el) {
	$el.each(function () {
		var $input = $(this);
		if ($input.data("ui-autocomplete")) {
			try {
				$input.autocomplete("destroy");
			} catch (_) {}
		}
	});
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
			padding: 24px;
			position: relative;
			transform: translateZ(0);
		}
		.ui-autocomplete,
		.ui-autocomplete.ui-front {
			position: fixed !important;
			z-index: 10050 !important;
			max-height: 260px;
			overflow-y: auto;
		}
			#uploadModal .upload-modal-header {
				display: flex;
				align-items: center;
				justify-content: space-between;
				gap: 12px;
				margin-bottom: 16px;
			}
			#uploadModal .upload-modal-close {
				border: 0;
				background: #f3f4f6;
				color: #111827;
				width: 36px;
				height: 36px;
				border-radius: 8px;
				font-size: 20px;
				cursor: pointer;
			}
			#uploadModal #uploadForm {
				display: flex;
				flex-direction: column;
				gap: 10px;
			}
			#uploadModal #uploadForm input[type="text"],
			#uploadModal #uploadForm input[type="url"],
			#uploadModal #uploadForm select {
				padding: 8px 10px;
				border: 1px solid #d1d5db;
				border-radius: 6px;
				font-size: 14px;
			}
			#uploadModal .author-row {
				display: flex;
				gap: 8px;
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
			#uploadModal .ui-autocomplete,
			.ui-autocomplete.ui-front {
				z-index: 10050 !important;
				max-height: 260px;
				overflow-y: auto;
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
				<input type="text" id="uuid" placeholder="Source UUID (auto-filled when editing)" />
				<input type="text" id="title" class="search_upload_sources_input" placeholder="Title (e.g., The Republic)" />
				<input type="text" id="date" placeholder="Original publication year (e.g., 1968)" />

				<div class="author-row">
					<input type="text" id="author_input" class="search_upload_authors_input" placeholder="Author (Last name, Initials)" />
					<button type="button" id="create_author">Create Author</button>
				</div>
				<div id="authors_area"></div>
				<div id="author_importance"></div>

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
						<input type="text" id="edition_title" placeholder="Edition / volume title (e.g., 2nd Revised Edition)" />
						<input type="text" id="edition_no" placeholder="Issue / volume number (e.g., Vol. 1, No. 3)" />
						<input type="text" id="edition_date" placeholder="Edition year (e.g., 2021)" />
						<input type="text" id="edition_pages" placeholder="Page count or range (e.g., 416 pp. or 12–45)" />
					</div>
				</div>

				<input type="url" id="webseed" placeholder="WebSeed URL (optional, https://example.com/file.pdf)" />
				<input type="url" id="edition_img" placeholder="Cover image URL (https://...)" />
				<input type="file" id="upload_files" multiple />
				<div class="torrentArea"></div>
				<div id="MG"></div>

				<div class="DMCA">DMCA: Only public domain ebooks, anything on Internet Archive OR Project Gutenberg, and any US-based .edu files are allowed.</div>
				<div class="newUpload"></div>
				<button type="submit" id="up_submit">Contribute</button>
			</form>
		</div>
	`;

	document.body.appendChild(modal);
	return modal;
}

function openUploadModal(overrideUuid) {
	var modal = ensureUploadModal();
	window.uploadModel = window.uploadModel || {};
	if (overrideUuid) {
		uploadModel.uuid = overrideUuid;
	}
	if (!initialized) {
		initializeUpload(overrideUuid);
	} else if (overrideUuid) {
		loadSourceForUploadModal(overrideUuid);
	}
	modal.classList.add("is-open");
	modal.setAttribute("aria-hidden", "false");
	document.body.style.overflow = "hidden";
}

function openSourceUploadModal(sourceUuid) {
	if (!sourceUuid) return;
	safeDestroyAutocomplete($("#uploadModal .ui-autocomplete-input, #title, #author_input, #classes_input, #publisher, #edition_publisher"));
	$(".ui-autocomplete").remove();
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

function seedUploadFiles(fileList) {
	if (!fileList || !fileList.length) return;

	var totalSize = 0;
	for (var i = 0; i < fileList.length; i++) {
		totalSize += fileList[i].size;
	}

	window.uploadModel = window.uploadModel || {};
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
		uploadModel.torrent.infoHash = torrent.infoHash;
		uploadModel.torrent.webseed = webseedVal;

		var torrentBlob = new Blob([torrent.torrentFile], { type: "application/x-bittorrent" });
		var torrentBlobURL = URL.createObjectURL(torrentBlob);
		var fileName = (torrent.name || torrent.infoHash) + ".torrent";

		$("#MG").empty();
		$("#MG").append('<br><a href="' + torrentBlobURL + '" download="' + fileName + '">[Torrent]</a>');
		$("#MG").append("&nbsp;<a href='" + getMagnetURI(torrent.infoHash) + "'>[magnetURI]</a>");
	});
}

function submitUploadPost() {
	var targetUuid = uploadModel.uuid || "undefined";
	var webseedVal = ($("#webseed").val() || "").trim();
	var coverUrl = ($("#edition_img").val() || "").trim();

	window.uploadModel = window.uploadModel || {};
	uploadModel.torrent = uploadModel.torrent || {};
	uploadModel.edition = uploadModel.edition || {};

	uploadModel.torrent.webseed = webseedVal;
	uploadModel.edition.edition_img = coverUrl;
	uploadModel.coverUrl = coverUrl;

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
		torrent: JSON.stringify(uploadModel.torrent),
		edition_date: $("#edition_date").val(),
		edition_uuid: uploadModel.edition.edition_uuid,
		edition_title: uploadModel.edition.edition_title,
		edition_no: uploadModel.edition.edition_no,
		classes: JSON.stringify(uploadModel.classes)
	}, function (data) {
		$("body").css("cursor", "default");
		if (data && data.errors && data.errors.length > 0) {
			addError(data.errors[0].msg);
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
	$("#uuid").show().val(uploadModel.uuid).prop("disabled", true);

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
			$("#edition").show();
			$("#edition_select").empty();
			uploadModel.editions = [];
			$("#edition_select").append("<option value='new'>New Edition</option>").val("new").trigger("change");
			$(".existing_edition").show();
			$("#edition_select").show();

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
					uploadModel.edition.edition_img = targetEdition.img || targetEdition.edition_img || "";
					$("#edition_title").val(decodeEntities(targetEdition.title || "")).trigger("change");
					$("#edition_no").val(decodeEntities(targetEdition.no || "")).trigger("change");
					$("#edition_date").val(decodeEntities(targetEdition.date || "")).trigger("change");
					$("#edition_publisher").val(decodeEntities(targetEdition.publisher || "")).trigger("change");
					$("#edition_pages").val(decodeEntities(targetEdition.pages || "")).trigger("change");
					$("#edition_img").val(decodeEntities(uploadModel.edition.edition_img)).trigger("change");
					$("#newEdition").hide();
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
					$("#edition_title, #edition_no, #edition_date, #edition_publisher, #edition_pages, #edition_img").val("").trigger("change");
					$("#newEdition").show();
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

	var params = TEMPEST.paramREC();
	var targetUuid = overrideUuid || (!$.isEmptyObject(params) && params.uuid);
	$("#uuid").hide();

	if (targetUuid) {
		loadSourceForUploadModal(targetUuid);
	} else {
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

	var select = document.createElement("select");
	select.className = "author_importance";
	$(div).append(select);

	$("#author_input").val("");

	var remove = document.createElement("a");
	$(remove).addClass("removeAuthor");
	$(remove).text("[RM]");
	$(remove).attr("href", "javascript:;");
	$(div).append(remove);

	if (typeof cb === "function") {
		cb(null, div, select, remove, id);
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

	addAuthorArea(data.uuid, data.name, function (_err, div, _select, remove, id) {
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

	$("#newEdition, #edition_select, #edition, #author_importance").hide();

	$("#publisher").off("change input").on("change input", function () {
		var val = $(this).val().trim();
		uploadModel.publisher = val;
		uploadModel.edition.edition_publisher = val;
	});

	$("#edition_check").off("click").on("click", function () {
		if ($(this).is(":checked")) {
			$("#edition, #newEdition").show();
		} else {
			$("#newEdition, #edition").hide();
		}
	});

	$("input:file").off("change").on("change", function () {
		seedUploadFiles(this.files);
	});

	$("#webseed").off("change input").on("change input", function () {
		uploadModel.torrent.webseed = $(this).val().trim();
	});

	$("#edition_img").off("change input").on("change input", function () {
		uploadModel.edition.edition_img = $(this).val().trim();
	});

	$("#title").off("change").on("change", function () { uploadModel.title = $("#title").val(); });
	$("#date").off("change").on("change", function () { uploadModel.date = $("#date").val(); });
	$("#type").off("change").on("change", function () { uploadModel.type = $("#type").val(); });
	$("#media").off("change").on("change", function () { uploadModel.torrent.media = $(this).val(); });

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
	$("#newUploadHeader a").text("");
	authorCount = 0;

	$("#authors_area").empty();
	$("#edition_select").empty().off("change").hide();
	$(".torrentArea").empty();

	window.uploadModel = window.uploadModel || {};
	uploadModel.torrent = { infoHash: "", media: "", format: "", size: 0, webseed: "" };
	uploadModel.uuid = undefined;
	uploadModel.edition = {
		edition_date: "",
		edition_title: "",
		edition_img: "",
		edition_publisher: "",
		edition_no: "",
		edition_pages: "",
		edition_uuid: null
	};
	uploadModel.editions = [];
	uploadModel.date = "";
	uploadModel.authors = [];
	uploadModel.classes = [];
	uploadModel.title = "";
	uploadModel.publisher = "";
	uploadModel.torrent.webseed = ""
	uploadModel.coverUrl = "";
	
	$(".merge_source, .existing_edition, #edition").hide();
	$("#merge_source_input, #MG").empty();
	$("#uploadHeading a").text("Upload");
	$(".torrent_a, .author_break, .break").remove();

	$("#title, #date, #author_input, #classes_input, #publisher, #webseed, #edition_publisher, #edition_pages, #edition_title, #edition_date, #edition_img, #edition_no, #image_resolutions").val("");
	$("#upload_files").val(null);

	$("#edition_title, #edition_date, #edition_no, #edition_publisher, #edition_pages").prop("disabled", false);
	$("#edition_check").prop("checked", false);
	$("#up_submit").prop("disabled", false);

	populateSelectOptions(null);
}

function attachStyledAutocomplete($selector, appendTarget, ajaxConfig, colorCss, fontWeight, onSelect) {
	var $targets = $($selector);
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
								value: item.value
							};
						}));
					}
				});
			},
			select: function (event, ui) {
				$(".mobile_menu").hide();
				return onSelect(event, ui, $input);
			}
		}).autocomplete("instance");

		if (instance) {
			instance._renderItem = function (ul, item) {
				var weightStyle = fontWeight ? "font-weight: " + fontWeight + ";" : "";
				return $("<li>")
					.append('<div class="ui-menu-item-wrapper" style="color: ' + colorCss + " !important; " + weightStyle + '">' + item.label + "</div>")
					.appendTo(ul);
			};
		}
	});
}

function uploadAutocomplete() {
	var appendTarget = $("body");

	attachStyledAutocomplete(
		"#edition_publisher",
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
		"#publisher, .search_upload_publishers_input",
		appendTarget,
		{
			url: "/search?field=search_publishers",
			getParams: function (request) { return { term: request.term }; },
			formatLabel: function (item) { return toTitleCase(decodeEntities(decodeEntities(item.label))); }
		},
		"darkviolet",
		"bold",
		function (_event, ui) {
			var $pubs = $("#publisher, .search_upload_publishers_input");
			$pubs.val(ui.item.label).css("color", "darkviolet").trigger("change");
			uploadModel.edition.edition_publisher = ui.item.label;
			uploadModel.publisher = ui.item.label;
			return false;
		}
	);

	attachStyledAutocomplete(
		".search_upload_sources_input",
		appendTarget,
		{
			url: "/search?field=search_sources",
			getParams: function (request) { return { term: request.term }; },
			formatLabel: function (item) { return decodeEntities(decodeEntities(item.label)); }
		},
		"#000",
		null,
		function (_event, ui, $input) {
			$input.val(ui.item.label).css("color", "#000");
			uploadModel.title = ui.item.label;
			if (ui.item && ui.item.value) {
				setTimeout(function () {
					openSourceUploadModal(ui.item.value);
				}, 0);
			}
			return false;
		}
	);

	attachStyledAutocomplete(
		".search_upload_authors_input",
		appendTarget,
		{
			url: "/search?field=search_authors&upload=true",
			getParams: function (request) { return { term: (request.term || "").split(",")[0] }; },
			formatLabel: function (item) { return decodeEntities(decodeEntities(item.label)); }
		},
		"goldenrod",
		null,
		function (_event, ui) {
			$(".search_upload_authors_input").val("").css("color", "goldenrod");
			addAuthor({ uuid: ui.item.value, name: ui.item.label });
			return false;
		}
	);

	attachStyledAutocomplete(
		".search_upload_classes_input",
		appendTarget,
		{
			url: "/search?field=search_classes",
			getParams: function (request) {
				if (typeof getCommaSplice === "function") {
					return { term: getCommaSplice(".search_upload_classes_input", request.term) };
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

$(function () {
	bindUploadModalController();
});