"use client";

import { ReactNode } from "react";
import { Search, Filter, X, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

interface FilterOption {
  label: string;
  value: string;
}

interface FilterBarProps {
  onSearchChange: (value: string) => void;
  searchValue: string;
  searchPlaceholder?: string;
  onStatusChange?: (value: string) => void;
  statusValue?: string;
  statusOptions?: FilterOption[];
  onDateRangeChange?: (value: string) => void;
  dateRangeValue?: string;
  enableDateFilter?: boolean;
  onReset: () => void;
  children?: ReactNode;
  resultCount: number;
}

export function FilterBar({
  onSearchChange,
  searchValue,
  searchPlaceholder = "Search...",
  onStatusChange,
  statusValue,
  statusOptions = [],
  onDateRangeChange,
  dateRangeValue,
  enableDateFilter = false,
  onReset,
  children,
  resultCount
}: FilterBarProps) {
  
  const hasActiveFilters = searchValue || 
    (statusValue && statusValue !== 'all') || 
    (dateRangeValue && dateRangeValue !== 'all');

  return (
    <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm mb-6 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center gap-4">
        {/* Search Input */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder={searchPlaceholder}
            value={searchValue}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 bg-slate-50 border-slate-200 focus:bg-white transition-all h-10"
          />
        </div>

        <div className="flex flex-col sm:flex-row gap-2 w-full lg:w-auto">
          {/* Status Select */}
          {onStatusChange && statusOptions.length > 0 && (
            <Select value={statusValue} onValueChange={onStatusChange}>
              <SelectTrigger className="w-full sm:w-[160px] h-10 bg-slate-50 border-slate-200">
                <Filter className="mr-2 h-4 w-4 text-slate-500" />
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                {statusOptions.map((option) => (
                  <SelectItem key={option.value} value={option.value}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {/* Date Select */}
          {enableDateFilter && onDateRangeChange && (
            <Select value={dateRangeValue} onValueChange={onDateRangeChange}>
              <SelectTrigger className="w-full sm:w-[160px] h-10 bg-slate-50 border-slate-200">
                <Calendar className="mr-2 h-4 w-4 text-slate-500" />
                <SelectValue placeholder="Date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Time</SelectItem>
                <SelectItem value="today">Today</SelectItem>
                <SelectItem value="week">This Week</SelectItem>
                <SelectItem value="month">This Month</SelectItem>
              </SelectContent>
            </Select>
          )}

          {/* Custom Children (Like Driver Select) */}
          {children}

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <Button 
              variant="ghost" 
              onClick={onReset}
              className="h-10 text-slate-500 hover:text-red-600 hover:bg-red-50 px-3"
            >
              <X className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Clear</span>
            </Button>
          )}
        </div>
      </div>
      <div className="text-xs text-slate-500 font-medium px-1">
        Showing {resultCount} results
      </div>
    </div>
  );
}