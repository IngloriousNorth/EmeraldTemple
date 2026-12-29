function assertTorrentButtons(){
   $(document).off("click", "#torrent_infoHash").on("click", "#torrent_infoHash", function (e) {
        e.preventDefault();
        const infoHash = $(this).data("infohash");
        if (!infoHash) {
            console.warn("No data-infohash attribute found on this element.");
            return;
        }
        navigator.clipboard.writeText(infoHash)
            .then(() => {
                const $el = $(this);
                const originalText = $el.text();
                $el.text("Copied").css("color", "#03fc7c");
                setTimeout(() => {
                    $el.text(originalText).css("color", "darkgoldenrod");
                }, 2000);
            })
            .catch(err => console.error("Failed to copy to clipboard:", err));
    });

    $(document).off("click", "a.webtorrent").on("click", "a.webtorrent", async function (e) {
        e.preventDefault();
        const d = this.dataset;
        $(this).text("Connecting...").css("background", "lightseagreen");
        $(this).css("border", "5px dotted goldenrod");
        DL(d.infohash);
    });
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
        "Short Story": "img/fiction.png",
        "Children Book": "img/fiction.png",
        "Poetry": "img/fiction.png",
        "Play": "img/fiction.png",
        "Journal Article": "img/nonfiction.png",
        "Essay": "img/nonfiction.png",
        "Spiritual": "img/classical_music.png",
        "Textbook": "img/nonfiction.png",
        "Classical Music": "img/classical_music.png",
        "Lecture" : "img/fiction.png",
        "Letter" : "img/nonfiction.png",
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

  dtRecs[editionsAdded.indexOf(editionUuid)] = [
    "<img class='tableImg' id='source_" + sourceUuid + "' src='" + finalCoverUrl + "'>" +
    "<span class='sourceType'>" + decodeEntities(decodeEntities(record._fields[0].properties.type)) + "</span>" +
    "<div class='torrentSource'>" +
    "<div class='tableHeading'><a id='sourceTab' class='TEMPLE node source' href='#node?label=source&uuid=" + sourceUuid + "'>" +
    decodeEntities(decodeEntities(record._fields[0].properties.name)) +
    "</a>" + dateField + authorField + "</div><br><div class='torrentClasses'>" + classesField + "</div></div>",

    // Flex container preventing line breaks and ensuring inline layout
    "<div class='apa-container' style='display:inline-flex; align-items:baseline; max-width:100%;'>" +
      "<span class='apa-text bold' id='edition_" + editionUuid + "_field'>" +
        citationHtml +
      "</span>" +
    "</div>",

    edition_torrent.edition.properties.revs,
    "<span id='edition_date'>" +
    (edition_torrent.edition.properties.date && edition_torrent.edition.properties.date !== "undefined" && edition_torrent.edition.properties.date !== record._fields[0].properties.date ? record._fields[0].properties.date + (record._fields[0].properties.date ? "/" : "") + edition_torrent.edition.properties.date : record._fields[0].properties.date) +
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
    var pubName = normalizeNoSpacing(toTitleCase(decodeEntities(decodeEntities(decodeEntities(publisher.properties.name)))));
    publisherHtml = "<a id='edition_span_publisher' class='TEMPLE node publisher' href='#node?label=publisher&uuid=" +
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

function assertTr(record, edition_torrent, apaHtml){
  if(edition_torrent.torrent){
    const cleanApa = apaHtml.replace(/<[^>]*>?/gm, '');
    var tr = "<tr>";
    tr += "<td>" + "<span class='file_attr'>" + edition_torrent.torrent.properties.media + "</span>" + "<br>" + "<span class='file_attr'>" + edition_torrent.torrent.properties.format + "</span>" + "<br>" + (edition_torrent.torrent.properties.res !== "N/A" ? "<span class='file_attr'>" + edition_torrent.torrent.properties.res + "</span>" : "") + "</td>"     
    
      tr +=
        "<td>" +
            `<a id='webtorrent_${edition_torrent.torrent.properties.infoHash}'` +
           " data-id='" + edition_torrent.torrent.properties.size + "'" +
           " data-media='" + edition_torrent.torrent.properties.media + "'" +
           " data-apa='" + cleanApa + "'" + // Store the citation here
           " data-format='" + edition_torrent.torrent.properties.format + "'" +
           " data-infohash = '" + edition_torrent.torrent.properties.infoHash + "'" +
           " class='webtorrent' href='webtorrent'>WebTorrent</a>" +
           "<a href='" + getMagnetURI(edition_torrent.torrent.properties.infoHash) + "' class='magnetURI' data-infohash='" + edition_torrent.torrent.properties.infoHash + "'>MagnetURI</a>" + 
           "<a href='#' id='torrent_infoHash'" + "' data-infohash='" + edition_torrent.torrent.properties.infoHash + "'>infoHash</a>"
      tr += "<td>" +
        edition_torrent.torrent.properties.revs
        "</td>"
      tr += "<td>" + prettyBytes(edition_torrent.torrent.properties.Fsize) + "</td>"
      tr +=
        "<td class='torrent_time'>" +
        timeSince(edition_torrent.torrent.properties.created_at) +
        " ago</td>";
      tr += "</tr>";
      return tr;
  }
}
