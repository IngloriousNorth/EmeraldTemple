$(document).on("click", "#mobile_menu", function(e){
	e.preventDefault()
	$("div.TEMPLE").slideToggle();
})

$(document).on("TEMPLE", function(){
	if($(window).width() < 1080) 
		$("div.TEMPLE").show();
})

$(window).on("resize", function(){
	if($(window).width() < 1080){
		$("div.TEMPLE").show();
	}
})