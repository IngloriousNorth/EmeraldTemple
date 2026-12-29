function assertAdvSearch(){
  $("#road").click(function(e){
      e.preventDefault();
      walkGraph();
  })
}

function assertSearchEnterBtn(){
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
}

function assertAdvSearchUI(){
 // $.get("/advanced_search_ui", function (data) {
    $("#adv_type").empty();
    $("#adv_type").append("<option value='all'>All Types</option>");
    $("#adv_media").empty();
    $("#adv_media").append("<option value='all'>All Media</option>");
    $("#adv_format").empty();
    $("#adv_format").append("<option value='all'>All Formats</option>");
    $("#adv_res").empty();
    $("#adv_res").append("<option value='all'>All Resolutions</option>")
    if(TEMPLE.paramREC() && TEMPLE.paramREC().all === "true"){
      $("#adv_all").prop("checked", true);
      $("adv_any").prop("checked", false);

    }
    else{
      $("adv_any").prop("checked", true);
      $("#adv_all").prop("checked", false);
    }
    types.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_type").append(option);
      if (TEMPLE.paramREC() && TEMPLE.paramREC().type) {
        $("#adv_type").val(TEMPLE.paramREC() ? TEMPLE.paramREC().type : "");
      }
    });
    media.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_media").append(option);
      if (TEMPLE.paramREC() && TEMPLE.paramREC().media) {
        $("#adv_media").val(TEMPLE.paramREC() ? TEMPLE.paramREC().media : "");
      }
    });
    formats.forEach(function (val) {
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_format").append(option);
      if (TEMPLE.paramREC() && TEMPLE.paramREC().format) {
        $("#adv_format").val(
          TEMPLE.paramREC() ? TEMPLE.paramREC().format : ""
        );

      }
    });

    video_resolutions.forEach(function(val){
      var option = document.createElement("option");
      $(option).val(val);
      $(option).text(decodeEntities(decodeEntities(val)));
      $("#adv_res").append(option);
    })

    music_resolutions.forEach(function(val){
        var option2 = document.createElement("option");
        $(option2).val(val);
        $(option2).text(decodeEntities(decodeEntities(val)));
        $("#adv_res").append(option2);
      })
  //});
    var option = document.createElement("option");
    $(option).val("Digital");
    $(option).text("Digital");
    $("#adv_res").append(option);
    var option2 = document.createElement("option");
    $(option2).val("Scan");
    $(option2).text("Scan");
    $("#adv_res").append(option2);
    if (TEMPLE.paramREC() && TEMPLE.paramREC().res) {
        $("#adv_res").val(TEMPLE.paramREC().res);
    }
}
