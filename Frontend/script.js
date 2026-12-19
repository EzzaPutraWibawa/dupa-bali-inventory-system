// ============================================
// API ENDPOINTS & STATE
// ============================================

const PRODUCT_API = "http://localhost:3001/products";
const SALES_API = "http://localhost:3002/sales";
const REPORT_API = "http://localhost:3003/reports/summary";

let products = [];
let sales = [];
let editingProductId = null;
let currentFilterCategory = "all";
let currentSearchTerm = "";

function normalizeProduct(p) {
    return {
        ...p,
        sku: p.sku || `DUPA-${String(p.id).padStart(3, "0")}`,
        category: p.category || (p.price >= 50000 ? "Premium" : "Regular"),
        minStock: p.minStock ?? 15,
        unit: p.unit || "box",
        supplier: p.supplier || "-"
    };
}

function normalizeSale(s) {
    const matched = products.find(p => p.id === s.productId);
    return {
        ...s,
        date: (s.date || "").slice(0, 10),
        product: s.productName || s.product || (matched ? matched.name : `Produk #${s.productId}`),
        customer: s.customer || "Pelanggan",
        status: s.status || "Selesai"
    };
}

function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function showToast(message, isError = false) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast${isError ? " toast-error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.remove();
    }, 3200);
}

async function loadInitialData() {
    try {
        const [prodRes, salesRes] = await Promise.all([
            fetch(PRODUCT_API),
            fetch(SALES_API)
        ]);
        if (prodRes.ok) {
            const rawProducts = await prodRes.json();
            products = rawProducts.map(normalizeProduct);
        }
        if (salesRes.ok) {
            const rawSales = await salesRes.json();
            sales = rawSales.map(normalizeSale);
        }
    } catch (err) {
        console.error("Gagal mengambil data dari layanan lokal:", err);
        showToast("Gagal memuat data dari server lokal", true);
    }

    updateDashboard();
    renderProducts();
    renderSales();
    await updateReports();
}

// ============================================
// INITIALIZATION
// ============================================

document.addEventListener("DOMContentLoaded", function () {
    initializeTabs();
    initializeFilters();
    initializeButtons();
    loadInitialData();

    const saleDateInput = document.getElementById("sale-date");
    if (saleDateInput) {
        saleDateInput.valueAsDate = new Date();
    }
});

function initializeButtons() {
    const btnAddProduct = document.getElementById("btn-add-product");
    const btnSaveProduct = document.getElementById("btn-save-product");
    const btnCancelProduct = document.getElementById("btn-cancel-product");

    if (btnAddProduct) btnAddProduct.addEventListener("click", openProductModal);
    if (btnSaveProduct) btnSaveProduct.addEventListener("click", saveProduct);
    if (btnCancelProduct) btnCancelProduct.addEventListener("click", closeProductModal);

    const btnAddSale = document.getElementById("btn-add-sale");
    const btnSaveSale = document.getElementById("btn-save-sale");
    const btnCancelSale = document.getElementById("btn-cancel-sale");

    if (btnAddSale) btnAddSale.addEventListener("click", openSaleModal);
    if (btnSaveSale) btnSaveSale.addEventListener("click", saveSale);
    if (btnCancelSale) btnCancelSale.addEventListener("click", closeSaleModal);

    const btnExport = document.getElementById("btn-export-report");
    if (btnExport) btnExport.addEventListener("click", exportReportCsv);
}

// ============================================
// TAB NAVIGATION
// ============================================

function initializeTabs() {
    document.querySelectorAll(".tab-button").forEach(button => {
        button.addEventListener("click", function () {
            switchTab(this.getAttribute("data-tab"));
        });
    });
}

function switchTab(tabName) {
    document.querySelectorAll(".tab-button").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    document.querySelectorAll(".tab-content").forEach(content => {
        content.classList.toggle("active", content.id === tabName);
    });

    if (tabName === "dashboard") {
        updateDashboard();
    } else if (tabName === "products") {
        renderProducts();
    } else if (tabName === "sales") {
        renderSales();
    } else if (tabName === "reports") {
        updateReports();
    }
}

// ============================================
// DASHBOARD
// ============================================

function updateDashboard() {
    const stats = calculateStats();

    const statTotalProducts = document.getElementById("stat-total-products");
    const statLowStock = document.getElementById("stat-low-stock");
    const statTotalSales = document.getElementById("stat-total-sales");
    const statRevenue = document.getElementById("stat-revenue");

    if (statTotalProducts) statTotalProducts.textContent = stats.totalProducts;
    if (statLowStock) statLowStock.textContent = stats.lowStock;
    if (statTotalSales) statTotalSales.textContent = stats.totalSales;
    if (statRevenue) statRevenue.textContent = formatCurrency(stats.revenue);

    const alertDiv = document.getElementById("low-stock-alert");
    if (alertDiv) {
        if (stats.lowStock > 0) {
            alertDiv.style.display = "flex";
            document.getElementById("alert-message").textContent =
                `Terdapat ${stats.lowStock} produk dengan stok di bawah batas minimum.`;
        } else {
            alertDiv.style.display = "none";
        }
    }

    renderRecentSales();
}

function calculateStats() {
    const lowStockProducts = products.filter(p => p.stock <= p.minStock);
    const revenue = sales.reduce((sum, sale) => sum + (Number(sale.total) || 0), 0);

    return {
        totalProducts: products.length,
        lowStock: lowStockProducts.length,
        totalSales: sales.length,
        revenue
    };
}

function renderRecentSales() {
    const tbody = document.getElementById("recent-sales-tbody");
    if (!tbody) return;

    const recentSales = sales.slice(0, 5);
    if (recentSales.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:2rem;color:#9ca3af;">Belum ada transaksi penjualan</td></tr>';
        return;
    }

    tbody.innerHTML = recentSales
        .map(sale => `
            <tr>
                <td>${escapeHtml(sale.date)}</td>
                <td>${escapeHtml(sale.product)}</td>
                <td>${sale.quantity}</td>
                <td><strong>${formatCurrency(sale.total)}</strong></td>
                <td><span class="badge badge-success">${escapeHtml(sale.status)}</span></td>
            </tr>
        `)
        .join("");
}

// ============================================
// PRODUCTS CRUD
// ============================================

function initializeFilters() {
    const searchInput = document.getElementById("search-product");
    const filterSelect = document.getElementById("filter-category");

    if (searchInput) {
        searchInput.addEventListener("input", function (e) {
            currentSearchTerm = e.target.value;
            renderProducts();
        });
    }
    if (filterSelect) {
        filterSelect.addEventListener("change", function (e) {
            currentFilterCategory = e.target.value;
            renderProducts();
        });
    }
}

function getFilteredProducts() {
    return products.filter(product => {
        const term = currentSearchTerm.toLowerCase();
        const matchesSearch =
            product.name.toLowerCase().includes(term) ||
            product.sku.toLowerCase().includes(term);
        const matchesCategory =
            currentFilterCategory === "all" || product.category === currentFilterCategory;
        return matchesSearch && matchesCategory;
    });
}

function renderProducts() {
    const tbody = document.getElementById("products-tbody");
    if (!tbody) return;

    const filteredProducts = getFilteredProducts();
    if (filteredProducts.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:#9ca3af;">Tidak ada produk ditemukan</td></tr>';
        return;
    }

    tbody.innerHTML = filteredProducts
        .map(product => `
            <tr>
                <td><strong>${escapeHtml(product.sku)}</strong></td>
                <td>${escapeHtml(product.name)}</td>
                <td><span class="badge badge-neutral">${escapeHtml(product.category)}</span></td>
                <td>${formatCurrency(product.price)}</td>
                <td>${product.stock} ${escapeHtml(product.unit)}</td>
                <td>
                    ${product.stock <= product.minStock
                        ? '<span class="badge badge-danger">Stok Menipis</span>'
                        : '<span class="badge badge-success">Tersedia</span>'}
                </td>
                <td class="text-right">
                    <div class="action-group">
                        <button class="btn-action" onclick="editProduct(${product.id})">Edit</button>
                        <button class="btn-action btn-action-danger" onclick="deleteProduct(${product.id})">Hapus</button>
                    </div>
                </td>
            </tr>
        `)
        .join("");
}

function openProductModal() {
    editingProductId = null;
    document.getElementById("product-modal-title").textContent = "Tambah Produk";
    clearProductForm();
    document.getElementById("product-modal").classList.add("active");
}

function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;

    editingProductId = id;
    document.getElementById("product-modal-title").textContent = "Edit Produk";
    document.getElementById("product-name").value = product.name;
    document.getElementById("product-sku").value = product.sku;
    document.getElementById("product-category").value = product.category;
    document.getElementById("product-price").value = product.price;
    document.getElementById("product-stock").value = product.stock;
    document.getElementById("product-min-stock").value = product.minStock;
    document.getElementById("product-supplier").value = product.supplier;
    document.getElementById("product-modal").classList.add("active");
}
window.editProduct = editProduct;

async function saveProduct() {
    const formData = {
        name: document.getElementById("product-name").value.trim(),
        sku: document.getElementById("product-sku").value.trim(),
        category: document.getElementById("product-category").value,
        price: parseInt(document.getElementById("product-price").value, 10),
        stock: parseInt(document.getElementById("product-stock").value, 10),
        minStock: parseInt(document.getElementById("product-min-stock").value, 10) || 15,
        supplier: document.getElementById("product-supplier").value.trim() || "-",
        unit: "box"
    };

    if (!formData.name || !formData.sku || isNaN(formData.price) || isNaN(formData.stock)) {
        showToast("Mohon lengkapi nama, SKU, harga, dan stok", true);
        return;
    }

    try {
        if (editingProductId) {
            const res = await fetch(`${PRODUCT_API}/${editingProductId}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });
            if (!res.ok) throw new Error("Gagal memperbarui produk");
            const data = await res.json();
            const updated = normalizeProduct(data.product || { id: editingProductId, ...formData });
            products = products.map(p => (p.id === editingProductId ? updated : p));
            showToast("Produk berhasil diperbarui");
        } else {
            const res = await fetch(PRODUCT_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });
            if (!res.ok) throw new Error("Gagal menambah produk");
            const created = normalizeProduct(await res.json());
            products.push(created);
            showToast("Produk baru berhasil ditambahkan");
        }
    } catch (err) {
        console.error(err);
        showToast("Gagal menyimpan produk ke server", true);
        return;
    }

    closeProductModal();
    renderProducts();
    updateDashboard();
    await updateReports();
}

async function deleteProduct(id) {
    if (!confirm("Apakah Anda yakin ingin menghapus produk ini?")) return;

    try {
        const res = await fetch(`${PRODUCT_API}/${id}`, { method: "DELETE" });
        if (!res.ok) throw new Error("Gagal menghapus produk");
        products = products.filter(p => p.id !== id);
        showToast("Produk berhasil dihapus");
    } catch (err) {
        console.error(err);
        showToast("Gagal menghapus produk di server", true);
        return;
    }

    renderProducts();
    updateDashboard();
    await updateReports();
}
window.deleteProduct = deleteProduct;

function closeProductModal() {
    document.getElementById("product-modal").classList.remove("active");
    clearProductForm();
}

function clearProductForm() {
    document.getElementById("product-name").value = "";
    document.getElementById("product-sku").value = "";
    document.getElementById("product-category").value = "Regular";
    document.getElementById("product-price").value = "";
    document.getElementById("product-stock").value = "";
    document.getElementById("product-min-stock").value = "";
    document.getElementById("product-supplier").value = "";
}

// ============================================
// SALES
// ============================================

function renderSales() {
    const tbody = document.getElementById("sales-tbody");
    if (!tbody) return;

    if (sales.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:2rem;color:#9ca3af;">Belum ada penjualan tercatat</td></tr>';
        return;
    }

    tbody.innerHTML = sales
        .map(sale => `
            <tr>
                <td><strong>#${sale.id}</strong></td>
                <td>${escapeHtml(sale.date)}</td>
                <td>${escapeHtml(sale.product)}</td>
                <td>${escapeHtml(sale.customer)}</td>
                <td>${sale.quantity}</td>
                <td><strong>${formatCurrency(sale.total)}</strong></td>
                <td><span class="badge badge-success">${escapeHtml(sale.status)}</span></td>
            </tr>
        `)
        .join("");
}

function openSaleModal() {
    clearSaleForm();
    populateProductDropdown();
    document.getElementById("sale-modal").classList.add("active");
}

function populateProductDropdown() {
    const select = document.getElementById("sale-product");
    select.innerHTML = '<option value="">Pilih Produk</option>' +
        products.map(p => `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)} (Stok: ${p.stock})</option>`).join("");
}

async function saveSale() {
    const productName = document.getElementById("sale-product").value;
    const quantity = parseInt(document.getElementById("sale-quantity").value, 10);
    const customer = document.getElementById("sale-customer").value.trim();
    const date = document.getElementById("sale-date").value;

    if (!productName || isNaN(quantity) || quantity <= 0 || !customer || !date) {
        showToast("Mohon lengkapi semua data transaksi", true);
        return;
    }

    const product = products.find(p => p.name === productName);
    if (!product) {
        showToast("Produk tidak ditemukan", true);
        return;
    }
    if (product.stock < quantity) {
        showToast(`Stok tidak cukup (tersisa ${product.stock} ${product.unit})`, true);
        return;
    }

    try {
        const res = await fetch(SALES_API, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                productId: product.id,
                quantity,
                customer,
                date
            })
        });
        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            showToast(errData.message || "Gagal menyimpan transaksi", true);
            return;
        }
        const saved = await res.json();
        sales.unshift(normalizeSale(saved));
        product.stock -= quantity;
    } catch (err) {
        console.error(err);
        showToast("Tidak dapat terhubung ke layanan penjualan", true);
        return;
    }

    closeSaleModal();
    renderSales();
    renderProducts();
    updateDashboard();
    await updateReports();
    showToast("Penjualan berhasil dicatat");
}

function closeSaleModal() {
    document.getElementById("sale-modal").classList.remove("active");
    clearSaleForm();
}

function clearSaleForm() {
    document.getElementById("sale-product").value = "";
    document.getElementById("sale-quantity").value = "";
    document.getElementById("sale-customer").value = "";
    const dateInput = document.getElementById("sale-date");
    if (dateInput) dateInput.valueAsDate = new Date();
}

// ============================================
// REPORTS & CSV EXPORT
// ============================================

async function updateReports() {
    let summary = null;
    try {
        const res = await fetch(REPORT_API);
        if (res.ok) {
            summary = await res.json();
        }
    } catch (err) {
        console.error("Report service fallback ke kalkulasi lokal:", err);
    }

    const fallback = calculateStats();
    const totalProducts = summary?.totalProducts ?? fallback.totalProducts;
    const lowStock = summary?.lowStock ?? fallback.lowStock;
    const normalStock = summary?.normalStock ?? (totalProducts - lowStock);
    const totalSales = summary?.totalSales ?? fallback.totalSales;
    const revenue = summary?.revenue ?? fallback.revenue;
    const avgTransaction = summary?.avgTransaction ?? (totalSales > 0 ? Math.round(revenue / totalSales) : 0);

    const setEl = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setEl("report-transactions", totalSales);
    setEl("report-revenue", formatCurrency(revenue));
    setEl("report-avg", formatCurrency(avgTransaction));
    setEl("report-products", totalProducts);
    setEl("report-normal", normalStock);
    setEl("report-low", lowStock);

    renderTopProducts();
}

function renderTopProducts() {
    const container = document.getElementById("top-products-list");
    if (!container) return;

    if (products.length === 0) {
        container.innerHTML = '<p style="color:#9ca3af;font-size:0.875rem;">Belum ada data produk.</p>';
        return;
    }

    container.innerHTML = products
        .slice(0, 6)
        .map((product, index) => `
            <div class="top-product-item">
                <span class="top-product-name">${index + 1}. ${escapeHtml(product.name)}</span>
                <span class="top-product-stock">${product.stock} ${escapeHtml(product.unit)}</span>
            </div>
        `)
        .join("");
}

function exportReportCsv() {
    const rows = [["ID", "Tanggal", "Produk", "Pelanggan", "Jumlah", "Total", "Status"]];
    for (const s of sales) {
        rows.push([s.id, s.date, s.product, s.customer, s.quantity, s.total, s.status]);
    }
    const csvContent = rows
        .map(r => r.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","))
        .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "laporan-penjualan-dupa-bali.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Laporan CSV berhasil diunduh");
}

function formatCurrency(amount) {
    return "Rp " + Number(amount || 0).toLocaleString("id-ID");
}

window.onclick = function (event) {
    const productModal = document.getElementById("product-modal");
    const saleModal = document.getElementById("sale-modal");
    if (event.target === productModal) closeProductModal();
    if (event.target === saleModal) closeSaleModal();
};
