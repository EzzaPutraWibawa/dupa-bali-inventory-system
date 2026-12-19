const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());

const PRODUCT_SERVICE_URL =
    process.env.PRODUCT_SERVICE_URL || "http://localhost:3001";
const SALES_SERVICE_URL =
    process.env.SALES_SERVICE_URL || "http://localhost:3002";

app.get("/reports/summary", async (req, res) => {
    try {
        const [prodRes, salesRes] = await Promise.all([
            fetch(`${PRODUCT_SERVICE_URL}/products`),
            fetch(`${SALES_SERVICE_URL}/sales`)
        ]);

        const products = prodRes.ok ? await prodRes.json() : [];
        const sales = salesRes.ok ? await salesRes.json() : [];

        const lowStock = products.filter(p => p.stock <= (p.minStock ?? 15)).length;
        const normalStock = products.length - lowStock;
        const revenue = sales.reduce((sum, s) => sum + (Number(s.total) || 0), 0);
        const avgTransaction = sales.length > 0 ? Math.round(revenue / sales.length) : 0;

        res.json({
            totalProducts: products.length,
            lowStock,
            normalStock,
            totalSales: sales.length,
            revenue,
            avgTransaction
        });
    } catch (err) {
        console.error("Report service error:", err);
        res.status(502).json({ message: "Gagal menyusun ringkasan laporan" });
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Report service running on port ${PORT}`);
});
