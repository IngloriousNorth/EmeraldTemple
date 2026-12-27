
const config = {
    defaultPage: "sources",
    dir: "client/fragment",
    fade: false,
    pages: ["webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],
    helm: [
        {
            page: "sources",
            fn: function() {
                //removeGraph(".torrents_graph");

                initializeTorrents("sources", function () {
                    $("h1 a").text("Sources").css("color", "#007BFF");
                });
                
                $(".torrents_graph").hide();
                
                
            }
        },
        {
            page: "top10",
            fn: function() {
                // Ensure socket.io client script is loaded in your HTML, then:
                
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
            fn: function() {
                removeGraph(".node_graph");

                
                assertGraph();
                initializeGraph();
                if (!TEMPEST.paramREC() || !TEMPEST.paramREC().uuid) {
                    TEMPEST.route("#torrents");
                    return;
                }  
                initializeTorrents("node", function(){

                });
                
                processGlyph();        

            }
        },
        {
            page: "set",
            fn: function() {

                if (!TEMPEST.paramREC() || !TEMPEST.paramREC().ward) {
                    TEMPEST.route("#torrents");
                    return;
                }  
                crossWard(function(){
                    switch(TEMPEST.paramREC().ward){
                        case "authors":
                            $("h1 a").text("Authors").css("color", "gold");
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
            fn: function(){
                $("h1 a").text("WebTorrent").css("color", "#03fc8c")
                const infoHashParams = TEMPEST.paramREC().infoHash;

                //shim to wait for serviceworker
                setTimeout(function(){
                    if(!Array.isArray(infoHashParams)){
                        DL(infoHashParams);
                    }
                    else{
                        infoHashParams.forEach(function(infoHash){
                            DL(infoHash);
                        })
                    }
                },1700)
            }
        }
    ]
};

function go() {
    $(".autosuggestBox").hide();

    const params = TEMPEST.paramREC() ? TEMPEST.paramREC : {};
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

        TEMPEST.initialize(config)
    })

    $(document).on("TEMPEST", function(){       
            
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