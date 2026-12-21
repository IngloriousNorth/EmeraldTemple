function assertGraphParamsPendingReset(){
  $("a TEMPEST.torrents").on("click", function(){
    resetGraphParams();
  })
}

function resolveCoverUrl(record, sourceUuid, defaultImg) {
    let sourceNode = record._fields[0].properties;

    // 1. Check if cover_url is already stored on the source node properties from Neo4j
    if (sourceNode.coverUrl) {
        if (sourceNode.coverUrl === "NO_COVER") {
            return defaultImg;
        }
        return decodeEntities(sourceNode.coverUrl);
    }

    // 2. Fallback to default asset if no cover exists yet
    return defaultImg;
}

function assertSourceIMG(record) {
    let sourceIMG;
    const type = record._fields[0].properties.type;

    // Direct mapping to your new minimalist assets
    const mapping = {
        "Nonfiction": "img/nonfiction.png",
        "Fiction": "img/fiction.png",
        "Short Story": "img/short_story.png",
        "Children Book": "img/children_book.png",
        "Poetry": "img/poetry.png",
        "Play": "img/play.png",
        "Journal Article": "img/journal_article.png",
        "Essay": "img/essay.png",
        "Holy Book": "img/holy_book.png",
        "Codex" : "img/tome.png",
        "Textbook": "img/textbook.png",
        "Classical Music": "img/classical_music.png",
        "Lecture" : "img/lecture.png",
        "Letter" : "img/letter.png",
        "Renaissance Art": "img/renaissance_art.png",
        "Documentary" : "img/documentary.png"
    };

    sourceIMG = mapping[type] || "img/download.png";
    return sourceIMG;
}

function assertExistingEditionRow(edition_torrent, editionsAdded, newRows) {
    var index = editionsAdded.indexOf(edition_torrent.edition.properties.uuid);
    var existingHtml = dtRecs[index][5];
    
    // Inject the new rows before the closing tbody and table tags
    dtRecs[index][5] = existingHtml.replace("</tbody></table>", newRows + "</tbody></table>");
}

function assertFirstEditionRow(record, edition_torrent, editionsAdded, citationHtml, sourceIMG, dateField, authorField, classesField, tortables) { 
  editionsAdded.push(edition_torrent.edition.properties.uuid);

  const editionUuid = edition_torrent.edition.properties.uuid;
  const sourceUuid = record._fields[0].properties.uuid;

  // Resolve cover via database property -> localStorage -> async API fallback
  const finalCoverUrl = resolveCoverUrl(record, sourceUuid, sourceIMG);

  // Clipboard SVG Icon + Copy Trigger with flex inline-block lock
  const copyBtnHtml = 
    "<button class='copy-citation-btn' data-uuid='" + editionUuid + "' title='Copy APA Citation' style='background:transparent; border:none; cursor:pointer; padding:0 0 0 6px; color:#a0a0a0; display:inline-flex; align-items:center; vertical-align:middle; line-height:1;'>" +
      "<svg width='15' height='15' viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'>" +
        "<rect x='9' y='9' width='13' height='13' rx='2' ry='2'></rect>" +
        "<path d='M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'></path>" +
      "</svg>" +
    "</button>";

  dtRecs[editionsAdded.indexOf(editionUuid)] = [
    "<img class='tableImg' id='source_" + sourceUuid + "' src='" + finalCoverUrl + "'>" +
    "<span class='sourceType'>" + decodeEntities(decodeEntities(record._fields[0].properties.type)) + "</span>" +
    "<div class='torrentSource'>" +
    "<div class='tableHeading'><a id='sourceTab' class='TEMPEST node source' href='#node?label=source&uuid=" + sourceUuid + "'>" +
    decodeEntities(decodeEntities(record._fields[0].properties.name)) +
    "</a>" + dateField + authorField + "</div><br><div class='torrentClasses'>" + classesField + "</div></div>",

    // Flex container preventing line breaks and ensuring inline layout
    "<div class='apa-container' style='display:inline-flex; align-items:baseline; max-width:100%;'>" +
      "<span class='apa-text bold' id='edition_" + editionUuid + "_field'>" +
        citationHtml +
      "</span>" +
      copyBtnHtml +
    "</div>",

    edition_torrent.edition.properties.snatches,
    "<span id='edition_date'>" +
    (edition_torrent.edition.properties.date && edition_torrent.edition.properties.date !== "undefined" && edition_torrent.edition.properties.date !== record._fields[0].properties.date ? record._fields[0].properties.date + "/" + edition_torrent.edition.properties.date : record._fields[0].properties.date) +
    "</span>",
    timeSince(edition_torrent.edition.properties.created_at) + " ago",
    tortables + "</table>"
  ];
}

function normalizeNoSpacing(text) {
  return String(text || "").replace(/\b(No\.)(?=[^\s])/gi, "$1 ");
}

function stripHtmlToPlainText(html) {
  var raw = normalizeNoSpacing(html || "");
  if (typeof document !== "undefined") {
    var temp = document.createElement("div");
    temp.innerHTML = raw;
    return normalizeNoSpacing(temp.textContent || temp.innerText || "")
      .replace(/\s+/g, " ")
      .replace(/\s+([.,:;)\]])/g, "$1")
      .replace(/([(\[])\s+/g, "$1")
      .trim();
  }
  return normalizeNoSpacing(raw.replace(/<[^>]*>/g, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function formatAPACitationHTML(record, edition_torrent) {
  var source = record._fields[0].properties || {};
  var authors = record._fields[1] || [];
  var edition = (edition_torrent && edition_torrent.edition && edition_torrent.edition.properties) || {};
  var publisher = (edition_torrent && edition_torrent.publisher) || null;

  var publisherHtml = "";
  var formerPart = ""; // Authors + Date + Title

  // 1. Build Former Part (Authors)
  authors.forEach(function (field, i) {
    var authorName = normalizeNoSpacing(decodeEntities(field.properties.name || ""));
    formerPart += authorName;
    if (authors[i + 1]) {
      formerPart += ", ";
    } else {
      formerPart += (field.properties.name && !field.properties.name.endsWith(".")) ? ". " : " ";
    }
  });

  // 2. Build Former Part (Date)
  var sourceDate = source.date ? normalizeNoSpacing(decodeEntities(source.date)) : "";
  var editionDate = edition.date ? normalizeNoSpacing(decodeEntities(edition.date)) : "";

  if (!sourceDate && editionDate) {
    formerPart += "(" + editionDate + "). ";
  } else if (sourceDate) {
    formerPart += "(" + sourceDate +
      (editionDate && editionDate !== sourceDate ? "/" + editionDate + "). " : "). ");
  }

  // 3. Build Former Part (Source Title)
  var sourceTitle = normalizeNoSpacing(decodeEntities(source.name || ""));
  formerPart += !["Journal Article", "Essay"].includes(source.type)
    ? "<span class='italics'>" + sourceTitle + "</span>. "
    : sourceTitle + ". ";

  // 4. Build Publisher HTML
  if (publisher && publisher.properties && publisher.properties.name) {
    var pubName = normalizeNoSpacing(toTitleCase(decodeEntities(decodeEntities(publisher.properties.name))));
    publisherHtml = "<a id='edition_span_publisher' class='TEMPEST node publisher' href='#node?label=publisher&uuid=" +
      publisher.properties.uuid + "'>" + toTitleCase(pubName) + "</a>" +
      (pubName.endsWith(".") ? "" : (source.type !== "Journal Article" ? ". " : ", "));
  }

  // 5. Build Remainder (Edition info)
  var remainderPart = "";
  if (edition.title && edition.title !== "") {
    var editionTitle = normalizeNoSpacing(decodeEntities(edition.title));
    remainderPart += editionTitle;
    if (!edition.title.endsWith(".")) {
      remainderPart += (source.type !== "Journal Article" ? ". " : "");
    } else {
      remainderPart += " ";
    }
  }

  var editionNo = edition.no ? normalizeNoSpacing(decodeEntities(edition.no)) : "";
  var editionPages = edition.pages ? normalizeNoSpacing(decodeEntities(edition.pages)) : "";

  if (editionNo) {
    remainderPart += "(" + editionNo + ") ";
    if (editionPages) remainderPart += ": ";
  }
  if (editionPages) {
    remainderPart += editionNo
      ? editionPages + "."
      : ", " + editionPages + ".";
  }

  // Construct Final APA Segmented Logic
  var citationHtml = "<span class='apa-former'>" + formerPart + "</span>";
  if (source.type === "Journal Article") {
    citationHtml += " <span class='apa-publisher-wrap'>" + publisherHtml + remainderPart + "</span>";
  } else {
    citationHtml += " <span class='apa-publisher-wrap'>" + remainderPart + publisherHtml + "</span>";
  }
  return citationHtml;
}

function assertAPACitation(record, edition_torrent) {
  return stripHtmlToPlainText(formatAPACitationHTML(record, edition_torrent));
}


function assertGraphSearch(){
  $("#adv_all").prop("checked", false);
  $("#adv_any").prop("checked", true)
  
  if(TEMPEST.paramREC() && TEMPEST.paramREC().all === "true"){
    
    $("#adv_all").prop("checked", true);
    $("#adv_any").prop("checked", false);
  }
  else{
    $("#adv_all").prop("checked", false);
    $("#adv_any").prop("checked", true);
  }
  $("#adv_title").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().title
      ? decodeURIComponent(TEMPEST.paramREC().title)
      : ""
  );
  $("#adv_author").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().author
      ? decodeURIComponent(TEMPEST.paramREC().author)
      : ""
  );
  $("#adv_classes").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().classes
      ? decodeURIComponent(TEMPEST.paramREC().classes) === "undefined"
        ? ""
        : decodeURIComponent(TEMPEST.paramREC().classes).replace(/['"]+/g, "")
      : ""
  );

  $("#adv_publisher").val(

    TEMPEST.paramREC() && TEMPEST.paramREC().publisher
      ? toTitleCase(decodeURIComponent(TEMPEST.paramREC().publisher))
      : ""
  );
  $("#adv_type").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().type ? TEMPEST.paramREC().type : ""
  );
  $("#adv_media").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().media
      ? TEMPEST.paramREC().media
      : ""
  );
  $("#adv_format").val(
    TEMPEST.paramREC() && TEMPEST.paramREC().format
      ? TEMPEST.paramREC().format
      : ""
  );
}

function assertAdvSearchUI(){
 // $.get("/advanced_search_ui", function (data) {
    $("#adv_type").empty();
    $("#adv_type").append("<option value='all'>All Types</option>");
    $("#adv_media").empty();
    $("#adv_media").append("<option value='all'>All Media</option>");
    $("#adv_format").empty();
    $("#adv_format").append("<option value='all'>All Formats</option>");
    $("#adv_res").empty();
    $("#adv_res").append("<option value='all'>All Resolutions</option>")
    if(TEMPEST.paramREC() && TEMPEST.paramREC().all === "true"){
      $("#adv_all").prop("checked", true);
      $("adv_any").prop("checked", false);

    }
    else{
      $("adv_any").prop("checked", true);
      $("#adv_all").prop("checked", false);
    }
    types.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_type").append(option);
      if (TEMPEST.paramREC() && TEMPEST.paramREC().type) {
        $("#adv_type").val(TEMPEST.paramREC() ? TEMPEST.paramREC().type : "");
      }
    });
    media.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_media").append(option);
      if (TEMPEST.paramREC() && TEMPEST.paramREC().media) {
        $("#adv_media").val(TEMPEST.paramREC() ? TEMPEST.paramREC().media : "");
      }
    });
    formats.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_format").append(option);
      if (TEMPEST.paramREC() && TEMPEST.paramREC().format) {
        $("#adv_format").val(
          TEMPEST.paramREC() ? TEMPEST.paramREC().format : ""
        );

      }
    });

    video_resolutions.forEach(function(val){
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_res").append(option);
    })

    music_resolutions.forEach(function(val){
        var option2 = document.createElement("option");
        $(option2).val(val);
        $(option2).text(decodeEntities(decodeEntities(val)));
        $("#adv_res").append(option2);
      })
  //});
    var option = document.createElement("option");
    $(option).val("Digital");
    $(option).text("Digital");
    $("#adv_res").append(option);
    var option2 = document.createElement("option");
    $(option2).val("Scan");
    $(option2).text("Scan");
    $("#adv_res").append(option2);
    if (TEMPEST.paramREC() && TEMPEST.paramREC().res) {
        $("#adv_res").val(TEMPEST.paramREC().res);
    }
}

function assertAdvButton() {
  const modal = document.getElementById("adv-search-modal");
  const backdrop = modal.querySelector(".adv-modal-backdrop");
  const closeBtn = modal.querySelector(".adv-modal-close");
  const searchBtn = document.getElementById("adv-search-btn");

  function openModal() {
    modal.hidden = false;                 // make it available in the DOM
    $(modal).stop(true, true).hide().fadeIn(250); // fade in
  }

  function closeModal() {
    $(modal).stop(true, true).fadeOut(200, function () {
      modal.hidden = true;                // fully hide after fade finishes
    });
  }

  // Open on #road click
  $("#road").on("click", function (e) {
    e.preventDefault();
    openModal();
  });

  // Close handlers
  backdrop.addEventListener("click", closeModal);
  closeBtn.addEventListener("click", closeModal);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  // Search on button click
  searchBtn.addEventListener("click", function () {
    walkGraph();
    closeModal();
  });

  // Search on Enter in any field inside the modal
  modal.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      walkGraph();
      closeModal();
    }
  });
}

function hexToBytes(hex) {
  var clean = String(hex || "").trim().replace(/^0x/i, "");
  if (!clean || clean.length % 2 !== 0 || /[^0-9a-f]/i.test(clean)) {
    return null;
  }
  var out = new Uint8Array(clean.length / 2);
  for (var i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function downloadTorrentHex(hex, fileName) {
  var bytes = hexToBytes(hex);
  if (!bytes) return false;

  var blob = new Blob([bytes], { type: "application/x-bittorrent" });
  var url = URL.createObjectURL(blob);

  var a = document.createElement("a");
  a.href = url;
  a.download = (fileName || "download") + ".torrent";
  document.body.appendChild(a);
  a.click();
  a.remove();

  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);

  return true;
}

if (typeof document !== "undefined" && !window._torrentHexDownloadBound) {
  window._torrentHexDownloadBound = true;
  document.addEventListener("click", function (e) {
    var link = e.target && e.target.closest ? e.target.closest("a.torrent_download") : null;
    if (!link) return;
    e.preventDefault();
    var hex = link.getAttribute("data-hex") || "";
    var name = link.getAttribute("data-filename") || link.getAttribute("data-infohash") || "download";
    downloadTorrentHex(hex, name);
  });
}

function assertTr(record, edition_torrent, apaHtml){
  if(edition_torrent.torrent){
    const cleanApa = apaHtml.replace(/<[^>]*>?/gm, '');
     var tr = "<tr>";
      tr += "<td>" + edition_torrent.torrent.properties.media + "<br>" + edition_torrent.torrent.properties.format + "<br>" + ( edition_torrent.torrent.properties.res !== "N/A" ? edition_torrent.torrent.properties.res : "" )+ "</td>";          
      
     /*   tr +=
        "<td class='here'>" +
        timeSince(edition_torrent.torrent.properties.created_at) +
        " ago</td>";*/
      tr +=
        "<td>" +
          "<a" +
           " data-id='" + edition_torrent.torrent.properties.size + "'" +
           " data-release='" + edition_torrent.torrent.properties.release + "'" + 
           " data-media='" + edition_torrent.torrent.properties.media + "'" +
           " data-apa='" + cleanApa + "'" + // Store the citation here
           " data-format='" + edition_torrent.torrent.properties.format + "'" +
           " data-infohash = '" + edition_torrent.torrent.properties.infoHash + "'" +
           " data-webseed='" + JSON.parse(decodeEntities(decodeEntities(edition_torrent.torrent.properties.webseed))) + "'" +
           " data-hex='" + edition_torrent.torrent.properties.torrentHex + "'" +
           " class='webtorrent' href='webtorrent'>WebTorrent</a>" +
           "<a href='" + getMagnetURI(edition_torrent.torrent.properties.infoHash, JSON.parse(decodeEntities(decodeEntities(edition_torrent.torrent.properties.webseed))), cleanApa) + "' class='magnetURI' data-infohash='" + edition_torrent.torrent.properties.infoHash + "'>MagnetURI</a>" + 
           "<a href='#' class='torrent_download' data-hex='" + edition_torrent.torrent.properties.torrentHex + "' data-infohash='" + edition_torrent.torrent.properties.infoHash + "' data-filename='" + cleanApa + "'>.Torrent</a> " +
           "<a href='#' id='torrent_infoHash'" + "' data-infohash='" + edition_torrent.torrent.properties.infoHash + "'>infoHash</a>"
      tr += "<td>" +
        edition_torrent.torrent.properties.snatches
        "</td>"
      tr += "<td>" + prettyBytes(edition_torrent.torrent.properties.size) + "</td>"
      tr += "</tr>";
      return tr;
  }
}
