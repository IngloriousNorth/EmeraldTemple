
const config = {
    defaultPage: "sources",
    dir: "client/fragment",
    fade: true,
    fadeTime : 400,
    pages: ["webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],
    helm: [
        {
            page: "sources",
            fn: function(page, { fromBack = false } = {}) {
                setTimeout(function(){
                    $("h2 a").text("Sources").css("color", "blue")
                },333)

                if (fromBack && $.fn.DataTable.isDataTable("#sources")) {
                    return;
                }
                initializeTorrents("sources", ()=>{});


            }
        },
        {
            page: "top10",
            fn: function(page, {fromBack = false} = {}) {
                //TEMPLE evt is called BEFORE HELM
                //takes a few ms to catch evt (?)
                setTimeout(function(){
                    $("h2 a").text("Top 10").css("color", "silver")
                },333)

                if (fromBack && $.fn.DataTable.isDataTable("#day")) {
                    return;
                }

                initializeTorrents("day", function(){
                });  
                initializeTorrents("week", function(){

                });
                initializeTorrents("month", function(){

                });
                initializeTorrents("year", function(){

                });
                initializeTorrents("alltime", function(){

                })

            }
        },
        {
            page: "node",
            fn: function(page, {fromBack = false} = {}) {

                if (fromBack && $.fn.DataTable.isDataTable("#node")) {
                    return;
                }
                removeGraph(".node_graph");

                assertGraph();
                initializeGraph();
                if (!TEMPLE.paramREC() || !TEMPLE.paramREC().uuid) {
                    TEMPLE.route("#torrents");
                    return;
                }  
                initializeTorrents("node", function(){

                });
                
                processGlyph();        

            }
        },
        {
            page: "set",
            fn: function(page, {fromBack = false} = {}) {


                setTimeout(function(){
                    switch(TEMPLE.paramREC().ward){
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
                },333)
                
                if (fromBack && $.fn.DataTable.isDataTable("#set")) {
                    return;
                }
                if (!TEMPLE.paramREC() || !TEMPLE.paramREC().ward) {
                    TEMPLE.route("#torrents");
                    return;
                }  
                crossWard(function(){
                    
                });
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
    $(".autosuggestBox").hide();

    const params = TEMPLE.paramREC() ? TEMPLE.paramREC : {};
    $.get("../client/fragment/aside.html", function(data){
        $("aside").html(data);            
        headerAutocomplete();
        assertSentinel();
        document.addEventListener("keydown", function (e) {
            const tabs = e.target && e.target.closest ? e.target.closest(".tabs") : null;
            if (!tabs) return;

            const input = e.target.closest("input");
            if (!input || document.activeElement !== input) return;

            if (e.key === "Enter" && !e.isComposing) {
                e.preventDefault();
                if (typeof walkGraph === "function") {
                    walkGraph();
                }
            }
        });

        $("#road").click(function(e){
            e.preventDefault();
            walkGraph();
        })
        assertAdvSearchUI();

        TEMPLE.initialize(config)
    })

    $(document).on("TEMPLE", function(){       
            
        $("h2 a").text("")

        $("#hieroglyph").empty();
        // Hide routing search/warp UI
        $("#mermaid").hide();
        setTimeout(function(){
            $(".ui-autocomplete").hide();
        },1337)
        //$("h2 span a").hide();

        $('.a-enter-vr-button, .a-enter-ar-button').remove();

        $("#stupa").html("&#x13274;");


    })


    
}

$(document).ready(function(){
    setTimeout(function(){
        $("header").fadeIn();
        $(".TEMPLAR").show()
    },222)
    go();

})