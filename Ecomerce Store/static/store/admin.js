(function () {
    const isOrderList = window.location.pathname.includes("/admin/store/order/");
    const isProductList = window.location.pathname.includes("/admin/store/product/");
    const resultList = document.querySelector("#result_list");

    if ((!isOrderList && !isProductList) || !resultList) {
        return;
    }

    const content = document.querySelector("#content-main");
    const note = document.createElement("p");
    const livePanel = document.createElement("section");
    let secondsLeft = 20;

    note.className = "admin-refresh-note";
    livePanel.className = "admin-live-panel";
    content.prepend(livePanel);
    content.prepend(note);

    function hasFocusedEditor() {
        const active = document.activeElement;
        return active && resultList.contains(active) && ["SELECT", "INPUT", "TEXTAREA"].includes(active.tagName);
    }

    function updateNote() {
        const label = isProductList ? "Products" : "Orders";
        const action = isProductList ? "Stock and availability can be updated directly in this table." : "Status can be updated directly in this table.";

        note.textContent = hasFocusedEditor()
            ? `Auto-refresh paused while you edit ${label.toLowerCase()}.`
            : `${label} auto-refresh in ${secondsLeft}s. ${action}`;
    }

    function renderLivePanel(data) {
        const cards = isProductList
            ? [
                ["Total products", data.total || 0],
                ["Active", data.active || 0],
                ["Low stock", data.lowStock || 0],
                ["Out of stock", data.outOfStock || 0],
                ["Units in stock", data.totalUnits || 0],
            ]
            : null;

        if (cards) {
            livePanel.innerHTML = cards
                .map(([label, value]) => `<article class="admin-live-card"><span>${label}</span><strong>${value}</strong></article>`)
                .join("");
            return;
        }

        const counts = data.statusCounts || {};
        livePanel.innerHTML = [
            ["Total orders", data.total || 0],
            ["Pending", counts.pending || 0],
            ["Paid", counts.paid || 0],
            ["Shipped", counts.shipped || 0],
            ["Cancelled", counts.cancelled || 0],
        ]
            .map(([label, value]) => `<article class="admin-live-card"><span>${label}</span><strong>${value}</strong></article>`)
            .join("");
    }

    async function fetchOrderSummary() {
        try {
            const response = await fetch("live-feed/", {
                headers: { "X-Requested-With": "XMLHttpRequest" },
            });
            if (!response.ok) {
                return;
            }
            renderLivePanel(await response.json());
        } catch (error) {
            livePanel.innerHTML = "";
        }
    }

    function markEditableRows() {
        document.querySelectorAll("#result_list tbody tr").forEach((row) => {
            row.dataset.orderStatus = "";
            const select = row.querySelector('select[name$="-status"]');
            if (select) {
                row.dataset.orderStatus = select.value;
            }
        });
    }

    document.addEventListener("change", (event) => {
        if (event.target.matches('select[name$="-status"], input[name$="-stock"], input[name$="-is_active"]')) {
            markEditableRows();
        }
    });

    markEditableRows();
    updateNote();
    fetchOrderSummary();
    window.setInterval(fetchOrderSummary, 8000);

    window.setInterval(() => {
        if (hasFocusedEditor()) {
            updateNote();
            return;
        }

        secondsLeft -= 1;
        if (secondsLeft <= 0) {
            window.location.reload();
            return;
        }

        updateNote();
    }, 1000);
})();
