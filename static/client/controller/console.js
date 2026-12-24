$(document).ready(function () {
	$("body").on("mouseenter", "a.TEMPEST", function () {
		const $target = $("h1 a");
		if (!$target.length) return;
		const classes = (this.className || "").trim();
		$target.attr("class", classes);
		$target.text($(this).text().substr(0, 40));
		$target.attr("href", $(this).attr('href'));
		const $el = $(this);

		if($el.hasClass("source")){
			color = "#007BFF";
		}
		else if ($el.hasClass("author")) {
			color = "gold";
		} else if ($el.hasClass("class")) {
			color = "cyan";
		} else if ($el.hasClass("publisher")) {
			color = "palevioletred";
		}

		$("h1 a").css("color", color, "important");
	
		$target.css('text-shadow', "none", "important");

	});
});