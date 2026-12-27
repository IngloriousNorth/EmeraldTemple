$(document).on("click", "#mobile_menu", function(e){
	e.preventDefault()
	$("div.TEMPEST").slideToggle(333);
})

$(document).on("TEMPEST", function(){
	if($(window).width() < 1080) 
		$("div.TEMPEST").show();
})

$(window).on("resize", function(){
	if($(window).width() < 1080){
		$("div.TEMPEST").show();
	}
})