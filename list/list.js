// Shows the list a link holds and hands it to the app. The link is someone else's writing,
// so nothing in it is trusted: every piece is checked, cut to length and shown as plain
// text, and the app checks it all again before showing it.
(function () {
    "use strict";

    var LIMIT = 40; // The most tickers the app takes from one link.
    var SYMBOL = /^[A-Z0-9._^=!\/:\-]{1,100}$/;
    var FEED = /^[a-z]{1,20}:[A-Za-z0-9._^=!\/:\-]{1,120}$/;

    // One line of plain text, no longer than `limit`.
    function line(value, limit) {
        var cleaned = value.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, "").trim();
        return cleaned ? cleaned.slice(0, limit) : null;
    }

    function decode(text) {
        try { return decodeURIComponent(text); } catch (error) { return null; }
    }

    function read(fragment) {
        var name = null, items = [];
        if (fragment.length > 20000) { return { name: null, items: [] }; }
        fragment.split("&").forEach(function (pair) {
            var cut = pair.indexOf("=");
            if (cut < 0) { return; }
            var key = pair.slice(0, cut), value = decode(pair.slice(cut + 1));
            if (value === null) { return; }
            var last = items[items.length - 1];
            if (key === "name") {
                name = line(value, 40);
            } else if (key === "s") {
                var symbol = value.trim().toUpperCase();
                // What follows describes this one, so a bad one still takes its place.
                items.push(SYMBOL.test(symbol) ? { s: symbol } : null);
            } else if (last && key === "n") {
                last.n = line(value, 90);
            } else if (last && key === "f") {
                if (FEED.test(value)) { last.f = value; }
            } else if (last && key === "o") {
                last.o = line(value, 60);
            }
        });
        return { name: name, items: items.filter(Boolean).slice(0, LIMIT) };
    }

    function appLink(list) {
        var parts = [];
        function add(key, value) { if (value) { parts.push(key + "=" + encodeURIComponent(value)); } }
        add("name", list.name);
        list.items.forEach(function (item) {
            add("s", item.s);
            add("n", item.n);
            add("f", item.f);
            add("o", item.o);
        });
        return "sidebar://list?" + parts.join("&");
    }

    function element(tag, className, text) {
        var node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
    }

    var list = read(location.hash.replace(/^#/, ""));
    var title = document.getElementById("title");
    var summary = document.getElementById("summary");

    if (!list.items.length) {
        title.textContent = "This link doesn't hold a list";
        summary.textContent = "It may have been cut short when it was copied. Ask for it again, or copy it from Sidebar with Copy Link.";
        return;
    }

    var count = list.items.length;
    title.textContent = list.name || "A shared list";
    document.title = (list.name || "A shared list") + " · Sidebar";
    summary.textContent = count === 1 ? "One ticker, shared from Sidebar." : count + " tickers, shared from Sidebar.";

    var rows = document.getElementById("rows");
    list.items.forEach(function (item) {
        var row = element("div", "row", "");
        var ticker = item.s.indexOf(":") >= 0 ? item.s.slice(item.s.indexOf(":") + 1) : item.s;
        row.appendChild(element("span", "symbol", item.n && item.o ? item.o : ticker));
        row.appendChild(element("span", "name", item.n || ""));
        rows.appendChild(row);
    });
    rows.hidden = false;

    var open = document.getElementById("open");
    open.href = appLink(list);
    open.hidden = false;
    document.getElementById("note").hidden = false;
}());
