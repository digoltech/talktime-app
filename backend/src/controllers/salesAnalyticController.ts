import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

import { prisma } from '../configs/database';
import { successResponse } from '../utils/apiResponse';
import { buildExportPayload, type ExportFormat } from '../utils/exportFile';

const analyticsExportPrefixes: Record<string, string> = {
  DASHBOARD_OVERVIEW: 'dashboard-overview',
  SALES_SUMMARY: 'sales-summary',
  SALES_TRENDS: 'sales-trends',
  SALES_BY_MONTH: 'sales-by-month',
  SALES_BY_STORE: 'sales-by-store',
  STORE_BREAKDOWN: 'store-breakdown',
  SALES_BY_EMPLOYEE: 'sales-by-employee',
  SALES_BY_BRAND: 'sales-by-brand',
  INVENTORY_STATS: 'inventory-stats',
  OLD_PHONE_INVENTORY_STATS: 'old-phone-inventory-stats',
  LOW_STOCK_ALERTS: 'low-stock-alerts',
  OLD_PHONE_LIVE_STATUS: 'old-phone-live-status',
};

const normalizeExportValue = (value: unknown): string | number | boolean | null => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return JSON.stringify(value);
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return String(value);
};

export const exportSalesAnalyticsReport = async (req: Request, res: Response): Promise<void> => {
  try {
    const { format, reportType, rows } = req.body as {
      format?: ExportFormat;
      reportType?: string;
      rows?: unknown;
    };

    if (!format || !['csv', 'xlsx', 'json'].includes(format)) {
      res.status(400).json({ message: 'Invalid export format' });
      return;
    }

    if (!reportType || !analyticsExportPrefixes[reportType]) {
      res.status(400).json({ message: 'Invalid report type' });
      return;
    }

    if (!Array.isArray(rows)) {
      res.status(400).json({ message: 'Rows must be an array' });
      return;
    }

    const normalizedRows = rows
      .filter((row): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row))
      .map((row) =>
        Object.fromEntries(
          Object.entries(row).map(([key, value]) => [key, normalizeExportValue(value)])
        )
      );

    const payload = buildExportPayload(normalizedRows, format, analyticsExportPrefixes[reportType]);
    successResponse(res, payload, 'Analytics report exported successfully');
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getTotalSales = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate, inventoryType } = req.query as {
      startDate?: string;
      endDate?: string;
      inventoryType?: 'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY' | 'ALL';
    };

    const where: Prisma.SaleWhereInput = { isActive: true };

    // 🔹 Apply date filters
    if (startDate || endDate) {
      where.createdAt = {
        gte: startDate ? new Date(startDate) : undefined,
        lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
      };
    } else {
      // Default: today's sales
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(today.getDate() + 1);
      where.createdAt = { gte: today, lt: tomorrow };
    }

    // 🔹 Filter by inventoryType if provided
    if (inventoryType && inventoryType !== 'ALL') {
      where.inventoryType = inventoryType;
    }

    // 🔹 Fetch aggregated totals for all types
    const sales = await prisma.sale.findMany({
      where,
      select: { totalPrice: true, quantity: true, inventoryType: true },
    });

    if (!sales.length) {
      res.status(404).json({ message: 'No sales found for the specified period or type' });
      return;
    }

    // 🔹 Totals and breakdowns
    const totals = {
      totalSales: sales.length,
      totalRevenue: sales.reduce((a, s) => a + (s.totalPrice || 0), 0),
      totalQuantity: sales.reduce((a, s) => a + (s.quantity || 0), 0),
    };

    const byType = {
      NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
      OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
      OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
    };

    for (const sale of sales) {
      const saleType = sale.inventoryType;
      const type =
        saleType === 'NEW_PHONE' || saleType === 'OLD_PHONE' ? saleType : 'OTHER_INVENTORY';
      byType[type].revenue += sale.totalPrice || 0;
      byType[type].quantity += sale.quantity || 0;
      byType[type].sales += 1;
    }

    res.status(200).json({
      message: 'Total sales retrieved successfully',
      filter: {
        startDate: startDate || null,
        endDate: endDate || null,
        inventoryType: inventoryType || 'ALL',
      },
      totals,
      byType,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesTrends = async (req: Request, res: Response): Promise<void> => {
  try {
    const {
      interval = 'daily',
      startDate,
      endDate,
    } = req.query as {
      interval?: 'daily' | 'weekly' | 'monthly';
      startDate?: string;
      endDate?: string;
    };

    const where: Prisma.SaleWhereInput = { isActive: true };

    if (startDate || endDate) {
      where.createdAt = {
        gte: startDate ? new Date(startDate) : undefined,
        lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
      };
    }

    const sales = await prisma.sale.findMany({
      where,
      select: {
        createdAt: true,
        totalPrice: true,
        quantity: true,
        inventoryType: true,
      },
    });

    interface TrendStats {
      totalRevenue: number;
      totalQuantity: number;
      totalSales: number;
      label: string;
      byType: Record<string, { revenue: number; quantity: number; sales: number }>;
    }

    const trendMap = new Map<string, TrendStats>();

    for (const sale of sales) {
      const date = new Date(sale.createdAt);
      let key: string;
      let label: string;

      // 🔹 Grouping by interval
      if (interval === 'daily') {
        key = date.toISOString().split('T')[0];
        label = date.toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        });
      } else if (interval === 'weekly') {
        const firstDay = new Date(date);
        const lastDay = new Date(date);
        firstDay.setDate(date.getDate() - date.getDay());
        lastDay.setDate(firstDay.getDate() + 6);
        key = firstDay.toISOString().split('T')[0];
        label = `${firstDay.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}–${lastDay.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}`;
      } else {
        key = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
        label = date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
      }

      const existing = trendMap.get(key) || {
        totalRevenue: 0,
        totalQuantity: 0,
        totalSales: 0,
        label,
        byType: {},
      };

      // 🔹 Update totals
      existing.totalRevenue += sale.totalPrice || 0;
      existing.totalQuantity += sale.quantity || 0;
      existing.totalSales += 1;

      const type = sale.inventoryType || 'OTHER_INVENTORY';
      const typeStats = existing.byType[type] || { revenue: 0, quantity: 0, sales: 0 };

      typeStats.revenue += sale.totalPrice || 0;
      typeStats.quantity += sale.quantity || 0;
      typeStats.sales += 1;

      existing.byType[type] = typeStats;
      trendMap.set(key, existing);
    }

    const trends = Array.from(trendMap.entries()).map(([period, data]) => ({
      period,
      label: data.label,
      totalRevenue: data.totalRevenue,
      totalQuantity: data.totalQuantity,
      totalSales: data.totalSales,
      byType: {
        NEW_PHONE: data.byType.NEW_PHONE || { revenue: 0, quantity: 0, sales: 0 },
        OLD_PHONE: data.byType.OLD_PHONE || { revenue: 0, quantity: 0, sales: 0 },
        OTHER_INVENTORY: data.byType.OTHER_INVENTORY || { revenue: 0, quantity: 0, sales: 0 },
      },
    }));

    trends.sort((a, b) => new Date(a.period).getTime() - new Date(b.period).getTime());

    // 🔹 Global summary (optional)
    const totalSummary = trends.reduce(
      (acc, t) => {
        acc.totalRevenue += t.totalRevenue;
        acc.totalQuantity += t.totalQuantity;
        acc.totalSales += t.totalSales;

        for (const type of Object.keys(t.byType)) {
          const key = type as keyof typeof t.byType;
          acc.byType[key].revenue += t.byType[key].revenue;
          acc.byType[key].quantity += t.byType[key].quantity;
          acc.byType[key].sales += t.byType[key].sales;
        }

        return acc;
      },
      {
        totalRevenue: 0,
        totalQuantity: 0,
        totalSales: 0,
        byType: {
          NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
          OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
          OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
        },
      }
    );

    res.status(200).json({
      message: 'Sales trends retrieved successfully',
      interval,
      totalSummary,
      trends,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesByMonth = async (req: Request, res: Response): Promise<void> => {
  try {
    const { year, startMonth, endMonth, inventoryType } = req.query as {
      year: string;
      startMonth?: string;
      endMonth?: string;
      inventoryType?: 'NEW_PHONE' | 'OLD_PHONE' | 'OTHER_INVENTORY' | 'ALL';
    };

    const parsedYear = parseInt(year, 10);
    if (isNaN(parsedYear)) {
      res.status(400).json({ message: 'Invalid year provided' });
      return;
    }

    const start = startMonth ? parseInt(startMonth, 10) : 1;
    const end = endMonth ? parseInt(endMonth, 10) : 12;

    if (isNaN(start) || isNaN(end) || start < 1 || end > 12 || start > end) {
      res.status(400).json({ message: 'Invalid month range provided' });
      return;
    }

    const where: Prisma.SaleWhereInput = {
      isActive: true,
      createdAt: {
        gte: new Date(parsedYear, start - 1, 1),
        lte: new Date(parsedYear, end, 0, 23, 59, 59, 999),
      },
    };

    if (inventoryType && inventoryType !== 'ALL') {
      where.inventoryType = inventoryType;
    }

    const sales = await prisma.sale.findMany({
      where,
      select: { createdAt: true, totalPrice: true, quantity: true, inventoryType: true },
    });

    if (!sales.length) {
      res.status(404).json({ message: 'No sales found for the specified period or type' });
      return;
    }

    // 🔹 Group by month
    const monthlyMap = new Map<
      string,
      {
        totalRevenue: number;
        totalQuantity: number;
        totalSales: number;
        byType: Record<string, { revenue: number; quantity: number; sales: number }>;
      }
    >();

    for (const sale of sales) {
      const date = new Date(sale.createdAt);
      const key = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;

      const existing = monthlyMap.get(key) || {
        totalRevenue: 0,
        totalQuantity: 0,
        totalSales: 0,
        byType: {},
      };

      existing.totalRevenue += sale.totalPrice || 0;
      existing.totalQuantity += sale.quantity || 0;
      existing.totalSales += 1;

      const type = sale.inventoryType || 'OTHER_INVENTORY';
      const typeStats = existing.byType[type] || { revenue: 0, quantity: 0, sales: 0 };
      typeStats.revenue += sale.totalPrice || 0;
      typeStats.quantity += sale.quantity || 0;
      typeStats.sales += 1;
      existing.byType[type] = typeStats;

      monthlyMap.set(key, existing);
    }

    const monthlySales = Array.from(monthlyMap.entries()).map(([period, data]) => ({
      period,
      month: parseInt(period.split('-')[1], 10),
      year: parsedYear,
      totalRevenue: data.totalRevenue,
      totalQuantity: data.totalQuantity,
      totalSales: data.totalSales,
      byType: {
        NEW_PHONE: data.byType.NEW_PHONE || { revenue: 0, quantity: 0, sales: 0 },
        OLD_PHONE: data.byType.OLD_PHONE || { revenue: 0, quantity: 0, sales: 0 },
        OTHER_INVENTORY: data.byType.OTHER_INVENTORY || { revenue: 0, quantity: 0, sales: 0 },
      },
    }));

    monthlySales.sort((a, b) => a.month - b.month);

    res.status(200).json({
      message: 'Sales by month retrieved successfully',
      filter: {
        year: parsedYear,
        startMonth: start,
        endMonth: end,
        inventoryType: inventoryType || 'ALL',
      },
      sales: monthlySales,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesByStore = async (req: Request, res: Response): Promise<void> => {
  try {
    const { storeId } = req.params;
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    const where: Prisma.SaleWhereInput = {
      isActive: true,
      ...(startDate || endDate
        ? {
            createdAt: {
              gte: startDate ? new Date(startDate) : undefined,
              lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
            },
          }
        : {}),
    };

    if (storeId) {
      const parsedStoreId = parseInt(storeId, 10);
      if (isNaN(parsedStoreId)) {
        res.status(400).json({ message: 'Invalid store ID provided' });
        return;
      }

      where.storeId = parsedStoreId;
    }

    const sales = await prisma.sale.findMany({
      where,
      select: { storeId: true, totalPrice: true, quantity: true, inventoryType: true },
    });

    if (sales.length === 0) {
      res.status(404).json({ message: 'No sales found for the specified store or period' });
      return;
    }

    const storeMap = new Map<
      number,
      {
        totalRevenue: number;
        totalQuantity: number;
        totalSales: number;
        byType: Record<string, { revenue: number; quantity: number; sales: number }>;
      }
    >();

    for (const sale of sales) {
      const type = sale.inventoryType || 'OTHER_INVENTORY';
      const key = sale.storeId || 0;
      const existing = storeMap.get(key) || {
        totalRevenue: 0,
        totalQuantity: 0,
        totalSales: 0,
        byType: {
          NEW_PHONE: { revenue: 0, quantity: 0, sales: 0 },
          OLD_PHONE: { revenue: 0, quantity: 0, sales: 0 },
          OTHER_INVENTORY: { revenue: 0, quantity: 0, sales: 0 },
        },
      };

      existing.totalRevenue += sale.totalPrice || 0;
      existing.totalQuantity += sale.quantity || 0;
      existing.totalSales += 1;
      existing.byType[type].revenue += sale.totalPrice || 0;
      existing.byType[type].quantity += sale.quantity || 0;
      existing.byType[type].sales += 1;

      storeMap.set(key, existing);
    }

    const stores = await prisma.store.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    const result = Array.from(storeMap.entries()).map(([storeId, stats]) => ({
      storeId,
      storeName: stores.find((s) => s.id === storeId)?.name || 'Unknown Store',
      ...stats,
    }));

    res.status(200).json({
      message: storeId
        ? 'Sales by store retrieved successfully'
        : 'Sales by all stores retrieved successfully',
      totalStores: result.length,
      stores: result,
    });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error', error: (error as Error).message });
  }
};

export const getSalesByBrand = async (req: Request, res: Response): Promise<void> => {
  try {
    const { brandName } = req.params;
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    const dateFilter =
      startDate || endDate
        ? {
            createdAt: {
              gte: startDate ? new Date(startDate) : undefined,
              lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
            },
          }
        : {};

    // If a brand name is provided → fetch that specific brand’s sales
    if (brandName) {
      const where: Prisma.SaleWhereInput = {
        isActive: true,
        ...dateFilter,
        phoneVariant: {
          is: {
            newPhone: {
              is: {
                brand: { equals: brandName, mode: Prisma.QueryMode.insensitive },
              },
            },
          },
        },
      };

      const [totalSales, totalRevenue, totalQuantity] = await prisma.$transaction([
        prisma.sale.count({ where }),
        prisma.sale.aggregate({ where, _sum: { totalPrice: true } }),
        prisma.sale.aggregate({ where, _sum: { quantity: true } }),
      ]);

      if (totalSales === 0) {
        res.status(404).json({ message: `No sales found for brand '${brandName}'` });
        return;
      }

      res.status(200).json({
        message: 'Brand sales retrieved successfully',
        brand: brandName,
        totalSales,
        totalRevenue: totalRevenue._sum.totalPrice || 0,
        totalQuantity: totalQuantity._sum.quantity || 0,
      });
      return;
    }

    // Otherwise → fallback to all brands
    const allBrandSales = await prisma.sale.groupBy({
      by: ['phoneVariantId'],
      where: { isActive: true, ...dateFilter },
      _sum: { totalPrice: true, quantity: true },
      _count: { id: true },
    });

    if (allBrandSales.length === 0) {
      res.status(404).json({ message: 'No sales found for any brand in the given period' });
      return;
    }

    const variantIds = allBrandSales.map((b) => b.phoneVariantId).filter((id) => id !== null);

    const variants = await prisma.phoneVariant.findMany({
      where: { id: { in: variantIds as number[] } },
      select: {
        id: true,
        newPhone: { select: { brand: true } },
      },
    });

    const brandMap = new Map<
      string,
      { totalSales: number; totalRevenue: number; totalQuantity: number }
    >();

    for (const entry of allBrandSales) {
      const variant = variants.find((v) => v.id === entry.phoneVariantId);
      const name = variant?.newPhone?.brand || 'Unknown';
      const existing = brandMap.get(name) || { totalSales: 0, totalRevenue: 0, totalQuantity: 0 };
      brandMap.set(name, {
        totalSales: existing.totalSales + entry._count.id,
        totalRevenue: existing.totalRevenue + (entry._sum.totalPrice || 0),
        totalQuantity: existing.totalQuantity + (entry._sum.quantity || 0),
      });
    }

    const result = Array.from(brandMap.entries()).map(([brandName, stats]) => ({
      brandName,
      totalSales: stats.totalSales,
      totalRevenue: stats.totalRevenue,
      totalQuantity: stats.totalQuantity,
    }));

    res.status(200).json({
      message: 'Sales by all brands retrieved successfully',
      totalBrands: result.length,
      brands: result.sort((a, b) => b.totalRevenue - a.totalRevenue),
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesByAllBrands = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    const dateFilter =
      startDate || endDate
        ? {
            createdAt: {
              gte: startDate ? new Date(startDate) : undefined,
              lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
            },
          }
        : {};

    const brandSales = await prisma.sale.groupBy({
      by: ['phoneVariantId'],
      where: { isActive: true, ...dateFilter },
      _sum: { totalPrice: true, quantity: true },
      _count: { id: true },
    });

    if (brandSales.length === 0) {
      res.status(404).json({ message: 'No sales found for any brand in the given period' });
      return;
    }

    const variantIds = brandSales.map((b) => b.phoneVariantId).filter((id) => id !== null);

    const variants = await prisma.phoneVariant.findMany({
      where: { id: { in: variantIds as number[] } },
      select: {
        id: true,
        newPhone: { select: { brand: true } },
      },
    });

    const brandMap = new Map<
      string,
      { totalSales: number; totalRevenue: number; totalQuantity: number }
    >();

    for (const entry of brandSales) {
      const variant = variants.find((v) => v.id === entry.phoneVariantId);
      const brand = variant?.newPhone?.brand || 'Unknown';
      const existing = brandMap.get(brand) || { totalSales: 0, totalRevenue: 0, totalQuantity: 0 };
      brandMap.set(brand, {
        totalSales: existing.totalSales + entry._count.id,
        totalRevenue: existing.totalRevenue + (entry._sum.totalPrice || 0),
        totalQuantity: existing.totalQuantity + (entry._sum.quantity || 0),
      });
    }

    const result = Array.from(brandMap.entries()).map(([brandName, stats]) => ({
      brandName,
      totalSales: stats.totalSales,
      totalRevenue: stats.totalRevenue,
      totalQuantity: stats.totalQuantity,
    }));

    res.status(200).json({
      message: 'Sales by all brands retrieved successfully',
      startDate: startDate || null,
      endDate: endDate || null,
      totalBrands: result.length,
      brands: result.sort((a, b) => b.totalRevenue - a.totalRevenue),
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesByEmployee = async (req: Request, res: Response): Promise<void> => {
  try {
    const { employeeId } = req.params;
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    const dateFilter =
      startDate || endDate
        ? {
            createdAt: {
              gte: startDate ? new Date(startDate) : undefined,
              lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
            },
          }
        : {};

    if (employeeId) {
      const parsedEmployeeId = parseInt(employeeId, 10);
      if (isNaN(parsedEmployeeId)) {
        res.status(400).json({ message: 'Invalid employee ID provided' });
        return;
      }

      const employee = await prisma.user.findUnique({
        where: { id: parsedEmployeeId, isActive: true },
      });

      if (!employee) {
        res.status(404).json({ message: 'Employee not found or inactive' });
        return;
      }

      const [totalSales, totalRevenue, totalQuantity] = await prisma.$transaction([
        prisma.sale.count({
          where: { employeeId: parsedEmployeeId, isActive: true, ...dateFilter },
        }),
        prisma.sale.aggregate({
          where: { employeeId: parsedEmployeeId, isActive: true, ...dateFilter },
          _sum: { totalPrice: true },
        }),
        prisma.sale.aggregate({
          where: { employeeId: parsedEmployeeId, isActive: true, ...dateFilter },
          _sum: { quantity: true },
        }),
      ]);

      if (totalSales === 0) {
        res.status(404).json({ message: 'No sales found for the specified employee' });
        return;
      }

      res.status(200).json({
        message: 'Sales by employee retrieved successfully',
        employeeId: parsedEmployeeId,
        employeeName: employee.name,
        totalSales,
        totalRevenue: totalRevenue._sum.totalPrice || 0,
        totalQuantity: totalQuantity._sum.quantity || 0,
      });
      return;
    }

    // If no employeeId → fetch all employees’ sales
    const employeeSales = await prisma.sale.groupBy({
      by: ['employeeId'],
      where: { isActive: true, ...dateFilter },
      _sum: { totalPrice: true, quantity: true },
      _count: { id: true },
    });

    if (employeeSales.length === 0) {
      res.status(404).json({ message: 'No sales found for any employee in the given period' });
      return;
    }

    const employees = await prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    const result = employeeSales.map((entry) => {
      const emp = employees.find((e) => e.id === entry.employeeId);
      return {
        employeeId: entry.employeeId,
        employeeName: emp?.name || 'Unknown Employee',
        totalSales: entry._count.id,
        totalRevenue: entry._sum.totalPrice || 0,
        totalQuantity: entry._sum.quantity || 0,
      };
    });

    res.status(200).json({
      message: 'Sales by all employees retrieved successfully',
      startDate: startDate || null,
      endDate: endDate || null,
      totalEmployees: result.length,
      employees: result,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesSummary = async (req: Request, res: Response): Promise<void> => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };

    // --- Build optional date filter ---
    const dateFilter =
      startDate || endDate
        ? {
            createdAt: {
              gte: startDate ? new Date(startDate) : undefined,
              lte: endDate ? new Date(`${endDate}T23:59:59.999Z`) : undefined,
            },
          }
        : {};

    // --- Fetch aggregated sales data by store and inventory type ---
    const summary = await prisma.sale.groupBy({
      by: ['storeId', 'inventoryType'],
      where: {
        isActive: true,
        ...dateFilter,
      },
      _sum: { totalPrice: true, quantity: true },
      _count: { id: true },
    });

    if (summary.length === 0) {
      res.status(404).json({ message: 'No sales data found for the given period' });
      return;
    }

    // --- Get store names for mapping ---
    const stores = await prisma.store.findMany({
      where: { isActive: true },
      select: { id: true, name: true },
    });

    // --- Map grouped data to readable breakdown ---
    const breakdown = summary.map((entry) => ({
      storeId: entry.storeId,
      storeName: stores.find((s) => s.id === entry.storeId)?.name || 'Unknown Store',
      inventoryType: entry.inventoryType || 'Uncategorized',
      totalSales: entry._count.id || 0,
      totalRevenue: entry._sum.totalPrice || 0,
      totalQuantity: entry._sum.quantity || 0,
    }));

    // --- Separate categories ---
    const oldPhone = breakdown.filter((b) => b.inventoryType === 'OLD_PHONE');
    const newPhone = breakdown.filter((b) => b.inventoryType === 'NEW_PHONE');
    const otherInventory = breakdown.filter(
      (b) => b.inventoryType !== 'OLD_PHONE' && b.inventoryType !== 'NEW_PHONE'
    );

    // --- Helper to summarize category data ---
    const summarize = (items: typeof breakdown) => ({
      totalSales: items.reduce((sum, s) => sum + s.totalSales, 0),
      totalRevenue: items.reduce((sum, s) => sum + s.totalRevenue, 0),
      totalQuantity: items.reduce((sum, s) => sum + s.totalQuantity, 0),
    });

    const oldPhoneSummary = summarize(oldPhone);
    const newPhoneSummary = summarize(newPhone);
    const otherInventorySummary = summarize(otherInventory);

    // --- Grand total across all types ---
    const totalSummary = summarize(breakdown);

    // --- Response ---
    res.status(200).json({
      message: 'Sales summary retrieved successfully',
      startDate: startDate || null,
      endDate: endDate || null,
      totalSummary,
      breakdownByType: {
        oldPhone: {
          ...oldPhoneSummary,
          stores: oldPhone,
        },
        newPhone: {
          ...newPhoneSummary,
          stores: newPhone,
        },
        otherInventory: {
          ...otherInventorySummary,
          stores: otherInventory,
        },
      },
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};

export const getSalesByDate = async (req: Request, res: Response): Promise<void> => {
  try {
    const { date } = req.query as { date?: string };

    let startDate: Date;

    if (date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        res.status(400).json({ message: 'Invalid date format. Use YYYY-MM-DD' });
        return;
      }

      startDate = new Date(date);
      if (isNaN(startDate.getTime())) {
        res.status(400).json({ message: 'Invalid date provided' });
        return;
      }
    } else {
      // Default: today
      startDate = new Date();
    }

    const endDate: Date = new Date(startDate);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(23, 59, 59, 999);

    const where = { isActive: true, createdAt: { gte: startDate, lte: endDate } };

    const [totalSales, totalRevenue, totalQuantity, sales] = await prisma.$transaction([
      prisma.sale.count({ where }),
      prisma.sale.aggregate({ where, _sum: { totalPrice: true } }),
      prisma.sale.aggregate({ where, _sum: { quantity: true } }),
      prisma.sale.findMany({
        where,
        select: {
          id: true,
          totalPrice: true,
          quantity: true,
          inventoryType: true,
          store: { select: { id: true, name: true } },
          employee: { select: { id: true, name: true } },
          customer: { select: { id: true, name: true } },
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    if (totalSales === 0) {
      res.status(404).json({ message: `No sales found for ${date || 'today'}` });
      return;
    }

    res.status(200).json({
      message: `Sales for ${date || 'today'} retrieved successfully`,
      date: startDate.toISOString().split('T')[0],
      totalSales,
      totalRevenue: totalRevenue._sum.totalPrice || 0,
      totalQuantity: totalQuantity._sum.quantity || 0,
      sales,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Internal server error',
      error: (error as Error).message,
    });
  }
};
