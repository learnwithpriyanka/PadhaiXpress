import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PDFDocument } from 'pdf-lib';
import { Upload, FileText, Eye, Trash2, Plus, Minus, Printer, CheckCircle2, X, MapPin, CreditCard, ClipboardCheck, Truck, ShieldCheck } from 'lucide-react';
import { supabase } from '../../supabaseClient';
import { getPrintSettings, createPrintOrder, verifyPrintPayment } from '../../services/api';
import './ProjectPage.css';

// Print Your Project — custom PDF printing. Fully separate from Lab Workbook:
// own page, own table (custom_workbook_orders), own private storage bucket,
// own backend pricing (/api/print). Prices shown here are a preview from
// admin settings; the server recalculates and is the source of truth.
const DEFAULTS = { bw_single_rate:1, bw_double_rate:0.8, colour_single_rate:5, colour_double_rate:4,
  binding_tape:30, binding_spiral:40, binding_book:60, binding_none:0,
  processing_charge:8, delivery_charge:40, free_delivery_threshold:500, tax_rate_percent:4 };
const inr = (n) => `₹${(Number(n)||0).toFixed(2)}`;
let seq = 0;

export default function ProjectPage({ variant = 'project' }) {
  const capstone = variant === 'capstone';
  const navigate = useNavigate();
  const [settings, setSettings] = useState(DEFAULTS);
  const [books, setBooks] = useState([]); // {id,file,name,size,pages,bindingType,colourMode,sideType,copies,error}
  const [step, setStep] = useState(1);
  const [address, setAddress] = useState({ fullName:'', phone:'', address:'', city:'', state:'', pincode:'', landmark:'' });
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [settingsLoading, setSettingsLoading] = useState(true);
  const messageRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => { getPrintSettings().then(r => setSettings({ ...DEFAULTS, ...r.settings })).catch(() => {}).finally(() => setSettingsLoading(false)); }, []);
  useEffect(() => { // prefill name/phone from profile if available
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data?.user) return;
      const { data: row } = await supabase.from('users').select('name,phone').eq('id', data.user.id).maybeSingle();
      if (row) setAddress(a => ({ ...a, fullName: a.fullName || row.name || '', phone: a.phone || row.phone || '' }));
    });
  }, []);

  const addFiles = async (fileList) => {
    setMessage('');
    for (const file of [...fileList]) {
      const id = ++seq;
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        setMessage(`"${file.name}" is not a PDF — please upload a PDF only.`); continue;
      }
      if (file.size > 50 * 1024 * 1024) { setMessage(`"${file.name}" is larger than 50MB.`); continue; }
      try {
        const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        setBooks(b => [...b, { id, file, name: file.name, size: file.size, pages: doc.getPageCount(),
          bindingType: 'spiral', colourMode: 'bw', sideType: 'double', copies: 1 }]);
      } catch { setMessage(`"${file.name}" could not be read — the file may be damaged or password-protected.`); }
    }
  };
  const update = (id, patch) => setBooks(b => b.map(x => x.id === id ? { ...x, ...patch } : x));
  // Bring validation errors into view (they render above the steps, so on
  // mobile the user may be scrolled past them when tapping Next).
  useEffect(() => {
    if (message) messageRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [message]);
  useEffect(() => {
    if (!preview) return;
    const onKey = (e) => { if (e.key === 'Escape') setPreview(null); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [preview]);
  const goReview = () => {
    if (!address.fullName||!address.phone||!address.address||!address.city||!address.state||!address.pincode)
      return setMessage('Please fill in all fields marked with a star (*).');
    setMessage(''); setStep(3);
  };
  const remove = (id) => setBooks(b => b.filter(x => x.id !== id));

  const priced = useMemo(() => {
    const lines = books.map(b => {
      const rate = settings[`${b.colourMode}_${b.sideType}_rate`] || 0;
      const printing = b.pages * b.copies * rate;
      const binding = (settings[`binding_${b.bindingType}`] || 0) * b.copies;
      return { ...b, printing, binding, total: printing + binding };
    });
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const delivery = subtotal >= settings.free_delivery_threshold || subtotal === 0 ? 0 : settings.delivery_charge;
    const tax = (subtotal + settings.processing_charge) * settings.tax_rate_percent / 100;
    return { lines, subtotal, delivery, tax, total: subtotal + settings.processing_charge + delivery + tax };
  }, [books, settings]);

  const loadRazorpay = () => new Promise(resolve => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true); s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  const goConfirmed = (order) => {
    const fullAddress = `${address.fullName}, ${address.phone}\n${address.address}, ${address.city}, ${address.state} - ${address.pincode}${address.landmark ? ` (${address.landmark})` : ''}`;
    navigate('/order-success', { state: { address: fullAddress, order, orderKind: capstone ? 'capstone_diary' : 'custom_print' } });
  };
  const placeOrder = async () => {
    setBusy(true); setMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/signin', { state: { from: capstone ? '/capstone-diary' : '/project' } }); return; }
      const draftId = crypto.randomUUID();
      const items = [];
      for (const b of books) {
        const path = `${user.id}/${draftId}/${b.name.replace(/[^\w.\- ]/g, '_')}`;
        const { error } = await supabase.storage.from('custom-prints').upload(path, b.file, { contentType: 'application/pdf' });
        if (error) { console.error('PDF upload failed:', error); throw new Error('Your PDF could not be uploaded. Please check your connection and try again. If the problem continues, contact support on +91 88630 35205.'); }
        items.push({ fileName: b.name, storagePath: path, pages: b.pages, copies: b.copies,
          bindingType: b.bindingType, colourMode: b.colourMode, sideType: b.sideType });
      }
      const res = await createPrintOrder({ items, address, paymentMethod, orderKind: capstone ? 'capstone_diary' : 'custom_print' });
      if (paymentMethod === 'cod') { goConfirmed(res.order); return; }
      if (!(await loadRazorpay())) throw new Error('The payment window could not be loaded. Please choose COD or try again.');
      const rzp = new window.Razorpay({
        key: res.razorpay.key_id, amount: res.razorpay.amount, currency: 'INR',
        order_id: res.razorpay.order_id, name: 'PadhaiXpress', description: `${capstone ? 'Capstone Diary' : 'Print'} order ${res.order.order_code}`,
        prefill: { name: address.fullName, contact: address.phone },
      config: {
        display: {
          blocks: {
            upi: { name: 'Pay by UPI', instruments: [{ method: 'upi' }] },
          },
          sequence: ['block.upi'],
          preferences: { show_default_blocks: true },
        },
      },
        handler: async (resp) => {
          try { const v = await verifyPrintPayment(res.order.id, resp); goConfirmed(v.order || res.order); }
          catch (e) { setMessage('Your payment was received but confirmation is pending. Please do not pay again. Check My Orders after a few minutes or contact support on +91 88630 35205 with order ' + (res.order.order_code || res.order.id) + '.'); }
          setBusy(false);
        },
        modal: { ondismiss: () => { setBusy(false); setMessage('Payment was cancelled. Your order is saved — check its status on the Orders page, or order again with COD.'); } },
      });
      rzp.open();
    } catch (e) { setMessage(e.message); setBusy(false); }
  };

  return (
    <main className="pp-wrap">
      <header className="pp-hero">
        <span className="pp-hero-icon"><Printer size={28} /></span>
        <div className="pp-hero-text">
          <span className="pp-hero-badge">{capstone ? 'KL University · Capstone' : 'Custom Printing'}</span>
          <h1>{capstone ? 'Capstone Diary' : 'Print Your Project'}</h1>
          <p>{capstone
            ? 'Upload your capstone diary PDF and select the binding — the price is calculated instantly. Then fill in your address and pay, and we will print, bind and deliver it.'
            : 'Upload your PDF — project, notes, assignment or book. Choose binding and printing, and we will print and deliver it.'}</p>
          <div className="pp-hero-points">
            <span><ShieldCheck size={15} /> Private PDF</span>
            <span><Truck size={15} /> Home delivery</span>
            <span><CreditCard size={15} /> COD available</span>
          </div>
        </div>
      </header>
      <ol className="pp-steps">{[['PDF & Options',Printer],['Address',MapPin],['Review & Pay',ClipboardCheck]].map(([s,Icon],i)=>(
        <li key={s} className={step===i+1?'active':step>i+1?'done':''}>
          <span className="pp-step-dot">{step>i+1 ? <CheckCircle2 size={16}/> : <Icon size={15}/>}</span>
          <span className="pp-step-label">{s}</span>
        </li>))}</ol>
      {message && <div className="pp-error" role="alert" ref={messageRef}>{message}</div>}
      {settingsLoading && <p className="pp-settings-loading" role="status">Loading print rates…</p>}

      {step === 1 && <>
        <div className="pp-card pp-drop" role="button" tabIndex={0}
          aria-label={capstone ? 'Upload your capstone diary PDF' : 'Upload PDF'}
          onClick={() => fileRef.current?.click()}
          onKeyDown={e=>{ if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileRef.current?.click(); } }}
          onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault(); addFiles(e.dataTransfer.files);}}>
          <Upload size={34} color="#ea580c" />
          <b>{capstone ? 'Upload your capstone diary PDF' : 'Upload PDF'}</b><span>Click or drag your files here · multiple PDFs allowed · max 50MB each</span>
          <input ref={fileRef} type="file" accept="application/pdf" multiple hidden onChange={e=>{addFiles(e.target.files); e.target.value='';}} />
        </div>
        {priced.lines.map(b => (
          <section className="pp-card" key={b.id}>
            <div className="pp-file">
              <FileText color="#ea580c" />
              <div style={{flex:1,minWidth:0}}><b>{b.name}</b>
                <div className="pp-muted">{b.pages} pages · {(b.size/1024/1024).toFixed(2)} MB</div></div>
              <button className="pp-icon" title="Preview" aria-label={`Preview ${b.name}`} onClick={()=>setPreview(URL.createObjectURL(b.file))}><Eye size={18}/></button>
              <button className="pp-icon" title="Remove" aria-label={`Remove ${b.name}`} onClick={()=>remove(b.id)}><Trash2 size={18}/></button>
            </div>
            <div className="pp-opt-group">
              <span className="pp-opt-label">Binding</span>
              <div className="pp-chips">
                {[['tape','Tape',settings.binding_tape],['spiral','Spiral',settings.binding_spiral],
                  ['book','Book',settings.binding_book],['none','No Binding',0]].map(([v,label,price]) => (
                  <button type="button" key={v} aria-pressed={b.bindingType===v}
                    className={`pp-chip${b.bindingType===v?' selected':''}`}
                    onClick={()=>update(b.id,{bindingType:v})}>
                    {label}{price ? <small>{inr(price)}</small> : null}
                  </button>))}
              </div>
            </div>
            <div className="pp-opt-row">
              <div className="pp-opt-group">
                <span className="pp-opt-label">Printing</span>
                <div className="pp-chips">
                  {[['bw','Black & White'],['colour','Colour']].map(([v,label]) => (
                    <button type="button" key={v} aria-pressed={b.colourMode===v}
                      className={`pp-chip${b.colourMode===v?' selected':''}`}
                      onClick={()=>update(b.id,{colourMode:v})}>
                      {label}<small>{inr(settings[`${v}_${b.sideType}_rate`])}/page</small>
                    </button>))}
                </div>
              </div>
              <div className="pp-opt-group">
                <span className="pp-opt-label">Sides</span>
                <div className="pp-chips">
                  {[['single','Single-sided'],['double','Double-sided']].map(([v,label]) => (
                    <button type="button" key={v} aria-pressed={b.sideType===v}
                      className={`pp-chip${b.sideType===v?' selected':''}`}
                      onClick={()=>update(b.id,{sideType:v})}>{label}</button>))}
                </div>
              </div>
              <div className="pp-opt-group">
                <span className="pp-opt-label">Copies</span>
                <div className="pp-stepper">
                  <button type="button" aria-label="Decrease copies"
                    onClick={()=>update(b.id,{copies:Math.max(1,b.copies-1)})}><Minus size={16}/></button>
                  <input type="number" inputMode="numeric" min="1" max="100" value={b.copies} aria-label="Copies"
                    onChange={e=>update(b.id,{copies:Math.max(1,Math.min(100,Number(e.target.value)||1))})} />
                  <button type="button" aria-label="Increase copies"
                    onClick={()=>update(b.id,{copies:Math.min(100,b.copies+1)})}><Plus size={16}/></button>
                </div>
              </div>
            </div>
            <div className="pp-line pp-book-total"><span>Printing {inr(b.printing)} + Binding {inr(b.binding)}</span><b>{inr(b.total)}</b></div>
          </section>
        ))}
        {books.length > 0 && <>
          <button className="pp-btn ghost" onClick={()=>fileRef.current?.click()}><Plus size={16}/> Add Another Book</button>
          <Summary priced={priced} settings={settings} />
          <button className="pp-btn" onClick={()=>setStep(2)}>Next — Address</button>
        </>}
      </>}

      {step === 2 && <section className="pp-card">
        <h2>Delivery Address</h2>
        <div className="pp-grid">
          {[['fullName','Full Name *','name','text'],['phone','Mobile Number *','tel','tel'],['city','City *','address-level2','text'],['state','State *','address-level1','text'],['pincode','PIN Code *','postal-code','numeric'],['landmark','Landmark (optional)','','text']]
            .map(([k,label,auto,mode]) => (
            <label key={k}>{label}<input value={address[k]} autoComplete={auto || undefined} inputMode={mode}
              onChange={e=>setAddress({...address,[k]:e.target.value})} /></label>))}
        </div>
        <label className="pp-full">Complete Address *
          <textarea rows="3" value={address.address} onChange={e=>setAddress({...address,address:e.target.value})} /></label>
        <div className="pp-row">
          <button className="pp-btn ghost" onClick={()=>setStep(1)}>Back</button>
          <button className="pp-btn" onClick={goReview}>Next — Review</button>
        </div>
      </section>}

      {step === 3 && <section className="pp-card">
        <h2>Order Review</h2>
        {priced.lines.map(b=><div className="pp-line" key={b.id}>{b.name} — {b.pages}p × {b.copies}, {b.colourMode==='colour'?'Colour':'B&W'}, {b.sideType}-sided, {b.bindingType} binding · <b>{inr(b.total)}</b></div>)}
        <p className="pp-muted">{address.fullName}, {address.phone}<br/>{address.address}, {address.city}, {address.state} — {address.pincode}{address.landmark?` (${address.landmark})`:''}</p>
        <Summary priced={priced} settings={settings} />
        <div className="pp-pay">
          <label className={`pp-pay-card${paymentMethod==='cod'?' selected':''}`}>
            <input type="radio" checked={paymentMethod==='cod'} onChange={()=>setPaymentMethod('cod')} />
            <span><b>Cash on Delivery</b><small>Pay by cash or UPI on delivery</small></span>
          </label>
          <label className={`pp-pay-card${paymentMethod==='online'?' selected':''}`}>
            <input type="radio" checked={paymentMethod==='online'} onChange={()=>setPaymentMethod('online')} />
            <span><b>Pay Online (Razorpay)</b><small>Pay now by UPI, card or netbanking</small></span>
          </label>
        </div>
        <div className="pp-row">
          <button className="pp-btn ghost" onClick={()=>setStep(2)}>Back</button>
          <button className="pp-btn" disabled={busy} onClick={placeOrder}>
            {busy ? 'Placing your order…' : paymentMethod==='cod' ? `Place Order · ${inr(priced.total)}` : `Pay ${inr(priced.total)}`}</button>
        </div>
      </section>}

      {books.length > 0 && (
        <div className="pp-sticky-bar">
          <div className="pp-sticky-total"><small>Total</small><b>{inr(priced.total)}</b></div>
          {step === 1
            ? <button className="pp-btn pp-sticky-btn" onClick={()=>setStep(2)}>Next — Address</button>
            : step === 2
              ? <button className="pp-btn pp-sticky-btn" onClick={goReview}>Next — Review</button>
              : <button className="pp-btn pp-sticky-btn" disabled={busy} onClick={placeOrder}>
                  {busy ? 'Placing your order…' : paymentMethod==='cod' ? 'Place Order' : `Pay ${inr(priced.total)}`}</button>}
        </div>
      )}

      {preview && <div className="pp-modal" onClick={()=>setPreview(null)}>
        <button className="pp-icon pp-modal-x" aria-label="Close preview" onClick={()=>setPreview(null)}><X/></button>
        <iframe title="PDF preview" src={preview} onClick={e=>e.stopPropagation()} /></div>}
    </main>
  );
}
function Summary({ priced, settings }) {
  return <div className="pp-summary">
    <div><span>Printing + Binding</span><span>{inr(priced.subtotal)}</span></div>
    <div><span>Processing</span><span>{inr(settings.processing_charge)}</span></div>
    <div><span>Delivery {priced.delivery===0 && priced.subtotal>0 ? '(Free)' : ''}</span><span>{inr(priced.delivery)}</span></div>
    <div><span>Tax ({settings.tax_rate_percent}%)</span><span>{inr(priced.tax)}</span></div>
    <div className="pp-total"><span>Total</span><span>{inr(priced.total)}</span></div>
  </div>;
}
