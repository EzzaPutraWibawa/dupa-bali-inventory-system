# Dupa Bali — Inventory & Sales Management System

Aplikasi manajemen inventori dan penjualan untuk UMKM Dupa Bali dengan arsitektur **3 backend microservice (Node.js + Express)** dan **Frontend web minimalis** berbasis Vanilla JavaScript.

- **Peran Saya:** Solo Developer — mengerjakan secara mandiri perancangan antarmuka frontend minimalis, implementasi interaksi Fetch API, serta integrasi 3 layanan REST API (produk, penjualan, dan laporan).

## Arsitektur Layanan

```mermaid
flowchart LR
    FE["Frontend (localhost:8002)"] -->|"GET/POST/PUT/DELETE :3001"| PS["product-services (:3001)"]
    FE -->|"GET/POST :3002"| SS["sales-service (:3002)"]
    FE -->|"GET :3003"| RS["report-service (:3003)"]
    SS -->|"GET/PUT /products"| PS
    RS -->|"GET /products & /sales"| PS & SS
```

## Fitur Utama
- **Produk & Stok (`product-services`):** CRUD katalog produk (`GET`, `POST`, `PUT`, `DELETE /products`), pencarian SKU/nama, filter kategori, dan indikator stok menipis.
- **Penjualan (`sales-service`):** Pencatatan transaksi keluar (`GET`, `POST /sales`) yang otomatis memvalidasi dan mengurangi stok pada `product-services`.
- **Laporan (`report-service`):** Ringkasan metrik penjualan dan persediaan secara dinamis (`GET /reports/summary`), serta fitur **Ekspor CSV** dari sisi Frontend.
- **UI Minimalis:** Desain putih bersih, navigasi tab horizontal, ikon SVG monokrom, serta notifikasi toast non-blocking.

## Tech Stack
- **Backend:** Node.js, Express.js, CORS, `node-fetch`
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (Fetch API)
- **Containerization:** Dockerfile tersedia pada masing-masing service

## Menjalankan di Lokal
1. Pasang dependensi pada setiap service:
   ```powershell
   cd product-services; npm install
   cd ..\sales-service; npm install
   cd ..\report-service; npm install
   ```
2. Jalankan masing-masing service di terminal terpisah:
   ```powershell
   # Terminal 1 - Product Service
   $env:PORT="3001"; cd product-services; node server.js

   # Terminal 2 - Sales Service
   $env:PORT="3002"; $env:PRODUCT_SERVICE_URL="http://localhost:3001"; cd sales-service; node server.js

   # Terminal 3 - Report Service
   $env:PORT="3003"; $env:PRODUCT_SERVICE_URL="http://localhost:3001"; $env:SALES_SERVICE_URL="http://localhost:3002"; cd report-service; node server.js

   # Terminal 4 - Frontend
   python -m http.server 8002 --directory Frontend
   ```
3. Buka `http://localhost:8002/` di browser.
