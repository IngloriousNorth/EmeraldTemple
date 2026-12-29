
const config = {
    defaultPage: "sources",
    dir: "client/fragment",
    fade: true,
    fadeTime : 400,
    pages: ["webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],

    // these are the fns() called on each partial TEMPLE.route(), according to TEMPLE.js.
    // This structure is modular and stands aside from EmeraldTemple.
    // Furthermore each route (TEMPLE.js) emits the event "TEMPLE"
    helm: [
        {
            page: "sources",
            fn: function(page, { fromBack = false } = {}) {
                const params = TEMPLE.paramREC() || {};
                const sourcesKey = JSON.stringify(params);
                const isMounted = $.fn.DataTable.isDataTable("#sources");

                $("h2 a").text("Sources").css("color", "blue");

                if (!fromBack || !isMounted || sourcesKey !== lastSourcesKey) {
                    lastSourcesKey = sourcesKey;
                    initializeTorrents("sources", () => {});
                }
            }
        },
        {
            page: "top10",
            fn: function(page, { fromBack = false } = {}) {
                const tables = ["day", "week", "month", "year", "alltime"];
                const isMounted = tables.every((id) => $.fn.DataTable.isDataTable("#" + id));

                $("h2 a").text("Top 10").css("color", "silver");

                if (!fromBack || !isMounted) {
                    tables.forEach((id) => {
                        initializeTorrents(id, () => {});
                    });
                }
            }
        },
        {
            page: "node",
            fn: function(page, { fromBack = false } = {}) {
                const params = TEMPLE.paramREC() || {};
                const nodeKey = `${params.label || ""}|${params.uuid || ""}`;
                const isMounted = $.fn.DataTable.isDataTable("#node");

                if (!fromBack || !isMounted || nodeKey !== lastNodeKey) {
                    lastNodeKey = nodeKey;
                    removeGraph(".node_graph");

                    initializeGraph();
                    processGlyph();

                    initializeTorrents("node", () => {
                        assertNodeNameFromData();
                    });
                }
            }
        },
        {
            page: "set",
            fn: function(page, { fromBack = false } = {}) {
                const ward = TEMPLE.paramREC()?.ward || "";
                const isMounted = $.fn.DataTable.isDataTable("#set");

                function setH2() {
                    switch (ward) {
                        case "authors":
                            $("h2 a").text("People").css("color", "gold");
                            break;
                        case "classes":
                            $("h2 a").text("Classes").css("color", "cyan");
                            break;
                        case "publishers":
                            $("h2 a").text("Publishers").css("color", "palevioletred");
                            break;
                    }
                }

                setH2();

                if (!fromBack || !isMounted || ward !== lastSetWard) {
                    lastSetWard = ward;
                    crossWard(() => {
                        setH2();
                    });
                }
            }
        },

        {
            page : "webtorrent",
            fn: async function(){
                $("h2 a").text("WebTorrent").css("color", "lightseagreen").attr("href", "#");
                const infoHashParams = TEMPLE.paramREC().infoHash;

                const clientReady = new Promise((resolve) => {
                    if (window.client) return resolve(window.client);
                    const id = setInterval(() => {
                        if (window.client) {
                            console.info(window.client)
                            clearInterval(id);
                            resolve(window.client);
                        }
                    }, 50);
                });

                const wtClient = await clientReady;
                //this is only for page refresh on #webtorrent partial; DL is called from torrents Controller on .webtorrent click
                if(!Array.isArray(infoHashParams)){
                    const hash = await wtClient.get(infoHashParams);
                    console.info(hash)

                    if(!hash){
                        DL(infoHashParams);
                    }
                }
                else{
                    infoHashParams.forEach(async function(infoHash){
                        const hash = await client.get(infoHashParams);
                        if(!hash){
                            DL(infoHash);
                        }
                    })
                }
                //timeout is a shim to wait for client
            }
        }
    ]
};

function go() {
    //aside gets loaded on pageLoad, since it's outside the TEMPLE DOM structure
    $.get("../client/fragment/aside.html", function(data){
        $("aside").html(data);  
        //a hook is a directive, in other words, a DOM manipulator
        //hook fns() are prefixed w/ "assert"
        asideAutocomplete();

        //only called once          
        assertScrollPause();
        assertSentinel();

        assertSearchEnterBtn();

        //search (lotus) click
        assertAdvSearch();
        //types/media/format/res on aside
        assertAdvSearchUI();

        //uses document.on so the event is caught regardless of DT recs
        assertTorrentButtons();

        TEMPLE.initialize(config, ()=>{
            console.info("And let this be our fundamental principle: for the receiving of information with ease, is naturally pleasing... -- Aristotle")
        })
    })

    $(document).on("TEMPLE", function(){       
        $("#hieroglyph").empty();

        //shim for jquery-ui
        setTimeout(function(){
            $(".ui-autocomplete").hide();
        },1337)

        //button is put on top of DOM in graph.js, so it's clickable, so we remove it on each Route and it gets re-added on node route()
        $('.a-enter-vr-button').remove();

        //reset QRNG rec to pyramid hex
        $("#stupa").html("&#x13274;");
    })


    
}

$(document).ready(function(){
    go();
})