$(document).on("click", "#mobile_menu", function(e){
	e.preventDefault()
	$("aside").slideToggle(333);
})

$(document).on("TEMPEST", function(){
	if($(window).width() < 1080) 
		$("aside").hide(333);
})

$(window).on("resize", function(){
	if($(window).width() < 1080){
		$("aside").fadeOut(1337);
	}
	else{
		$("aside").slideDown(1337);
	}
})