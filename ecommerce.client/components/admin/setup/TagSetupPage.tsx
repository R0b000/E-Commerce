import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircleOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  LeftOutlined,
  PauseCircleOutlined,
  PlusOutlined,
  RightOutlined,
  SearchOutlined,
  TagOutlined,
} from '@ant-design/icons';
import { Breadcrumb, Dropdown, Switch, Tag } from 'antd';
import { ecommerceService } from '../../../services/EcommerceAPIService';
import { useToast } from '../../../context/ToastContext';
import {
  AppButton,
  AppInput,
  AppModal,
  AppSelect,
  DeleteConfirmModal,
  TableSkeleton,
} from 'shared-components';

interface ProductTagItem {
  _id: string;
  name: string;
  category: string;
  isDefault?: boolean;
  isActive?: boolean;
}

interface CategoryOption {
  value: string;
  label: string;
}

export const TagSetupPage: React.FC = () => {
  const { showToast } = useToast();
  const [tags, setTags] = useState<ProductTagItem[]>([]);
  const [categoryOptions, setCategoryOptions] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<ProductTagItem | null>(null);
  const [newTagName, setNewTagName] = useState('');
  const [newTagCategory, setNewTagCategory] = useState<string>('');
  const [newTagActive, setNewTagActive] = useState<boolean>(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [tagToDelete, setTagToDelete] = useState<ProductTagItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadTags = async (manual = false) => {
    if (!manual) setLoading(true);
    try {
      const res = await ecommerceService.getTags();
      if (res.success && Array.isArray(res.data)) {
        setTags(res.data);
      }
      if (manual) showToast('Tags refreshed', 'success');
    } catch {
      showToast('Failed to load tags', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTags();
    ecommerceService
      .getCategories()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const opts = res.data.map((c: any) => ({ value: c.name, label: c.name }));
          setCategoryOptions(opts);
          if (opts.length > 0) {
            setNewTagCategory(opts[0].value);
          }
        }
      })
      .catch(() => {});
  }, []);

  const openAddModal = () => {
    setEditingTag(null);
    setNewTagName('');
    setNewTagCategory(categoryOptions[0]?.value || 'General');
    setNewTagActive(true);
    setIsAddOpen(true);
  };

  const openEditModal = (tag: ProductTagItem) => {
    setEditingTag(tag);
    setNewTagName(tag.name);
    setNewTagCategory(tag.category || categoryOptions[0]?.value || 'General');
    setNewTagActive(tag.isActive !== false);
    setIsAddOpen(true);
  };

  const handleToggleActive = async (tag: ProductTagItem, checked: boolean) => {
    setTogglingId(tag._id);
    setTags((prev) => prev.map((t) => (t._id === tag._id ? { ...t, isActive: checked } : t)));
    try {
      const res = await ecommerceService.updateTag(tag._id, { isActive: checked });
      if (res.success && res.data) {
        setTags((prev) => prev.map((t) => (t._id === tag._id ? res.data : t)));
        showToast(`Tag "${tag.name}" ${checked ? 'activated' : 'deactivated'}`, 'success');
      } else {
        setTags((prev) => prev.map((t) => (t._id === tag._id ? { ...t, isActive: !checked } : t)));
        showToast('Failed to update status', 'error');
      }
    } catch {
      setTags((prev) => prev.map((t) => (t._id === tag._id ? { ...t, isActive: !checked } : t)));
      showToast('Error updating status', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaveTag = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newTagName.trim();
    if (!trimmed) {
      showToast('Tag name is required', 'error');
      return;
    }
    setSaving(true);
    try {
      if (editingTag) {
        const res = await ecommerceService.updateTag(editingTag._id, {
          name: trimmed,
          category: newTagCategory,
          isActive: newTagActive,
        });
        if (res.success && res.data) {
          setTags((prev) => prev.map((t) => (t._id === editingTag._id ? res.data : t)));
          setIsAddOpen(false);
          setEditingTag(null);
          showToast(`Tag "${res.data.name}" updated`, 'success');
        } else {
          showToast(res.messages?.[0] || 'Failed to update tag', 'error');
        }
      } else {
        const res = await ecommerceService.createTag({
          name: trimmed,
          category: newTagCategory,
          isActive: newTagActive,
        });
        if (res.success && res.data) {
          setTags((prev) => (prev.some((t) => t._id === res.data._id) ? prev : [...prev, res.data]));
          setNewTagName('');
          setIsAddOpen(false);
          showToast(`Tag "${res.data.name}" saved`, 'success');
        } else {
          showToast(res.messages?.[0] || 'Failed to add tag', 'error');
        }
      }
    } catch {
      showToast(editingTag ? 'Error updating tag' : 'Error adding tag', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTag = async () => {
    if (!tagToDelete) return;
    setDeleting(true);
    try {
      const res = await ecommerceService.deleteTag(tagToDelete._id);
      if (res.success) {
        setTags((prev) => prev.filter((t) => t._id !== tagToDelete._id));
        showToast(`Tag "${tagToDelete.name}" deleted`, 'success');
        setTagToDelete(null);
      } else {
        showToast('Failed to delete tag', 'error');
      }
    } catch {
      showToast('Error deleting tag', 'error');
    } finally {
      setDeleting(false);
    }
  };

  const filteredTags = tags.filter((t) => {
    const matchCat = filterCategory === 'all' || t.category === filterCategory;
    const isActive = t.isActive !== false;
    const matchStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && isActive) ||
      (statusFilter === 'inactive' && !isActive);
    const matchSearch = !search.trim() || t.name.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchStatus && matchSearch;
  });

  const totalPages = Math.max(1, Math.ceil(filteredTags.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTags = filteredTags.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeCount = tags.filter((t) => t.isActive !== false).length;
  const inactiveCount = tags.filter((t) => t.isActive === false).length;

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden font-['Poppins','Inter',sans-serif] space-y-2.5">
      {/* Top Bar: Breadcrumb */}
      <div className="shrink-0">
        <Breadcrumb
          className="text-[11px] leading-none text-slate-500 [&_*]:border-0 font-semibold"
          items={[
            {
              title: (
                <Link to="/portal" className="text-slate-500 hover:text-[#0096C7] transition-colors font-semibold">
                  Admin
                </Link>
              ),
            },
            {
              title: <span className="text-slate-500 font-semibold">Setup</span>,
            },
            {
              title: <span className="text-slate-800 font-bold">Tag Setup</span>,
            },
          ]}
        />
      </div>

      {/* Two-Column Responsive Layout: Left Table Directory + Right Summary & Actions */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row items-stretch gap-3 sm:gap-4 overflow-hidden">
        {/* Left Column: Tags Directory Table */}
        <div className="flex-1 min-w-0 h-full bg-white rounded-t-2xl rounded-b-[2px] shadow-xs overflow-hidden flex flex-col">
          {/* Header Toolbar: Title + Search + Filters */}
          <div className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white shrink-0">
            <div className="shrink-0">
              <h3 className="text-base font-bold text-slate-900 tracking-tight whitespace-nowrap">
                Tag Setup
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              {/* Search Input */}
              <div className="w-full sm:w-[200px]">
                <AppInput
                  prefix={<SearchOutlined className="text-slate-400" />}
                  placeholder="Search tags..."
                  value={search}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                />
              </div>

              {/* Category Dropdown */}
              <div className="w-full sm:w-[150px] shrink-0">
                <AppSelect
                  value={filterCategory}
                  onChange={(val) => {
                    setFilterCategory((val || 'all') as string);
                    setCurrentPage(1);
                  }}
                  options={[
                    { value: 'all', label: 'All Categories' },
                    ...categoryOptions,
                  ]}
                />
              </div>

              {/* Status Dropdown */}
              <div className="w-full sm:w-[110px] shrink-0">
                <AppSelect
                  value={statusFilter}
                  onChange={(val) => {
                    setStatusFilter((val || 'all') as string);
                    setCurrentPage(1);
                  }}
                  options={[
                    { label: 'All Status', value: 'all' },
                    { label: 'Active', value: 'active' },
                    { label: 'Inactive', value: 'inactive' },
                  ]}
                />
              </div>
            </div>
          </div>

          {/* Content Section: Data Table (Independent Scroll Area) */}
          {loading ? (
            <div className="p-6 flex-1 min-h-0 overflow-y-auto">
              <TableSkeleton columns={5} rows={6} hasAvatar={false} />
            </div>
          ) : filteredTags.length === 0 ? (
            <div className="p-12 text-center flex-1 min-h-0 overflow-y-auto">
              <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3 text-lg">
                <TagOutlined />
              </div>
              <h4 className="text-sm font-bold text-slate-700">No tags found</h4>
              <p className="text-xs text-slate-400 mt-1">Try adjusting your search criteria or add a new tag.</p>
            </div>
          ) : (
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto brand-table-scroll relative">
              <table className="kiran-role-table app-table w-full border-collapse">
                <thead className="sticky top-0 z-20 shadow-xs">
                  <tr className="bg-[#0096C7]">
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 text-center font-semibold text-[12px] whitespace-nowrap shadow-xs w-14">
                      SN
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Tag Name
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Category
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] whitespace-nowrap shadow-xs">
                      Status
                    </th>
                    <th className="sticky top-0 z-20 !bg-[#0096C7] !text-white py-2.5 px-4 font-semibold text-[12px] text-right whitespace-nowrap shadow-xs">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTags.map((tag, index) => {
                    const isActive = tag.isActive !== false;
                    const sn = (safePage - 1) * pageSize + index + 1;
                    return (
                      <tr key={tag._id} className="hover:bg-sky-50/40 transition-colors group cursor-default">
                        <td className="py-3 px-4 text-center text-xs font-semibold text-slate-500 whitespace-nowrap">
                          {sn}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-sky-50 border border-sky-100 text-[#0096C7] flex items-center justify-center shrink-0">
                              <TagOutlined className="text-xs" />
                            </div>
                            <span className="font-bold text-xs text-slate-900">{tag.name}</span>
                          </div>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <Tag className="m-0 font-semibold text-[11px] px-2.5 py-0.5 rounded-full bg-slate-100 border-slate-200 text-slate-700">
                            {tag.category}
                          </Tag>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <Switch
                              size="small"
                              checked={isActive}
                              loading={togglingId === tag._id}
                              onChange={(checked) => handleToggleActive(tag, checked)}
                            />
                            <Tag
                              color={isActive ? 'success' : 'default'}
                              className="m-0 font-bold text-[11px] px-2.5 py-0.5 rounded-full"
                            >
                              {isActive ? 'Active' : 'Inactive'}
                            </Tag>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1.5">
                            <AppButton
                              size="small"
                              icon={<EditOutlined />}
                              onClick={() => openEditModal(tag)}
                              title="Edit Tag"
                            />
                            <AppButton
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() => setTagToDelete(tag)}
                              title="Delete Tag"
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer (Compact cyan toolbar with AntD Dropdown) */}
          <div className="bg-[#0096C7] px-4 py-1.5 flex items-center justify-between shrink-0 shadow-inner rounded-b-[2px] select-none h-[32px]">
            {/* Left Side: Page Size Selector via AntD Dropdown */}
            <div className="flex items-center gap-1.5 text-[10px] text-white/90 font-medium">
              <span>Showing</span>
              <Dropdown
                menu={{
                  items: [
                    { key: '10', label: '10 / page' },
                    { key: '20', label: '20 / page' },
                    { key: '50', label: '50 / page' },
                  ],
                  selectedKeys: [String(pageSize)],
                  onClick: ({ key }) => {
                    setPageSize(Number(key));
                    setCurrentPage(1);
                  },
                }}
                trigger={['click']}
                placement="topRight"
              >
                <button
                  type="button"
                  className="inline-flex items-center gap-1 bg-white/20 hover:bg-white/30 active:bg-white/40 border border-white/35 text-white font-bold text-[10px] rounded px-1.5 h-[20px] outline-none cursor-pointer transition-all leading-none"
                  title="Change page size"
                >
                  <span>{pageSize}</span>
                  <DownOutlined className="text-[7px] text-white/85" />
                </button>
              </Dropdown>
            </div>

            <span className="text-[10px] text-white/95 font-medium whitespace-nowrap leading-none">
              {filteredTags.length > 0 ? (safePage - 1) * pageSize + 1 : 0}-
              {Math.min(safePage * pageSize, filteredTags.length)} of {filteredTags.length}
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                title="Previous page"
                className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 active:bg-white/30 disabled:opacity-30 disabled:hover:bg-white/15 disabled:cursor-not-allowed text-white transition-all cursor-pointer border border-white/20 leading-none"
              >
                <LeftOutlined className="text-[8px]" />
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                title="Next page"
                className="!w-5 !h-5 !min-w-0 !min-h-0 p-0 flex items-center justify-center rounded bg-white/15 hover:bg-white/25 active:bg-white/30 disabled:opacity-30 disabled:hover:bg-white/15 disabled:cursor-not-allowed text-white transition-all cursor-pointer border border-white/20 leading-none"
              >
                <RightOutlined className="text-[8px]" />
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Add Tag Card + Tag Summary Metrics (Independent Scroll Area) */}
        <div className="w-full lg:w-[280px] xl:w-[320px] shrink-0 h-full overflow-y-auto brand-sidebar-scroll space-y-3.5 pr-1">
          {/* Card 1: Add New Tag */}
          <div className="bg-white rounded-2xl shadow-xs px-4 py-3 flex items-center">
            <button
              type="button"
              onClick={openAddModal}
              className="w-full h-[32px] flex items-center justify-center gap-1.5 bg-[#0096C7] hover:bg-[#0083ae] active:bg-[#007096] text-white font-semibold text-xs rounded-md shadow-xs transition-colors cursor-pointer"
            >
              <PlusOutlined className="text-xs" />
              <span>Add New Tag</span>
            </button>
          </div>

          {/* Card 2: Tag Summary */}
          <div className="bg-white rounded-2xl shadow-xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-1">
              <h4 className="text-xs font-bold text-slate-900">Tag Summary</h4>
              <span className="text-[10px] font-bold text-[#0096C7] bg-sky-50 px-2.5 py-0.5 rounded-full">
                Live Metrics
              </span>
            </div>

            <div className="space-y-1">
              {/* Metric 1: Total Tags */}
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Total Tags
                  </span>
                  <span className="text-2xl font-black text-slate-900 leading-tight block">
                    {tags.length}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Available in catalog
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-[#0096C7] flex items-center justify-center text-lg shrink-0">
                  <TagOutlined />
                </div>
              </div>

              {/* Metric 2: Active Tags */}
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Active Tags
                  </span>
                  <span className="text-2xl font-black text-emerald-600 leading-tight block">
                    {activeCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Enabled for products
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg shrink-0">
                  <CheckCircleOutlined />
                </div>
              </div>

              {/* Metric 3: Inactive Tags */}
              <div className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="block text-[11px] font-bold text-slate-800 tracking-tight">
                    Inactive Tags
                  </span>
                  <span className="text-2xl font-black text-amber-600 leading-tight block">
                    {inactiveCount}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">
                    Currently disabled
                  </span>
                </div>
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg shrink-0">
                  <PauseCircleOutlined />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Add / Edit Tag Modal */}
      <AppModal
        open={isAddOpen}
        title={editingTag ? 'Update Product Tag' : 'Add New Product Tag'}
        onCancel={() => {
          setIsAddOpen(false);
          setEditingTag(null);
        }}
        onOk={() => handleSaveTag()}
        confirmLoading={saving}
        okText={editingTag ? 'Update Tag' : 'Save Tag'}
        width={420}
      >
        <form onSubmit={handleSaveTag} className="space-y-4 pt-2">
          <div>
            <AppInput
              label="Tag Name *"
              required
              placeholder="e.g. Organic, #SummitGear"
              value={newTagName}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewTagName(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Category
            </label>
            <AppSelect
              value={newTagCategory}
              onChange={(val) => setNewTagCategory((val || '') as string)}
              theme="cyan"
              options={categoryOptions}
            />
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <span className="text-xs font-semibold text-slate-700">Status</span>
            <div className="flex items-center gap-2">
              <Switch size="small" checked={newTagActive} onChange={setNewTagActive} />
              <span className="text-xs font-semibold text-slate-700">
                {newTagActive ? 'Active' : 'Inactive'}
              </span>
            </div>
          </div>
        </form>
      </AppModal>

      <DeleteConfirmModal
        open={!!tagToDelete}
        title="Delete Tag"
        itemName={tagToDelete?.name || ''}
        loading={deleting}
        onConfirm={handleDeleteTag}
        onCancel={() => setTagToDelete(null)}
      />
    </div>
  );
};

export default TagSetupPage;
