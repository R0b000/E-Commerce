import React from 'react';

// ============================================================================
// Base Primitive Skeleton Box
// ============================================================================
export interface AppSkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full' | 'none';
  variant?: 'rectangular' | 'circular' | 'text';
}

export const AppSkeleton: React.FC<AppSkeletonProps> = ({
  className = '',
  width,
  height,
  rounded = 'md',
  variant = 'rectangular',
}) => {
  const roundedClass =
    variant === 'circular'
      ? 'rounded-full'
      : rounded === 'full'
      ? 'rounded-full'
      : rounded === 'sm'
      ? 'rounded'
      : rounded === 'lg'
      ? 'rounded-lg'
      : rounded === 'xl'
      ? 'rounded-xl'
      : rounded === '2xl'
      ? 'rounded-2xl'
      : rounded === 'none'
      ? 'rounded-none'
      : 'rounded-md';

  const style: React.CSSProperties = {
    width: width ?? (variant === 'circular' ? height : undefined),
    height: height ?? (variant === 'text' ? '12px' : undefined),
  };

  return (
    <div
      style={style}
      className={`animate-pulse bg-gradient-to-r from-slate-200 via-slate-100 to-slate-200 bg-[length:200%_100%] ${roundedClass} ${className}`}
    />
  );
};

// ============================================================================
// Table Skeleton (renders multiple realistic <tr> rows for <tbody>)
// ============================================================================
export interface TableSkeletonProps {
  columns?: number;
  rows?: number;
  hasAvatar?: boolean;
}

export const TableSkeleton: React.FC<TableSkeletonProps> = ({
  columns = 6,
  rows = 5,
  hasAvatar = true,
}) => {
  const rowList = Array.from({ length: rows });

  // Realistic width variations for columns
  const widths = ['w-24', 'w-36', 'w-28', 'w-16', 'w-20', 'w-32', 'w-20'];

  return (
    <>
      {rowList.map((_, rowIndex) => (
        <tr key={rowIndex} className="border-b border-slate-100 hover:bg-slate-50/40 transition-colors">
          {Array.from({ length: columns }).map((__, colIndex) => {
            // First column: avatar + text or code pill
            if (colIndex === 0 && hasAvatar) {
              return (
                <td key={colIndex} className="py-3.5 px-6">
                  <div className="flex items-center gap-3">
                    <AppSkeleton variant="circular" width="32px" height="32px" />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <AppSkeleton height="12px" className="w-28" />
                      <AppSkeleton height="9px" className="w-20" />
                    </div>
                  </div>
                </td>
              );
            }

            // Last column: action button skeletons
            if (colIndex === columns - 1) {
              return (
                <td key={colIndex} className="py-3.5 px-6 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <AppSkeleton height="26px" className="w-16" rounded="lg" />
                    <AppSkeleton height="26px" className="w-8" rounded="lg" />
                  </div>
                </td>
              );
            }

            // Middle columns: tags, currency, text
            const w = widths[(rowIndex + colIndex) % widths.length];
            return (
              <td key={colIndex} className="py-3.5 px-4">
                <AppSkeleton height="11px" className={w} />
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
};

// ============================================================================
// Card / Grid Skeleton (for Products, Categories, Reviews grid)
// ============================================================================
export interface CardSkeletonProps {
  count?: number;
  columns?: 2 | 3 | 4 | 5;
}

export const CardSkeleton: React.FC<CardSkeletonProps> = ({
  count = 6,
  columns = 3,
}) => {
  const cards = Array.from({ length: count });

  const gridCols =
    columns === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : columns === 4
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      : columns === 5
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';

  return (
    <div className={`grid ${gridCols} gap-4 sm:gap-6 w-full`}>
      {cards.map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3 flex flex-col justify-between"
        >
          {/* Card Image Area */}
          <AppSkeleton height="160px" rounded="xl" className="w-full" />

          {/* Text & Meta */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <AppSkeleton height="10px" className="w-16" rounded="full" />
              <AppSkeleton height="10px" className="w-12" rounded="full" />
            </div>
            <AppSkeleton height="14px" className="w-3/4" />
            <AppSkeleton height="10px" className="w-full" />
          </div>

          {/* Bottom Price & Button */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <AppSkeleton height="18px" className="w-16" />
            <AppSkeleton height="32px" className="w-24" rounded="xl" />
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Dashboard Skeleton (KPI stats, charts, recent table)
// ============================================================================
export const DashboardSkeleton: React.FC = () => {
  return (
    <div className="space-y-6 w-full font-['Poppins','Inter',sans-serif]">
      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-3 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <AppSkeleton height="12px" className="w-24" />
              <AppSkeleton variant="circular" width="28px" height="28px" />
            </div>
            <AppSkeleton height="28px" className="w-32" />
            <AppSkeleton height="10px" className="w-40" />
          </div>
        ))}
      </div>

      {/* Row 2: Chart Area & Activity Area */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <div className="space-y-1">
              <AppSkeleton height="14px" className="w-36" />
              <AppSkeleton height="10px" className="w-48" />
            </div>
            <AppSkeleton height="20px" className="w-24" rounded="lg" />
          </div>
          <AppSkeleton height="240px" rounded="xl" className="w-full" />
        </div>

        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4">
          <AppSkeleton height="14px" className="w-32" />
          <AppSkeleton height="10px" className="w-48" />
          <AppSkeleton height="240px" rounded="xl" className="w-full" />
        </div>
      </div>

      {/* Row 3: Recent Activity Table Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <AppSkeleton height="14px" className="w-36" />
            <AppSkeleton height="10px" className="w-56" />
          </div>
          <AppSkeleton height="24px" className="w-20" rounded="lg" />
        </div>
        <div className="space-y-3 pt-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-2.5 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <AppSkeleton variant="circular" width="32px" height="32px" />
                <div className="space-y-1.5">
                  <AppSkeleton height="12px" className="w-32" />
                  <AppSkeleton height="9px" className="w-24" />
                </div>
              </div>
              <AppSkeleton height="14px" className="w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// Matrix / Permissions Skeleton
// ============================================================================
export const MatrixSkeleton: React.FC = () => {
  return (
    <div className="space-y-3 w-full">
      {Array.from({ length: 8 }).map((_, i) => (
        <div key={i} className="flex items-center justify-between p-3.5 bg-white rounded-xl border border-slate-200/70">
          <div className="flex items-center gap-3">
            <AppSkeleton height="14px" className="w-40" />
            <AppSkeleton height="10px" className="w-20" rounded="full" />
          </div>
          <div className="flex items-center gap-4">
            <AppSkeleton height="16px" className="w-16" rounded="sm" />
            <AppSkeleton height="16px" className="w-16" rounded="sm" />
            <AppSkeleton height="16px" className="w-16" rounded="sm" />
            <AppSkeleton height="16px" className="w-16" rounded="sm" />
          </div>
        </div>
      ))}
    </div>
  );
};

// ============================================================================
// Full-Page Layout Skeletons (Match real page shells & grids)
// ============================================================================
export interface DirectoryPageSkeletonProps {
  columns?: number;
  rows?: number;
  hasAvatar?: boolean;
  hasFilter?: boolean;
  hasAddButton?: boolean;
  hasSummaryPanel?: boolean;
  metricCount?: number;
  hasTabs?: boolean;
}

export const DirectoryPageSkeleton: React.FC<DirectoryPageSkeletonProps> = ({
  columns = 6,
  rows = 6,
  hasAvatar = false,
  hasFilter = true,
  hasAddButton = true,
  hasSummaryPanel = true,
  metricCount = 4,
  hasTabs = false,
}) => {
  return (
    <div className="w-full h-full flex flex-col min-h-0 space-y-2.5">
      {/* Breadcrumb Bar */}
      <div className="flex items-center gap-2 shrink-0 px-1">
        <AppSkeleton height="11px" className="w-14" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-24" rounded="sm" />
      </div>

      {/* Two-Column Directory + Summary Sidebar */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4">
        {/* Left Directory Table Card */}
        <div className="flex-1 min-w-0 bg-white rounded-t-2xl rounded-b-[2px] border border-slate-200/70 shadow-xs overflow-hidden flex flex-col">
          {/* Header Toolbar */}
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3">
              <AppSkeleton height="18px" className="w-36" rounded="md" />
              {hasTabs && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <AppSkeleton height="28px" className="w-24" rounded="lg" />
                  <AppSkeleton height="28px" className="w-24" rounded="lg" />
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <AppSkeleton height="32px" className="w-48" rounded="lg" />
              {hasFilter && <AppSkeleton height="32px" className="w-36" rounded="lg" />}
              {hasAddButton && (
                <AppSkeleton height="32px" className="w-28 bg-[#0096C7]/20" rounded="lg" />
              )}
            </div>
          </div>

          {/* Proper HTML Table */}
          <div className="flex-1 overflow-hidden">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200/80">
                  {Array.from({ length: columns }).map((_, idx) => (
                    <th
                      key={idx}
                      className={`py-2.5 ${idx === 0 || idx === columns - 1 ? 'px-6' : 'px-4'} text-left`}
                    >
                      <AppSkeleton
                        height="11px"
                        className={
                          idx === columns - 1
                            ? 'w-14 ml-auto'
                            : idx === 0
                            ? 'w-20'
                            : 'w-24'
                        }
                        rounded="sm"
                      />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <TableSkeleton columns={columns} rows={rows} hasAvatar={hasAvatar} />
              </tbody>
            </table>
          </div>

          {/* Brand Footer Pagination Bar */}
          <div className="px-6 h-[30px] bg-[#0096C7]/15 flex items-center justify-between shrink-0">
            <AppSkeleton height="10px" className="w-28" rounded="sm" />
            <div className="flex items-center gap-2">
              <AppSkeleton height="16px" className="w-16" rounded="sm" />
              <AppSkeleton height="16px" className="w-12" rounded="sm" />
            </div>
          </div>
        </div>

        {/* Right Summary Sidebar */}
        {hasSummaryPanel && (
          <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 space-y-3.5">
            {/* Quick Action Card */}
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs px-4 py-3">
              <AppSkeleton height="32px" className="w-full bg-[#0096C7]/20" rounded="md" />
            </div>

            {/* Summary Metrics Card */}
            <div className="bg-white rounded-2xl border border-slate-200/70 shadow-xs p-4 space-y-3">
              <div className="flex items-center justify-between pb-1">
                <AppSkeleton height="14px" className="w-28" />
                <AppSkeleton height="18px" className="w-20" rounded="full" />
              </div>
              <div className="space-y-3">
                {Array.from({ length: metricCount }).map((_, idx) => (
                  <div key={idx} className="py-2 flex items-center justify-between">
                    <div className="space-y-1.5">
                      <AppSkeleton height="10px" className="w-24" />
                      <AppSkeleton height="24px" className="w-16" />
                      <AppSkeleton height="9px" className="w-28" />
                    </div>
                    <AppSkeleton height="40px" width="40px" rounded="xl" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const MatrixPageSkeleton: React.FC = () => {
  return (
    <div className="w-full h-full flex flex-col min-h-0 space-y-2.5">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 shrink-0 px-1">
        <AppSkeleton height="11px" className="w-14" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-28" rounded="sm" />
      </div>

      {/* Main Matrix Card */}
      <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200/70 shadow-xs overflow-hidden flex flex-col">
        {/* Role Selector + Action Bar */}
        <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <AppSkeleton height="32px" className="w-44" rounded="lg" />
            <AppSkeleton height="32px" className="w-48" rounded="lg" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AppSkeleton height="28px" className="w-24" rounded="lg" />
            <AppSkeleton height="28px" className="w-24" rounded="lg" />
            <AppSkeleton height="30px" className="w-24 bg-[#0096C7]/20" rounded="lg" />
          </div>
        </div>

        {/* 8-Column Permission Matrix Table */}
        <div className="flex-1 overflow-hidden">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200/80">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <th key={idx} className="py-2.5 px-4 text-left">
                    <AppSkeleton height="11px" className={idx === 0 ? 'w-28' : 'w-14 mx-auto'} rounded="sm" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {Array.from({ length: 8 }).map((_, rIdx) => (
                <tr key={rIdx}>
                  <td className="py-3 px-6">
                    <AppSkeleton height="12px" className="w-36" />
                  </td>
                  <td className="py-3 px-4">
                    <AppSkeleton height="18px" className="w-20" rounded="full" />
                  </td>
                  {Array.from({ length: 5 }).map((__, cIdx) => (
                    <td key={cIdx} className="py-3 px-3 text-center">
                      <AppSkeleton variant="circular" width="18px" height="18px" className="mx-auto" />
                    </td>
                  ))}
                  <td className="py-3 px-6 text-right">
                    <AppSkeleton height="24px" className="w-20 ml-auto" rounded="lg" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export interface LogisticsHubSkeletonProps {
  statCount?: number;
  cardCount?: number;
  showBulkBar?: boolean;
}

export const LogisticsHubSkeleton: React.FC<LogisticsHubSkeletonProps> = ({
  statCount = 5,
  cardCount = 3,
  showBulkBar = false,
}) => {
  const gridClass =
    statCount === 6
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : statCount === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : 'grid-cols-2 md:grid-cols-5';

  return (
    <div className="space-y-6 w-full">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <AppSkeleton height="11px" className="w-16" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-12" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-28" rounded="sm" />
      </div>

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <AppSkeleton height="26px" className="w-72" rounded="lg" />
          <AppSkeleton height="13px" className="w-96 max-w-full" />
        </div>
        <div className="flex items-center gap-2">
          <AppSkeleton height="36px" className="w-32" rounded="lg" />
        </div>
      </div>

      {/* Summary Stat Strip */}
      <div className={`grid ${gridClass} gap-3`}>
        {Array.from({ length: statCount }).map((_, idx) => (
          <div key={idx} className="bg-white rounded-xl border border-slate-200/80 p-4 space-y-2">
            <AppSkeleton height="10px" className="w-24" />
            <AppSkeleton height="26px" className="w-12" />
          </div>
        ))}
      </div>

      {/* Optional Bulk Bar */}
      {showBulkBar && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <AppSkeleton height="16px" className="w-40" />
          <div className="flex flex-wrap items-center gap-2">
            <AppSkeleton height="34px" className="w-56" rounded="lg" />
            <AppSkeleton height="34px" className="w-48" rounded="lg" />
            <AppSkeleton height="34px" className="w-40 bg-indigo-100" rounded="lg" />
          </div>
        </div>
      )}

      {/* Filter Tabs + Search Row */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <AppSkeleton key={idx} height="32px" className="w-28" rounded="lg" />
          ))}
        </div>
        <AppSkeleton height="32px" className="w-56" rounded="lg" />
      </div>

      {/* Order / Task Cards */}
      <div className="space-y-4">
        {Array.from({ length: cardCount }).map((_, idx) => (
          <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <AppSkeleton height="16px" className="w-32" />
                  <AppSkeleton height="20px" className="w-24" rounded="full" />
                  <AppSkeleton height="20px" className="w-28" rounded="full" />
                </div>
                <AppSkeleton height="11px" className="w-72 max-w-full" />
              </div>
              <AppSkeleton height="30px" className="w-32" rounded="lg" />
            </div>
            <div className="space-y-2.5">
              {Array.from({ length: 2 }).map((__, rIdx) => (
                <div key={rIdx} className="flex items-center justify-between py-1.5">
                  <div className="flex items-center gap-3">
                    <AppSkeleton height="38px" width="38px" rounded="lg" />
                    <div className="space-y-1.5">
                      <AppSkeleton height="12px" className="w-40" />
                      <AppSkeleton height="10px" className="w-28" />
                    </div>
                  </div>
                  <AppSkeleton height="22px" className="w-28" rounded="full" />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface FormSetupSkeletonProps {
  hasStepper?: boolean;
  twoColumn?: boolean;
}

export const FormSetupSkeleton: React.FC<FormSetupSkeletonProps> = ({
  hasStepper = false,
  twoColumn = false,
}) => {
  if (twoColumn) {
    return (
      <div className="space-y-4 w-full">
        <div className="flex items-center gap-2">
          <AppSkeleton height="11px" className="w-16" rounded="sm" />
          <AppSkeleton height="11px" className="w-2" rounded="sm" />
          <AppSkeleton height="11px" className="w-24" rounded="sm" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Profile Summary Card */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-4">
            <div className="flex flex-col items-center space-y-3">
              <AppSkeleton variant="circular" width="84px" height="84px" />
              <AppSkeleton height="18px" className="w-40" />
              <AppSkeleton height="12px" className="w-28" />
              <AppSkeleton height="22px" className="w-24" rounded="full" />
            </div>
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <AppSkeleton height="12px" className="w-full" />
              <AppSkeleton height="12px" className="w-5/6" />
              <AppSkeleton height="12px" className="w-4/6" />
            </div>
          </div>
          {/* Right Form Card */}
          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <AppSkeleton height="18px" className="w-44" />
              <AppSkeleton height="32px" className="w-28" rounded="lg" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div key={idx} className="space-y-2">
                  <AppSkeleton height="11px" className="w-24" />
                  <AppSkeleton height="38px" className="w-full" rounded="lg" />
                </div>
              ))}
            </div>
            <div className="pt-2 flex justify-end">
              <AppSkeleton height="36px" className="w-32 bg-[#0096C7]/20" rounded="lg" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 w-full">
      <div className="flex items-center gap-2">
        <AppSkeleton height="11px" className="w-14" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-24" rounded="sm" />
      </div>

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 space-y-4">
          <div className="flex items-center justify-between">
            <AppSkeleton height="20px" className="w-40" />
            <AppSkeleton height="24px" className="w-24" rounded="full" />
          </div>
          {hasStepper && (
            <div className="rounded-xl border border-slate-200 px-5 py-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  <AppSkeleton height="36px" width="36px" rounded="xl" />
                  <div className="space-y-1.5">
                    <AppSkeleton height="12px" className="w-20" />
                    <AppSkeleton height="9px" className="w-24" />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="space-y-2">
                <AppSkeleton height="11px" className="w-28" />
                <AppSkeleton height="38px" className="w-full" rounded="lg" />
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
            <AppSkeleton height="36px" className="w-24" rounded="lg" />
            <AppSkeleton height="36px" className="w-32 bg-[#0096C7]/20" rounded="lg" />
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReportPageSkeleton: React.FC = () => {
  return (
    <div className="space-y-5 w-full">
      <div className="flex items-center gap-2">
        <AppSkeleton height="11px" className="w-16" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-28" rounded="sm" />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AppSkeleton height="24px" className="w-56" />
        <div className="flex items-center gap-2">
          <AppSkeleton height="34px" className="w-36" rounded="lg" />
          <AppSkeleton height="34px" className="w-28" rounded="lg" />
        </div>
      </div>
      <DashboardSkeleton />
    </div>
  );
};

export const ReviewGridSkeleton: React.FC = () => {
  return (
    <div className="space-y-4 w-full">
      <div className="flex items-center gap-2">
        <AppSkeleton height="11px" className="w-16" rounded="sm" />
        <AppSkeleton height="11px" className="w-2" rounded="sm" />
        <AppSkeleton height="11px" className="w-28" rounded="sm" />
      </div>
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 flex flex-wrap items-center justify-between gap-3">
        <AppSkeleton height="18px" className="w-40" />
        <div className="flex items-center gap-2">
          <AppSkeleton height="32px" className="w-48" rounded="lg" />
          <AppSkeleton height="32px" className="w-36" rounded="lg" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div key={idx} className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AppSkeleton variant="circular" width="36px" height="36px" />
                <div className="space-y-1.5">
                  <AppSkeleton height="12px" className="w-28" />
                  <AppSkeleton height="10px" className="w-20" />
                </div>
              </div>
              <AppSkeleton height="18px" className="w-24" rounded="full" />
            </div>
            <AppSkeleton height="12px" className="w-full" />
            <AppSkeleton height="12px" className="w-4/5" />
          </div>
        ))}
      </div>
    </div>
  );
};

export const OrderCardsSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <AppSkeleton height="16px" className="w-32" />
                <AppSkeleton height="20px" className="w-24" rounded="full" />
                <AppSkeleton height="20px" className="w-28" rounded="full" />
              </div>
              <AppSkeleton height="11px" className="w-72 max-w-full" />
            </div>
            <AppSkeleton height="30px" className="w-32" rounded="lg" />
          </div>
          <div className="space-y-2.5">
            {Array.from({ length: 2 }).map((__, rIdx) => (
              <div key={rIdx} className="flex items-center justify-between py-1.5">
                <div className="flex items-center gap-3">
                  <AppSkeleton height="38px" width="38px" rounded="lg" />
                  <div className="space-y-1.5">
                    <AppSkeleton height="12px" className="w-40" />
                    <AppSkeleton height="10px" className="w-28" />
                  </div>
                </div>
                <AppSkeleton height="22px" className="w-28" rounded="full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export const OrderTicketGridSkeleton: React.FC<{ count?: number; includeHeader?: boolean }> = ({
  count = 6,
  includeHeader = true,
}) => {
  return (
    <div className="space-y-4 w-full">
      {includeHeader && (
        <>
          <div className="flex items-center justify-between gap-3">
            <AppSkeleton height="24px" className="w-36" />
            <AppSkeleton height="14px" className="w-44" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AppSkeleton height="34px" className="w-14" rounded="lg" />
              <AppSkeleton height="34px" className="w-24" rounded="lg" />
              <AppSkeleton height="34px" className="w-24" rounded="lg" />
              <AppSkeleton height="34px" className="w-24" rounded="lg" />
            </div>
            <div className="flex items-center gap-2">
              <AppSkeleton height="34px" className="w-10" rounded="lg" />
              <AppSkeleton height="34px" className="w-60" rounded="lg" />
            </div>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {Array.from({ length: count }).map((_, idx) => (
          <div key={idx} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <AppSkeleton height="44px" width="44px" rounded="xl" />
                <div className="space-y-1.5">
                  <AppSkeleton height="14px" className="w-28" />
                  <AppSkeleton height="10px" className="w-36" />
                </div>
              </div>
              <div className="space-y-1.5 flex flex-col items-end">
                <AppSkeleton height="22px" className="w-20" rounded="lg" />
                <AppSkeleton height="10px" className="w-24" />
              </div>
            </div>

            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <AppSkeleton height="10px" className="w-24" />
              <AppSkeleton height="10px" className="w-14" />
            </div>

            <div className="space-y-2 py-1">
              {Array.from({ length: 3 }).map((__, rIdx) => (
                <div key={rIdx} className="flex items-center justify-between">
                  <AppSkeleton height="11px" className="w-36" />
                  <AppSkeleton height="11px" className="w-6" />
                  <AppSkeleton height="11px" className="w-12" />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100">
              <AppSkeleton height="13px" className="w-12" />
              <AppSkeleton height="16px" className="w-16" />
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <AppSkeleton height="36px" className="w-full" rounded="xl" />
              <AppSkeleton height="36px" className="w-full bg-[#0096C7]/20" rounded="xl" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProgressiveTableSkeleton: React.FC<{ rows?: number; includeHeader?: boolean }> = ({
  rows = 7,
  includeHeader = true,
}) => {
  return (
    <div className="space-y-4 w-full">
      {includeHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <AppSkeleton height="22px" className="w-44" />
            <AppSkeleton height="12px" className="w-64" />
          </div>
          <div className="flex items-center gap-2">
            <AppSkeleton height="34px" className="w-28" rounded="lg" />
            <AppSkeleton height="34px" className="w-32 bg-sky-100" rounded="lg" />
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {includeHeader && (
          <div className="px-4 py-3 border-b border-slate-100 space-y-3">
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <AppSkeleton key={i} height="28px" className="w-28" rounded="lg" />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AppSkeleton height="32px" className="w-64" rounded="lg" />
              <div className="flex items-center gap-2">
                <AppSkeleton height="32px" className="w-36" rounded="lg" />
                <AppSkeleton height="32px" className="w-28" rounded="lg" />
              </div>
            </div>
          </div>
        )}

        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-[#0096C7] border-b border-[#0096C7]">
              {['w-4', 'w-28', 'w-28', 'w-24', 'w-24', 'w-24', 'w-28', 'w-20'].map((w, idx) => (
                <th key={idx} className="py-2 px-4 text-left">
                  <AppSkeleton height="11px" className={`${w} bg-white/30`} rounded="sm" />
                </th>
              ))}
            </tr>
          </thead>
            <tbody className="divide-y divide-slate-100">
            {Array.from({ length: rows }).map((_, rIdx) => (
              <tr key={rIdx}>
                <td className="py-3.5 px-4">
                  <AppSkeleton height="16px" width="16px" rounded="sm" />
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-2.5">
                    <AppSkeleton variant="circular" width="32px" height="32px" />
                    <div className="space-y-1.5">
                      <AppSkeleton height="12px" className="w-28" />
                      <AppSkeleton height="9px" className="w-20" />
                    </div>
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="space-y-1.5">
                    <AppSkeleton height="12px" className="w-32" />
                    <AppSkeleton height="9px" className="w-20" />
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <div className="space-y-1.5">
                    <AppSkeleton height="6px" className="w-24" rounded="full" />
                    <AppSkeleton height="9px" className="w-20" />
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <AppSkeleton height="22px" className="w-24" rounded="full" />
                </td>
                <td className="py-3.5 px-4">
                  <AppSkeleton height="6px" className="w-20" rounded="full" />
                </td>
                <td className="py-3.5 px-4">
                  <div className="space-y-1">
                    <AppSkeleton height="18px" className="w-16" rounded="full" />
                    <AppSkeleton height="9px" className="w-24" />
                  </div>
                </td>
                <td className="py-3.5 px-4">
                  <AppSkeleton height="28px" className="w-20" rounded="lg" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="h-[30px] bg-[#0096C7]/85 px-6 flex items-center justify-between">
          <AppSkeleton height="10px" className="w-32 bg-white/30" rounded="sm" />
          <AppSkeleton height="10px" className="w-20 bg-white/30" rounded="sm" />
        </div>
      </div>
    </div>
  );
};

export const CalendarPageSkeleton: React.FC<{ includeHeader?: boolean }> = ({
  includeHeader = true,
}) => {
  return (
    <div className="space-y-4 w-full">
      {includeHeader && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1.5">
            <AppSkeleton height="22px" className="w-36" />
            <AppSkeleton height="12px" className="w-64" />
          </div>
          <div className="flex items-center gap-2">
            <AppSkeleton height="34px" className="w-24" rounded="lg" />
            <AppSkeleton height="34px" className="w-32 bg-sky-100" rounded="lg" />
          </div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Left Week Calendar Card */}
        <div className="flex-1 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AppSkeleton height="30px" className="w-16" rounded="lg" />
              <AppSkeleton height="30px" className="w-16" rounded="lg" />
              <AppSkeleton height="30px" className="w-36" rounded="lg" />
            </div>
            <AppSkeleton height="30px" className="w-56" rounded="lg" />
          </div>
          <div className="grid grid-cols-7 gap-2 pt-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="space-y-2">
                <AppSkeleton height="24px" className="w-full" rounded="md" />
                <AppSkeleton height="64px" className="w-full bg-sky-50" rounded="lg" />
                <AppSkeleton height="54px" className="w-full bg-amber-50" rounded="lg" />
                <AppSkeleton height="64px" className="w-full bg-emerald-50" rounded="lg" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Sidebar: Mini Calendar + Status Checkboxes + Upcoming */}
        <div className="w-full lg:w-[290px] shrink-0 space-y-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-3">
            <AppSkeleton height="16px" className="w-32" />
            <AppSkeleton height="150px" className="w-full" rounded="xl" />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
            <AppSkeleton height="14px" className="w-24" />
            {Array.from({ length: 4 }).map((_, i) => (
              <AppSkeleton key={i} height="18px" className="w-full" rounded="sm" />
            ))}
          </div>
          <div className="bg-white rounded-2xl border border-slate-200/80 p-4 space-y-2.5">
            <AppSkeleton height="14px" className="w-32" />
            {Array.from({ length: 3 }).map((_, i) => (
              <AppSkeleton key={i} height="36px" className="w-full" rounded="lg" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
