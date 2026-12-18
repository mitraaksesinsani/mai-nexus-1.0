'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { 
  Warehouse as WarehouseIcon, 
  Package, 
  AlertTriangle, 
  ArrowDownLeft, 
  ArrowUpRight, 
  Search, 
  RefreshCw, 
  Building2, 
  Layers, 
  MapPin, 
  User, 
  CheckCircle2, 
  ArrowRight,
  ShieldCheck,
  Filter,
  FileSpreadsheet,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown
} from 'lucide-react';
import api from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { DataTablePagination } from '@/components/shared/DataTablePagination';
import { useAuth } from '@/hooks/useAuth';

interface WarehouseItem {
  id: string;
  code: string;
  name: string;
  location?: string;
  type?: string;
  status: string;
  picId?: string;
  picName?: string;
  picUser?: {
    name: string;
    email: string;
    role: string;
  };
  totalMaterials: number;
  totalStock: number;
}

interface StockItem {
  id: string;
  warehouseId: string;
  warehouseName: string;
  warehouseCode: string;
  materialId: string;
  materialCode: string;
  materialName: string;
  category: string;
  unit: string;
  quantity: number;
  lastUpdated?: string;
}

interface RecentTransaction {
  id: string;
  transactionType: string;
  quantity: number;
  referenceId?: string;
  notes?: string;
  createdAt: string;
  createdByName: string;
  materialName: string;
  materialCode: string;
  unit: string;
  warehouseName: string;
}

interface DashboardData {
  isAdmin: boolean;
  user: {
    id: string;
    name: string;
    role: string;
  };
  assignedWarehouses: WarehouseItem[];
  selectedWarehouse: any;
  metrics: {
    totalWarehouses: number;
    totalStock: number;
    totalSkus: number;
    lowStockCount: number;
    recentMovementsCount: number;
  };
  stocks: StockItem[];
  recentTransactions: RecentTransaction[];
}

const TRANSACTION_TYPE_LABELS: Record<string, string> = {
  OUT_MANUAL_ADJUSTMENT: 'MANUAL OUT',
  IN_MANUAL_ENTRY: 'MANUAL ENTRY',
  MANUAL_ENTRY: 'MANUAL ENTRY',
  DO_RECEIPT: 'DO RECEIPT',
  RFC_ISSUE: 'RFC ISSUE',
};

function formatTransactionType(type?: string): string {
  if (!type) return '-';
  const upper = type.toUpperCase();
  return TRANSACTION_TYPE_LABELS[upper] || upper.replace(/_/g, ' ');
}

function getTransactionDisplay(tx: RecentTransaction) {
  const upper = (tx.transactionType || '').toUpperCase();
  const isOutflow = tx.quantity < 0 || ['ISSUE', 'OUT', 'RFC'].some((t) => upper.includes(t));
  const isInflow = !isOutflow && ['RECEIPT', 'IN', 'PURCHASE'].some((t) => upper.includes(t));
  const absQty = Math.abs(Number(tx.quantity) || 0).toLocaleString('id-ID');
  const prefix = isOutflow ? '-' : isInflow ? '+' : '';
  return {
    label: formatTransactionType(tx.transactionType),
    isInflow,
    isOutflow,
    formattedQty: `${prefix}${absQty}`,
  };
}

export default function PicDashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'ALL' | 'LOW' | 'AVAILABLE'>('ALL');
  const [activeTab, setActiveTab] = useState<'inventory' | 'movements'>('inventory');
  const [showMetrics, setShowMetrics] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const fetchData = async (warehouseId?: string) => {
    try {
      setLoading(true);
      const url = warehouseId ? `/api/dashboard/pic?warehouseId=${warehouseId}` : '/api/dashboard/pic';
      const res = await api.get(url);
      if (res.data?.data) {
        setData(res.data.data);
        if (!selectedWarehouseId && res.data.data.selectedWarehouse?.id) {
          setSelectedWarehouseId(res.data.data.selectedWarehouse.id);
        }
      }
    } catch (error) {
      console.error('Failed to load PIC dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData(selectedWarehouseId || undefined);
  }, [selectedWarehouseId]);

  const handleWarehouseChange = (val: string) => {
    setSelectedWarehouseId(val);
    setCurrentPage(1);
  };

  const handleExportPdf = () => {
    if (!data) return;

    const escapeHtml = (val: unknown) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const warehouseTitle =
      selectedWarehouseId === 'ALL'
        ? `Semua Gudang Terkait (${data.assignedWarehouses.length})`
        : activeWh?.name || 'Gudang Operasional';

    const printedAt = new Date().toLocaleString('id-ID', {
      dateStyle: 'long',
      timeStyle: 'short',
    });

    const filterLabel =
      stockFilter === 'LOW'
        ? 'Stok Menipis (<= 10)'
        : stockFilter === 'AVAILABLE'
        ? 'Stok Aman (> 10)'
        : 'Semua Status';

    const stockRowsHtml =
      filteredStocks.length === 0
        ? `<tr><td colspan="7" style="text-align:center;color:#64748b;padding:16px;">Tidak ada data stok material yang sesuai.</td></tr>`
        : filteredStocks
            .map((s, idx) => {
              const statusText =
                s.quantity === 0 ? 'Habis' : s.quantity <= 10 ? 'Menipis' : 'Aman';
              const statusColor =
                s.quantity === 0
                  ? '#dc2626'
                  : s.quantity <= 10
                  ? '#d97706'
                  : '#059669';
              return `
                <tr>
                  <td style="text-align:center;">${idx + 1}</td>
                  <td style="font-family:monospace;">${escapeHtml(s.materialCode)}</td>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(s.materialName)}</div>
                    ${s.category ? `<div style="font-size:10px;color:#64748b;">${escapeHtml(s.category)}</div>` : ''}
                  </td>
                  <td>${escapeHtml(s.warehouseName)}</td>
                  <td style="text-align:right;font-weight:600;">${s.quantity.toLocaleString('id-ID')}</td>
                  <td>${escapeHtml(s.unit || 'pcs')}</td>
                  <td style="text-align:center;font-weight:600;color:${statusColor};">${statusText}</td>
                </tr>`;
            })
            .join('');

    const txList = data.recentTransactions || [];
    const txRowsHtml =
      txList.length === 0
        ? `<tr><td colspan="6" style="text-align:center;color:#64748b;padding:16px;">Belum ada aktivitas transaksi.</td></tr>`
        : txList
            .map((tx) => {
              const { label, formattedQty } = getTransactionDisplay(tx);
              return `
                <tr>
                  <td>${escapeHtml(
                    new Date(tx.createdAt).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })
                  )}</td>
                  <td style="font-weight:600;">${escapeHtml(label)}</td>
                  <td>
                    <div style="font-weight:600;">${escapeHtml(tx.materialName)}</div>
                    <div style="font-size:10px;color:#64748b;">${escapeHtml(tx.materialCode)}</div>
                  </td>
                  <td>${escapeHtml(tx.warehouseName)}</td>
                  <td style="text-align:right;font-weight:600;">${escapeHtml(formattedQty)} ${escapeHtml(tx.unit || 'pcs')}</td>
                  <td>${escapeHtml(tx.createdByName || 'System')}</td>
                </tr>`;
            })
            .join('');

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Laporan PIC Warehouse Dashboard - ${escapeHtml(warehouseTitle)}</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 11px; line-height: 1.45; }
    .header { border-bottom: 2px solid #b91c1c; padding-bottom: 10px; margin-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .title { font-size: 18px; font-weight: 700; margin: 0; color: #0f172a; }
    .subtitle { font-size: 11px; color: #475569; margin-top: 2px; }
    .meta { text-align: right; font-size: 10px; color: #475569; }
    .info-bar { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; margin-bottom: 14px; display: flex; flex-wrap: wrap; gap: 16px; font-size: 11px; }
    .metrics { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin-bottom: 16px; }
    .metric-card { border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; background: #ffffff; }
    .metric-label { font-size: 10px; color: #64748b; }
    .metric-value { font-size: 16px; font-weight: 700; margin-top: 2px; }
    h2 { font-size: 13px; font-weight: 700; margin: 16px 0 8px; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; vertical-align: top; }
    th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; letter-spacing: 0.03em; color: #334155; }
    tr { page-break-inside: avoid; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">Laporan PIC Warehouse Dashboard</h1>
      <div class="subtitle">MAI NIMS — Inventory &amp; Warehouse Management</div>
    </div>
    <div class="meta">
      <div><strong>Dicetak:</strong> ${escapeHtml(printedAt)}</div>
      <div><strong>Oleh:</strong> ${escapeHtml(user?.name || data.user?.name || '-')}</div>
    </div>
  </div>

  <div class="info-bar">
    <div><strong>Gudang:</strong> ${escapeHtml(warehouseTitle)}</div>
    ${activeWh?.code ? `<div><strong>Kode:</strong> ${escapeHtml(activeWh.code)}</div>` : ''}
    ${activeWh?.location ? `<div><strong>Lokasi:</strong> ${escapeHtml(activeWh.location)}</div>` : ''}
    ${activeWh?.picName ? `<div><strong>PIC:</strong> ${escapeHtml(activeWh.picName)}</div>` : ''}
    <div><strong>Filter Status:</strong> ${escapeHtml(filterLabel)}</div>
    ${search.trim() ? `<div><strong>Pencarian:</strong> "${escapeHtml(search.trim())}"</div>` : ''}
  </div>

  <div class="metrics">
    <div class="metric-card">
      <div class="metric-label">Total Stok Barang</div>
      <div class="metric-value">${(data.metrics.totalStock || 0).toLocaleString('id-ID')}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Varian Material (SKU)</div>
      <div class="metric-value">${(data.metrics.totalSkus || 0).toLocaleString('id-ID')}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Stok Menipis (&le; 10)</div>
      <div class="metric-value" style="color:#d97706;">${data.metrics.lowStockCount || 0}</div>
    </div>
    <div class="metric-card">
      <div class="metric-label">Gudang Dikelola</div>
      <div class="metric-value">${data.metrics.totalWarehouses || 0}</div>
    </div>
  </div>

  <h2>Daftar Stok Material (${filteredStocks.length})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:32px;text-align:center;">No</th>
        <th style="width:110px;">Kode Material</th>
        <th>Nama Material &amp; Kategori</th>
        <th style="width:140px;">Gudang</th>
        <th style="width:80px;text-align:right;">Stok Fisik</th>
        <th style="width:60px;">Satuan</th>
        <th style="width:70px;text-align:center;">Status</th>
      </tr>
    </thead>
    <tbody>${stockRowsHtml}</tbody>
  </table>

  <h2>Log Aktivitas Gudang Terkini (${txList.length})</h2>
  <table>
    <thead>
      <tr>
        <th style="width:120px;">Waktu</th>
        <th style="width:90px;">Tipe Mutasi</th>
        <th>Material</th>
        <th style="width:130px;">Gudang</th>
        <th style="width:90px;text-align:right;">Kuantitas</th>
        <th style="width:110px;">PIC / Operator</th>
      </tr>
    </thead>
    <tbody>${txRowsHtml}</tbody>
  </table>
</body>
</html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1000);
    }, 250);
  };

  // Filter stocks by search and stock filter
  const filteredStocks = useMemo(() => {
    if (!data?.stocks) return [];
    return data.stocks.filter((item) => {
      const matchSearch =
        item.materialName.toLowerCase().includes(search.toLowerCase()) ||
        item.materialCode.toLowerCase().includes(search.toLowerCase()) ||
        (item.category && item.category.toLowerCase().includes(search.toLowerCase()));

      if (!matchSearch) return false;

      if (stockFilter === 'LOW') return item.quantity <= 10;
      if (stockFilter === 'AVAILABLE') return item.quantity > 10;
      return true;
    });
  }, [data?.stocks, search, stockFilter]);

  // Paginate stocks
  const paginatedStocks = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredStocks.slice(start, start + pageSize);
  }, [filteredStocks, currentPage, pageSize]);

  const activeWh = useMemo(() => {
    if (!data) return null;
    if (selectedWarehouseId === 'ALL') return null;
    return data.assignedWarehouses.find((w) => w.id === selectedWarehouseId) || data.selectedWarehouse;
  }, [data, selectedWarehouseId]);

  if (loading && !data) {
    return (
      <div className="flex h-[70vh] flex-col items-center justify-center gap-4">
        <div className="flex h-12 w-12 animate-spin items-center justify-center rounded-xl bg-primary/10 text-primary">
          <RefreshCw className="h-6 w-6" />
        </div>
        <p className="text-sm font-medium text-muted-foreground animate-pulse">
          Memuat data PIC Dashboard...
        </p>
      </div>
    );
  }

  if (!loading && !data) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-4 text-center px-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-destructive/10 text-destructive">
          <RefreshCw className="h-6 w-6" />
        </div>
        <div>
          <h2 className="text-lg font-semibold text-foreground">Gagal Memuat Data PIC Dashboard</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-sm">
            Terjadi kendala koneksi saat menghubungi server database. Silakan coba lagi.
          </p>
        </div>
        <Button onClick={() => fetchData(selectedWarehouseId || undefined)} className="gap-2 mt-2">
          <RefreshCw className="h-4 w-4" />
          <span>Coba Muat Ulang</span>
        </Button>
      </div>
    );
  }

  // State when not an admin and not assigned to any warehouse
  if (data && !data.isAdmin && data.assignedWarehouses.length === 0) {
    return (
      <div className="container max-w-4xl py-12 space-y-6">
        <Card className="border-dashed shadow-none">
          <CardHeader className="text-center pb-2">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-amber-50 text-amber-600 dark:bg-amber-950/40">
              <Building2 className="h-8 w-8" />
            </div>
            <CardTitle className="text-2xl font-bold">Belum Ada Penugasan Gudang</CardTitle>
            <CardDescription className="text-base max-w-md mx-auto pt-2">
              Halo <span className="font-semibold text-foreground">{user?.name || 'User'}</span>, Anda saat ini belum tercatat sebagai PIC (Penanggung Jawab) di gudang manapun.
            </CardDescription>
          </CardHeader>
          <CardContent className="text-center space-y-4 pt-4">
            <p className="text-sm text-muted-foreground max-w-lg mx-auto">
              Silakan hubungi Procurement atau Administrator sistem jika Anda adalah penanggung jawab gudang tertentu untuk di-assign pada menu Master Data Gudang.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Button variant="outline" render={<Link href="/" />} nativeButton={false}>
                Kembali ke Beranda
              </Button>
              <Button render={<Link href="/warehouse" />} nativeButton={false}>
                Lihat Gudang Umum
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header Section */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              PIC Warehouse Dashboard
            </h1>
            {data?.isAdmin && (
              <Badge variant="secondary" className="gap-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 font-medium w-fit">
                <ShieldCheck className="h-3 w-3" />
                Mode Administrator (God Eye)
              </Badge>
            )}
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Monitoring ketersediaan barang dan tata kelola material di gudang operasional Anda.
          </p>
        </div>

        {/* Warehouse Selector & Actions */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap w-full md:w-auto">
          {data && data.assignedWarehouses.length > 0 && (
            <div className="flex items-center gap-2 flex-1 sm:flex-initial">
              <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">Gudang:</span>
              <Select value={selectedWarehouseId} onValueChange={(val) => { if (val) handleWarehouseChange(val); }}>
                <SelectTrigger className="w-full sm:w-[240px] bg-background">
                  <SelectValue placeholder="Pilih Gudang">
                    {selectedWarehouseId === 'ALL'
                      ? `Semua Gudang Terkait (${data.assignedWarehouses.length})`
                      : (data.assignedWarehouses.find((wh) => wh.id === selectedWarehouseId)?.name ||
                         (data.selectedWarehouse?.id === selectedWarehouseId ? data.selectedWarehouse.name : null))}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {data.assignedWarehouses.length > 1 && (
                    <SelectItem value="ALL">
                      Semua Gudang Terkait ({data.assignedWarehouses.length})
                    </SelectItem>
                  )}
                  {data.assignedWarehouses.map((wh) => (
                    <SelectItem key={wh.id} value={wh.id}>
                      {wh.name} {wh.code ? `(${wh.code})` : ''}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <Button
            variant="outline"
            size="sm"
            onClick={handleExportPdf}
            disabled={loading || !data}
            className="gap-1.5"
            title="Export laporan ke PDF"
          >
            <FileDown className="h-4 w-4" />
            <span>Export PDF</span>
          </Button>

          <Button 
            variant="outline" 
            size="icon" 
            onClick={() => fetchData(selectedWarehouseId)} 
            disabled={loading}
            title="Muat ulang data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {/* Selected Warehouse Banner (if single warehouse selected) */}
      {activeWh && activeWh.id !== 'ALL' && (
        <div className="w-full p-3.5 bg-gradient-to-r from-red-700 to-rose-950 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex flex-col justify-start items-start">
            <div className="text-white text-base font-bold leading-5">
              {activeWh.name}
            </div>
            
            <div className="pt-2 flex items-center gap-2">
              <div className="px-2 py-0.5 bg-black rounded-[5px] flex justify-center items-center overflow-hidden">
                <span className="text-white text-xs font-normal uppercase leading-4">
                  {activeWh.code}
                </span>
              </div>
              <div className="px-1.5 py-0.5 bg-green-600 rounded-[5px] flex justify-center items-center overflow-hidden">
                <span className="text-white text-[10px] font-medium leading-4">
                  {activeWh.status || 'ACTIVE'}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3.5 text-white text-xs">
              {activeWh.location && (
                <div className="flex items-center gap-1">
                  <MapPin className="size-3 text-white shrink-0" />
                  <span className="leading-4">{activeWh.location}</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <User className="size-3 text-white shrink-0" />
                <span className="leading-4">PIC:</span>
                <span className="font-bold leading-4">{activeWh.picName || 'Unassigned'}</span>
              </div>
              {activeWh.type && (
                <div>
                  <span className="leading-4">Tipe: </span>
                  <span className="font-bold leading-4">{activeWh.type}</span>
                </div>
              )}
            </div>
          </div>

          <Link
            href="/warehouse"
            className="h-7 px-2.5 bg-red-900 hover:bg-red-800 transition-colors rounded-lg border border-white flex items-center gap-1.5 text-white text-xs font-medium self-start md:self-auto shrink-0"
          >
            <span>Detail Master Gudang</span>
            <ArrowRight className="size-3 text-white" />
          </Link>
        </div>
      )}

      {/* Metrics Section Header & Toggle */}
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">
          Ringkasan Gudang
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowMetrics((prev) => !prev)}
          className="h-7 px-2.5 text-[12px] gap-1.5 bg-background border-border text-foreground/80 hover:text-foreground"
        >
          {showMetrics ? (
            <>
              <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Sembunyikan Info</span>
            </>
          ) : (
            <>
              <Eye className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Tampilkan Info</span>
            </>
          )}
        </Button>
      </div>

      {/* Metrics Section */}
      {showMetrics && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {/* Total Stock */}
        <Card size="sm" className="relative overflow-hidden shadow-none py-2.5 px-3.5 gap-1.5">
          <CardHeader className="flex flex-row items-center justify-between p-0 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Stok Barang
            </CardTitle>
            <div className="rounded-md bg-blue-500/10 p-1.5 text-blue-600 dark:text-blue-400">
              <Package className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-xl font-bold tracking-tight">
              {data?.metrics.totalStock?.toLocaleString('id-ID') || 0}
            </div>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Unit fisik material tersedia
            </p>
          </CardContent>
        </Card>

        {/* Total SKUs */}
        <Card size="sm" className="relative overflow-hidden shadow-none py-2.5 px-3.5 gap-1.5">
          <CardHeader className="flex flex-row items-center justify-between p-0 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Varian Material (SKU)
            </CardTitle>
            <div className="rounded-md bg-emerald-500/10 p-1.5 text-emerald-600 dark:text-emerald-400">
              <Layers className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-xl font-bold tracking-tight">
              {data?.metrics.totalSkus?.toLocaleString('id-ID') || 0}
            </div>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Item barang terdaftar di gudang
            </p>
          </CardContent>
        </Card>

        {/* Low Stock Warning */}
        <Card size="sm" className="relative overflow-hidden shadow-none py-2.5 px-3.5 gap-1.5">
          <CardHeader className="flex flex-row items-center justify-between p-0 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Stok Menipis (≤ 10)
            </CardTitle>
            <div className="rounded-md bg-amber-500/10 p-1.5 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-xl font-bold tracking-tight text-amber-600 dark:text-amber-500">
              {data?.metrics.lowStockCount || 0}
            </div>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Memerlukan pengadaan / restock
            </p>
          </CardContent>
        </Card>

        {/* Managed Warehouses */}
        <Card size="sm" className="relative overflow-hidden shadow-none py-2.5 px-3.5 gap-1.5">
          <CardHeader className="flex flex-row items-center justify-between p-0 space-y-0">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Gudang Dikelola
            </CardTitle>
            <div className="rounded-md bg-purple-500/10 p-1.5 text-purple-600 dark:text-purple-400">
              <WarehouseIcon className="h-3.5 w-3.5" />
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="text-xl font-bold tracking-tight">
              {data?.metrics.totalWarehouses || 0}
            </div>
            <p className="text-[12px] text-muted-foreground mt-0.5">
              Gudang di bawah penugasan Anda
            </p>
          </CardContent>
        </Card>
      </div>
      )}

      {/* Main Content Tabs */}
      <Tabs 
        value={activeTab} 
        onValueChange={(val) => {
          if (val) setActiveTab(val as 'inventory' | 'movements');
        }} 
        className="space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Tabs Bar (line variant matching user specification) */}
          <div className="w-full overflow-x-auto sm:overflow-visible sm:w-auto">
            <TabsList 
              variant="line" 
              className="h-fit! w-max min-w-full flex-nowrap justify-start gap-0 rounded-none border-b border-border p-0 sm:w-auto sm:flex-wrap"
            >
              <TabsTrigger 
                value="inventory" 
                className="text-sm gap-2 h-9 px-3 shrink-0 rounded-none border-b-2 border-transparent data-active:border-foreground aria-selected:border-foreground data-active:text-foreground aria-selected:text-foreground data-active:bg-transparent dark:data-active:bg-transparent -mb-px transition-all"
              >
                <Package className="h-4 w-4" />
                <span>Stok Material ({filteredStocks.length})</span>
              </TabsTrigger>
              <TabsTrigger 
                value="movements" 
                className="text-sm gap-2 h-9 px-3 shrink-0 rounded-none border-b-2 border-transparent data-active:border-foreground aria-selected:border-foreground data-active:text-foreground aria-selected:text-foreground data-active:bg-transparent dark:data-active:bg-transparent -mb-px transition-all"
              >
                <Clock className="h-4 w-4" />
                <span>Log Gudang ({data?.recentTransactions?.length || 0})</span>
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Quick Filter & Search for stock */}
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <div className="w-full sm:w-[170px]">
              <Select 
                value={stockFilter} 
                onValueChange={(val) => { 
                  if (val) {
                    setStockFilter(val as 'ALL' | 'LOW' | 'AVAILABLE'); 
                    setCurrentPage(1); 
                  }
                }}
              >
                <SelectTrigger className="h-10 w-full text-sm bg-background">
                  <SelectValue placeholder="Filter Status">
                    {stockFilter === 'ALL' && 'Semua Status'}
                    {stockFilter === 'LOW' && 'Stok Menipis (≤ 10)'}
                    {stockFilter === 'AVAILABLE' && 'Stok Aman (> 10)'}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-sm">Semua Status</SelectItem>
                  <SelectItem value="LOW" className="text-sm">Stok Menipis (≤ 10)</SelectItem>
                  <SelectItem value="AVAILABLE" className="text-sm">Stok Aman (&gt; 10)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="relative w-full sm:w-[240px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="Cari kode, nama material..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-10 pl-9 text-sm placeholder:text-sm bg-background"
              />
            </div>
          </div>
        </div>

        {/* Tab 1: Inventory Table & Mobile List */}
        <TabsContent value="inventory" className="space-y-3">
          <div className="rounded-xl border bg-card overflow-hidden">
            {/* Mobile List View (screen <= 640px / 390px) */}
            <div className="block sm:hidden divide-y divide-border/60">
              {filteredStocks.length === 0 ? (
                <div className="py-12 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Package className="h-8 w-8 text-muted-foreground/50" />
                    <p className="text-sm font-medium">Tidak ada data stok material yang sesuai</p>
                    <p className="text-xs text-muted-foreground">Coba ubah kata kunci pencarian atau filter status stok.</p>
                  </div>
                </div>
              ) : (
                paginatedStocks.map((stock) => {
                  const isLow = stock.quantity <= 10;
                  const isZero = stock.quantity === 0;

                  return (
                    <div key={stock.id} className="p-3.5 flex flex-col gap-2 hover:bg-muted/20 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm text-foreground truncate">
                            {stock.materialName}
                          </div>
                          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
                            <span className="font-mono font-medium text-foreground/80">{stock.materialCode}</span>
                            {stock.category && (
                              <>
                                <span>•</span>
                                <span className="uppercase tracking-wide">{stock.category}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="shrink-0">
                          {isZero ? (
                            <Badge variant="destructive" className="text-[10px] px-2 py-0.5">
                              Habis
                            </Badge>
                          ) : isLow ? (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-500/10">
                              Menipis
                            </Badge>
                          ) : (
                            <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10">
                              Aman
                            </Badge>
                          )}
                        </div>
                      </div>

                      {selectedWarehouseId === 'ALL' && (
                        <div className="text-[11px] text-muted-foreground flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-muted-foreground/70" />
                          <span>{stock.warehouseName}</span>
                        </div>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-border/40 mt-1">
                        <div>
                          <span className="text-[11px] text-muted-foreground">Stok Fisik: </span>
                          <span className="font-bold text-foreground text-sm">
                            {stock.quantity.toLocaleString('id-ID')}
                          </span>{' '}
                          <span className="text-xs text-muted-foreground">{stock.unit || 'pcs'}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            render={<Link href={`/inventory/movements?materialId=${stock.materialId}&warehouseId=${stock.warehouseId}`} />} 
                            nativeButton={false}
                            className="h-7 text-[12px] px-2"
                          >
                            Riwayat
                          </Button>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            render={<Link href="/rfc" />} 
                            nativeButton={false}
                            className="h-7 text-[12px] px-2"
                          >
                            RFC
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View (screen > 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-[12px] font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Kode Material</th>
                    <th className="px-4 py-3">Nama Material & Kategori</th>
                    {selectedWarehouseId === 'ALL' && <th className="px-4 py-3">Gudang</th>}
                    <th className="px-4 py-3 text-right">Stok Fisik</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredStocks.length === 0 ? (
                    <tr>
                      <td 
                        colSpan={selectedWarehouseId === 'ALL' ? 6 : 5} 
                        className="py-12 text-center text-muted-foreground"
                      >
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Package className="h-8 w-8 text-muted-foreground/50" />
                          <p className="text-sm font-medium">Tidak ada data stok material yang sesuai</p>
                          <p className="text-xs text-muted-foreground">Coba ubah kata kunci pencarian atau filter status stok.</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    paginatedStocks.map((stock) => {
                      const isLow = stock.quantity <= 10;
                      const isZero = stock.quantity === 0;

                      return (
                        <tr key={stock.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 font-medium text-foreground">
                            {stock.materialCode}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-foreground">{stock.materialName}</div>
                            {stock.category && (
                              <span className="inline-block text-[11px] text-muted-foreground">
                                {stock.category}
                              </span>
                            )}
                          </td>
                          {selectedWarehouseId === 'ALL' && (
                            <td className="px-4 py-3 text-xs text-muted-foreground">
                              {stock.warehouseName}
                            </td>
                          )}
                          <td className="px-4 py-3 text-right">
                            <span className="font-semibold text-foreground text-base">
                              {stock.quantity.toLocaleString('id-ID')}
                            </span>{' '}
                            <span className="text-xs text-muted-foreground">{stock.unit || 'pcs'}</span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            {isZero ? (
                              <Badge variant="destructive" className="text-[10px] px-2 py-0.5">
                                Habis
                              </Badge>
                            ) : isLow ? (
                              <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-amber-500 text-amber-600 dark:text-amber-400 bg-amber-500/10">
                                Menipis
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] px-2 py-0.5 border-emerald-500 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10">
                                Aman
                              </Badge>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <Button 
                                variant="ghost" 
                                size="sm" 
                                render={<Link href={`/inventory/movements?materialId=${stock.materialId}&warehouseId=${stock.warehouseId}`} />} 
                                nativeButton={false}
                                className="h-7 text-[12px] px-2"
                              >
                                Riwayat
                              </Button>
                              <Button 
                                variant="outline" 
                                size="sm" 
                                render={<Link href="/rfc" />} 
                                nativeButton={false}
                                className="h-7 text-[12px] px-2"
                              >
                                RFC
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <DataTablePagination
            totalItems={filteredStocks.length}
            pageSize={pageSize}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onPageSizeChange={setPageSize}
            pageSizeOptions={[5, 10, 20, 50, 100]}
          />
        </TabsContent>

        {/* Tab 2: Movements / Activity Log */}
        <TabsContent value="movements" className="space-y-3">
          <div className="rounded-xl border bg-card overflow-hidden">
            <div className="p-4 border-b bg-muted/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h3 className="font-semibold text-sm">Aktivitas Transaksi Gudang Terkini</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Catatan mutasi material (Penerimaan, Pengeluaran, RFC, dsb)</p>
              </div>
              <Button 
                variant="outline" 
                size="sm" 
                render={<Link href="/inventory/movements" />} 
                nativeButton={false}
                className="text-[12px] h-7 gap-1 self-start sm:self-auto"
              >
                <span>Lihat Seluruh Mutasi</span>
                <ExternalLink className="h-3 w-3" />
              </Button>
            </div>

            {/* Mobile List View for Movements (screen <= 640px / 390px) */}
            <div className="block sm:hidden divide-y divide-border/60">
              {(!data?.recentTransactions || data.recentTransactions.length === 0) ? (
                <div className="py-12 text-center text-muted-foreground">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Clock className="h-8 w-8 text-muted-foreground/50" />
                    <p className="text-sm font-medium">Belum ada aktivitas transaksi di gudang ini</p>
                  </div>
                </div>
              ) : (
                data.recentTransactions.map((tx) => {
                  const { label, isInflow, isOutflow, formattedQty } = getTransactionDisplay(tx);

                  return (
                    <div key={tx.id} className="p-3.5 flex flex-col gap-2 hover:bg-muted/20 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="font-medium text-sm text-foreground truncate">
                            {tx.materialName}
                          </div>
                          <div className="text-[11px] font-mono text-muted-foreground mt-0.5">
                            {tx.materialCode}
                          </div>
                        </div>
                        <div className="shrink-0">
                          <Badge 
                            variant={isInflow ? 'default' : isOutflow ? 'destructive' : 'secondary'}
                            className="text-[10px] uppercase font-semibold"
                          >
                            {label}
                          </Badge>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1">
                        <span className="text-muted-foreground text-[11px]">
                          {new Date(tx.createdAt).toLocaleString('id-ID', {
                            dateStyle: 'medium',
                            timeStyle: 'short'
                          })}
                        </span>
                        <div>
                          <span className={`font-bold text-sm ${isInflow ? 'text-emerald-600 dark:text-emerald-400' : isOutflow ? 'text-foreground' : ''}`}>
                            {formattedQty}
                          </span>{' '}
                          <span className="text-[11px] text-muted-foreground">{tx.unit || 'pcs'}</span>
                        </div>
                      </div>

                      {(tx.createdByName || tx.referenceId || tx.notes || tx.warehouseName) && (
                        <div className="text-[11px] text-muted-foreground pt-1.5 border-t border-border/40 flex flex-wrap items-center justify-between gap-2">
                          <span>{tx.warehouseName} • {tx.createdByName || 'System'}</span>
                          {tx.referenceId && (
                            <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-[10px]">
                              {tx.referenceId}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Desktop Table View for Movements (screen > 640px) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b bg-muted/40 text-[12px] font-semibold text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Tipe Mutasi</th>
                    <th className="px-4 py-3">Material</th>
                    <th className="px-4 py-3">Gudang</th>
                    <th className="px-4 py-3 text-right">Kuantitas</th>
                    <th className="px-4 py-3">PIC / Operator</th>
                    <th className="px-4 py-3">Catatan / Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {(!data?.recentTransactions || data.recentTransactions.length === 0) ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-muted-foreground">
                        <div className="flex flex-col items-center justify-center gap-2">
                          <Clock className="h-8 w-8 text-muted-foreground/50" />
                          <p className="text-sm font-medium">Belum ada aktivitas transaksi di gudang ini</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    data.recentTransactions.map((tx) => {
                      const { label, isInflow, isOutflow, formattedQty } = getTransactionDisplay(tx);

                      return (
                        <tr key={tx.id} className="hover:bg-muted/30 transition-colors">
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                            {new Date(tx.createdAt).toLocaleString('id-ID', {
                              dateStyle: 'medium',
                              timeStyle: 'short'
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <Badge 
                              variant={isInflow ? 'default' : isOutflow ? 'destructive' : 'secondary'}
                              className="text-[10px] uppercase font-semibold"
                            >
                              {label}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-foreground">{tx.materialName}</div>
                            <div className="text-[11px] text-muted-foreground">{tx.materialCode}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {tx.warehouseName}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-foreground">
                            <span className={isInflow ? 'text-emerald-600' : isOutflow ? 'text-red-600' : ''}>
                              {formattedQty}
                            </span>{' '}
                            <span className="text-xs font-normal text-muted-foreground">{tx.unit || 'pcs'}</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-foreground">
                            {tx.createdByName || 'System'}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate">
                            {tx.notes || tx.referenceId || '-'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
