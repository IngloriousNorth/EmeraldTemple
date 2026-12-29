let firstLoad = true;

function initializeTorrents(table, cb) {
    const $table = $("#" + table);

    if ($.fn.DataTable.isDataTable("#" + table)) {
        const oldTable = $table.DataTable();
        oldTable.clear().destroy();

        // Manual DOM cleanup to prevent 'style' calculation errors
        $table.empty();
        $table.removeAttr("style").removeClass("dtr-inline collapsed");

        // Re-inject the skeleton because .empty() removes the <thead> your partial provided
        $table.append(
            "<thead><tr><th>Group</th><th>Title</th><th>Revs</th><th>Date</th><th>Time</th><th class='none'></th></tr></thead><tbody></tbody>"
        );
    }

    let url = "";
    if (table === "sources") {
        url = !TEMPLE.paramREC() ? "/" + table : "/" + table + "/adv_search";
    } else if (TEMPLE.pageREC() === "top10") {
        url = "/top10/" + table;
    } else if (table === "node") {
        url = "/" + table + "/" + TEMPLE.paramREC().label + "?uuid=" + TEMPLE.paramREC().uuid;
    }

    dataTable = $table.DataTable({
        destroy: true,
        responsive: {
            details: {}
        },
        serverSide: true,
        ordering: true,
        pageLength: 10,
        columns: [
            { visible: false, searchable: false }, // 0: Grouping key
            { width: "50%" },                      // 1: APA Citation
            { width: "16.66%" },                    // 2: Revs
            { width: "16.66%" },                    // 3: Date
            { width: "16.66%" },                    // 4: Time
            { responsivePriority: 1 }              // 5: Download (avoid width: "100%" here)
        ],
        columnDefs: [
            { targets: [0], visible: false },
            { targets: [1], className: "text-left" },
            { targets: [2, 3, 4], className: "dt-left" },
            { targets: [5], responsivePriority: 1 }
        ],
        order: [[4, "desc"]],
        processing: true,
        searching: false,
        paging: true,
        info: true,
        lengthChange: false,
        rowGroup: {
            dataSrc: 0,
            startRender: function (rows, group) {
                const tr = document.createElement("tr");
                tr.className = "dtrg-group";

                const th = document.createElement("th");
                th.colSpan = 5; // 5 visible columns (col 0 is hidden)

                // If you stored header HTML in a Map keyed by group (recommended), use it;
                // otherwise fall back to `group` (which will be HTML if col 0 still holds HTML).
                const mappedHtml = (typeof rowGroupHtmlByKey !== "undefined")
                    ? rowGroupHtmlByKey.get(group)
                    : null;

                if (mappedHtml) {
                    $(th).html(mappedHtml);
                } else {
                    $(th).html(String(group ?? ""));
                }

                tr.appendChild(th);
                return tr;
            }
        },
        ajax: {
            url: url,
            type: "POST",
            data: {
                title: TEMPLE.paramREC() ? TEMPLE.paramREC().title : "",
                author: TEMPLE.paramREC() ? TEMPLE.paramREC().author : "",
                classes: TEMPLE.paramREC() ? TEMPLE.paramREC().classes : "",
                all: "true",
                publisher: TEMPLE.paramREC() ? TEMPLE.paramREC().publisher : "",
                type: TEMPLE.paramREC() ? TEMPLE.paramREC().type : "",
                media: TEMPLE.paramREC() ? TEMPLE.paramREC().media : "",
                format: TEMPLE.paramREC() ? TEMPLE.paramREC().format : "",
                res: TEMPLE.paramREC() ? TEMPLE.paramREC().res : ""
            },
            dataSrc: function (data) {
                refreshDTRecs();

                if (!data || !data.records || data.records.length === 0) {
                    console.log("No results found.");
                    return [];
                }

                insertTableData(data);

                const editionsAdded = [];
                tableData.records.forEach(function (record) {
                    let authorField = "";
                    record._fields[1].forEach(function (field, i) {
                        if (i === 0) authorField += "<span class='silver'> by </span>";
                        authorField +=
                            "<a class='TEMPLE node author' href='#node?label=author&uuid=" +
                            field.properties.uuid + "'>" + decodeEntities(field.properties.name);
                        if (record._fields[1].length > 1 && i < record._fields[1].length - 1) {
                            authorField += "<span class='silver'>, </span>";
                        }
                        authorField += "</a>";
                    });

                    let dateField = "";
                    if (record._fields[0] && record._fields[0].properties.date) {
                        dateField += "<b class='silver'>[" + decodeEntities(record._fields[0].properties.date) + "]</b>";
                    }

                    let classesField = " ";
                    record._fields[3].forEach(function (field, i) {
                        if (field.properties.uuid) {
                            classesField +=
                                "<a class='TEMPLE node class' href='#node?label=class&uuid=" +
                                field.properties.uuid + "'>" + decodeEntities(field.properties.name);
                        }
                        if (record._fields[3].length > 1 && i < record._fields[3].length - 1) {
                            classesField += "<span class='classComma silver'>,</span></a>";
                        } else {
                            classesField += "</a>";
                        }
                    });

                    const sourceIMG = assertSourceIMG(record);

                    record._fields[2].forEach(function (edition_torrent) {
                        const currentApa = formatAPACitationHTML(record, edition_torrent);
                        const singleTrRow = assertTr(record, edition_torrent, currentApa);

                        if (editionsAdded.indexOf(edition_torrent.edition.properties.uuid) === -1) {
                            const fullTable =
                                "<table class='torrentsTable'><thead><tr><th>Attrs</th><th>DL</th><th>Revs</th><th>Size</th><th>Time</th></tr></thead><tbody>" +
                                singleTrRow + "</tbody></table>";

                            assertFirstEditionRow(
                                record,
                                edition_torrent,
                                editionsAdded,
                                currentApa,
                                sourceIMG,
                                dateField,
                                authorField,
                                classesField,
                                fullTable
                            );
                        } else {
                            assertExistingEditionRow(edition_torrent, editionsAdded, singleTrRow);
                        }
                    });
                });
                return dtRecs;
            }
        },
        drawCallback: function () {
            if (typeof cb === "function") cb();

            $table.find("tbody").off("click", ".magnetURI").on("click", ".magnetURI", function () {
                const infoHash = $(this).data("infohash");
                $.post("/rev/" + infoHash);
            });
        }
    });
}