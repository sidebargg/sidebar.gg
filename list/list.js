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
    var cashtags = [];
    list.items.forEach(function (item) {
        var row = element("div", "row", "");
        var ticker = item.s.indexOf(":") >= 0 ? item.s.slice(item.s.indexOf(":") + 1) : item.s;
        var label = item.n && item.o ? item.o : ticker;
        row.appendChild(element("span", "symbol", label));
        row.appendChild(element("span", "name", item.n || ""));
        rows.appendChild(row);
        if (!item.o && /^[A-Z0-9._\-]{1,16}$/.test(ticker)) { cashtags.push("$" + ticker); }
    });
    rows.hidden = false;

    var copyTags = document.getElementById("copy-tags");
    if (copyTags && cashtags.length && navigator.clipboard) {
        copyTags.hidden = false;
        copyTags.addEventListener("click", function () {
            navigator.clipboard.writeText(cashtags.join(" ")).then(function () {
                copyTags.textContent = "Copied!";
                setTimeout(function () { copyTags.textContent = "Copy tickers"; }, 2000);
            }, function () {});
        });
    }

    var open = document.getElementById("open");
    var note = document.getElementById("note");
    var agent = navigator.userAgent;
    // An iPad says it is a Mac; its touch screen says otherwise.
    var onPhone = /iPhone|iPad|iPod|Android/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1);
    if (onPhone) {
        // Sidebar is a Mac app: a phone has nothing to open the list with, and its browser
        // answers an app link with an error. The link goes to the Mac instead, through the
        // phone's own share sheet, clipboard, or email fallback where an in-app browser blocks both.
        open.textContent = "Send to your Mac";
        open.href = "#";
        open.setAttribute("role", "button");
        note.textContent = "Sidebar is a free Mac app. Send this link to your Mac and open it there to add the list.";
        open.addEventListener("click", function (event) {
            event.preventDefault();
            var page = { title: document.title, url: location.href };
            var fallbackMail = function () {
                location.href = "mailto:?subject=" + encodeURIComponent(document.title) + "&body=" + encodeURIComponent(location.href);
            };
            var tryClipboard = function () {
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(page.url).then(function () {
                        note.textContent = "Link copied. Open it on your Mac to add the list.";
                    }, fallbackMail);
                } else {
                    fallbackMail();
                }
            };
            if (navigator.share) {
                navigator.share(page).catch(function (error) {
                    if (error && error.name === "AbortError") { return; }
                    tryClipboard();
                });
            } else {
                tryClipboard();
            }
        });
    } else {
        open.href = appLink(list);
    }
    open.hidden = false;
    note.hidden = false;
}());
