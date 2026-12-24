$(document).ready(function () {
	$("body").on("mouseenter", "a.TEMPEST", function () {
		const $target = $("h1 a");
		if (!$target.length) return;
		const classes = (this.className || "").trim();
		$target.attr("class", classes);
		$target.text($(this).text().substr(0, 40));
		$target.attr("href", $(this).attr('href'));
		const $el = $(this);

		let color;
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

		$("h1 a").css("padding", "9px 0 0 0", "important")
		$("h1 a").css("color", color, "important");
		$("h1 a").css("height", "33px")
		$("h1 a").css('text-decoration', "underline");
		$("h1 a").css("font-size", "14px", "important");
		$target.css('text-shadow', "1px 1px goldenrod", "important");

	});
});