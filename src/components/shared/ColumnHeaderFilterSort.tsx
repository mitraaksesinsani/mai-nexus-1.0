'use client';

import { ArrowDown, ArrowUp, ArrowUpDown, Filter, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

export type SortDirection = 'asc' | 'desc' | null;

interface SelectOption {
  label: string;
  value: string;
}

interface ColumnHeaderFilterSortProps {
  title: string;
  sortDirection: SortDirection;
  onSortChange: (dir: SortDirection) => void;
  filterType?: 'text' | 'select' | 'date-range';
  filterValue?: string;
  onFilterChange?: (val: string) => void;
  selectOptions?: SelectOption[];
  selectedValues?: string[];
  onSelectedValuesChange?: (vals: string[]) => void;
  dateFrom?: string;
  dateTo?: string;
  onDateRangeChange?: (from: string, to: string) => void;
}

export function ColumnHeaderFilterSort({
  title,
  sortDirection,
  onSortChange,
  filterType = 'text',
  filterValue = '',
  onFilterChange,
  selectOptions = [],
  selectedValues = [],
  onSelectedValuesChange,
  dateFrom = '',
  dateTo = '',
  onDateRangeChange,
}: ColumnHeaderFilterSortProps) {
  const isFilterActive =
    (filterType === 'text' && filterValue.trim().length > 0) ||
    (filterType === 'select' && selectedValues.length > 0) ||
    (filterType === 'date-range' && (Boolean(dateFrom) || Boolean(dateTo)));

  const cycleSort = () => {
    if (sortDirection === null) onSortChange('asc');
    else if (sortDirection === 'asc') onSortChange('desc');
    else onSortChange(null);
  };

  const clearFilter = () => {
    if (filterType === 'text' && onFilterChange) onFilterChange('');
    if (filterType === 'select' && onSelectedValuesChange) onSelectedValuesChange([]);
    if (filterType === 'date-range' && onDateRangeChange) onDateRangeChange('', '');
  };

  const toggleSelectOption = (val: string, checked: boolean) => {
    if (!onSelectedValuesChange) return;
    if (checked) {
      onSelectedValuesChange([...selectedValues, val]);
    } else {
      onSelectedValuesChange(selectedValues.filter((v) => v !== val));
    }
  };

  return (
    <div className="inline-flex items-center gap-1">
      <span>{title}</span>

      <button
        type="button"
        onClick={cycleSort}
        title={`Sort ${title}`}
        className={cn(
          'inline-flex h-6 w-6 items-center justify-center rounded hover:bg-muted transition-colors',
          sortDirection ? 'text-primary bg-primary/10' : 'text-muted-foreground/70 hover:text-foreground'
        )}
      >
        {sortDirection === 'asc' ? (
          <ArrowUp className="h-3.5 w-3.5" />
        ) : sortDirection === 'desc' ? (
          <ArrowDown className="h-3.5 w-3.5" />
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5" />
        )}
      </button>

      <Popover>
        <PopoverTrigger
          type="button"
          title={`Filter ${title}`}
          className={cn(
            'relative inline-flex h-6 w-6 items-center justify-center rounded hover:bg-muted transition-colors',
            isFilterActive ? 'text-primary bg-primary/10' : 'text-muted-foreground/70 hover:text-foreground'
          )}
        >
          <Filter className="h-3.5 w-3.5" />
          {isFilterActive && (
            <span className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-primary" />
          )}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-3 space-y-3">
          <div className="flex items-center justify-between border-b pb-2">
            <span className="text-xs font-semibold text-foreground">{title}</span>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant={sortDirection === 'asc' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => onSortChange(sortDirection === 'asc' ? null : 'asc')}
              >
                <ArrowUp className="h-3 w-3 mr-1" /> Asc
              </Button>
              <Button
                type="button"
                variant={sortDirection === 'desc' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-6 px-2 text-[11px]"
                onClick={() => onSortChange(sortDirection === 'desc' ? null : 'desc')}
              >
                <ArrowDown className="h-3 w-3 mr-1" /> Desc
              </Button>
            </div>
          </div>

          {filterType === 'text' && (
            <div className="space-y-2">
              <Label className="text-xs text-muted-foreground">Filter {title}</Label>
              <div className="relative">
                <Input
                  value={filterValue}
                  onChange={(e) => onFilterChange?.(e.target.value)}
                  placeholder={`Cari ${title.toLowerCase()}...`}
                  className="h-8 text-xs pr-7"
                />
                {filterValue && (
                  <button
                    type="button"
                    onClick={clearFilter}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {filterType === 'select' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Filter {title}</Label>
                {isFilterActive && (
                  <button
                    type="button"
                    onClick={clearFilter}
                    className="text-[11px] text-primary hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {selectOptions.map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 text-xs cursor-pointer py-1 px-1 rounded hover:bg-muted/50"
                  >
                    <Checkbox
                      checked={selectedValues.includes(opt.value)}
                      onCheckedChange={(checked) => toggleSelectOption(opt.value, Boolean(checked))}
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {filterType === 'date-range' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Rentang Tanggal</Label>
                {isFilterActive && (
                  <button
                    type="button"
                    onClick={clearFilter}
                    className="text-[11px] text-primary hover:underline"
                  >
                    Reset
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                <div>
                  <Label className="text-[11px] text-muted-foreground">Dari</Label>
                  <Input
                    type="date"
                    value={dateFrom}
                    onChange={(e) => onDateRangeChange?.(e.target.value, dateTo)}
                    className="h-8 text-xs"
                  />
                </div>
                <div>
                  <Label className="text-[11px] text-muted-foreground">Sampai</Label>
                  <Input
                    type="date"
                    value={dateTo}
                    onChange={(e) => onDateRangeChange?.(dateFrom, e.target.value)}
                    className="h-8 text-xs"
                  />
                </div>
              </div>
            </div>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
