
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
                if(!fromBack){
                    $("h2 a").text("Sources").css("color", "blue")
                        initializeTorrents("sources", ()=>{
                    });
                }
                else{
                    $("h2 a").text("Sources").css("color", "blue")
                }
            }
        },
        {
            page: "top10",
            fn: function(page, {fromBack = false} = {}) {
                if(!fromBack){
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
                else{
                    $("h2 a").text("Top 10").css("color", "silver");
                }
                

            }
        },
        {
            page: "node",
            fn: function(page, {fromBack = false} = {}) {
                if (!fromBack) {
                    removeGraph(".node_graph");
                
                    assertGraph();
                    initializeGraph();
                    processGlyph();        

                    if (!TEMPLE.paramREC() || !TEMPLE.paramREC().uuid) {
                        TEMPLE.route("#torrents");
                        return;
                    }  
                    initializeTorrents("node", ()=>{
                        assertNodeNameFromData();
                    })
                }
                else{
                    assertNodeNameFromData();
                }

            }
        },
        {
            page: "set",
            fn: function(page, {fromBack = false} = {}) {
                function setH2(){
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
                }
                        
                if(!fromBack){
                    crossWard(()=>{
                        setH2();
                    })
                }
                else{
                    setH2();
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
        console.info("And let this be our fundamental principle: for the receiving of information with ease, is naturally pleasing... -- Aristotle")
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
    })


    
}

$(document).ready(function(){
    setTimeout(function(){
        $("header").fadeIn();
        $(".TEMPLAR").show()
    },222)
    go();

})