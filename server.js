const express = require('express');
const Datastore = require('@seald-io/nedb');
const path = require('path');

const app = express();
const PORT = 3000;

const db = new Datastore({ filename: 'fridge_inventory.db', autoload: true });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Seed with default household groceries if the file is completely clean
db.count({}, (err, count) => {
    if (count === 0) {
        const today = new Date();
        const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
        const nextWeek = new Date(today); nextWeek.setDate(today.getDate() + 7);

        db.insert([
            { itemName: "Fresh Milk Carton", category: "Dairy", expiryDate: tomorrow.toISOString().split('T')[0] },
            { itemName: "Spinach Bunch", category: "Vegetables", expiryDate: today.toISOString().split('T')[0] },
            { itemName: "Greek Yogurt", category: "Dairy", expiryDate: nextWeek.toISOString().split('T')[0] }
        ]);
    }
});

// 1. GET all food inventory items paired with date-delta evaluations
app.get('/api/inventory', (req, res) => {
    db.find({}, (err, docs) => {
        if (err) return res.status(500).json({ error: err.message });

        const computedInventory = docs.map(item => {
            const today = new Date();
            today.setHours(0,0,0,0);
            const expDate = new Date(item.expiryDate);
            expDate.setHours(0,0,0,0);

            // Calculate exact days remaining
            const timeDifference = expDate.getTime() - today.getTime();
            const daysLeft = Math.ceil(timeDifference / (1000 * 60 * 60 * 24));

            let status = "fresh"; // Safe zone
            if (daysLeft <= 0) status = "expired";
            else if (daysLeft <= 2) status = "critical"; // Must cook immediately

            return { ...item, daysLeft, status };
        });

        // Sort so critical and expired items show first
        computedInventory.sort((a, b) => a.daysLeft - b.daysLeft);
        res.json(computedInventory);
    });
});

// 2. POST log a brand new grocery item purchase
app.post('/api/inventory', (req, res) => {
    const { itemName, category, expiryDate } = req.body;
    if (!itemName || !category || !expiryDate) {
        return res.status(400).json({ error: "Missing required grocery metadata values." });
    }

    const newItem = {
        itemName: itemName.trim(),
        category,
        expiryDate,
        createdAt: new Date()
    };

    db.insert(newItem, (err, doc) => {
        if (err) return res.status(500).json({ error: err.message });
        res.status(201).json(doc);
    });
});

// 3. DELETE remove an item because it was cooked/consumed
app.delete('/api/inventory/:id', (req, res) => {
    db.remove({ _id: req.params.id }, {}, (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ message: "Item cleared from inventory log partition." });
    });
});

app.listen(PORT, () => console.log(`FridgePulse inventory hub monitoring kitchen inputs on http://localhost:${PORT}`));