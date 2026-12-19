const express = require("express");
const cors = require("cors");

const fetch = (...args) =>
    import("node-fetch").then(({ default: fetch }) => fetch(...args));

const app = express();
app.use(cors());
app.use(express.json());

const PRODUCT_SERVICE_URL =
    process.env.PRODUCT_SERVICE_URL || "http://localhost:3001";

let sales = [];

app.get("/sales", (req, res) => {
    res.json(sales);
});

app.post("/sales", async (req, res) => {
    const { productId, quantity, customer, date } = req.body;
    const qty = Number(quantity);

    if (!productId || !Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ message: "Produk dan jumlah validasi wajib diisi" });
    }

    try {
        const productRes = await fetch(`${PRODUCT_SERVICE_URL}/products`);
        if (!productRes.ok) {
            return res.status(502).json({ message: "Gagal mengambil data produk" });
        }

        const products = await productRes.json();
        const product = products.find(p => p.id === Number(productId));

        if (!product) {
            return res.status(404).json({ message: "Produk tidak ditemukan" });
        }
        if (product.stock < qty) {
            return res.status(400).json({ message: "Stok tidak cukup" });
        }

        const updateRes = await fetch(`${PRODUCT_SERVICE_URL}/products/${product.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ stock: product.stock - qty })
        });
        if (!updateRes.ok) {
            return res.status(502).json({ message: "Gagal memperbarui stok produk" });
        }

        const sale = {
            id: Date.now(),
            productId: product.id,
            productName: product.name,
            customer: customer ? String(customer).trim() : "Pelanggan",
            quantity: qty,
            total: product.price * qty,
            date: date || new Date().toISOString().slice(0, 10),
            status: "Selesai"
        };

        sales.unshift(sale);
        res.status(201).json(sale);
    } catch (err) {
        console.error("Sales service error:", err);
        res.status(502).json({ message: "Layanan produk tidak tersedia" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Sales service running on port ${PORT}`);
});
