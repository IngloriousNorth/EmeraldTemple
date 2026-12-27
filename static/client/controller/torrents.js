let firstLoad = true;

function initializeTorrents(table ,cb) {    
    if ($.fn.DataTable.isDataTable("#" + table)) {
        var oldTable = $("#" + table).DataTable();
        oldTable.clear().destroy(); 
        
        // Manual DOM cleanup to prevent 'style' calculation errors
        $("#" + table).empty(); 
        $("#" + table).removeAttr('style').removeClass('dtr-inline collapsed');
        
        // Re-inject the skeleton because .empty() removes the <thead> your partial provided
        $("#" + table).append('<thead><tr><th>Group</th><th>Title</th><th>Revs</th><th>Date</th><th>Time</th><th class="none"></th></tr></thead><tbody></tbody>');
    }

    assertGraphParamsPendingReset();    
    assertGraphSearch();
    assertAdvSearchUI();
    assertAdvButton();

    let width = false;
    if($(window).width() >= 1080){
        width = true;
    }

    console.info(width)
    const page = TEMPEST.pageREC();
    let height;

    if (page === "sources" || !page) {
        if (width) {
            // 50px thead
            height = "calc(100vh - 100px)";
        } else {
            //works on my system
            height = "calc(100vh - 150px)";
        }
    } else if (page === "node") {
        if (width) {
            // 50px padding-top on .dt-container + 300px graph + 50px thead
            height = "calc(100vh - 450px)";
        } else {
            // 50px mobile header + 50px padding-top on .dt-container + 300px graph + 50px thead
            height = "calc(100vh - 500px)";
        }
    }

    var hashes = []
    var url = ""
    var checkTable = table;
    if (table === "sources") {
        if (!TEMPEST.paramREC()) {
            url = "/" + table
        } else {
            url = "/" + table + "/adv_search"
        }
    } else if (TEMPEST.pageREC() === "top10") {
        url = "/top10/" + table
    } else if (table === "node") {
        url = "/" + table + "/" + TEMPEST.paramREC().label + "?uuid=" + TEMPEST.paramREC().uuid
    }

    dataTable = $("#" + table).DataTable({
        destroy: true,
        /*responsive: {
            details: {
                display: $.fn.dataTable.Responsive.display.childRowImmediate,
                type: ''
            }
        },*/
        responsive: {
            details: {
                // This forces the child row to be shown immediately
                display: $.fn.dataTable.Responsive.display.childRowImmediate,
                // Optional: determines how the row is toggled (none means the user can't close it)
                type: 'none' 
            }
        },
        serverSide: true,
        bSort: true,
        pageLength: 10,
        columns: [
            { visible: false, searchable: false }, // Index 0: Grouping (Date/Title)
            { width: "50%" },                      // Index 1: APA Citation
            { width: "16.66%" },// Index 2: Revs (Right-align to keep icon tidy)
            { width: "16.66%" },                      // Index 3: Date
            { width: "16.66%" },                      // Index 4: Time
            { width: "100%", responsivePriority: 1 }// Index 5: Download
        ],
        columnDefs: [
            { targets: [0], visible: false }, // Grouping column
            { targets: [1], className: "text-left" }, // APA Citation
            { targets: [2, 3, 4], className: "dt-left" }, // Revs, Date, Time (aligned left)
            { targets: 5, responsivePriority: 1 } // Download
        ],
        order: [[ 4, "desc" ]],
        processing: true,
        scrollY : height,
        searching: false,
        paging: true,
        stateSave : (TEMPEST.pageREC() === "sources" && !TEMPEST.paramREC()) ? true : false,
        info: true,
        lengthChange : false,
        rowGroup: {
            dataSrc: 0,
            ordering: true,
            orderable: true,
        },
        ajax: {
            url: url,
            type: "POST",
            data: {
                title: TEMPEST.paramREC() ? TEMPEST.paramREC().title : "",
                author: TEMPEST.paramREC() ? TEMPEST.paramREC().author : "",
                classes: TEMPEST.paramREC() ? TEMPEST.paramREC().classes : "",
                all: "true",
                publisher: TEMPEST.paramREC() ? TEMPEST.paramREC().publisher : "",
                type: TEMPEST.paramREC() ? TEMPEST.paramREC().type : "",
                media: TEMPEST.paramREC() ? TEMPEST.paramREC().media : "",
                format: TEMPEST.paramREC() ? TEMPEST.paramREC().format : "",
                res : TEMPEST.paramREC() ? TEMPEST.paramREC().res : ""
            },
            dataSrc: function(data) {
                refreshDTRecs();

                if (!data || !data.records || data.records.length === 0) {
                    console.log("No results found.");
                    return []; // Returns empty array to DataTable
                }
                else {
                    insertTableData(data)
                }

                var editionsAdded = [];
                tableData.records.forEach(function(record) {
                    var authorField = "";
                    record._fields[1].forEach(function(field, i) {
                        if(i===0)
                            authorField += "<span class='silver'> by </span>"
                        if (record._fields[1].length === 1){                            
                            authorField += "<a class='TEMPEST node author' href='#node?label=author&uuid=" +
                            field.properties.uuid + "'>" + decodeEntities(field.properties.name);
                        }
                        else{
                            authorField += "<a class='TEMPEST node author' href='#node?label=author&uuid=" +
                            field.properties.uuid + "'>" + decodeEntities(field.properties.name);
                            if(i < record._fields[1].length - 1){
                                authorField += "<span class='silver'>, </span>"
                            }                            
                        }
                        authorField += "</a>"
                        
                        
                    });

                    var dateField = "";
                    if (record._fields[0] && record._fields[0].properties.date) {
                        dateField += "<b class='silver'>[" + decodeEntities(record._fields[0].properties.date) + "]</b>";
                    }

                    var classesField = " ";
                    record._fields[3].forEach(function(field, i) {
                        if (field.properties.uuid) {
                            classesField += "<a class='TEMPEST node class' href='#node?label=class&uuid=" +
                                field.properties.uuid + "'>" + decodeEntities(field.properties.name);
                        }
                        if(record._fields[3].length > 1 && i < record._fields[3].length - 1){
                            classesField += "<span class='classComma silver'>,</span></a>"
                        }
                        else{
                            classesField += "</a>"
                        }
                    });

                    var sourceIMG = assertSourceIMG(record);
                    
                    var numPeers = 0;
                    record._fields[2].forEach(function(edition_torrent) {
                        var currentApa = formatAPACitationHTML(record, edition_torrent);
                        
                        // 1. Generate ONLY the single <tr> for THIS specific torrent
                        var singleTrRow = assertTr(record, edition_torrent, currentApa);

                        if (editionsAdded.indexOf(edition_torrent.edition.properties.uuid) === -1) {
                            // NEW EDITION: Create the full table wrapper with just this first row
                            var fullTable = "<table class='torrentsTable'><thead><tr><th>File</th><th>Download</th><th>Revs</th><th>Size</th></tr></thead><tbody>" + 
                                            singleTrRow + "</tbody></table>";
                            
                            assertFirstEditionRow(record, edition_torrent, editionsAdded, currentApa, sourceIMG, dateField, authorField, classesField, fullTable);
                        } else {
                            // EXISTING EDITION: Append ONLY this single <tr> to the table
                            assertExistingEditionRow(edition_torrent, editionsAdded, singleTrRow);
                        }
                    });
                });
                return dtRecs;
            },
        },
        drawCallback: function(settings) {
            
            //this sets graphParams in the graphModel so the graph can accumulate where the user left off.
           
            cb();
        

            $("table tbody").off("click", ".magnetURI").on("click", ".magnetURI", function(){
                const infoHash = $(this).data("infohash");
                $.post("/rev/" + infoHash)
            })

            assertNodeNameFromData()
            if (TEMPEST.pageREC() === "node") {
                assertButtonTab();
            }

            const api = this.api();
                const isScrollerDraw = Boolean(settings.oScroller || api.scroller);

                // Only reset scrollTop on explicit page/filter/sort draws, not Scroller virtual-window draws
                if (!isScrollerDraw && settings.iDraw > 1) {
                    const container = api.table().container();
                    const scrollBody = container
                        ? container.querySelector(".dt-scroll-body, .dataTables_scrollBody")
                        : null;

                    if (scrollBody) {
                        scrollBody.scrollTop = 0;
                    }
                }          
            
        }
    })

    if (TEMPEST.pageREC() === "top10") $('th').unbind('click.DT')
    
    $(document).off("click", "#torrent_infoHash").on("click", "#torrent_infoHash", function(e){
      e.preventDefault();
      
      // Retrieve the infohash from the data-infohash attribute
      const infoHash = $(this).data('infohash');
      
      if (!infoHash) {
        console.warn('No data-infohash attribute found on this element.');
        return;
      }

      // Copy to clipboard using modern Navigator API
      navigator.clipboard.writeText(infoHash)
        .then(() => {
          
          // Optional: Give visual feedback to the user
          const $el = $(this);
          const originalText = $el.text();
          $el.text('Copied');
          $el.css('color', '#03fc7c');
          setTimeout(() => { $el.text(originalText); $el.css('color', 'darkgoldenrod'); }, 2000);
        })
        .catch(err => {
          console.error('Failed to copy to clipboard:', err);
        });
    });

    $(document).off("click", "a.webtorrent").on("click", "a.webtorrent", function(e) {
        e.preventDefault();
        const d = this.dataset;
        // Fix: Using d.infoHash (case sensitive) and adding quotes to selector       
        
    //called on webtorrent route load, either refresh or a.webtorrent route()
        $(this).text("Peers: 0");
        $(this).css("background", "lightseagreen")
        $(this).css("border", "3px solid gold")
        DL(d.infohash)
    });
  
}


