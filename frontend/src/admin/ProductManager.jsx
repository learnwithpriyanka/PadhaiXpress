import React, { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  Upload, 
  X, 
  Package, 
  Search, 
  AlertCircle,
  FileText,
  BookOpen,
  Layers,
  GraduationCap,
  RotateCcw,
  File,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  Filter
} from 'lucide-react';
import './ProductManager.css';
import AdminSidebar from './AdminSidebar';
import { PDFDocument } from 'pdf-lib';
import Klimage from '../assets/klimage.png';
import { useLabPricing, labBookPrice, labDiscountPercent } from '../services/labPricing';

const DEFAULT_BOOK_IMAGE = Klimage;
// Per-page rate is not asked in the form; it comes from the admin
// Lab Pricing setup (default ₹1/page, same base the customer
// calculation uses with the double/single multipliers + binding).
const DEFAULT_PER_PAGE_PRICE = 1;
// Exact values the year/semester sections filter on — form uses selects
// with only these, so a typo can never hide a book from its section.
const YEARS = ['First', 'Second', 'Third', 'Fourth'];
const SEMESTERS = ['Odd', 'Even'];
const MAX_PDF_BYTES = 50 * 1024 * 1024; // matches the dropzone text (50MB)

function validatePdfFile(file) {
  if (!file) return '';
  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf || (file.type && file.type !== 'application/pdf'))
    return 'Sirf PDF file upload karo.';
  if (!file.size) return 'PDF file khaali hai, sahi PDF chuno.';
  if (file.size > MAX_PDF_BYTES) return 'PDF 50MB se badi hai, chhoti PDF upload karo.';
  return '';
}

const initialForm = {
  id: '',
  code: '',
  name: '',
  pages: '',
  image: '',
  pagetype: 'single',
  year: '',
  sem: '',
  discount_percent: '',
};

function ProductManager() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [pdfFile, setPdfFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [semFilter, setSemFilter] = useState('');
  // Same admin Lab Pricing settings the customer side uses, so the
  // upload preview and list price always match the customer price.
  const labSettings = useLabPricing();
  // Per-book discount boxes in the list below: draft value per book id,
  // saved row by row. Blank = global discount, 0 = no discount.
  const [discountDrafts, setDiscountDrafts] = useState({});
  const [discountSavingId, setDiscountSavingId] = useState(null);
  const [discountSavedId, setDiscountSavedId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [discountErrors, setDiscountErrors] = useState({});

  // Fetch products
  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    const { data, error } = await supabase.from('products').select('*');
    if (error) setError(error.message);
    else setProducts(data || []);
    setLoading(false);
  }

  // Handle form input
  function handleChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: name === 'code' ? value.toUpperCase() : value }));
    setFieldErrors((errs) => ({ ...errs, [name]: '' }));
  }

  const fieldError = (name) => fieldErrors[name]
    ? <span className="pm-field-error" role="alert">{fieldErrors[name]}</span> : null;

  // Extract page count from PDF file
  async function extractPdfPageCount(file) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(arrayBuffer);
      return pdfDoc.getPageCount();
    } catch (error) {
      console.error('Error extracting page count:', error);
      return null;
    }
  }

  // Handle PDF file selection
  async function handlePdfChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    const pdfError = validatePdfFile(file);
    if (pdfError) {
      setPdfFile(null); e.target.value = '';
      setFieldErrors((errs) => ({ ...errs, pdf: pdfError }));
      return;
    }
    setFieldErrors((errs) => ({ ...errs, pdf: '' }));
    setLoading(true);
    const pageCount = await extractPdfPageCount(file);
    setLoading(false);
    if (!pageCount || pageCount < 1) {
      // Unreadable PDF: clear it so a broken file is never submitted.
      setPdfFile(null); e.target.value = '';
      setFieldErrors((errs) => ({ ...errs, pdf: 'PDF se pages nahi padhe gaye — file kharab ho sakti hai, dusri PDF chuno.' }));
      return;
    }
    setPdfFile(file);
    setForm(prevForm => ({ ...prevForm, pages: pageCount.toString() }));
    setFieldErrors((errs) => ({ ...errs, pages: '' }));
  }

  // Upload image/pdf to Supabase Storage
  async function uploadPdf(file) {
    if (!file) return '';
    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}.${fileExt}`;
    const { data, error } = await supabase.storage.from('products').upload(fileName, file);
    if (error) {
      setError('PDF upload failed: ' + error.message);
      return '';
    }
    // Get public URL
    const { data: publicUrlData } = supabase.storage.from('products').getPublicUrl(fileName);
    return publicUrlData.publicUrl;
  }

  // Validate everything before any upload/save; returns { errors, values }.
  function validateForm() {
    const errors = {};
    const code = String(form.code || '').trim().toUpperCase();
    const name = String(form.name || '').trim();
    if (!code) errors.code = 'Product code zaroori hai.';
    else if (products.some((prod) => prod.id !== editingId
      && String(prod.code || '').trim().toUpperCase() === code))
      errors.code = `Code ${code} pehle se kisi book ka hai — alag code likho.`;
    if (!name) errors.name = 'Product name zaroori hai.';
    const pagesRaw = String(form.pages ?? '').trim();
    const pagesCount = /^\d+$/.test(pagesRaw) ? parseInt(pagesRaw, 10) : NaN;
    if (!Number.isInteger(pagesCount) || pagesCount <= 0)
      errors.pages = 'Pages zaroori hai — PDF upload karo ya sahi positive number likho.';
    if (!YEARS.includes(form.year)) errors.year = 'Year chuno: First, Second, Third ya Fourth.';
    if (!SEMESTERS.includes(form.sem)) errors.sem = 'Semester chuno: Odd ya Even.';
    let discountValue = null;
    if (form.discount_percent !== '' && form.discount_percent !== null && form.discount_percent !== undefined) {
      discountValue = Number(form.discount_percent);
      if (!Number.isFinite(discountValue) || discountValue < 0 || discountValue > 100)
        errors.discount_percent = 'Discount 0 se 100 ke beech likho.';
    }
    const pdfError = validatePdfFile(pdfFile);
    if (pdfError) errors.pdf = pdfError;
    return { errors, code, name, pagesCount, discountValue };
  }

  // Handle form submit (create or update)
  async function handleSubmit(e) {
    e.preventDefault();
    const { errors, code, name, pagesCount, discountValue } = validateForm();
    if (Object.keys(errors).length) { setFieldErrors(errors); return; }
    setFieldErrors({});
    setLoading(true);
    setError('');
    let pdfUrl = form.image;
    if (pdfFile) {
      pdfUrl = await uploadPdf(pdfFile);
      if (!pdfUrl) { setLoading(false); return; } // form kept for retry
    }
    // Editing keeps the book's existing per-page price; only a new book
    // gets the default. (No price field in the form — upload stays minimal.)
    const existing = editingId ? products.find((prod) => prod.id === editingId) : null;
    const perPagePrice = existing?.per_page_price ?? form.per_page_price ?? DEFAULT_PER_PAGE_PRICE;
    const productData = {
      code,
      name,
      // One price system: customer price is calculated from
      // per_page_price x pages with the admin Lab Pricing rates.
      // products.price keeps the calculated double-side price so no
      // screen ever shows the old pages+50 figure.
      per_page_price: perPagePrice,
      // Per-book discount override; empty = global Lab Pricing discount.
      discount_percent: discountValue,
      price: labBookPrice({ per_page_price: perPagePrice, pages: pagesCount, discount_percent: discountValue }, 'double', labSettings),
      pages: pagesCount,
      image: pdfUrl,
      pagetype: 'single',
      year: form.year,
      sem: form.sem,
    };
    const save = async (data) => editingId
      ? supabase.from('products').update(data).eq('id', editingId)
      : supabase.from('products').insert([{ ...data, id: crypto.randomUUID() }]);
    let { error } = await save(productData);
    let saved = !error;
    if (error && /discount_percent/.test(error.message || '')) {
      // Migration 010 not run yet: save without the column.
      const { discount_percent, ...rest } = productData;
      ({ error } = await save(rest));
      saved = !error;
      if (saved) setError('Book save ho gayi, lekin per-book discount ke liye pehle SQL 010 run karo.');
    }
    if (!saved) {
      // Keep the filled form + PDF so admin can fix and retry.
      setError(error?.message || 'Save failed');
      setLoading(false);
      return;
    }
    setForm(initialForm);
    setPdfFile(null);
    setEditingId(null);
    fetchProducts();
    setLoading(false);
  }

  // Edit product
  function handleEdit(product) {
    setForm({ ...initialForm, ...product, pagetype: 'single', pages: product.pages ?? '', discount_percent: product.discount_percent ?? '', per_page_price: product.per_page_price ?? DEFAULT_PER_PAGE_PRICE });
    setPdfFile(null);
    setFieldErrors({});
    setEditingId(product.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Delete product
  async function handleDelete(id) {
    if (!window.confirm('Delete this product?')) return;
    setLoading(true);
    const { error } = await supabase.from('products').delete().eq('id', id);
    if (error) setError(error.message);
    fetchProducts();
    setLoading(false);
  }

  // Cancel editing
  function handleCancel() {
    setForm(initialForm);
    setPdfFile(null);
    setFieldErrors({});
    setEditingId(null);
  }

  // Save one book's discount from its list-row box. Same column the
  // edit form uses (products.discount_percent), so both stay in sync.
  async function handleSaveDiscount(product) {
    const raw = discountDrafts[product.id] ?? (product.discount_percent ?? '');
    const value = raw === '' || raw === null || raw === undefined ? null : Number(raw);
    if (value !== null && (!Number.isFinite(value) || value < 0 || value > 100)) {
      // Reject, never silently clamp to 0/100.
      setDiscountErrors((errs) => ({ ...errs, [product.id]: 'Discount 0-100 ke beech likho.' }));
      return;
    }
    setDiscountErrors((errs) => ({ ...errs, [product.id]: '' }));
    setDiscountSavingId(product.id);
    setDiscountSavedId(null);
    setError('');
    const updated = { ...product, discount_percent: value };
    const { error } = await supabase.from('products')
      .update({ discount_percent: value, price: labBookPrice(updated, 'double', labSettings) })
      .eq('id', product.id);
    setDiscountSavingId(null);
    if (error) {
      setError(/discount_percent/.test(error.message || '')
        ? 'Per-book discount ke liye pehle SQL 010 run karo.'
        : error.message);
      return;
    }
    setProducts((list) => list.map((b) => (b.id === product.id ? updated : b)));
    setDiscountDrafts((d) => ({ ...d, [product.id]: value ?? '' }));
    setDiscountSavedId(product.id);
    setTimeout(() => setDiscountSavedId(null), 2500);
  }

  // Discount % box + Save button for one book row/card.
  function renderDiscountBox(product) {
    const draft = discountDrafts[product.id] ?? (product.discount_percent ?? '');
    const dirty = String(draft) !== String(product.discount_percent ?? '');
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        <input
          type="number" min="0" max="100" step="any" inputMode="decimal"
          aria-label={`Discount percent for ${product.name || 'book'}`}
          placeholder={`${labSettings.discount_percent || 0}`}
          value={draft}
          onChange={(e) => { setDiscountDrafts((d) => ({ ...d, [product.id]: e.target.value })); setDiscountErrors((errs) => ({ ...errs, [product.id]: '' })); }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSaveDiscount(product); } }}
          className="pm-input"
          style={{ width: '76px', minHeight: '40px', padding: '6px 8px' }}
        />
        <span style={{ fontWeight: 700, color: '#64748b' }}>%</span>
        <button
          type="button"
          onClick={() => handleSaveDiscount(product)}
          disabled={discountSavingId === product.id || !dirty}
          className="pm-btn-secondary"
          style={{ minHeight: '40px', padding: '6px 12px', opacity: dirty ? 1 : 0.55 }}
        >
          {discountSavingId === product.id ? 'Saving...' : discountSavedId === product.id ? 'Saved ✓' : 'Save'}
        </button>
        {discountErrors[product.id] && <span className="pm-field-error" role="alert">{discountErrors[product.id]}</span>}
      </div>
    );
  }

  const handleResetFilters = () => {
    setSearchTerm('');
    setYearFilter('');
    setSemFilter('');
  };

  // Filter products based on search & filter terms
  const filteredProducts = products.filter(product => {
    const matchesSearch =
      product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      product.pagetype?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesYear = yearFilter ? product.year?.toLowerCase() === yearFilter.toLowerCase() : true;
    const matchesSem = semFilter ? product.sem?.toLowerCase() === semFilter.toLowerCase() : true;
    return matchesSearch && matchesYear && matchesSem;
  });

  const totalPagesSum = products.reduce((sum, p) => sum + (p.pages || 0), 0);
  const pdfAttachedCount = products.filter(p => p.image).length;

  return (
    <div className="admin-main-wrapper">
      <AdminSidebar />
      <div className="admin-content-area">
        {/* Header & Statistics Banner */}
        <div className="pm-header-banner">
          <div className="pm-header-top">
            <div className="pm-header-title-group">
              <div className="pm-header-icon-box">
                <Package size={26} />
              </div>
              <div className="pm-header-title-text">
                <h1>Product Manager</h1>
                <p>Manage, upload, and organize course workbooks and catalog products</p>
              </div>
            </div>
          </div>

          <div className="pm-stats-grid">
            <div className="pm-stat-card">
              <div className="pm-stat-icon indigo">
                <BookOpen size={20} />
              </div>
              <div className="pm-stat-details">
                <span className="pm-stat-value">{products.length}</span>
                <span className="pm-stat-label">Total Workbooks</span>
              </div>
            </div>

            <div className="pm-stat-card">
              <div className="pm-stat-icon emerald">
                <FileText size={20} />
              </div>
              <div className="pm-stat-details">
                <span className="pm-stat-value">{totalPagesSum}</span>
                <span className="pm-stat-label">Total Pages</span>
              </div>
            </div>

            <div className="pm-stat-card">
              <div className="pm-stat-icon amber">
                <Sparkles size={20} />
              </div>
              <div className="pm-stat-details">
                <span className="pm-stat-value">{pdfAttachedCount}</span>
                <span className="pm-stat-label">PDF Files</span>
              </div>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="pm-error-alert">
            <AlertCircle className="pm-error-icon" size={20} />
            <div>{error}</div>
          </div>
        )}

        {/* Add / Edit Form Card */}
        <div className={`pm-form-card ${editingId ? 'editing-mode' : ''}`}>
          <div className="pm-form-header">
            <div className="pm-form-title">
              {editingId ? <Edit2 className="pm-form-title-icon" size={20} /> : <Plus className="pm-form-title-icon" size={20} />}
              <h2>{editingId ? 'Edit Product Record' : 'Add New Workbook'}</h2>
            </div>
            {editingId && <span className="editing-badge">Editing Mode</span>}
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="pm-form-grid">
              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-code">Product Code <span className="required-star">*</span></label>
                <input
                  id="pm-code" name="code"
                  placeholder="e.g. 25CS2101"
                  value={form.code}
                  onChange={handleChange}
                  required
                  aria-invalid={!!fieldErrors.code}
                  className="pm-input"
                />
                {fieldError('code')}
              </div>

              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-name">
                  Product Name <span className="required-star">*</span>
                </label>
                <input
                  id="pm-name" name="name"
                  placeholder="e.g. FRONT END DEVELOPMENT LAB WORKBOOK"
                  value={form.name}
                  onChange={handleChange}
                  required
                  aria-invalid={!!fieldErrors.name}
                  className="pm-input"
                />
                {fieldError('name')}
              </div>

              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-pages">Pages (auto from PDF) <span className="required-star">*</span></label>
                <input
                  id="pm-pages" name="pages"
                  placeholder="PDF upload karte hi auto aa jayega"
                  type="number" min="1" step="1" inputMode="numeric" required
                  value={form.pages}
                  onChange={handleChange}
                  aria-invalid={!!fieldErrors.pages}
                  className="pm-input"
                />
                {fieldError('pages')}
              </div>

              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-pagetype">Page Type</label>
                <input
                  id="pm-pagetype" name="pagetype"
                  value="single"
                  readOnly
                  className="pm-input"
                  style={{ background: '#f8fafc', color: '#64748b' }}
                />
              </div>

              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-year">Year <span className="required-star">*</span></label>
                <select
                  id="pm-year" name="year"
                  value={form.year}
                  onChange={handleChange}
                  required
                  aria-invalid={!!fieldErrors.year}
                  className="pm-input"
                >
                  <option value="">Year chuno…</option>
                  {YEARS.map((y) => <option key={y} value={y}>{y} Year</option>)}
                </select>
                {fieldError('year')}
              </div>

              <div className="pm-form-field">
                <label className="pm-label" htmlFor="pm-sem">Semester <span className="required-star">*</span></label>
                <select
                  id="pm-sem" name="sem"
                  value={form.sem}
                  onChange={handleChange}
                  required
                  aria-invalid={!!fieldErrors.sem}
                  className="pm-input"
                >
                  <option value="">Semester chuno…</option>
                  {SEMESTERS.map((sem) => <option key={sem} value={sem}>{sem} Sem</option>)}
                </select>
                {fieldError('sem')}
              </div>

              {editingId && (
                <div className="pm-form-field">
                  <label className="pm-label" htmlFor="pm-discount">Is book par discount (%)</label>
                  <input
                    id="pm-discount" name="discount_percent" type="number" min="0" max="100" step="any"
                    placeholder={`Khaali chhodo = sab books wala ${labSettings.discount_percent || 0}% lagega`}
                    value={form.discount_percent}
                    onChange={handleChange}
                    aria-invalid={!!fieldErrors.discount_percent}
                    className="pm-input"
                  />
                  {fieldError('discount_percent')}
                </div>
              )}

              {/* Enhanced File Dropzone Box */}
              <div className="pm-form-field full-width">
                <label className="pm-label">Product Document (PDF)</label>
                
                <div className={`pm-file-dropzone ${pdfFile ? 'has-file' : ''}`}>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfChange}
                    className="pm-dropzone-input"
                  />
                  
                  {pdfFile ? (
                    <div className="pm-file-info-bar">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <CheckCircle2 color="#10b981" size={20} />
                        <span className="pm-file-name">{pdfFile.name}</span>
                      </div>
                      <button 
                        type="button" 
                        onClick={() => { setPdfFile(null); setFieldErrors((errs) => ({ ...errs, pdf: '' })); }}
                        style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                      >
                        <X size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="pm-dropzone-content">
                      <Upload className="pm-dropzone-icon" size={28} />
                      <span className="pm-dropzone-title">Click to upload or drag PDF document here</span>
                      <span className="pm-dropzone-desc">Supports PDF files up to 50MB. Automatically extracts total page count.</span>
                    </div>
                  )}
                </div>

                {fieldError('pdf')}
                {form.image && !pdfFile && (
                  <div style={{ marginTop: '8px' }}>
                    <a href={form.image} target="_blank" rel="noopener noreferrer" style={{ color: '#ea580c', fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none' }}>
                      <ExternalLink size={14} />
                      <span>View Attached PDF Document</span>
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Form Buttons */}
            <div className="pm-button-row">
              <button
                type="submit"
                disabled={loading}
                className="pm-btn-primary"
              >
                {loading ? (
                  <>
                    <div className="loading-spinner"></div>
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    {editingId ? <Edit2 size={16} /> : <Plus size={16} />}
                    <span>{editingId ? 'Update Product Record' : 'Save New Product'}</span>
                  </>
                )}
              </button>

              {editingId && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="pm-btn-secondary"
                >
                  <X size={16} />
                  <span>Cancel</span>
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Filter & Search Bar */}
        <div className="pm-filter-card">
          <div className="pm-filter-left">
            <div className="pm-search-box">
              <Search className="pm-search-icon" size={18} />
              <input
                type="text"
                aria-label="Search products by code, title, or type"
                placeholder="Search by code, title, or type..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pm-search-input"
              />
              {searchTerm && (
                <button className="pm-clear-search" onClick={() => setSearchTerm('')} aria-label="Clear search" title="Clear search">
                  <X size={14} />
                </button>
              )}
            </div>

            <select 
              className="pm-filter-select"
              aria-label="Filter by academic year"
              value={yearFilter}
              onChange={(e) => setYearFilter(e.target.value)}
            >
              <option value="">All Academic Years</option>
              <option value="First">First Year</option>
              <option value="Second">Second Year</option>
              <option value="Third">Third Year</option>
              <option value="Fourth">Fourth Year</option>
            </select>

            <select 
              className="pm-filter-select"
              aria-label="Filter by semester"
              value={semFilter}
              onChange={(e) => setSemFilter(e.target.value)}
            >
              <option value="">All Semesters</option>
              <option value="Odd">Odd Sem</option>
              <option value="Even">Even Sem</option>
            </select>

            {(searchTerm || yearFilter || semFilter) && (
              <button className="pm-reset-btn" onClick={handleResetFilters}>
                <RotateCcw size={14} />
                <span>Reset Filters</span>
              </button>
            )}
          </div>

          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#64748b' }}>
            Showing {filteredProducts.length} of {products.length} products
          </div>
        </div>

        <p style={{ margin: '0 0 10px', fontSize: '0.88rem', color: '#475569', fontWeight: 600 }}>
          Har book ka discount alag dena hai to us book ke saamne % likh kar Save dabao.
          Khaali chhoda = sab books wala global {labSettings.discount_percent || 0}% lagega, 0 likha = is book par koi discount nahi.
          Home page banner par sabse zyada wala discount "Up to % OFF" dikhega.
        </p>

        {/* Products Table Card Desktop */}
        <div className="pm-table-card">
          <div className="pm-table-container">
            {loading ? (
              <div className="pm-empty-state">
                <div className="loading-spinner" style={{ borderColor: '#ea580c', borderTopColor: 'transparent', width: '32px', height: '32px' }}></div>
                <p>Loading product catalog...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="pm-empty-state">
                <Package className="pm-empty-icon" size={48} />
                <h4 className="pm-empty-title">No Products Found</h4>
                <p>No products match your current search and filter criteria.</p>
                {(searchTerm || yearFilter || semFilter) && (
                  <button className="pm-btn-secondary" onClick={handleResetFilters} style={{ minHeight: '44px' }}>
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <table className="pm-table">
                <thead>
                  <tr>
                    <th>Product & Code</th>
                    <th>Price</th>
                    <th>Discount % (is book ka)</th>
                    <th>Pages</th>
                    <th>Type</th>
                    <th>Year</th>
                    <th>Semester</th>
                    <th>Document</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="pm-product-info-cell">
                          <img
                            src={DEFAULT_BOOK_IMAGE}
                            alt={product.name || 'Book'}
                            className="pm-product-thumb" loading="lazy" decoding="async"
                            onError={(e) => { e.target.src = DEFAULT_BOOK_IMAGE; }}
                          />
                          <div className="pm-product-title-stack">
                            <span className="pm-product-name">{product.name}</span>
                            <span className="pm-code-badge">{product.code}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="pm-price-text">Double ₹{labBookPrice(product, 'double', labSettings).toFixed(2)}</span>
                        <div style={{ fontSize: '0.8rem', color: '#64748b', fontWeight: 600 }}>Single ₹{labBookPrice(product, 'single', labSettings).toFixed(2)}</div>
                        {labDiscountPercent(product, labSettings) > 0 && <div style={{ fontSize: '0.8rem', color: '#16a34a', fontWeight: 700 }}>{labDiscountPercent(product, labSettings)}% OFF{product.discount_percent !== null && product.discount_percent !== undefined ? ' (is book ka)' : ''}</div>}
                      </td>
                      <td>{renderDiscountBox(product)}</td>
                      <td>
                        <span className="pm-badge-chip pages">
                          <FileText size={12} />
                          <span>{product.pages || 0} Pgs</span>
                        </span>
                      </td>
                      <td>{product.pagetype || 'single'}</td>
                      <td>
                        <span className="pm-badge-chip year">{product.year || '-'}</span>
                      </td>
                      <td>
                        <span className="pm-badge-chip sem">{product.sem || '-'}</span>
                      </td>
                      <td>
                        {product.image ? (
                          <a 
                            href={product.image} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            style={{ color: '#ea580c', display: 'inline-flex', alignItems: 'center', gap: '4px', textDecoration: 'none', fontWeight: 600, fontSize: '0.8rem' }}
                          >
                            <File size={14} />
                            <span>PDF</span>
                          </a>
                        ) : (
                          <span style={{ color: '#94a3b8', fontSize: '0.8rem' }}>None</span>
                        )}
                      </td>
                      <td>
                        <div className="pm-actions-row">
                          <button
                            onClick={() => handleEdit(product)}
                            className="pm-btn-action edit"
                            title="Edit Product"
                            aria-label="Edit Product"
                          >
                            <Edit2 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(product.id)}
                            className="pm-btn-action delete"
                            title="Delete Product"
                            aria-label="Delete Product"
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

          {/* Mobile Product Cards Grid (<768px) */}
          <div className="pm-mobile-cards-grid">
            {filteredProducts.map((product) => (
              <div key={product.id} className="pm-mobile-card">
                <div className="pm-mobile-card-header">
                  <img
                    src={DEFAULT_BOOK_IMAGE}
                    alt={product.name}
                    className="pm-product-thumb" loading="lazy" decoding="async"
                  />
                  <div className="pm-product-title-stack">
                    <span className="pm-product-name">{product.name}</span>
                    <span className="pm-code-badge">{product.code}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' }}>
                  <span className="pm-price-text">Double ₹{labBookPrice(product, 'double', labSettings).toFixed(2)} · Single ₹{labBookPrice(product, 'single', labSettings).toFixed(2)}</span>
                  <span className="pm-badge-chip pages">{product.pages || 0} Pages</span>
                  <span className="pm-badge-chip year">{product.year} Year</span>
                  <span className="pm-badge-chip sem">{product.sem} Sem</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>Discount (is book ka):</span>
                  {renderDiscountBox(product)}
                </div>

                <div className="pm-mobile-card-actions">
                  <button onClick={() => handleEdit(product)} className="pm-mobile-card-btn edit">
                    <Edit2 size={14} />
                    <span>Edit</span>
                  </button>
                  <button onClick={() => handleDelete(product.id)} className="pm-mobile-card-btn delete">
                    <Trash2 size={14} />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductManager;