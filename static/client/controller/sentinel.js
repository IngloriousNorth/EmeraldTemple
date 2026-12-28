function processMahoo(){
    $.get("/mahoo", function(data){
      console.log(data);
        const uuid = data.uuid;
        const label = data.label.toLowerCase();
        TEMPLE.route("#node?label=" + label + "&uuid=" + uuid);
        $("body").css('cursor','pointer');
    })
}

function processSentinel(){
	$.post("/sentinel/" + TEMPLE.paramREC().uuid, {obelisk : JSON.stringify(cb_scribe.obelisk)}, function(data){

	  if(data.mermaid){
	  	cb_scribe.mermaid = true;
	  }
	  else{
	  	cb_scribe.mermaid = false;
	  }
	  
      const uuid = data.uuid;

      try {
        var gong = new Audio("/sound/ancient_egypt_consummated.mp3");
        gong.play().catch(function () {});
      } catch (_) {}

      TEMPLE.route(`#node?uuid=${uuid}&from_mermaid=${cb_scribe.mermaid}&label=${data.label}`)

      $('body').css('cursor', "pointer");
    })
}

function processForce(){ //illocutionary force
  $(".sentinel").empty();
  cb_scribe.obelisk.forEach(function(sol){
    setTimeout(function(){
      const html = $(".sentinel").html();
      $(".sentinel").html(sol.html_entity + html)
    },0) 
  })
}


function processGlyph(){
	if(TEMPLE.paramREC().uuid === "undefined")
		return;

	$.get("/aten/" + TEMPLE.paramREC().uuid, function(data){
	  const aten = data.aten;

	  if(!aten)
	  	return

    if(data.aten._fields[0])
      $("#stupa").html(aten._fields[0].properties.html_entity)
      //insertObelisk({name : aten._fields[0].properties.name, html_entity : aten._fields[0].properties.html_entity});
      //processForce();

	});     
}

function processAbacus(d){
  try {
      var gong = new Audio("/sound/ancient_egypt.mp3");
      gong.play().catch(function () {});
    } catch (_) {}
  $.post("/abacus/" + TEMPLE.paramREC().uuid, {aten : d.name}, function(){
    initializeGraph();
    processGlyph();

  });
}
