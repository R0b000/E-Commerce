import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { Breadcrumb, Tag, Tooltip } from 'antd';
import {
  SyncOutlined,
  SearchOutlined,
  ArrowRightOutlined,
  LeftOutlined,
  RightOutlined,
  CloseOutlined,
  UserOutlined,
  CalendarOutlined,
  AppstoreOutlined,
  CheckCircleFilled,
  ThunderboltFilled,
  WarningFilled,
  RocketOutlined,
  InboxOutlined,
} from '@ant-design/icons';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import { AppButton, AppInput, AppSelect, CalendarPageSkeleton } from 'shared-components';

type ViewMode = 'day' | 'week' | 'month';
type TaskStatusKey = 'new' | 'pending' | 'overdue' | 'completed';

const STATUS_STYLE: Record<
  TaskStatusKey,
  {
    label: string;
    cardClass: string;
    dotClass: string;
    tagColor: string;
    checkColor: string;
  }
> = {
  new: {
    label: 'New',
    cardClass: 'bg-sky-50 border-l-4 border-sky-500 text-sky-950 hover:bg-sky-100/80',
    dotClass: 'bg-sky-500',
    tagColor: 'blue',
    checkColor: '#0284c7',
  },
  pending: {
    label: 'Pending',
    cardClass: 'bg-orange-50 border-l-4 border-[#f97316] text-orange-950 hover:bg-orange-100/80',
    dotClass: 'bg-[#f97316]',
    tagColor: 'orange',
    checkColor: '#f97316',
  },
  overdue: {
    label: 'Overdue',
    cardClass: 'bg-rose-50 border-l-4 border-rose-500 text-rose-950 hover:bg-rose-100/80',
    dotClass: 'bg-rose-500',
    tagColor: 'red',
    checkColor: '#e11d48',
  },
  completed: {
    label: 'Completed',
    cardClass: 'bg-emerald-50 border-l-4 border-emerald-500 text-emerald-950 hover:bg-emerald-100/80',
    dotClass: 'bg-emerald-500',
    tagColor: 'green',
    checkColor: '#059669',
  },
};

const ROLE_BADGE_META: Record<string, { label: string; color: string }> = {
  seller: { label: 'Seller', color: 'orange' },
  pickup_rider: { label: 'Pickup Rider', color: 'cyan' },
  delivery_rider: { label: 'Delivery Rider', color: 'purple' },
  manager: { label: 'Main Store', color: 'geekblue' },
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const getMonday = (d: Date) => {
  const date = startOfDay(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return date;
};

const formatDateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const formatTimeShort = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

export const TasksPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const initialStatusParam = searchParams.get('status') as TaskStatusKey | null;

  const [tasks, setTasks] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);

  const [layoutView, setLayoutView] = useState<'board' | 'calendar'>(() =>
    searchParams.get('view') === 'calendar' ? 'calendar' : 'board'
  );
  const [viewMode, setViewMode] = useState<ViewMode>('week');
  const [activeDate, setActiveDate] = useState<Date>(() => startOfDay(new Date()));
  const [miniCalMonth, setMiniCalMonth] = useState<Date>(
    () => new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  );

  const [typeFilter, setTypeFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [enabledStatuses, setEnabledStatuses] = useState<Record<TaskStatusKey, boolean>>(() => {
    if (initialStatusParam && ['new', 'pending', 'overdue', 'completed'].includes(initialStatusParam)) {
      return {
        new: initialStatusParam === 'new',
        pending: initialStatusParam === 'pending',
        overdue: initialStatusParam === 'overdue',
        completed: initialStatusParam === 'completed',
      };
    }
    return { new: true, pending: true, overdue: true, completed: true };
  });

  const [selectedTask, setSelectedTask] = useState<any | null>(null);

  const loadTasks = async () => {
    setLoading(true);
    try {
      const res = await ecommerceService.getAllTasks({
        status: 'all',
        taskType: typeFilter,
      });
      if (res.success && res.data) {
        setTasks(res.data.tasks || []);
        setSummary(res.data.summary || {});
      }
    } catch {
      showToast('Failed to load task calendar', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      const st = (t.status || 'new') as TaskStatusKey;
      if (!enabledStatuses[st]) return false;
      if (!q) return true;
      return (
        (t.taskCode || '').toLowerCase().includes(q) ||
        (t.orderNumber || '').toLowerCase().includes(q) ||
        (t.assigneeName || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q)
      );
    });
  }, [tasks, enabledStatuses, searchQuery]);

  // Map tasks by YYYY-MM-DD using dueAt (or createdAt)
  const tasksByDay = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const t of filteredTasks) {
      const dt = new Date(t.dueAt || t.createdAt);
      if (Number.isNaN(dt.getTime())) continue;
      const key = formatDateKey(dt);
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push({ ...t, _eventDate: dt });
    }
    return map;
  }, [filteredTasks]);

  const weekDays = useMemo(() => {
    const mon = getMonday(activeDate);
    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  }, [activeDate]);

  const monthGridDays = useMemo(() => {
    const first = new Date(activeDate.getFullYear(), activeDate.getMonth(), 1);
    const start = getMonday(first);
    return Array.from({ length: 42 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [activeDate]);

  const miniCalDays = useMemo(() => {
    const first = new Date(miniCalMonth.getFullYear(), miniCalMonth.getMonth(), 1);
    const start = getMonday(first);
    return Array.from({ length: 42 }).map((_, i) => {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      return d;
    });
  }, [miniCalMonth]);

  const timeBlocks = useMemo(
    () => [
      { startHour: 0, endHour: 4, label: '00:00 - 04:00' },
      { startHour: 4, endHour: 8, label: '04:00 - 08:00' },
      { startHour: 8, endHour: 12, label: '08:00 - 12:00' },
      { startHour: 12, endHour: 16, label: '12:00 - 16:00' },
      { startHour: 16, endHour: 20, label: '16:00 - 20:00' },
      { startHour: 20, endHour: 24, label: '20:00 - 24:00' },
    ],
    []
  );

  const navigatePeriod = (dir: -1 | 1) => {
    const next = new Date(activeDate);
    if (viewMode === 'day') {
      next.setDate(next.getDate() + dir);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + dir * 7);
    } else {
      next.setMonth(next.getMonth() + dir);
    }
    setActiveDate(startOfDay(next));
    setMiniCalMonth(new Date(next.getFullYear(), next.getMonth(), 1));
  };

  const jumpToToday = () => {
    const now = startOfDay(new Date());
    setActiveDate(now);
    setMiniCalMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const activeRangeLabel = useMemo(() => {
    if (viewMode === 'day') {
      return activeDate.toLocaleDateString('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
    }
    if (viewMode === 'month') {
      return activeDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
    const start = weekDays[0];
    const end = weekDays[6];
    return `${start.getDate()} - ${end.getDate()} ${end.toLocaleDateString('en-US', {
      month: 'short',
      year: 'numeric',
    })}`;
  }, [activeDate, viewMode, weekDays]);

  const today = startOfDay(new Date());
  const nowHour = new Date().getHours();
  const nowMinutes = new Date().getMinutes();

  if (loading && tasks.length === 0) {
    return <CalendarPageSkeleton includeHeader={true} />;
  }

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] bg-white space-y-2.5">
      {/* Top Breadcrumb & Header */}
      <div className="shrink-0 space-y-1.5">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Portal
                </Link>
              ),
            },
            { title: <span className="text-slate-500 font-semibold">Task</span> },
            { title: <span className="text-slate-800 font-bold">All Tasks</span> },
          ]}
        />

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h1 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap flex items-center gap-2">
            {layoutView === 'board' ? (
              <AppstoreOutlined className="text-[#0096C7]" />
            ) : (
              <CalendarOutlined className="text-[#0096C7]" />
            )}
            <span>{layoutView === 'board' ? 'Task Board' : 'Task Calendar'}</span>
          </h1>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-[210px]">
              <AppInput
                prefix={<SearchOutlined className="text-slate-400" />}
                placeholder="Search user, order #..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                }}
                allowClear
              />
            </div>
            <div className="w-[180px] shrink-0">
              <AppSelect
                value={typeFilter}
                onChange={(val) => setTypeFilter(String(val || 'all'))}
                options={[
                  { label: 'All Task Types', value: 'all' },
                  { label: 'Seller Approval', value: 'seller_approval' },
                  { label: 'Orders Pickup', value: 'orders_pickup' },
                  { label: 'Main Store Dispatch', value: 'main_store_dispatch' },
                  { label: 'MainStore Final Pick', value: 'final_delivery' },
                ]}
              />
            </div>
            <AppButton size="small" onClick={loadTasks}>
              <SyncOutlined spin={loading} /> Refresh
            </AppButton>
          </div>
        </div>
      </div>

      {/* Main Two-Column Borderless Sidebar + Workspace Container */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Borderless Sidebar Menu */}
        <aside className="w-full lg:w-[225px] shrink-0 bg-white rounded-2xl shadow-xs p-2.5 flex flex-col gap-3 overflow-y-auto">
          <div className="grid grid-cols-2 lg:grid-cols-1 gap-1">
            {[
              { key: 'board', label: 'Task Board', icon: <AppstoreOutlined /> },
              { key: 'calendar', label: 'Schedule Calendar', icon: <CalendarOutlined /> },
            ].map((v) => {
              const isActive = layoutView === v.key;
              return (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setLayoutView(v.key as 'board' | 'calendar')}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl border-0 text-xs font-semibold transition-all cursor-pointer text-left ${
                    isActive
                      ? 'bg-gradient-to-r from-[#0284c7] to-[#0369a1] text-white shadow-xs'
                      : 'bg-transparent text-slate-700 hover:text-[#0096C7] hover:bg-sky-50/70'
                  }`}
                >
                  <span className={`text-sm shrink-0 ${isActive ? 'text-white' : 'text-[#0284c7]'}`}>
                    {v.icon}
                  </span>
                  <span className="truncate">{v.label}</span>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
            {[
              {
                key: 'all',
                label: 'All Tasks',
                count: summary.total ?? tasks.length,
                icon: <InboxOutlined />,
                isActive: enabledStatuses.new && enabledStatuses.pending && enabledStatuses.overdue && enabledStatuses.completed,
                onClick: () => setEnabledStatuses({ new: true, pending: true, overdue: true, completed: true }),
              },
              {
                key: 'new',
                label: 'New Queue',
                count: summary.new ?? tasks.filter((t) => t.status === 'new').length,
                icon: <RocketOutlined />,
                isActive: enabledStatuses.new && !enabledStatuses.pending && !enabledStatuses.overdue && !enabledStatuses.completed,
                onClick: () => setEnabledStatuses({ new: true, pending: false, overdue: false, completed: false }),
              },
              {
                key: 'pending',
                label: 'In Progress',
                count: summary.pending ?? tasks.filter((t) => t.status === 'pending').length,
                icon: <ThunderboltFilled />,
                isActive: !enabledStatuses.new && enabledStatuses.pending && !enabledStatuses.overdue && !enabledStatuses.completed,
                onClick: () => setEnabledStatuses({ new: false, pending: true, overdue: false, completed: false }),
              },
              {
                key: 'overdue',
                label: 'Overdue SLA',
                count: summary.overdue ?? tasks.filter((t) => t.status === 'overdue').length,
                icon: <WarningFilled />,
                isActive: !enabledStatuses.new && !enabledStatuses.pending && enabledStatuses.overdue && !enabledStatuses.completed,
                onClick: () => setEnabledStatuses({ new: false, pending: false, overdue: true, completed: false }),
              },
              {
                key: 'completed',
                label: 'Completed',
                count: summary.completed ?? tasks.filter((t) => t.status === 'completed').length,
                icon: <CheckCircleFilled />,
                isActive: !enabledStatuses.new && !enabledStatuses.pending && !enabledStatuses.overdue && enabledStatuses.completed,
                onClick: () => setEnabledStatuses({ new: false, pending: false, overdue: false, completed: true }),
              },
            ].map((q) => (
              <button
                key={q.key}
                type="button"
                onClick={() => {
                  q.onClick();
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border-0 text-xs font-semibold transition-all cursor-pointer text-left ${
                  q.isActive
                    ? 'bg-sky-50 text-[#0096C7] shadow-2xs'
                    : 'bg-transparent text-slate-700 hover:text-[#0096C7] hover:bg-sky-50/60'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  <span className="text-xs shrink-0 text-[#0284c7]">{q.icon}</span>
                  <span className="truncate">{q.label}</span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                    q.isActive ? 'bg-[#0096C7] text-white' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {q.count}
                </span>
              </button>
            ))}
          </div>
        </aside>

        {/* Right Borderless Active View Pane */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-2xl shadow-xs overflow-hidden flex flex-col p-3">
      {/* VIEW A: MEISTERTASK-STYLE 5-COLUMN KANBAN BOARD */}
      {layoutView === 'board' ? (
        <div className="flex-1 min-h-0 overflow-x-auto pb-1">
          <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-3.5 h-full min-w-[980px]">
            {[
              {
                key: 'new_queue',
                title: 'New Queue',
                headerBg: 'bg-[#0096C7]',
                icon: <InboxOutlined />,
                items: filteredTasks.filter(
                  (t) => t.status === 'new' && ['seller_approval', 'main_store_dispatch'].includes(t.taskType)
                ),
              },
              {
                key: 'next_up',
                title: 'Next Up (Riders)',
                headerBg: 'bg-[#0284c7]',
                icon: <RocketOutlined />,
                items: filteredTasks.filter(
                  (t) => t.status === 'new' && ['orders_pickup', 'final_delivery'].includes(t.taskType)
                ),
              },
              {
                key: 'in_progress',
                title: 'In Progress',
                headerBg: 'bg-[#f97316]',
                icon: <ThunderboltFilled />,
                items: filteredTasks.filter((t) => t.status === 'pending'),
              },
              {
                key: 'overdue',
                title: 'Overdue',
                headerBg: 'bg-rose-600',
                icon: <WarningFilled />,
                items: filteredTasks.filter((t) => t.status === 'overdue'),
              },
              {
                key: 'done',
                title: 'Done',
                headerBg: 'bg-emerald-600',
                icon: <CheckCircleFilled />,
                items: filteredTasks.filter((t) => t.status === 'completed'),
              },
            ].map((col) => (
              <div
                key={col.key}
                className="bg-slate-50/90 border border-slate-200 rounded-xl flex flex-col min-h-0 overflow-hidden"
              >
                {/* Colored Column Header */}
                <div
                  className={`${col.headerBg} text-white px-3.5 py-2.5 flex items-center justify-between text-xs font-bold shrink-0`}
                >
                  <span className="flex items-center gap-1.5">
                    {col.icon}
                    <span>{col.title}</span>
                  </span>
                  <span className="bg-black/15 px-2 py-0.5 rounded-full text-[11px]">{col.items.length}</span>
                </div>

                {/* Scrollable Cards Stack */}
                <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2.5">
                  {col.items.length === 0 ? (
                    <div className="text-center text-[11px] text-slate-400 py-8 border border-dashed border-slate-200 rounded-lg bg-white/50">
                      No tasks in {col.title}
                    </div>
                  ) : (
                    col.items.map((t) => {
                      const roleMeta = ROLE_BADGE_META[t.assigneeRole] || {
                        label: t.assigneeRole || 'User',
                        color: 'default',
                      };
                      const dueDt = new Date(t.dueAt || t.createdAt);
                      const dueLabel = dueDt.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                      });
                      const initials = String(t.assigneeName || 'U')
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((p) => p[0])
                        .join('')
                        .toUpperCase();

                      return (
                        <div
                          key={t.id}
                          onClick={() => setSelectedTask(t)}
                          className="bg-white rounded-xl border border-slate-200/80 shadow-2xs hover:shadow-md transition cursor-pointer overflow-hidden"
                        >
                          {t.status === 'completed' && (
                            <div className="bg-emerald-50 text-emerald-700 px-3 py-1 text-[10px] font-bold flex items-center gap-1 border-b border-emerald-100">
                              <CheckCircleFilled /> Completed
                            </div>
                          )}
                          {t.status === 'overdue' && (
                            <div className="bg-rose-50 text-rose-700 px-3 py-1 text-[10px] font-bold flex items-center gap-1 border-b border-rose-100">
                              <WarningFilled /> Overdue SLA
                            </div>
                          )}

                          <div className="p-3 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div className="text-xs font-bold text-slate-800 leading-snug">{t.title}</div>
                              <span
                                title={`${t.assigneeName} (${roleMeta.label})`}
                                className="w-7 h-7 rounded-full bg-sky-50 text-[#0096C7] border border-sky-200 text-[10px] font-bold flex items-center justify-center shrink-0"
                              >
                                {initials}
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-500 line-clamp-2">
                              #{t.orderNumber} · {t.assigneeName}
                              {t.meta ? ` — ${t.meta}` : ''}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold border ${
                                  t.status === 'overdue'
                                    ? 'bg-orange-50 text-[#f97316] border-orange-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                <CalendarOutlined /> {dueLabel}
                              </span>

                              <Tag color={roleMeta.color} className="m-0 text-[10px] font-bold rounded">
                                {roleMeta.label}
                              </Tag>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* VIEW B: CALENDAR VIEW (DAY / WEEK / MONTH) */
        <div className="flex-1 min-h-0 flex flex-col xl:flex-row gap-3.5 overflow-hidden">
        {/* Left Main Calendar Area */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-2xl overflow-hidden flex flex-col">
          {/* Calendar Toolbar */}
          <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={jumpToToday}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Today
              </button>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => navigatePeriod(-1)}
                  className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <LeftOutlined className="text-[10px]" />
                </button>
                <button
                  type="button"
                  onClick={() => navigatePeriod(1)}
                  className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 flex items-center justify-center text-slate-600 cursor-pointer"
                >
                  <RightOutlined className="text-[10px]" />
                </button>
              </div>
              <span className="px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs font-bold text-slate-800">
                {activeRangeLabel}
              </span>
            </div>

            {/* Day / Week / Month Switcher */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              {(
                [
                  { key: 'day', label: 'Day' },
                  { key: 'week', label: 'Week' },
                  { key: 'month', label: 'Month' },
                ] as { key: ViewMode; label: string }[]
              ).map((v) => (
                <button
                  key={v.key}
                  type="button"
                  onClick={() => setViewMode(v.key)}
                  className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                    viewMode === v.key
                      ? 'bg-white text-[#0096C7] shadow-2xs border border-sky-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          </div>

          {/* VIEW 1: WEEK CALENDAR */}
          {viewMode === 'week' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {/* Day Header Row */}
              <div className="grid grid-cols-[92px_repeat(7,minmax(120px,1fr))] border-b border-slate-200/80 bg-white shrink-0">
                <div className="py-2.5 px-2 text-[10px] font-semibold text-slate-400 text-center border-r border-slate-100">
                  TIME (4H)
                </div>
                {weekDays.map((day) => {
                  const isToday = isSameDay(day, today);
                  const isSelected = isSameDay(day, activeDate);
                  return (
                    <div
                      key={formatDateKey(day)}
                      onClick={() => setActiveDate(day)}
                      className="py-2 px-2 text-center border-r border-slate-100 last:border-r-0 cursor-pointer hover:bg-slate-50/70"
                    >
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        {day.toLocaleDateString('en-US', { weekday: 'short' })}
                      </div>
                      <div className="mt-0.5 flex items-center justify-center">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            isToday
                              ? 'bg-[#0096C7] text-white'
                              : isSelected
                                ? 'bg-sky-100 text-[#0096C7]'
                                : 'text-slate-700'
                          }`}
                        >
                          {String(day.getDate()).padStart(2, '0')}/{String(day.getMonth() + 1).padStart(2, '0')}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Scrollable 4-Hour Block Grid */}
              <div className="flex-1 min-h-0 overflow-auto">
                <div className="min-w-[930px]">
                  {timeBlocks.map((slot) => {
                    const isCurrentBlock = nowHour >= slot.startHour && nowHour < slot.endHour;
                    const nowOffsetPct = Math.min(
                      92,
                      Math.max(4, Math.round((((nowHour - slot.startHour) * 60 + nowMinutes) / 240) * 100))
                    );
                    return (
                      <div
                        key={slot.startHour}
                        className="grid grid-cols-[92px_repeat(7,minmax(120px,1fr))] border-b border-slate-100 min-h-[84px]"
                      >
                        <div className="py-2 px-2 text-[11px] font-semibold text-slate-500 text-center border-r border-slate-100 select-none flex items-start justify-center whitespace-nowrap">
                          {slot.label}
                        </div>

                        {weekDays.map((day) => {
                          const key = formatDateKey(day);
                          const dayTasks = tasksByDay.get(key) || [];
                          const slotTasks = dayTasks.filter((t) => {
                            const h = t._eventDate.getHours();
                            return h >= slot.startHour && h < slot.endHour;
                          });

                          const showNowLine = isSameDay(day, today) && isCurrentBlock;

                          return (
                            <div
                              key={`${key}-${slot.startHour}`}
                              className="relative p-1 border-r border-slate-100 last:border-r-0 space-y-1 bg-white"
                            >
                              {showNowLine && (
                                <div
                                  className="absolute left-0 right-0 z-10 flex items-center pointer-events-none"
                                  style={{ top: `${nowOffsetPct}%` }}
                                >
                                  <span className="w-2 h-2 rounded-full bg-rose-500 -ml-1" />
                                  <span className="flex-1 h-[2px] bg-rose-500" />
                                </div>
                              )}

                              {slotTasks.map((t) => {
                                const st = STATUS_STYLE[(t.status || 'new') as TaskStatusKey] || STATUS_STYLE.new;
                                return (
                                  <div
                                    key={t.id}
                                    onClick={() => setSelectedTask(t)}
                                    className={`rounded-lg px-2 py-1.5 text-[11px] cursor-pointer transition shadow-2xs ${st.cardClass}`}
                                  >
                                    <div className="text-[10px] font-semibold opacity-75">
                                      {formatTimeShort(t._eventDate)} · {st.label}
                                    </div>
                                    <div className="font-bold truncate">{t.title}</div>
                                    <div className="text-[10px] truncate opacity-85">
                                      {t.assigneeName} · #{t.orderNumber}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* VIEW 2: DAY CALENDAR */}
          {viewMode === 'day' && (
            <div className="flex-1 min-h-0 overflow-auto p-4 space-y-2.5">
              {timeBlocks.map((slot) => {
                const dayTasks = tasksByDay.get(formatDateKey(activeDate)) || [];
                const slotTasks = dayTasks.filter((t) => {
                  const h = t._eventDate.getHours();
                  return h >= slot.startHour && h < slot.endHour;
                });

                return (
                  <div key={slot.startHour} className="flex items-start gap-3 border-b border-slate-100 pb-2.5 min-h-[76px]">
                    <div className="w-24 text-xs font-semibold text-slate-500 pt-1 shrink-0 whitespace-nowrap">
                      {slot.label}
                    </div>
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-2">
                      {slotTasks.map((t) => {
                        const st = STATUS_STYLE[(t.status || 'new') as TaskStatusKey] || STATUS_STYLE.new;
                        return (
                          <div
                            key={t.id}
                            onClick={() => setSelectedTask(t)}
                            className={`rounded-xl px-3 py-2 text-xs cursor-pointer transition ${st.cardClass}`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold truncate">{t.title}</span>
                              <Tag color={st.tagColor} className="m-0 text-[10px] font-bold">
                                {st.label}
                              </Tag>
                            </div>
                            <div className="text-[11px] opacity-80 mt-0.5">
                              {t.assigneeName} ({t.taskTypeLabel}) · #{t.orderNumber} · {formatTimeShort(t._eventDate)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* VIEW 3: MONTH CALENDAR */}
          {viewMode === 'month' && (
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50/70 shrink-0">
                {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((lbl) => (
                  <div key={lbl} className="py-2 text-center text-[10px] font-bold text-slate-500">
                    {lbl}
                  </div>
                ))}
              </div>
              <div className="flex-1 min-h-0 grid grid-cols-7 auto-rows-fr overflow-auto">
                {monthGridDays.map((day) => {
                  const key = formatDateKey(day);
                  const dayTasks = tasksByDay.get(key) || [];
                  const inMonth = day.getMonth() === activeDate.getMonth();
                  const isToday = isSameDay(day, today);
                  return (
                    <div
                      key={key}
                      onClick={() => {
                        setActiveDate(day);
                      }}
                      className={`border-r border-b border-slate-100 p-1.5 min-h-[96px] flex flex-col gap-1 cursor-pointer ${
                        inMonth ? 'bg-white' : 'bg-slate-50/50 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`text-[11px] font-bold w-6 h-6 rounded-full flex items-center justify-center ${
                            isToday ? 'bg-[#0096C7] text-white' : 'text-slate-700'
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {dayTasks.length > 0 && (
                          <span className="text-[10px] font-semibold text-slate-400">{dayTasks.length}</span>
                        )}
                      </div>
                      <div className="space-y-1">
                        {dayTasks.slice(0, 3).map((t) => {
                          const st = STATUS_STYLE[(t.status || 'new') as TaskStatusKey] || STATUS_STYLE.new;
                          return (
                            <div
                              key={t.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedTask(t);
                              }}
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold truncate ${st.cardClass}`}
                            >
                              {t.assigneeName} · #{t.orderNumber}
                            </div>
                          );
                        })}
                        {dayTasks.length > 3 && (
                          <div className="text-[10px] font-semibold text-[#0096C7] px-1">
                            +{dayTasks.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Mini Month Calendar */}
        <div className="w-full xl:w-[260px] shrink-0 overflow-y-auto pr-0.5">
          <div className="bg-white rounded-2xl shadow-xs p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">
                {miniCalMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setMiniCalMonth(new Date(miniCalMonth.getFullYear(), miniCalMonth.getMonth() - 1, 1))
                  }
                  className="w-6 h-6 rounded hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <LeftOutlined className="text-[10px]" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setMiniCalMonth(new Date(miniCalMonth.getFullYear(), miniCalMonth.getMonth() + 1, 1))
                  }
                  className="w-6 h-6 rounded hover:bg-slate-100 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <RightOutlined className="text-[10px]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-y-1 text-center">
              {['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'].map((d) => (
                <div key={d} className="text-[10px] font-bold text-slate-400 pb-1">
                  {d}
                </div>
              ))}
              {miniCalDays.map((day) => {
                const key = formatDateKey(day);
                const dayTasks = tasksByDay.get(key) || [];
                const count = dayTasks.length;
                const hasOverdue = dayTasks.some((t) => t.status === 'overdue');
                const hasPending = dayTasks.some((t) => t.status === 'pending');
                const hasNew = dayTasks.some((t) => t.status === 'new');
                const hasCompleted = dayTasks.some((t) => t.status === 'completed');
                const inMonth = day.getMonth() === miniCalMonth.getMonth();
                const isSelected = isSameDay(day, activeDate);
                const isToday = isSameDay(day, today);

                const dots: string[] = [];
                if (hasOverdue) dots.push('bg-rose-500');
                if (hasPending) dots.push('bg-amber-400');
                if (hasNew) dots.push('bg-[#0284c7]');
                if (dots.length === 0 && hasCompleted) dots.push('bg-emerald-500');

                const tooltipLabel =
                  count > 0
                    ? `${day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${count} order task(s)`
                    : undefined;

                return (
                  <Tooltip key={key} title={tooltipLabel}>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveDate(day);
                      }}
                      className={`relative w-7 h-7 mx-auto rounded-full text-[11px] font-semibold flex items-center justify-center transition cursor-pointer ${
                        isSelected
                          ? 'bg-[#0096C7] text-white'
                          : isToday
                            ? 'bg-sky-100 text-[#0096C7]'
                            : inMonth
                              ? 'text-slate-700 hover:bg-slate-100'
                              : 'text-slate-300'
                      }`}
                    >
                      {day.getDate()}
                      {dots.length > 0 && (
                        <span className="absolute -bottom-0.5 flex items-center gap-[2px]">
                          {dots.slice(0, 3).map((cls, idx) => (
                            <span
                              key={idx}
                              className={`w-1.5 h-1.5 rounded-full ${cls} ${isSelected ? 'ring-1 ring-white' : ''}`}
                            />
                          ))}
                        </span>
                      )}
                    </button>
                  </Tooltip>
                );
              })}
            </div>

            {/* Dot Status Legend */}
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-rose-500" /> Overdue
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Pending
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#0284c7]" /> New
              </span>
            </div>

            {/* Monthly Order Volume Heatmap */}
            <div className="pt-2.5 border-t border-slate-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-800">
                  Order Volume Heatmap
                </span>
                <span className="text-[10px] text-slate-400 font-medium">
                  {miniCalMonth.toLocaleDateString('en-US', { month: 'short' })}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1">
                {miniCalDays.map((d) => {
                  const inMonth = d.getMonth() === miniCalMonth.getMonth();
                  if (!inMonth) {
                    return <div key={formatDateKey(d)} className="h-5 rounded-[4px] bg-slate-50/50" />;
                  }
                  const dKey = formatDateKey(d);
                  const qty = (tasksByDay.get(dKey) || []).length;
                  const isSel = isSameDay(d, activeDate);
                  const heatClass =
                    qty === 0
                      ? 'bg-slate-100 text-slate-400 hover:bg-slate-200/80'
                      : qty <= 2
                        ? 'bg-sky-200 text-[#0369a1] hover:bg-sky-300'
                        : qty <= 5
                          ? 'bg-[#38bdf8] text-sky-950 hover:bg-[#0ea5e9]'
                          : 'bg-[#0096C7] text-white hover:bg-[#007ba3]';

                  return (
                    <Tooltip
                      key={dKey}
                      title={`${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${qty} order(s)`}
                    >
                      <button
                        type="button"
                        aria-label={`${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}: ${qty} order(s)`}
                        onClick={() => setActiveDate(d)}
                        className={`h-5 rounded-[4px] text-[9px] font-medium leading-none flex items-center justify-center transition cursor-pointer ${heatClass} ${
                          isSel ? 'ring-2 ring-[#f97316] ring-offset-1' : ''
                        }`}
                      >
                        {d.getDate()}
                      </button>
                    </Tooltip>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
                <span>Less</span>
                <div className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-xs bg-slate-100" title="0 orders" />
                  <span className="w-3 h-3 rounded-xs bg-sky-200" title="1-2 orders" />
                  <span className="w-3 h-3 rounded-xs bg-[#38bdf8]" title="3-5 orders" />
                  <span className="w-3 h-3 rounded-xs bg-[#0096C7]" title="6+ orders" />
                </div>
                <span>More (6+)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
        </div>
      </div>

      {/* Task Inspector Modal */}
      {selectedTask &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 w-screen h-screen z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3">
            <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span>{selectedTask.taskCode}</span>
                    <Tag
                      color={(STATUS_STYLE[(selectedTask.status || 'new') as TaskStatusKey] || STATUS_STYLE.new).tagColor}
                      className="m-0"
                    >
                      {(STATUS_STYLE[(selectedTask.status || 'new') as TaskStatusKey] || STATUS_STYLE.new).label}
                    </Tag>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">{selectedTask.taskTypeLabel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTask(null)}
                  className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center cursor-pointer"
                >
                  <CloseOutlined className="text-xs" />
                </button>
              </div>

              <div className="p-5 space-y-3 text-xs text-slate-700">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-900 flex items-center gap-1.5">
                    <UserOutlined className="text-[#0096C7]" /> {selectedTask.assigneeName}
                    <Tag
                      color={(ROLE_BADGE_META[selectedTask.assigneeRole] || { color: 'default' }).color}
                      className="m-0 text-[10px]"
                    >
                      {(ROLE_BADGE_META[selectedTask.assigneeRole] || { label: selectedTask.assigneeRole }).label}
                    </Tag>
                  </div>
                  {selectedTask.assigneeEmail && <div className="text-slate-500">{selectedTask.assigneeEmail}</div>}
                </div>

                <div>
                  <span className="text-slate-400">Task:</span>{' '}
                  <strong className="text-slate-900">{selectedTask.title}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Order:</span>{' '}
                  <strong className="font-mono text-[#0096C7]">#{selectedTask.orderNumber || '—'}</strong>
                </div>
                <div>
                  <span className="text-slate-400">Schedule / Due:</span>{' '}
                  {new Date(selectedTask.dueAt || selectedTask.createdAt).toLocaleString()}
                </div>
                <div>
                  <span className="text-slate-400">Items / Context:</span> {selectedTask.meta || '—'}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
                <Link to={selectedTask.actionPath || '/portal'}>
                  <AppButton>
                    Go to Task Workspace <ArrowRightOutlined />
                  </AppButton>
                </Link>
                <AppButton variant="outlined" onClick={() => setSelectedTask(null)}>
                  Close
                </AppButton>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default TasksPage;
