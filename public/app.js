document.addEventListener('DOMContentLoaded', () => {
    const groceryForm = document.getElementById('groceryForm');
    const inventoryContainer = document.getElementById('inventoryContainer');

    async function loadFridgeInventory() {
        try {
            const res = await fetch('/api/inventory');
            const items = await res.json();
            renderInventory(items);
        } catch (err) {
            console.error("Failed to connect to pantry monitoring datastore:", err);
        }
    }

    function renderInventory(items) {
        inventoryContainer.innerHTML = '';

        if (items.length === 0) {
            inventoryContainer.innerHTML = `<p style="color: var(--text-muted); text-align: center; padding: 2rem;">Your refrigerator is empty. Use the input form to restock groceries.</p>`;
            return;
        }

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'grocery-node';

            let badgeClass = "state-fresh";
            let statusText = `✅ Fresh (${item.daysLeft} days remaining)`;

            if (item.status === 'expired') {
                badgeClass = "state-danger";
                statusText = `🚨 Expired (${Math.abs(item.daysLeft)} days ago)`;
            } else if (item.status === 'critical') {
                badgeClass = "state-warning";
                statusText = item.daysLeft === 1 ? `⚠️ Cook Immediately (1 day left)` : `⚠️ Cook Immediately (Today)`;
            }

            card.innerHTML = `
                <div class="item-details">
                    <h3>${escapeHTML(item.itemName)}</h3>
                    <div class="date-row">
                        <span class="meta-tag">${item.category}</span>
                        Expires on: <strong>${item.expiryDate}</strong>
                    </div>
                    <span class="expiry-badge ${badgeClass}">${statusText}</span>
                </div>
                <div>
                    <button class="btn-consume" data-id="${item._id}">Used / Ate</button>
                </div>
            `;

            card.querySelector('.btn-consume').addEventListener('click', async () => {
                await consumeItem(item._id);
            });

            inventoryContainer.appendChild(card);
        });
    }

    async function consumeItem(id) {
        await fetch(`/api/inventory/${id}`, { method: 'DELETE' });
        loadFridgeInventory();
    }

    groceryForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
            itemName: document.getElementById('itemName').value,
            category: document.getElementById('category').value,
            expiryDate: document.getElementById('expiryDate').value
        };

        const res = await fetch('/api/inventory', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (res.ok) {
            groceryForm.reset();
            loadFridgeInventory();
        }
    });

    function escapeHTML(str) {
        return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

    loadFridgeInventory();
});