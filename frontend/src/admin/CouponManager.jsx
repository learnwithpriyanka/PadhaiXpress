import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import './CouponManager.css';
import AdminSidebar from './AdminSidebar';
import { 
  Tag, 
  Plus, 
  Edit2, 
  Trash2, 
  X, 
  Search, 
  AlertCircle, 
  CheckCircle2, 
  Copy, 
  Check, 
  Calendar, 
  Percent, 
  IndianRupee, 
  RotateCcw, 
  Ticket, 
  Sparkles,
  Layers,
  Power
} from 'lucide-react';

const initialForm = {
  code: '',
  discount_type: 'percent',
  discount_value: '',
  expiry_date: '',
  min_order_value: '',
  max_uses: '',
  is_active: true,
};

function CouponManager() {
  const [coupons, setCoupons] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [copiedCode, setCopiedCode] = useState(null);
  const [usages, setUsages] = useState([]);
  const [usageError, setUsageError] = useState('');

  useEffect(() => {
    fetchCoupons();
    fetchUsages();
  }, []);

  async function fetchUsages() {
    const { data, error } = await supabase
      .from('coupon_usages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) setUsageError(error.message);
    else setUsages(data || []);
  }

  async function fetchCoupons() {
    setLoading(true);
    const { data, error } = await supabase.from('coupons').select('*').order('created_at', { ascending: false });
    if (error) setError(error.message);
    else setCoupons(data || []);
    setLoading(false);
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm(f => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
  }

  function handleEdit(coupon) {
    setForm({
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_value: coupon.discount_value,
      expiry_date: coupon.expiry_date ? coupon.expiry_date.slice(0, 10) : '',
      min_order_value: coupon.min_order_value || '',
      max_uses: coupon.max_uses || '',
      is_active: coupon.is_active,
    });
    setEditingId(coupon.id);
    setError('');
    setSuccess('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancel() {
    setForm(initialForm);
    setEditingId(null);
    setError('');
    setSuccess('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');
    const couponData = {
      ...form,
      code: form.code.trim().toUpperCase(),
      discount_value: form.discount_value ? Number(form.discount_value) : null,
      min_order_value: form.min_order_value ? Number(form.min_order_value) : null,
      max_uses: form.max_uses ? Number(form.max_uses) : null,
      expiry_date: form.expiry_date || null,
    };
    if (editingId) {
      // Update
      const { error } = await supabase.from('coupons').update(couponData).eq('id', editingId);
      if (error) setError(error.message);
      else setSuccess('Coupon updated successfully!');
    } else {
      // Create
      const { error } = await supabase.from('coupons').insert([couponData]);
      if (error) setError(error.message);
      else setSuccess('Coupon created successfully!');
    }
    setForm(initialForm);
    setEditingId(null);
    fetchCoupons();
    setLoading(false);
  }

  async function handleDelete(id) {
    if (!window.confirm('Delete this coupon?')) return;
    setLoading(true);
    const { error } = await supabase.from('coupons').delete().eq('id', id);
    if (error) setError(error.message);
    else setSuccess('Coupon deleted!');
    fetchCoupons();
    setLoading(false);
  }

  async function handleToggleActive(coupon) {
    setLoading(true);
    const { error } = await supabase.from('coupons').update({ is_active: !coupon.is_active }).eq('id', coupon.id);
    if (error) setError(error.message);
    fetchCoupons();
    setLoading(false);
  }

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setTypeFilter('');
    setStatusFilter('');
  };

  // Filter coupons based on search term & filter selections
  const filteredCoupons = coupons.filter(c => {
    const matchesSearch = c.code?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = typeFilter ? c.discount_type === typeFilter : true;
    const matchesStatus = statusFilter 
      ? (statusFilter === 'active' ? c.is_active : !c.is_active)
      : true;
    return matchesSearch && matchesType && matchesStatus;
  });

  const activeCount = coupons.filter(c => c.is_active).length;
  const inactiveCount = coupons.filter(c => !c.is_active).length;
  const percentTypeCount = coupons.filter(c => c.discount_type === 'percent').length;

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        {/* Header & Statistics Banner */}
        <div className="cm-header-banner">
          <div className="cm-header-top">
            <div className="cm-header-title-group">
              <div className="cm-header-icon-box">
                <Ticket size={26} />
              </div>
              <div className="cm-header-title-text">
                <h1>Coupon Manager</h1>
                <p>Create, manage and monitor promotional discount coupons</p>
              </div>
            </div>
          </div>

          <div className="cm-stats-grid">
            <div className="cm-stat-card">
              <div className="cm-stat-icon indigo">
                <Ticket size={20} />
              </div>
              <div>
                <span className="cm-stat-value">{coupons.length}</span>
                <span className="cm-stat-label">Total Coupons</span>
              </div>
            </div>

            <div className="cm-stat-card">
              <div className="cm-stat-icon emerald">
                <Sparkles size={20} />
              </div>
              <div>
                <span className="cm-stat-value">{activeCount}</span>
                <span className="cm-stat-label">Active Coupons</span>
              </div>
            </div>

            <div className="cm-stat-card">
              <div className="cm-stat-icon rose">
                <Power size={20} />
              </div>
              <div>
                <span className="cm-stat-value">{inactiveCount}</span>
                <span className="cm-stat-label">Inactive / Expired</span>
              </div>
            </div>

            <div className="cm-stat-card">
              <div className="cm-stat-icon amber">
                <Percent size={20} />
              </div>
              <div>
                <span className="cm-stat-value">{percentTypeCount}</span>
                <span className="cm-stat-label">Percent Discounts</span>
              </div>
            </div>
          </div>
        </div>

        {/* Notifications */}
        {error && (
          <div className="cm-alert error">
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="cm-alert success">
            <CheckCircle2 size={20} />
            <span>{success}</span>
          </div>
        )}

        {/* Create / Edit Form Card */}
        <div className={`cm-form-card ${editingId ? 'editing-mode' : ''}`}>
          <div className="cm-form-header">
            <div className="cm-form-title">
              {editingId ? <Edit2 size={20} color="#ea580c" /> : <Plus size={20} color="#ea580c" />}
              <h2>{editingId ? 'Edit Coupon Code' : 'Create New Coupon'}</h2>
            </div>
            {editingId && <span style={{ background: '#ffedd5', color: '#c2410c', fontSize: '0.75rem', fontWeight: 800, padding: '4px 10px', borderRadius: '9999px' }}>EDITING</span>}
          </div>

          <form onSubmit={handleSubmit}>
            <div className="cm-form-grid">
              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-code">Coupon Code *</label>
                <input
                  id="cm-code" name="code"
                  placeholder="e.g. SAVE2026"
                  value={form.code}
                  onChange={handleChange}
                  required
                  className="cm-input"
                  style={{ textTransform: 'uppercase', fontFamily: 'monospace', fontWeight: 800 }}
                />
              </div>

              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-discount_type">Discount Type *</label>
                <select
                  id="cm-discount_type" name="discount_type"
                  value={form.discount_type}
                  onChange={handleChange}
                  required
                  className="cm-select"
                >
                  <option value="percent">Percentage (%)</option>
                  <option value="amount">Fixed Amount (₹)</option>
                </select>
              </div>

              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-discount_value">Discount Value *</label>
                <input
                  id="cm-discount_value" name="discount_value"
                  placeholder={form.discount_type === 'percent' ? 'e.g. 15 (%)' : 'e.g. 50 (₹)'}
                  type="number"
                  value={form.discount_value}
                  onChange={handleChange}
                  required
                  min={1}
                  className="cm-input"
                />
              </div>

              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-expiry_date">Expiry Date</label>
                <input
                  id="cm-expiry_date" name="expiry_date"
                  type="date"
                  value={form.expiry_date}
                  onChange={handleChange}
                  className="cm-input"
                />
              </div>

              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-min_order_value">Minimum Order Value (₹)</label>
                <input
                  id="cm-min_order_value" name="min_order_value"
                  placeholder="e.g. 199"
                  type="number"
                  value={form.min_order_value}
                  onChange={handleChange}
                  min={0}
                  className="cm-input"
                />
              </div>

              <div className="cm-form-field">
                <label className="cm-label" htmlFor="cm-max_uses">Maximum Total Uses</label>
                <input
                  id="cm-max_uses" name="max_uses"
                  placeholder="e.g. 100"
                  type="number"
                  value={form.max_uses}
                  onChange={handleChange}
                  min={1}
                  className="cm-input"
                />
              </div>
            </div>

            {/* Active Toggle Switch */}
            <div style={{ marginTop: '1.25rem', display: 'flex', alignItems: 'center', gap: '12px' }}>
              <label className="cm-label" style={{ margin: 0 }}>Coupon Status:</label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  id="cm-is_active" name="is_active"
                  checked={form.is_active}
                  onChange={handleChange}
                  style={{ width: '18px', height: '18px', accentColor: '#ea580c' }}
                />
                <span style={{ fontSize: '0.88rem', fontWeight: 800, color: form.is_active ? '#10b981' : '#ef4444' }}>
                  {form.is_active ? 'Active 🟢' : 'Inactive 🔴'}
                </span>
              </label>
            </div>

            {/* Form Action Buttons */}
            <div className="cm-button-row">
              <button
                type="submit"
                disabled={loading}
                className="cm-btn-primary"
              >
                {editingId ? <Edit2 size={16} /> : <Plus size={16} />}
                <span>{editingId ? 'Update Coupon' : 'Create Coupon'}</span>
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="cm-btn-secondary"
                >
                  <X size={16} />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Filter & Search Bar */}
        <div className="cm-filter-card">
          <div className="cm-filter-left">
            <div className="cm-search-box">
              <Search className="cm-search-icon" size={18} />
              <input
                type="text"
                aria-label="Search coupon code"
                placeholder="Search coupon code..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="cm-search-input"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  title="Clear search"
                  style={{ position: 'absolute', right: '2px', top: '50%', transform: 'translateY(-50%)', width: '44px', height: '44px', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', border: 'none', borderRadius: '12px', color: '#94a3b8', cursor: 'pointer' }}
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <select 
              className="cm-filter-select"
              aria-label="Filter by discount type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">All Discount Types</option>
              <option value="percent">Percentage (%)</option>
              <option value="amount">Fixed Amount (₹)</option>
            </select>

            <select 
              className="cm-filter-select"
              aria-label="Filter by coupon status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="inactive">Inactive Only</option>
            </select>

            {(searchTerm || typeFilter || statusFilter) && (
              <button 
                onClick={handleResetFilters}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', minHeight: '44px', padding: '10px 14px', borderRadius: '12px', border: '1px solid #cbd5e1', background: '#fff7ed', fontFamily: 'inherit', fontSize: '0.85rem', fontWeight: 600, cursor: 'pointer' }}
              >
                <RotateCcw size={14} />
                <span>Reset</span>
              </button>
            )}
          </div>

          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>
            Showing {filteredCoupons.length} of {coupons.length} coupons
          </div>
        </div>

        {/* Coupons Table Desktop */}
        <div className="cm-table-card">
          <div className="cm-table-container">
            {loading ? (
              <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>Loading coupons...</div>
            ) : filteredCoupons.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '4rem 2rem', color: '#94a3b8' }}>
                <Ticket size={48} style={{ margin: '0 auto 12px auto', color: '#cbd5e1' }} />
                <h4 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0f172a' }}>No Coupons Found</h4>
                <p>No discount coupons match your search and filter criteria.</p>
              </div>
            ) : (
              <table className="cm-table">
                <thead>
                  <tr>
                    <th>Coupon Code</th>
                    <th>Type</th>
                    <th>Discount Value</th>
                    <th>Status</th>
                    <th>Expiry Date</th>
                    <th>Min Order</th>
                    <th>Usage Progress</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCoupons.map((coupon) => (
                    <tr key={coupon.id}>
                      <td>
                        <div className="cm-code-tag">
                          <span>{coupon.code}</span>
                          <button 
                            className="cm-copy-btn"
                            onClick={() => handleCopyCode(coupon.code)}
                            title="Copy code"
                            aria-label="Copy code"
                          >
                            {copiedCode === coupon.code ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className={`cm-type-pill ${coupon.discount_type === 'percent' ? 'percent' : 'amount'}`}>
                          {coupon.discount_type === 'percent' ? <Percent size={12} /> : <IndianRupee size={12} />}
                          <span>{coupon.discount_type === 'percent' ? 'Percentage' : 'Fixed Amount'}</span>
                        </span>
                      </td>
                      <td>
                        <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#0f172a' }}>
                          {coupon.discount_type === 'percent' ? `${coupon.discount_value}%` : `₹${coupon.discount_value}`}
                        </span>
                      </td>
                      <td>
                        <button 
                          className={`cm-status-toggle-btn ${coupon.is_active ? 'active' : 'inactive'}`}
                          onClick={() => handleToggleActive(coupon)}
                          title="Click to toggle status"
                          aria-label="Toggle coupon status"
                        >
                          <span>{coupon.is_active ? 'Active 🟢' : 'Inactive 🔴'}</span>
                        </button>
                      </td>
                      <td>
                        {coupon.expiry_date ? (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', fontWeight: 600, color: '#475569' }}>
                            <Calendar size={14} />
                            <span>{new Date(coupon.expiry_date).toLocaleDateString()}</span>
                          </div>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>No Expiry</span>
                        )}
                      </td>
                      <td>
                        {coupon.min_order_value ? (
                          <span style={{ fontWeight: 700, color: '#334155' }}>₹{coupon.min_order_value}</span>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>₹0</span>
                        )}
                      </td>
                      <td>
                        <div className="cm-usage-bar-box">
                          <span className="cm-usage-text">
                            {coupon.times_used || 0} / {coupon.max_uses || '∞'}
                          </span>
                          {coupon.max_uses && (
                            <div className="cm-progress-track">
                              <div 
                                className="cm-progress-fill" 
                                style={{ width: `${Math.min(100, ((coupon.times_used || 0) / coupon.max_uses) * 100)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="cm-actions-row">
                          <button
                            onClick={() => handleEdit(coupon)}
                            className="cm-btn-action edit"
                            title="Edit Coupon"
                            aria-label="Edit Coupon"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(coupon.id)}
                            className="cm-btn-action delete"
                            title="Delete Coupon"
                            aria-label="Delete Coupon"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Mobile Coupon Cards Grid (<768px) */}
          <div className="cm-mobile-cards-grid">
            {filteredCoupons.map((coupon) => (
              <div key={coupon.id} className="cm-mobile-card">
                <div className="cm-mobile-card-top">
                  <div className="cm-code-tag">
                    <span>{coupon.code}</span>
                    <button className="cm-copy-btn" onClick={() => handleCopyCode(coupon.code)} aria-label="Copy code" title="Copy code">
                      {copiedCode === coupon.code ? <Check size={14} color="#10b981" /> : <Copy size={14} />}
                    </button>
                  </div>

                  <button
                    className={`cm-status-toggle-btn ${coupon.is_active ? 'active' : 'inactive'}`}
                    onClick={() => handleToggleActive(coupon)}
                    aria-label="Toggle coupon status"
                  >
                    <span>{coupon.is_active ? 'Active 🟢' : 'Inactive 🔴'}</span>
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 800, fontSize: '1.2rem', color: '#0f172a' }}>
                    {coupon.discount_type === 'percent' ? `${coupon.discount_value}% OFF` : `₹${coupon.discount_value} OFF`}
                  </span>
                  <span className={`cm-type-pill ${coupon.discount_type === 'percent' ? 'percent' : 'amount'}`}>
                    {coupon.discount_type === 'percent' ? 'Percentage' : 'Fixed Amount'}
                  </span>
                </div>

                <div style={{ fontSize: '0.85rem', color: '#64748b', display: 'flex', justifyContent: 'space-between' }}>
                  <span>Min Order: ₹{coupon.min_order_value || 0}</span>
                  <span>Used: {coupon.times_used || 0}/{coupon.max_uses || '∞'}</span>
                </div>

                <div className="cm-mobile-card-actions">
                  <button onClick={() => handleEdit(coupon)} className="cm-mobile-card-btn edit">
                    <Edit2 size={14} />
                    <span>Edit</span>
                  </button>
                  <button onClick={() => handleDelete(coupon.id)} className="cm-mobile-card-btn delete">
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Coupon Usage Tracking */}
        <div className="cm-form-card" style={{ marginTop: '1.5rem' }}>
          <div className="cm-form-header">
            <div className="cm-form-title">
              <Ticket size={20} color="#ea580c" />
              <h2>Coupon Usage — kisne, kitni baar, kitna discount</h2>
            </div>
          </div>
          {usageError ? (
            <p style={{ color: '#b91c1c', fontSize: '0.9rem' }}>
              Usage data load nahi hua: {usageError}. Agar table nahi bani hai to Supabase SQL Editor me
              Backend/supabase/migrations/002_coupon_usages.sql run karo.
            </p>
          ) : usages.length === 0 ? (
            <p style={{ color: '#64748b', fontSize: '0.9rem' }}>Abhi tak koi coupon use nahi hua hai. Jab koi order me coupon lagega, yahan dikhega.</p>
          ) : (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '1rem' }}>
                {Object.entries(usages.reduce((acc, u) => {
                  acc[u.coupon_code] = acc[u.coupon_code] || { count: 0, discount: 0 };
                  acc[u.coupon_code].count += 1;
                  acc[u.coupon_code].discount += Number(u.discount_amount || 0);
                  return acc;
                }, {})).map(([code, agg]) => (
                  <span key={code} style={{ background: '#fff7ed', border: '1px solid #fed7aa', borderRadius: '9999px', padding: '6px 14px', fontSize: '0.85rem', fontWeight: 700, color: '#9a3412' }}>
                    {code}: {agg.count} baar use · kul ₹{agg.discount} discount
                  </span>
                ))}
              </div>
              <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', minWidth: '560px', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: '#64748b', borderBottom: '2px solid #e2e8f0' }}>
                      <th style={{ padding: '8px' }}>Coupon</th>
                      <th style={{ padding: '8px' }}>User</th>
                      <th style={{ padding: '8px' }}>Discount mila</th>
                      <th style={{ padding: '8px' }}>Order total</th>
                      <th style={{ padding: '8px' }}>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usages.map((u) => (
                      <tr key={u.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '8px', fontWeight: 800, fontFamily: 'monospace' }}>{u.coupon_code}</td>
                        <td style={{ padding: '8px' }}>{u.user_name || u.user_email || u.user_id || '—'}</td>
                        <td style={{ padding: '8px', color: '#15803d', fontWeight: 700 }}>₹{Number(u.discount_amount || 0)}</td>
                        <td style={{ padding: '8px' }}>{u.order_total != null ? `₹${Number(u.order_total)}` : '—'}</td>
                        <td style={{ padding: '8px', color: '#64748b' }}>{new Date(u.created_at).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default CouponManager;