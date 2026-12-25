
const config = {
    defaultPage: "sources",
    dir: "client/fragment",
    fade: true,
    pages: ["webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],
    helm: [
        {
            page: "sources",
            fn: function() {
                //removeGraph(".torrents_graph");
                advAutocomplete();

                initializeTorrents("sources", function () {
                    $("h1 a").text("Sources").css("color", "#007BFF").fadeIn(2000);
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

                $.get(`/aten/${TEMPEST.paramREC().uuid}`, function(data){
                    if(data.aten._fields[0])
                        $("#hieroglyph").html(data.aten._fields[0].properties.html_entity);
                })                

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
                            $("h2 span a").text("Authors").css("color", "gold").hide().fadeIn(1337);
                            break;
                        case "classes":
                            $("h2 span a").text("Classes").css("color", "#50C777").hide().fadeIn(1337);;
                            break;
                        case "publishers":
                            $("h2 span a").text("Publishers").css("color", "mediumvioletred").hide().fadeIn(1337);;
                            break;
                    }
                });
            }
        },
        {
            page: "webtorrent",
            fn: function() {

                if (!TEMPEST.paramREC()) {
                    TEMPEST.route("#");
                    return;
                }
                if (!client) {
                    alert("NO CLIENT!");
                }
                const currentFile = {
                    infohash: TEMPEST.paramREC().infoHash,
                    apa: TEMPEST.paramREC().apa,
                    format: TEMPEST.paramREC().format
                };
                $("h1 a").text(currentFile.apa.substr(0, 40)).css("color", "dimgray")
                assertHero(currentFile);                
            }
        },          
        {
            page: "privacy",
            fn: function() {
                $("h1 a").text("Privacy Policy").css("color", "silver");
            }
        },
        {
            page: "home",
            fn: function() {
                $("#city").off("click").click(function(){
                    TEMPEST.route("#sources");
                })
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

        $.get("../client/fragment/hero.html", function(data){
            $("footer").html(data);
            TEMPEST.initialize(config)
        })
    })

    $(document).on("TEMPEST", function(){       
            
        $("#hieroglyph").empty();
        // Hide routing search/warp UI
        $("#mermaid").hide();
        setTimeout(function(){
            $(".ui-autocomplete").hide();
        },333)
        //$("h2 span a").hide();

        $('.a-enter-vr-button, .a-enter-ar-button').remove();
       
    })


    
}

$(document).ready(function(){
    setTimeout(function(){
        $("header").fadeIn();
        $(".TEMPLAR").show()
    },222)
    go();

})