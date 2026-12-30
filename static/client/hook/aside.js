$(document).on("click", "#mobile_menu", function(e){
	e.preventDefault()
	$("aside").slideToggle();
})

$(document).on("TEMPLE", function(){
	if($(window).width() < 1080) 
		$("aside").hide();
})

$(window).on("resize", function(){
	if($(window).width() >= 1080){
		$("aside").slideDown();
	}
	else{
		$("aside").hide();
	}
})

