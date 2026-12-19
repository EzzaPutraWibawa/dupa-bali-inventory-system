const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

let products = [
    {
        id: 1,
        sku: "DUPA-001",
        name: "Dupa Sandalwood Premium",
        category: "Premium",
        price: 50000,
        stock: 100,
        minStock: 20,
        unit: "box",
        supplier: "UD Bali Harum"
    },
    {
        id: 2,
        sku: "DUPA-002",
        name: "Dupa Cendana Bali",
        category: "Regular",
        price: 35000,
        stock: 50,
        minStock: 15,
        unit: "box",
        supplier: "Sentra Dupa Gianyar"
    }
];

app.get("/products", (req, res) => {
    res.json(products);
});

app.post("/products", (req, res) => {
    const { name, sku, category, price, stock, minStock, supplier, unit } = req.body;
    if (!name || price === undefined || stock === undefined) {
        return res.status(400).json({ message: "Nama, harga, dan stok wajib diisi" });
    }

    const newProduct = {
        id: Date.now(),
        sku: sku || `DUPA-${String(products.length + 1).padStart(3, "0")}`,
        name: String(name).trim(),
        category: category || "Regular",
        price: Number(price),
        stock: Number(stock),
        minStock: minStock !== undefined ? Number(minStock) : 15,
        unit: unit || "box",
        supplier: supplier || "-"
    };

    products.push(newProduct);
    res.status(201).json(newProduct);
});

app.put("/products/:id", (req, res) => {
    const id = Number(req.params.id);
    const existing = products.find(p => p.id === id);
    if (!existing) {
        return res.status(404).json({ message: "Produk tidak ditemukan" });
    }

    const allowed = ["name", "sku", "category", "price", "stock", "minStock", "supplier", "unit"];
    const updated = { ...existing };
    for (const key of allowed) {
        if (req.body[key] !== undefined) {
            updated[key] = ["price", "stock", "minStock"].includes(key)
                ? Number(req.body[key])
                : req.body[key];
        }
    }

    products = products.map(p => (p.id === id ? updated : p));
    res.json({ message: "Produk berhasil diperbarui", product: updated });
});

app.delete("/products/:id", (req, res) => {
    const id = Number(req.params.id);
    const exists = products.some(p => p.id === id);
    if (!exists) {
        return res.status(404).json({ message: "Produk tidak ditemukan" });
    }

    products = products.filter(p => p.id !== id);
    res.json({ message: "Produk berhasil dihapus" });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Product service running on port ${PORT}`);
});
