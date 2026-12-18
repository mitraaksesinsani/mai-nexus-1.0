'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderKanban, Plus, Search, MapPin, Calendar, Users, Loader2, Pencil, Trash2, History, GitCommit, FileText, CheckCircle2, PlayCircle, PauseCircle, Phone, MoreHorizontal, Eye, Hash, Download, Upload, FileSpreadsheet, X } from 'lucide-react';
import * as XLSX from 'xlsx';
import api from '@/lib/api';
import { toast } from 'sonner';
import StatusBadge from '@/components/shared/StatusBadge';
import { formatDate } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ColumnHeaderFilterSort, SortDirection } from '@/components/shared/ColumnHeaderFilterSort';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Label } from '@/components/ui/label';
import { DatePicker } from '@/components/ui/date-picker';
import { DataTablePagination } from '@/components/shared/DataTablePagination';

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  
  const [usersList, setUsersList] = useState<any[]>([]);
  
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  
  // Dialog State
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    projectCode: '',
    projectName: '',
    customer: '',
    region: '',
    startDate: '',
    pic: '',
    whatsappNumber: '',
    projectType: '',
    status: 'PLANNING'
  });

  // Delete State
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Bulk Select & Bulk Delete State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isBulkDeleteOpen, setIsBulkDeleteOpen] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  // Excel Import State
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Column Filter & Sort State
  type ColumnSortKey = 'projectCode' | 'projectName' | 'customer' | 'region' | 'startDate' | 'pic' | 'status';
  const [columnSort, setColumnSort] = useState<{ key: ColumnSortKey | null; direction: SortDirection }>({
    key: null,
    direction: null,
  });
  const [columnFilters, setColumnFilters] = useState({
    projectCode: '',
    projectName: '',
    customer: '',
    region: '',
    startDateFrom: '',
    startDateTo: '',
    pic: '',
    status: [] as string[],
  });

  // View State
  const [viewProject, setViewProject] = useState<any | null>(null);

  // Activity Log State
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [activities, setActivities] = useState<any[]>([]);
  const [loadingActivities, setLoadingActivities] = useState(false);
  const [selectedProjectName, setSelectedProjectName] = useState('');

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/api/users');
      setUsersList((data.data || []).filter((u: any) => u.isActive !== false));
    } catch (e) {
      console.error('Failed to fetch users', e);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchProjects();
    setPage(1); // Reset page on filter change
  }, [search, filterStartDate, filterEndDate, sortBy]);

  const fetchProjects = async () => {
    try {
      const { data } = await api.get('/api/projects', { params: { search, limit: 5000, startDate: filterStartDate, endDate: filterEndDate, sort: sortBy } });
      setProjects(data.data || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const openActivityLog = async (project: any) => {
    setSelectedProjectName(project.projectName);
    setIsLogOpen(true);
    setLoadingActivities(true);
    setActivities([]);
    try {
      const { data } = await api.get(`/api/projects/activities/${project.id}`);
      setActivities(data.data || []);
    } catch (error) {
      console.error('Failed to load activities', error);
    } finally {
      setLoadingActivities(false);
    }
  };

  const getActivityIcon = (action: string, statusText: string = '') => {
    if (action === 'CREATED') return <FileText className="w-4 h-4" />;
    if (action === 'STATUS_CHANGED') {
      const st = statusText.toLowerCase();
      if (st.includes('completed')) return <CheckCircle2 className="w-4 h-4" />;
      if (st.includes('progress') || st.includes('start')) return <PlayCircle className="w-4 h-4" />;
      if (st.includes('hold')) return <PauseCircle className="w-4 h-4" />;
    }
    return <GitCommit className="w-4 h-4" />;
  };

  const renderActivityDetails = (details: string) => {
    const match = details.match(/Status changed from (.*) to (.*)/);
    if (match) {
      return (
        <span className="flex items-center flex-wrap gap-x-1.5 gap-y-1 mt-1">
          Status changed from <StatusBadge status={match[1]} /> to <StatusBadge status={match[2]} />
        </span>
      );
    }
    return details;
  };

  const openCreateDialog = () => {
    setEditId(null);
    setFormData({ projectCode: '', projectName: '', customer: '', region: '', startDate: '', pic: '', whatsappNumber: '', projectType: '', status: 'PLANNING' });
    setIsOpen(true);
  };

  const openEditDialog = (project: any) => {
    setEditId(project.id);
    setFormData({
      projectCode: project.projectCode || '',
      projectName: project.projectName,
      customer: project.customer,
      region: project.region,
      startDate: project.startDate ? new Date(project.startDate).toISOString().split('T')[0] : '',
      pic: project.pic,
      whatsappNumber: project.whatsappNumber || '',
      projectType: project.projectType || '',
      status: project.status || 'PLANNING'
    });
    setIsOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (editId) {
        await api.put('/api/projects', { id: editId, ...formData });
        toast.success('Project updated successfully');
      } else {
        await api.post('/api/projects', formData);
        toast.success('Project created successfully');
      }
      setIsOpen(false);
      fetchProjects();
    } catch (error: any) {
      console.error('Failed to save project:', error);
      const errMsg = error.response?.data?.message || 'Failed to save project';
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await api.delete(`/api/projects?id=${deleteId}`);
      toast.success('Project deleted successfully');
      setSelectedIds((prev) => prev.filter((id) => id !== deleteId));
      setDeleteId(null);
      fetchProjects();
    } catch (error: any) {
      console.error('Failed to delete project:', error);
      const errMsg = error.response?.data?.message || 'Failed to delete project';
      toast.error(errMsg);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const { data } = await api.delete('/api/projects', { data: { ids: selectedIds } });
      toast.success(data?.message || `${selectedIds.length} projects deleted`);
      setSelectedIds([]);
      setIsBulkDeleteOpen(false);
      fetchProjects();
    } catch (error: any) {
      console.error('Failed to bulk delete projects:', error);
      const errMsg = error.response?.data?.message || 'Failed to delete selected projects';
      toast.error(errMsg);
    } finally {
      setIsBulkDeleting(false);
    }
  };

  const hasActiveColumnFilters =
    Boolean(columnFilters.projectCode.trim()) ||
    Boolean(columnFilters.projectName.trim()) ||
    Boolean(columnFilters.customer.trim()) ||
    Boolean(columnFilters.region.trim()) ||
    Boolean(columnFilters.startDateFrom) ||
    Boolean(columnFilters.startDateTo) ||
    Boolean(columnFilters.pic.trim()) ||
    columnFilters.status.length > 0 ||
    Boolean(columnSort.key && columnSort.direction);

  const resetColumnFiltersAndSort = () => {
    setColumnFilters({
      projectCode: '',
      projectName: '',
      customer: '',
      region: '',
      startDateFrom: '',
      startDateTo: '',
      pic: '',
      status: [],
    });
    setColumnSort({ key: null, direction: null });
  };

  const handleColumnSortChange = (key: ColumnSortKey, direction: SortDirection) => {
    setColumnSort(direction ? { key, direction } : { key: null, direction: null });
    setPage(1);
  };

  const processedProjects = useMemo(() => {
    const filtered = projects.filter((p) => {
      if (
        columnFilters.projectCode.trim() &&
        !(p.projectCode || '').toLowerCase().includes(columnFilters.projectCode.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        columnFilters.projectName.trim() &&
        !(p.projectName || '').toLowerCase().includes(columnFilters.projectName.trim().toLowerCase()) &&
        !(p.projectType || '').toLowerCase().includes(columnFilters.projectName.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        columnFilters.customer.trim() &&
        !(p.customer || '').toLowerCase().includes(columnFilters.customer.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        columnFilters.region.trim() &&
        !(p.region || '').toLowerCase().includes(columnFilters.region.trim().toLowerCase())
      ) {
        return false;
      }
      if (
        columnFilters.pic.trim() &&
        !(p.pic || '').toLowerCase().includes(columnFilters.pic.trim().toLowerCase())
      ) {
        return false;
      }
      if (columnFilters.status.length > 0 && !columnFilters.status.includes(p.status)) {
        return false;
      }
      if (columnFilters.startDateFrom || columnFilters.startDateTo) {
        const pDate = p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : '';
        if (!pDate) return false;
        if (columnFilters.startDateFrom && pDate < columnFilters.startDateFrom) return false;
        if (columnFilters.startDateTo && pDate > columnFilters.startDateTo) return false;
      }
      return true;
    });

    if (!columnSort.key || !columnSort.direction) {
      return filtered;
    }

    const sortKey = columnSort.key;
    const dir = columnSort.direction === 'asc' ? 1 : -1;

    return [...filtered].sort((a, b) => {
      if (sortKey === 'startDate') {
        const timeA = a.startDate ? new Date(a.startDate).getTime() : 0;
        const timeB = b.startDate ? new Date(b.startDate).getTime() : 0;
        return (timeA - timeB) * dir;
      }
      const valA = String(a[sortKey] || '').toLowerCase();
      const valB = String(b[sortKey] || '').toLowerCase();
      return valA.localeCompare(valB) * dir;
    });
  }, [projects, columnFilters, columnSort]);

  const paginatedProjects = useMemo(() => {
    return processedProjects.slice((page - 1) * pageSize, page * pageSize);
  }, [processedProjects, page, pageSize]);

  const isAllPageSelected =
    paginatedProjects.length > 0 && paginatedProjects.every((p) => selectedIds.includes(p.id));

  const toggleSelectAllPage = (checked: boolean) => {
    const pageIds = paginatedProjects.map((p) => p.id);
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    }
  };

  const toggleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    } else {
      setSelectedIds((prev) => prev.filter((item) => item !== id));
    }
  };

  const handleExport = (format: 'xlsx' | 'csv') => {
    const sourceRows =
      selectedIds.length > 0
        ? processedProjects.filter((p) => selectedIds.includes(p.id))
        : processedProjects;

    if (sourceRows.length === 0) {
      toast.error('Tidak ada data project untuk di-export');
      return;
    }

    const exportData = sourceRows.map((p) => ({
      'Project ID': p.projectCode || '',
      'Project Name': p.projectName || '',
      'Project Type': p.projectType || '',
      Customer: p.customer || '',
      Region: p.region || '',
      'Start Date': p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : '',
      PIC: p.pic || '',
      'WhatsApp Number': p.whatsappNumber || '',
      Status: p.status || '',
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const dateSuffix = new Date().toISOString().split('T')[0];

    if (format === 'xlsx') {
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Projects');
      XLSX.writeFile(wb, `Projects_Export_${dateSuffix}.xlsx`);
    } else {
      const csvContent = '\uFEFF' + XLSX.utils.sheet_to_csv(ws);
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Projects_Export_${dateSuffix}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    toast.success(`Berhasil export ${sourceRows.length} project ke ${format.toUpperCase()}`);
  };

  const handleDownloadTemplate = () => {
    const templateRows = [
      {
        'Project ID': 'PRJ-2026-001',
        'Project Name *': 'Fiber Optic Jakarta - Bandung',
        Customer: 'PT Telkom Indonesia',
        Region: 'Jawa Barat',
        'Start Date (YYYY-MM-DD)': '2026-05-01',
        PIC: 'Budi Santoso',
        'WhatsApp Number': '6281234567890',
        'Project Type': 'FTTx',
        Status: 'PLANNING',
      },
    ];

    const guideRows = [
      { Kolom: 'Project ID', Keterangan: 'Opsional. Kosongkan jika ingin auto-generate (PRJ-YYYY-XXX).' },
      { Kolom: 'Project Name *', Keterangan: 'Wajib diisi.' },
      { Kolom: 'Customer', Keterangan: 'Nama customer / klien.' },
      { Kolom: 'Region', Keterangan: 'Wilayah / area project.' },
      { Kolom: 'Start Date (YYYY-MM-DD)', Keterangan: 'Format tanggal YYYY-MM-DD (contoh: 2026-05-01).' },
      { Kolom: 'PIC', Keterangan: 'Nama Person in Charge.' },
      { Kolom: 'WhatsApp Number', Keterangan: 'Nomor WhatsApp format internasional (contoh: 6281234567890).' },
      { Kolom: 'Project Type', Keterangan: 'Pilihan: FTTx, OSP, ISP, Tower, Maintenance, Others.' },
      { Kolom: 'Status', Keterangan: 'Pilihan: PLANNING, IN_PROGRESS, COMPLETED, ON_HOLD (default: PLANNING).' },
    ];

    const wb = XLSX.utils.book_new();
    const wsTemplate = XLSX.utils.json_to_sheet(templateRows);
    const wsGuide = XLSX.utils.json_to_sheet(guideRows);
    XLSX.utils.book_append_sheet(wb, wsTemplate, 'Template Projects');
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Panduan');
    XLSX.writeFile(wb, 'Projects_Import_Template.xlsx');
    toast.success('Template Excel berhasil diunduh');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const buffer = await file.arrayBuffer();
      const wb = XLSX.read(buffer, { type: 'array', cellDates: true });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        toast.error('File Excel tidak memiliki sheet');
        return;
      }

      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(wb.Sheets[firstSheetName], {
        defval: '',
      });

      if (rawRows.length === 0) {
        toast.error('File Excel kosong');
        return;
      }

      const normalizeHeader = (key: string) =>
        key
          .toLowerCase()
          .replace(/\*|\(.*?\)/g, '')
          .replace(/[^a-z0-9]/g, '');

      const mappedProjects = rawRows.map((row) => {
        const normalized: Record<string, any> = {};
        for (const [k, v] of Object.entries(row)) {
          normalized[normalizeHeader(k)] = v;
        }
        return {
          projectCode: normalized.projectid || normalized.projectcode || normalized.code || '',
          projectName: normalized.projectname || normalized.name || normalized.namaproject || '',
          customer: normalized.customer || normalized.client || '',
          region: normalized.region || normalized.area || '',
          startDate: normalized.startdate || normalized.tanggalmulai || '',
          pic: normalized.pic || '',
          whatsappNumber: normalized.whatsappnumber || normalized.whatsapp || normalized.nohp || '',
          projectType: normalized.projecttype || normalized.type || '',
          status: normalized.status || 'PLANNING',
        };
      });

      const { data } = await api.post('/api/projects/import', { projects: mappedProjects });
      const skipped = Array.isArray(data?.errors) ? data.errors.length : 0;
      if (skipped > 0) {
        toast.success(`${data.insertedCount} project berhasil diimport (${skipped} baris dilewati)`);
      } else {
        toast.success(`${data.insertedCount} project berhasil diimport`);
      }
      fetchProjects();
    } catch (error: any) {
      console.error('Failed to import projects:', error);
      toast.error(error?.response?.data?.message || 'Gagal mengimport file Excel');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <div className="space-y-6 w-full min-w-0">
      <div className="animate-fade-in">
        <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your network infrastructure projects and core Project IDs</p>
      </div>

      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editId ? 'Edit Project' : 'Create Project'}</DialogTitle>
            <DialogDescription>
              {editId ? 'Update the details of this project.' : 'Add a new project to your inventory management system.'}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="projectCode">Project ID / Code (Auto-generated if empty)</Label>
              <Input
                id="projectCode"
                placeholder="e.g. PRJ-2026-001"
                value={formData.projectCode}
                onChange={(e) => setFormData({ ...formData, projectCode: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="projectName">Project Name *</Label>
              <Input
                id="projectName"
                placeholder="e.g. Fiber Optic Jkt-Bdg"
                required
                value={formData.projectName}
                onChange={(e) => setFormData({ ...formData, projectName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer">Customer / Client</Label>
              <Input
                id="customer"
                placeholder="e.g. PT Telkom"
                required
                value={formData.customer}
                onChange={(e) => setFormData({ ...formData, customer: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="region">Region / Area</Label>
              <Input
                id="region"
                placeholder="e.g. Jawa Barat"
                required
                value={formData.region}
                onChange={(e) => setFormData({ ...formData, region: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="startDate">Start Date</Label>
              <DatePicker
                value={formData.startDate}
                onChange={(value) => setFormData({ ...formData, startDate: value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pic">PIC (Person in Charge)</Label>
              <Select
                value={
                  formData.pic
                    ? (usersList.some(u => u.name === formData.pic)
                        ? formData.pic
                        : `LEGACY_${formData.pic}`)
                    : '__UNASSIGNED__'
                }
                onValueChange={(val) => {
                  if (!val || val === '__UNASSIGNED__') {
                    setFormData({ ...formData, pic: '' });
                  } else if (val.startsWith('LEGACY_')) {
                    // Tetap mempertahankan teks lama
                  } else {
                    setFormData({ ...formData, pic: val });
                  }
                }}
              >
                <SelectTrigger id="pic" className="w-full h-10 bg-background">
                  <SelectValue placeholder="Pilih User sebagai PIC">
                    {formData.pic || null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  <SelectItem value="__UNASSIGNED__">
                    <span className="text-muted-foreground italic">-- Belum ada PIC (Unassigned) --</span>
                  </SelectItem>
                  {formData.pic && !usersList.some(u => u.name === formData.pic) && (
                    <SelectItem value={`LEGACY_${formData.pic}`}>
                      <span>{formData.pic} (Manual / Teks Lama)</span>
                    </SelectItem>
                  )}
                  {usersList.map((u) => (
                    <SelectItem key={u.id} value={u.name}>
                      <div className="flex items-center justify-between w-full gap-4">
                        <span className="font-medium text-foreground">{u.name}</span>
                        {u.role && (
                          <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 font-normal">
                            {u.role.replace(/_/g, ' ')}
                          </Badge>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="whatsappNumber">WhatsApp Number</Label>
              <Input
                id="whatsappNumber"
                placeholder="e.g. 628123456789"
                value={formData.whatsappNumber}
                onChange={(e) => setFormData({ ...formData, whatsappNumber: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="projectType">Project Type</Label>
              <Select value={formData.projectType} onValueChange={(val) => setFormData({ ...formData, projectType: val || "" })}>
                <SelectTrigger id="projectType" className="w-full">
                  <SelectValue placeholder="Select type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FTTx">FTTx</SelectItem>
                  <SelectItem value="OSP">OSP</SelectItem>
                  <SelectItem value="ISP">ISP</SelectItem>
                  <SelectItem value="Tower">Tower</SelectItem>
                  <SelectItem value="Maintenance">Maintenance</SelectItem>
                  <SelectItem value="Others">Others</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {editId && (
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select value={formData.status} onValueChange={(val) => setFormData({ ...formData, status: val || "" })}>
                  <SelectTrigger id="status" className="w-full">
                    {formData.status ? (
                      <span>
                        {formData.status === 'PLANNING' && 'Planning'}
                        {formData.status === 'IN_PROGRESS' && 'In Progress'}
                        {formData.status === 'COMPLETED' && 'Completed'}
                        {formData.status === 'ON_HOLD' && 'On Hold'}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Select status</span>
                    )}
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PLANNING">Planning</SelectItem>
                    <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                    <SelectItem value="COMPLETED">Completed</SelectItem>
                    <SelectItem value="ON_HOLD">On Hold</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <DialogFooter className="pt-4">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {editId ? 'Save Changes' : 'Create Project'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteId} onOpenChange={(open) => !open && setDeleteId(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>
            <DialogDescription>
              This will permanently delete this project and all of its data. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4">
            <Button variant="outline" onClick={() => setDeleteId(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={isBulkDeleteOpen} onOpenChange={setIsBulkDeleteOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Delete {selectedIds.length} Selected Projects?</DialogTitle>
            <DialogDescription>
              This will permanently delete {selectedIds.length} selected project(s) and their activity logs. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="pt-4">
            <Button variant="outline" onClick={() => setIsBulkDeleteOpen(false)} disabled={isBulkDeleting}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleBulkDelete} disabled={isBulkDeleting}>
              {isBulkDeleting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Delete ({selectedIds.length})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Search and Action */}
      <div className="flex flex-col gap-4 animate-fade-in w-full" style={{ animationDelay: '100ms' }}>
        <input
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          ref={fileInputRef}
          onChange={handleImportFile}
        />
        <div className="flex flex-wrap justify-between items-center gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {hasActiveColumnFilters && (
              <Button variant="ghost" size="sm" onClick={resetColumnFiltersAndSort} className="gap-1.5 text-muted-foreground">
                <X className="w-3.5 h-3.5" /> Reset Filter Kolom
              </Button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            <Button variant="ghost" size="sm" className="gap-1.5 text-muted-foreground" onClick={handleDownloadTemplate}>
              <FileSpreadsheet className="w-4 h-4" /> Template
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => fileInputRef.current?.click()}
              disabled={isImporting}
            >
              {isImporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Import Excel
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger
                type="button"
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md text-sm font-medium transition-colors border border-input bg-background shadow-xs hover:bg-accent hover:text-accent-foreground h-8 px-3"
              >
                <Download className="w-4 h-4" /> Export
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44">
                <DropdownMenuItem onClick={() => handleExport('xlsx')} className="cursor-pointer">
                  <FileSpreadsheet className="mr-2 h-4 w-4 text-green-600" />
                  Export Excel (.xlsx)
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport('csv')} className="cursor-pointer">
                  <FileText className="mr-2 h-4 w-4 text-blue-600" />
                  Export CSV (.csv)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button className="gap-2 w-full sm:w-auto" onClick={openCreateDialog}>
              <Plus className="w-4 h-4" /> New Project
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap gap-4 items-end w-full">
          <div className="flex-1 min-w-[200px]">
            <Label className="text-xs mb-1.5 block text-muted-foreground">Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search project ID, name, or client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>
          </div>
          <div className="w-[160px]">
            <Label className="text-xs mb-1.5 block text-muted-foreground">Start Date From</Label>
            <DatePicker
              value={filterStartDate}
              onChange={(value) => setFilterStartDate(value)}
            />
          </div>
          <div className="w-[160px]">
            <Label className="text-xs mb-1.5 block text-muted-foreground">Start Date To</Label>
            <DatePicker
              value={filterEndDate}
              onChange={(value) => setFilterEndDate(value)}
            />
          </div>
          <div className="w-[180px]">
            <Label className="text-xs mb-1.5 block text-muted-foreground">Sort By</Label>
            <Select value={sortBy} onValueChange={(val) => setSortBy(val || "")}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Sort By" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest First</SelectItem>
                <SelectItem value="oldest">Oldest First</SelectItem>
                <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                <SelectItem value="name-desc">Name (Z-A)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      <div className="animate-fade-in w-full min-w-0 space-y-3" style={{ animationDelay: '200ms' }}>
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-primary/20 bg-primary/5 px-4 py-2.5 text-sm">
            <div className="flex items-center gap-3">
              <span className="font-medium text-primary">{selectedIds.length} project dipilih</span>
              {selectedIds.length < processedProjects.length && (
                <Button
                  type="button"
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-xs"
                  onClick={() => setSelectedIds(processedProjects.map((p) => p.id))}
                >
                  Pilih semua ({processedProjects.length})
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => setSelectedIds([])}
              >
                Batal pilih
              </Button>
            </div>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="gap-1.5 h-8"
              onClick={() => setIsBulkDeleteOpen(true)}
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Selected ({selectedIds.length})
            </Button>
          </div>
        )}
        {loading ? (
          <div className="p-8 text-center flex flex-col items-center bg-card border rounded-xl ">
            <Loader2 className="w-8 h-8 text-primary animate-spin mb-4" />
            <p className="text-muted-foreground">Loading projects...</p>
          </div>
        ) : processedProjects.length > 0 ? (
          <>
            <Table className="whitespace-nowrap">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[44px]">
                    <Checkbox
                      aria-label="Select all on page"
                      checked={isAllPageSelected}
                      onCheckedChange={(checked) => toggleSelectAllPage(Boolean(checked))}
                    />
                  </TableHead>
                  <TableHead className="w-[160px]">
                    <ColumnHeaderFilterSort
                      title="Project ID"
                      sortDirection={columnSort.key === 'projectCode' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('projectCode', dir)}
                      filterType="text"
                      filterValue={columnFilters.projectCode}
                      onFilterChange={(val) => {
                        setColumnFilters((prev) => ({ ...prev, projectCode: val }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[260px]">
                    <ColumnHeaderFilterSort
                      title="Project Name"
                      sortDirection={columnSort.key === 'projectName' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('projectName', dir)}
                      filterType="text"
                      filterValue={columnFilters.projectName}
                      onFilterChange={(val) => {
                        setColumnFilters((prev) => ({ ...prev, projectName: val }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[200px]">
                    <ColumnHeaderFilterSort
                      title="Customer"
                      sortDirection={columnSort.key === 'customer' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('customer', dir)}
                      filterType="text"
                      filterValue={columnFilters.customer}
                      onFilterChange={(val) => {
                        setColumnFilters((prev) => ({ ...prev, customer: val }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[200px]">
                    <ColumnHeaderFilterSort
                      title="Region"
                      sortDirection={columnSort.key === 'region' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('region', dir)}
                      filterType="text"
                      filterValue={columnFilters.region}
                      onFilterChange={(val) => {
                        setColumnFilters((prev) => ({ ...prev, region: val }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[160px]">
                    <ColumnHeaderFilterSort
                      title="Start Date"
                      sortDirection={columnSort.key === 'startDate' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('startDate', dir)}
                      filterType="date-range"
                      dateFrom={columnFilters.startDateFrom}
                      dateTo={columnFilters.startDateTo}
                      onDateRangeChange={(from, to) => {
                        setColumnFilters((prev) => ({ ...prev, startDateFrom: from, startDateTo: to }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[200px]">
                    <ColumnHeaderFilterSort
                      title="PIC"
                      sortDirection={columnSort.key === 'pic' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('pic', dir)}
                      filterType="text"
                      filterValue={columnFilters.pic}
                      onFilterChange={(val) => {
                        setColumnFilters((prev) => ({ ...prev, pic: val }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[140px]">
                    <ColumnHeaderFilterSort
                      title="Status"
                      sortDirection={columnSort.key === 'status' ? columnSort.direction : null}
                      onSortChange={(dir) => handleColumnSortChange('status', dir)}
                      filterType="select"
                      selectOptions={[
                        { label: 'Planning', value: 'PLANNING' },
                        { label: 'In Progress', value: 'IN_PROGRESS' },
                        { label: 'Completed', value: 'COMPLETED' },
                        { label: 'On Hold', value: 'ON_HOLD' },
                      ]}
                      selectedValues={columnFilters.status}
                      onSelectedValuesChange={(vals) => {
                        setColumnFilters((prev) => ({ ...prev, status: vals }));
                        setPage(1);
                      }}
                    />
                  </TableHead>
                  <TableHead className="w-[80px] text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedProjects.map((project) => (
                  <TableRow
                    key={project.id}
                    className={`hover:bg-muted/30 group ${selectedIds.includes(project.id) ? 'bg-primary/5' : ''}`}
                  >
                    <TableCell className="w-[44px]">
                      <Checkbox
                        aria-label={`Select ${project.projectName}`}
                        checked={selectedIds.includes(project.id)}
                        onCheckedChange={(checked) => toggleSelectOne(project.id, Boolean(checked))}
                      />
                    </TableCell>
                    <TableCell className="font-medium text-primary w-[150px]">
                      <div className="flex items-center gap-1.5">
                        <Hash className="w-3.5 h-3.5 text-primary opacity-70" />
                        <span>{project.projectCode || '-'}</span>
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-2">
                          <FolderKanban className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                          {project.projectName}
                        </div>
                        {project.projectType && (
                          <Badge variant="outline" className="w-fit mt-1 text-[10px] h-4 px-1.5 font-normal">
                            {project.projectType}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{project.customer}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <MapPin className="w-3 h-3" />
                        {project.region}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1 text-sm text-muted-foreground">
                        <Calendar className="w-3 h-3" />
                        {formatDate(project.startDate)}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-1 text-sm text-muted-foreground">
                          <Users className="w-3 h-3" />
                          {project.pic}
                        </div>
                        {project.whatsappNumber && (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Phone className="w-3 h-3 text-green-600" />
                            <a href={`https://wa.me/${project.whatsappNumber.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-green-600 transition-colors">
                              {project.whatsappNumber}
                            </a>
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={project.status} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger className="h-8 w-8 p-0 inline-flex items-center justify-center rounded-md hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
                          <span className="sr-only">Open menu</span>
                          <MoreHorizontal className="h-4 w-4 text-muted-foreground" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-48 shadow-lg">
                          <DropdownMenuItem onClick={() => setViewProject(project)} className="cursor-pointer">
                            <Eye className="mr-2 h-4 w-4 text-muted-foreground" />
                            Lihat Detil
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openActivityLog(project)} className="cursor-pointer">
                            <History className="mr-2 h-4 w-4 text-muted-foreground" />
                            Activity Log
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => openEditDialog(project)} className="cursor-pointer">
                            <Pencil className="mr-2 h-4 w-4 text-muted-foreground" />
                            Edit Project
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => setDeleteId(project.id)} className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive">
                            <Trash2 className="mr-2 h-4 w-4" />
                            Delete
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <DataTablePagination 
              totalItems={processedProjects.length} 
              pageSize={pageSize} 
              currentPage={page} 
              onPageChange={setPage} 
              onPageSizeChange={setPageSize} 
            />
          </>
        ) : (
          <div className="text-center py-16 bg-card border rounded-xl ">
            <FolderKanban className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-50" />
            <p className="text-muted-foreground">
              {hasActiveColumnFilters ? 'No projects match your column filters' : 'No projects found'}
            </p>
            {hasActiveColumnFilters ? (
              <Button variant="link" onClick={resetColumnFiltersAndSort} className="mt-2">
                Reset column filters
              </Button>
            ) : (
              <Button variant="link" onClick={openCreateDialog} className="mt-2">
                Create your first project
              </Button>
            )}
          </div>
        )}
      </div>
      
      <Sheet open={isLogOpen} onOpenChange={setIsLogOpen}>
        <SheetContent className="w-full sm:max-w-md overflow-y-auto">
          <SheetHeader className="mb-6">
            <SheetTitle>Activity Log</SheetTitle>
            <SheetDescription>History of changes for {selectedProjectName}</SheetDescription>
          </SheetHeader>
          
          <div className="relative border-l ml-6 pl-6 space-y-6">
            {loadingActivities ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : activities.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">No activities found.</p>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="relative">
                  <div className="absolute -left-[37px] bg-background border p-1 rounded-full text-muted-foreground shadow-sm">
                    {getActivityIcon(act.action, act.details)}
                  </div>
                  <div className="pt-0.5">
                    <div className="text-sm text-foreground leading-relaxed">{renderActivityDetails(act.details)}</div>
                    <p className="text-xs text-muted-foreground mt-1">{formatDate(act.createdAt)}</p>
                  </div>
                </div>
              ))
            )}
          </div>
        </SheetContent>
      </Sheet>

      <Dialog open={!!viewProject} onOpenChange={(open) => !open && setViewProject(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderKanban className="w-5 h-5 text-primary" />
              {viewProject?.projectName}
            </DialogTitle>
            <DialogDescription>
              Detailed project information
            </DialogDescription>
          </DialogHeader>
          
          {viewProject && (
            <div className="grid grid-cols-2 gap-4 py-4">
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Project ID</span>
                <p className="font-medium text-sm text-primary">{viewProject.projectCode || '-'}</p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Customer</span>
                <p className="font-medium text-sm">{viewProject.customer}</p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Region</span>
                <p className="font-medium text-sm flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {viewProject.region}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Type</span>
                <p className="font-medium text-sm">{viewProject.projectType || '-'}</p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Status</span>
                <div><StatusBadge status={viewProject.status} /></div>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">Start Date</span>
                <p className="font-medium text-sm flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {viewProject.startDate ? formatDate(viewProject.startDate) : '-'}
                </p>
              </div>
              <div className="space-y-1">
                <span className="text-xs text-muted-foreground">PIC</span>
                <p className="font-medium text-sm flex items-center gap-1">
                  <Users className="w-3 h-3" /> {viewProject.pic}
                </p>
              </div>
              {viewProject.whatsappNumber && (
                <div className="space-y-1 col-span-2">
                  <span className="text-xs text-muted-foreground">WhatsApp</span>
                  <p className="font-medium text-sm flex items-center gap-1">
                    <Phone className="w-3 h-3 text-green-600" />
                    <a href={`https://wa.me/${viewProject.whatsappNumber.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="hover:text-green-600 transition-colors">
                      {viewProject.whatsappNumber}
                    </a>
                  </p>
                </div>
              )}
            </div>
          )}
          
          <DialogFooter>
            <Button onClick={() => setViewProject(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
