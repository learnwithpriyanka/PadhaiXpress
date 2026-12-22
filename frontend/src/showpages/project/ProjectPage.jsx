import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PDFDocument } from 'pdf-lib';
import { Upload, FileText, Eye, Trash2, Plus, Printer, CheckCircle2, X } from 'lucide-react';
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
  const [placed, setPlaced] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => { getPrintSettings().then(r => setSettings({ ...DEFAULTS, ...r.settings })).catch(() => {}); }, []);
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
        setMessage(`"${file.name}" PDF nahi hai — sirf PDF upload karo.`); continue;
      }
      if (file.size > 50 * 1024 * 1024) { setMessage(`"${file.name}" 50MB se bada hai.`); continue; }
      try {
        const doc = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
        setBooks(b => [...b, { id, file, name: file.name, size: file.size, pages: doc.getPageCount(),
          bindingType: 'spiral', colourMode: 'bw', sideType: 'double', copies: 1 }]);
      } catch { setMessage(`"${file.name}" padh nahi paye — file kharab ya password-protected ho sakti hai.`); }
    }
  };
  const update = (id, patch) => setBooks(b => b.map(x => x.id === id ? { ...x, ...patch } : x));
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

  const placeOrder = async () => {
    setBusy(true); setMessage('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { navigate('/signin'); return; }
      const draftId = crypto.randomUUID();
      const items = [];
      for (const b of books) {
        const path = `${user.id}/${draftId}/${b.name.replace(/[^\w.\- ]/g, '_')}`;
        const { error } = await supabase.storage.from('custom-prints').upload(path, b.file, { contentType: 'application/pdf' });
        if (error) throw new Error('PDF upload fail hua. Admin ko bolo Supabase me 003_print_your_project.sql run karein. (' + error.message + ')');
        items.push({ fileName: b.name, storagePath: path, pages: b.pages, copies: b.copies,
          bindingType: b.bindingType, colourMode: b.colourMode, sideType: b.sideType });
      }
      const res = await createPrintOrder({ items, address, paymentMethod, orderKind: capstone ? 'capstone_diary' : 'custom_print' });
      if (paymentMethod === 'cod') { setPlaced(res.order); setStep(4); return; }
      if (!(await loadRazorpay())) throw new Error('Payment window load nahi hua. COD choose karo ya dobara try karo.');
      const rzp = new window.Razorpay({
        key: res.razorpay.key_id, amount: res.razorpay.amount, currency: 'INR',
        order_id: res.razorpay.order_id, name: 'PadhaiXpress', description: `${capstone ? 'Capstone Diary' : 'Print'} order ${res.order.order_code}`,
        prefill: { name: address.fullName, contact: address.phone },
        handler: async (resp) => {
          try { const v = await verifyPrintPayment(res.order.id, resp); setPlaced(v.order); setStep(4); }
          catch (e) { setMessage('Payment verify nahi hua: ' + e.message); }
          setBusy(false);
        },
        modal: { ondismiss: () => { setBusy(false); setMessage('Payment cancel hua. Order save hai — Orders page se status dekho, ya COD se dobara order karo.'); } },
      });
      rzp.open();
    } catch (e) { setMessage(e.message); setBusy(false); }
  };

  if (placed) return (
    <main className="pp-wrap"><div className="pp-card pp-success">
      <CheckCircle2 size={52} color="#16a34a" />
      <h1>Order placed!</h1>
      <p>Order ID: <b>{placed.order_code || placed.id}</b> · Total: <b>{inr(placed.total_amount)}</b>
        {placed.payment_method === 'cod' ? ' (delivery par pay karna hai)' : ' (paid)'}</p>
      <p>Printing shuru hote hi status Orders page par update hota rahega.</p>
      <button className="pp-btn" onClick={() => navigate('/orders')}>Mere Orders dekho</button>
    </div></main>
  );

  return (
    <main className="pp-wrap">
      <header className="pp-head">
        <Printer size={30} color="#ea580c" />
        <div><h1>{capstone ? 'Capstone Diary' : 'Print Your Project'}</h1>
        <p>{capstone
          ? 'Apni capstone diary ki PDF upload karo, binding select karo — price turant calculate hoga. Phir address bharo aur payment karo, hum print + bind karke deliver karenge.'
          : 'Apni PDF upload karo — project, notes, assignment ya book. Binding + printing choose karo, hum print karke deliver karenge.'}</p></div>
      </header>
      <ol className="pp-steps">{['PDF & Options','Address','Review & Pay'].map((s,i)=>(
        <li key={s} className={step===i+1?'active':''}>{i+1}. {s}</li>))}</ol>
      {message && <div className="pp-error" role="alert">{message}</div>}

      {step === 1 && <>
        <div className="pp-card pp-drop" onClick={() => fileRef.current?.click()}
          onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault(); addFiles(e.dataTransfer.files);}}>
          <Upload size={34} color="#ea580c" />
          <b>{capstone ? 'Capstone diary ki PDF upload karo' : 'PDF upload karo'}</b><span>Click karo ya file yahan drag karo · multiple PDFs chalenge · max 50MB each</span>
          <input ref={fileRef} type="file" accept="application/pdf" multiple hidden onChange={e=>{addFiles(e.target.files); e.target.value='';}} />
        </div>
        {priced.lines.map(b => (
          <section className="pp-card" key={b.id}>
            <div className="pp-file">
              <FileText color="#ea580c" />
              <div style={{flex:1,minWidth:0}}><b>{b.name}</b>
                <div className="pp-muted">{b.pages} pages · {(b.size/1024/1024).toFixed(2)} MB</div></div>
              <button className="pp-icon" title="Preview" onClick={()=>setPreview(URL.createObjectURL(b.file))}><Eye size={18}/></button>
              <button className="pp-icon" title="Remove" onClick={()=>remove(b.id)}><Trash2 size={18}/></button>
            </div>
            <div className="pp-grid">
              <label>Binding
                <select value={b.bindingType} onChange={e=>update(b.id,{bindingType:e.target.value})}>
                  <option value="tape">Tape Binding ({inr(settings.binding_tape)})</option>
                  <option value="spiral">Spiral Binding ({inr(settings.binding_spiral)})</option>
                  <option value="book">Book Binding ({inr(settings.binding_book)})</option>
                  <option value="none">No Binding</option>
                </select></label>
              <label>Printing
                <select value={b.colourMode} onChange={e=>update(b.id,{colourMode:e.target.value})}>
                  <option value="bw">Black & White</option><option value="colour">Colour</option>
                </select></label>
              <label>Sides
                <select value={b.sideType} onChange={e=>update(b.id,{sideType:e.target.value})}>
                  <option value="single">Single-sided</option><option value="double">Double-sided</option>
                </select></label>
              <label>Copies
                <input type="number" min="1" max="100" value={b.copies}
                  onChange={e=>update(b.id,{copies:Math.max(1,Math.min(100,Number(e.target.value)||1))})} /></label>
            </div>
            <div className="pp-line">Printing {inr(b.printing)} + Binding {inr(b.binding)} = <b>{inr(b.total)}</b></div>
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
          {[['fullName','Full Name *'],['phone','Mobile Number *'],['city','City *'],['state','State *'],['pincode','PIN Code *'],['landmark','Landmark (optional)']]
            .map(([k,label]) => (
            <label key={k}>{label}<input value={address[k]} onChange={e=>setAddress({...address,[k]:e.target.value})} /></label>))}
        </div>
        <label className="pp-full">Complete Address *
          <textarea rows="3" value={address.address} onChange={e=>setAddress({...address,address:e.target.value})} /></label>
        <div className="pp-row">
          <button className="pp-btn ghost" onClick={()=>setStep(1)}>Back</button>
          <button className="pp-btn" onClick={()=>{
            if (!address.fullName||!address.phone||!address.address||!address.city||!address.state||!address.pincode)
              return setMessage('Star (*) wale saare fields bharo.');
            setMessage(''); setStep(3);}}>Next — Review</button>
        </div>
      </section>}

      {step === 3 && <section className="pp-card">
        <h2>Order Review</h2>
        {priced.lines.map(b=><div className="pp-line" key={b.id}>{b.name} — {b.pages}p × {b.copies}, {b.colourMode==='colour'?'Colour':'B&W'}, {b.sideType}-sided, {b.bindingType} binding · <b>{inr(b.total)}</b></div>)}
        <p className="pp-muted">{address.fullName}, {address.phone}<br/>{address.address}, {address.city}, {address.state} — {address.pincode}{address.landmark?` (${address.landmark})`:''}</p>
        <Summary priced={priced} settings={settings} />
        <div className="pp-pay">
          <label><input type="radio" checked={paymentMethod==='cod'} onChange={()=>setPaymentMethod('cod')} /> Cash on Delivery</label>
          <label><input type="radio" checked={paymentMethod==='online'} onChange={()=>setPaymentMethod('online')} /> Pay Online (Razorpay)</label>
        </div>
        <div className="pp-row">
          <button className="pp-btn ghost" onClick={()=>setStep(2)}>Back</button>
          <button className="pp-btn" disabled={busy} onClick={placeOrder}>
            {busy ? 'Order ho raha hai…' : paymentMethod==='cod' ? `Order Karo · ${inr(priced.total)}` : `Pay ${inr(priced.total)}`}</button>
        </div>
      </section>}

      {preview && <div className="pp-modal" onClick={()=>setPreview(null)}>
        <button className="pp-icon pp-modal-x"><X/></button>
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
