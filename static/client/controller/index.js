
const config = {
    defaultPage: "sources",
    dir: "client/fragment",
    fade: true,
    fadeTime : 777,
    pages: ["webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],
    helm: [
        {
            page: "sources",
            fn: function(page, { fromBack = false } = {}) {
                if (fromBack && $.fn.DataTable.isDataTable("#sources")) {
                    return;
                }
                initializeTorrents("sources", ()=>{});
            }
        },
        {
            page: "top10",
            fn: function(page, {fromBack = false} = {}) {
                // Ensure socket.io client script is loaded in your HTML, then:
                if (fromBack && $.fn.DataTable.isDataTable("#top10")) {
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

                if (fromBack && $.fn.DataTable.isDataTable("#set")) {
                    return;
                }
                if (!TEMPLE.paramREC() || !TEMPLE.paramREC().ward) {
                    TEMPLE.route("#torrents");
                    return;
                }  
                crossWard(function(){
                    switch(TEMPLE.paramREC().ward){
                        case "authors":
                            $("h1 a").text("People").css("color", "gold");
                            break;
                        case "classes":
                            $("h1 a").text("Classes").css("color", "cyan");
                            break;
                        case "publishers":
                            $("h1 a").text("Publishers").css("color", "palevioletred");
                            break;
                    }
                });
            }
        },      
        {
            page: "privacy",
            fn: function() {
                $("h1 a").text("Privacy Policy").css("color", "silver");
            }
        },
        {
            page : "webtorrent",
            fn: async function(){
                $("h1 a").text("EmeraldTemple").css("color", "#03fc8c").attr("href", "#");
                const infoHashParams = TEMPLE.paramREC().infoHash;

                //this is only for page refresh on #webtorrent partial; DL is called from torrents Controller on .webtorrent click
                if(!Array.isArray(infoHashParams)){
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
            
        $("#hieroglyph").empty();
        // Hide routing search/warp UI
        $("#mermaid").hide();
        setTimeout(function(){
            $(".ui-autocomplete").hide();
        },1337)
        //$("h2 span a").hide();

        $('.a-enter-vr-button, .a-enter-ar-button').remove();

        $("#stupa").html("&#x13274;");

        $("h1 a").text("EmeraldTemple").css("color", "#03fc9c").css("text-shadow", "1px 1px goldenrod", "important");
       
    })


    
}

$(document).ready(function(){
    setTimeout(function(){
        $("header").fadeIn();
        $(".TEMPLAR").show()
    },222)
    go();

})