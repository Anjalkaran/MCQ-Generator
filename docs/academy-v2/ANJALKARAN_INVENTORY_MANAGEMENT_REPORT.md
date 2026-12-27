# ANJALKARAN — INVENTORY MANAGEMENT REPORT (D2.2)

**Status:** **Staging Verified (`web:v28`) + Concurrency-Safe Stock Reservations Preserved**

- Transactional stock reservations (`bookStockReservations`, `BOOKSTORE_RESERVATION_TTL_MS = 15 min`) prevent overselling (`409 INSUFFICIENT_STOCK`).
- Failed or expired checkouts release `reservedQuantity` atomically (`releaseBookStockReservation`).
- `bookInventoryLogs` tracks stock deductions, manual adjustments, and refund inventory restoration (`restoreInventory` in `/api/admin/refunds`).
- Low-stock alerts (`stockQuantity <= lowStockThreshold`) remain visible in `BookstoreManagement`.
