function walkGraph() {
  try {
    var gong = new Audio("/sound/cash.mp3");
    gong.play().catch(function () {});
  } catch (_) {}

  TEMPLE.route(
    "#sources?title=" +
      encodeURIComponent($("#search_sources").val()) +
      "&author=" +
      encodeURIComponent($("#search_authors").val()) +
      "&classes=" +
      ($("#search_classes").val()
        ? JSON.stringify(encodeURIComponent($("#search_classes").val()))
        : "") +
      "&publisher=" +
      encodeURIComponent($("#search_publishers").val()) +
      "&type=" +
      encodeURIComponent($("#adv_type").val()) +
      "&media=" +
      $("#adv_media").val() +
      "&format=" +
      $("#adv_format").val() +
      "&res=" +
      $("#adv_res").val()
  );
}

function traverseGraph(label, searchable){
    TEMPLE.paramREM("label");
    TEMPLE.paramREM("uuid");
    label = label.toLowerCase();
    var key = label;
    if(label === "source"){
      key = "title";
    }
    else if(label === "class"){
      key = "classes";
    }

  if(key === "classes"){
    searchable = '"' + searchable + '"'
  }
  TEMPLE.paramSET({search : true, [key] : searchable, type : "all", media : "all", format : "all", res : "all"})

  
  // YIELD TO EVENT LOOP: Defer routing so performance observers don't get starved
  setTimeout(function() {
      TEMPLE.routeParams("#torrents");
  }, 0);
}

