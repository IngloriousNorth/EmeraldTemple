$(document).on("TEMPLE", function() {
    let page = TEMPLE.pageREC();
    TEMPLE.render(page);
});

var TEMPLE = {
    _dir: "client/partials",
    _fade: false,
    _fadeTime: 1000,
    _helm: [],
    _page: "home",
    _pages: [],
    _default: "home",
    currentURL: new URL(window.location.href),

    count: 0,

    _syncCurrentURL: function() {
        this.currentURL = new URL(window.location.href);
        return this.currentURL;
    },

    _resolveRouteURL: function(origin = window.location.hash) {
        if (!origin) {
            return new URL(window.location.origin + window.location.pathname + "#" + this._default);
        }
        if (origin.startsWith("#")) {
            return new URL(window.location.origin + window.location.pathname + origin);
        }
        return new URL(origin, window.location.href);
    },

    initialize: function(options = {}, cb) {
        const {
            helm = [],
            defaultPage = "home",
            dir = "client/partials",
            fade = false,
            fadeTime = 3333,
            pages = []
        } = options;

        this._helm = helm;
        this._dir = dir;
        this._fade = fade;
        this._fadeTime = fadeTime;
        this._pages = pages;
        this._default = defaultPage;
        this._syncCurrentURL();

        var that = this;

        window.addEventListener("popstate", () => {
            const routeURL = that._resolveRouteURL(window.location.href);
            const target = that.pageREC();
            const paramsChanged = that.currentURL.search !== routeURL.search || that.currentURL.hash !== routeURL.hash;
            that._fromBack = true;
            that.currentURL = routeURL;

            if (that.currentPage !== target || paramsChanged) {
                $(document).trigger("TEMPLE");
            } else {
                that.helm(target, { fromBack: true });
            }
        });

        var currentHash = window.location.hash.split("?")[0].substring(1);
        var startingPage = currentHash || that._default;
        this._page = startingPage;

        $(document).trigger("TEMPLE");
        that.DOM();
        if (cb) cb();
    },

    route: function(origin = window.location.hash) {
        const routeURL = this._resolveRouteURL(origin);
        const targetHref = routeURL.pathname + routeURL.search + routeURL.hash;
        const urlChanged = this.currentURL.href !== routeURL.href;

        history.pushState({ path: targetHref }, "", targetHref);
        this.currentURL = routeURL;

        if (urlChanged) {
            $(document).trigger("TEMPLE");
        } else {
            const page = this._link_rec(origin).path || this._default;
            this.render(page);
        }
    },

    routeParams: function(newAnchor) {
        const currentHash = window.location.hash;
        const paramIndex = currentHash.indexOf("?");
        const params = paramIndex !== -1 ? currentHash.substring(paramIndex) : "";
        const base = newAnchor.startsWith("#") ? newAnchor : `#${newAnchor}`;

        this.route(base + params);
    },

    render: function(page) {
        var that = this;
        if (!page) page = this._default;

        this._pages.forEach(p => $("div." + p).hide());

        var $targetDiv = $("div." + page);
        const fromBack = Boolean(that._fromBack);
        that._fromBack = false;

        if ($targetDiv.children().length > 0) {
            that._visible_page(page);
            that.helm(page, { fromBack });
        } else {
            var fileTarget = page + ".html";
            $.get(this._dir + "/" + fileTarget, function(data) {
                $targetDiv.html(data);
                that._visible_page(page);
                that.helm(page, { fromBack });
            });
        }
    },

    helm: function(targetPage, options = {}) {
        this.currentPage = targetPage;

        this._helm.forEach((item) => {
            if (item.page === targetPage) {
                item.fn(targetPage, options);
            }
        });
    },

    DOM: function() {
        var that = this;
        if (this._isBound) return;

        $(document).off("click", "a.TEMPLE").on("click", "a.TEMPLE", function(e) {
            const $target = $(this);
            const href = $target.attr("href");

            if (!href || href === "#" || href.includes("undefined")) return;

            e.preventDefault();
            e.stopImmediatePropagation();

            var path = that._path($target);
            var params = that._params($target);

            if (path) {
                that.route("#" + path + params);
            }
        });

        this._isBound = true;
    },

    pageREC: function() {
        return this._link_rec(window.location.hash).path;
    },

    pageSet: function(page) {
        this._page = page;
    },

    paramREM: function(param) {
        if (!this.paramREC() || !(param in this.paramREC())) {
            return;
        }
        const parts = window.location.hash.split("?");
        const pathPart = parts[0];
        const searchPart = parts[1] || "";

        const params = new URLSearchParams(searchPart);
        params.delete(param);

        const newQuery = params.toString();
        const newHash = pathPart + (newQuery ? "?" + newQuery : "");
        const newUrl = window.location.protocol + "//" + window.location.host + window.location.pathname + newHash;

        window.history.replaceState(null, "", newUrl);
        this._syncCurrentURL();
    },

    paramSET: function(kvPairs, createNewEntry = false) {
        const parts = window.location.hash.split("?");
        const pathPart = parts[0] || "#";
        const searchPart = parts[1] || "";
        const params = new URLSearchParams(searchPart);

        for (const [key, value] of Object.entries(kvPairs)) {
            params.set(key, value);
        }
        const queryString = params.toString().replace(/\+/g, "%20");
        const newHash = pathPart + "?" + queryString;
        const newUrl = window.location.origin + window.location.pathname + newHash;

        if (createNewEntry) {
            window.history.pushState({ path: newUrl }, "", newUrl);
        } else {
            window.history.replaceState({ path: newUrl }, "", newUrl);
        }
        this._syncCurrentURL();
    },

    paramREC: function() {
        var search = window.location.hash.split("?")[1];
        if (!search) return undefined;
        var pairs = search.split("&");
        var result = {};
        pairs.forEach(function(pair) {
            if (!pair) return;
            var eqIdx = pair.indexOf("=");
            var key = eqIdx === -1 ? pair : pair.slice(0, eqIdx);
            var rawVal = eqIdx === -1 ? "" : pair.slice(eqIdx + 1);
            key = decodeURIComponent(key);
            var val = decodeURIComponent(rawVal.replace(/\+/g, " "));

            if (Object.prototype.hasOwnProperty.call(result, key)) {
                if (Array.isArray(result[key])) {
                    result[key].push(val);
                } else {
                    result[key] = [result[key], val];
                }
            } else {
                result[key] = val;
            }
        });
        return result;
    },

    _link_rec: function(origin) {
        var parts = origin.split("?");
        var pathPart = parts[0].split("#");
        return {
            path: pathPart[1] || "",
            params: parts[1] || ""
        };
    },

    _visible_page: function(path) {
        if (!path) path = this._default;
        var target = $("div." + path);
        this._fade ? target.fadeIn(this._fadeTime) : target.show();
    },

    _invisible_page: function(page) {
        $(".TEMPLE div." + page).hide();
    },

    _show_div: function(path) {
        this._visible_page(path);
    },

    _path: function(el) {
        const href = el.attr("href") || "";
        const content = href.startsWith("#") ? href.substring(1) : href;
        return content.split("?")[0];
    },

    _params: function(el) {
        const href = el.attr("href") || "";
        const parts = href.split("?");
        return parts.length > 1 ? "?" + parts[1] : "";
    }
};