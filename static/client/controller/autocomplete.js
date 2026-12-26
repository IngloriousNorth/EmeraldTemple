function headerAutocomplete(){
    $(document).keyup(function(e) {
        if (e.key === "Escape") {
            $(".autosuggestBox").hide();
        }
    });

    $(document).mouseup(function(e) {
        var container = $(".autosuggestBox");
        if (!container.is(e.target) && container.has(e.target).length === 0) {
            container.hide();
        }
    });

    $(".search_sources_input, .search_authors_input, .search_classes_input, .search_publishers_input").on("focus", function() {
        var val = $(this).val();
        if (val.length > 0) {
            $(this).autocomplete("search", val.split(",").pop().trim());
        }
    });

    // --- SOURCES (black) ---
    $(".search_sources_input").each(function() {
        var instance = $(this).autocomplete({
            scroll: true,
            source: function( request, response ) {
                $.ajax({
                    data: { term: request.term },
                    url: '/search?field=search_sources',
                    type: "get",
                    success: function(data) {
                        response($.map(data, function(item) {
                            return { label: decodeEntities(decodeEntities(item.label)), value: item.value };
                        }));
                    }
                });
            },
            select: function(event, ui){
                $(".search_sources_input").val("");
                $(".mobile_menu").hide();
                TEMPEST.route("#node?label=source&uuid=" + ui.item.value);
                return false;
            }
        }).autocomplete("instance");

        if (instance) {
            instance._renderItem = (ul, item) => $("<li>").append(`<div class="ui-menu-item-wrapper" style="color: #007BFF !important;">${item.label}</div>`).appendTo(ul);
        }
    });

    // --- AUTHORS (Gold) ---
    $(".search_authors_input").each(function() {
        var instance = $(this).autocomplete({
            scroll: true,
            source: function( request, response ) {
                $.ajax({
                    data: { term: request.term.split(",")[0] },
                    url: '/search?field=search_authors',
                    type: "get",
                    success: function(data) {
                        response($.map(data, function(item) {
                            return { label: decodeEntities(decodeEntities(item.label)), value: item.value };
                        }));
                    }
                });
            },
            select: function(event, ui){
                $(".search_authors_input").val("");
                TEMPEST.route("#node?label=author&uuid=" + ui.item.value);
                return false;
            }
        }).autocomplete("instance");

        if (instance) {
            instance._renderItem = (ul, item) => $("<li>").append(`<div class="ui-menu-item-wrapper" style="color: gold !important;">${item.label}</div>`).appendTo(ul);
        }
    });

    // --- CLASSES (Cyan) ---
    $(".search_classes_input").each(function() {
        var instance = $(this).autocomplete({
            scroll: true,
            source: function( request, response ) {
                let terms = request.term.split(",");
                let term = terms[terms.length - 1].trim();
                $.ajax({
                    data: { term: term },
                    url: '/search?field=search_classes',
                    type: "get",
                    success: function(data) {
                        response($.map(data, function(item) {
                            return { label: decodeEntities(decodeEntities(item.label)), value: item.value };
                        }));
                    }
                });
            },
            select: function(event, ui){
                $(".mobile_menu").hide();
                $(".search_classes_input").val("");
                TEMPEST.route("#node?label=class&uuid=" + ui.item.value);
                return false;
            }
        }).autocomplete("instance");

        if (instance) {
            instance._renderItem = (ul, item) => $("<li>").append(`<div class="ui-menu-item-wrapper" style="color: cyan !important;">${item.label}</div>`).appendTo(ul);
        }
    });

    // --- PUBLISHERS (Dark Violet) ---
    $(".search_publishers_input").each(function() {
        var instance = $(this).autocomplete({
            scroll: true,
            source: function( request, response ) {
                $.ajax({
                    data: { term: request.term },
                    url: '/search?field=search_publishers',
                    type: "get",
                    success: function(data) {
                        response($.map(data, function(item) {
                            return { label: toTitleCase(decodeEntities(decodeEntities(item.label))), value: item.value };
                        }));
                    }
                });
            },
            select: function(event, ui){
                $(".search_publishers_input").val("");
                $(".mobile_menu").hide();
                TEMPEST.route("#node?label=publisher&uuid=" + encodeURIComponent(ui.item.value));
                return false;
            }
        }).autocomplete("instance");

        if (instance) {
            instance._renderItem = (ul, item) => $("<li>").append(`<div class="ui-menu-item-wrapper" style="color: palevioletred !important; font-weight: bold;">${item.label}</div>`).appendTo(ul);
        }
    });

}
