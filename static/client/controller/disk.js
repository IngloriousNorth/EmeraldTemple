
const config = {
    defaultPage: "home",
    dir: "client/fragment",
    fade: true,
    pages: ["home", "webtorrent", "sources", "top10", "node", "set", "upload", "privacy"],
    helm: [
        {
            page: "sources",
            fn: function() {
                //removeGraph(".torrents_graph");
                advAutocomplete();

                initializeTorrents("sources", function(){
                    $(".dataTable thead th:first-child").text("Sources").css("color", "#007BFF").hide().fadeIn(2000);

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
                    switch(TEMPEST.paramREC().label){
                        case "source" :
                            $("h2 span a").text("Source").css('color', "#007BFF").hide().fadeIn(2000);
                        case "author":
                            $("h2 span a").text("Author").css("color", "gold").hide().fadeIn(2000);;
                            break;
                        case "class":
                            $("h2 span a").text("Classe").css("color", "cyan").hide().fadeIn(2000);;
                            break;
                        case "publisher":
                            $("h2 span a").text("Publisher").css("color", "palevioletred").hide().fadeIn(2000);;
                            break;
                    }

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
                assertHero(currentFile);                
            }
        },
        {
            page: "upload",
            fn: function() {
                $("h2 span a").text("Upload").css("color", "darkviolet").hide().fadeIn(1337);;
                initializeUpload();

                uploadAutocomplete();
            }
        },           
        {
            page: "privacy",
            fn: function() {
                $("h2 span a").text("Privacy Policy").css("color", "silver").hide().fadeIn(1337);;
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
    $.get("../client/fragment/header.html", function(data){
        $("header").html(data);            
        headerAutocomplete();
        assertSentinel();

        $.get("../client/fragment/hero.html", function(data){
            $("footer").html(data);
            TEMPEST.initialize(config)
        })
    })

    $(document).on("TEMPEST", function(){       
        
        // Hide routing search/warp UI
        $("#mermaid").hide();
        $("h2 span a").hide();
       
    })


    
}

$(document).ready(function(){
    setTimeout(function(){
        $("header").fadeIn();
        $(".TEMPLAR").show()
    },222)
    go();

})