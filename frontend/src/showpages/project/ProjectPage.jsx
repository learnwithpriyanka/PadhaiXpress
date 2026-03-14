// import React, { useState, useContext, useEffect, useMemo } from 'react';
// import { AuthContext } from '../../context/AuthContext';
// import { supabase } from '../../supabaseClient';
// import { PDFDocument } from 'pdf-lib';

// // Import components
// import ProgressIndicator from '../../components/ProjectPage/ProgressIndicator';
// import FileUpload from '../../components/ProjectPage/FileUpload';
// import DeliveryForm from '../../components/ProjectPage/DeliveryForm';
// import OrderSummary from '../../components/ProjectPage/OrderSummary';
// import PaymentOptions from '../../components/ProjectPage/PaymentOptions';
// import StepNavigation from '../../components/ProjectPage/StepNavigation';
// import Card from '../../components/UI/Card';

// import './ProjectPage.css';

// function ProjectPage() {
//   const { isLoggedIn } = useContext(AuthContext);

//   // Steps and form
//   const [currentStep, setCurrentStep] = useState(1);
//   const [formData, setFormData] = useState({
//     fullName: '',
//     phoneNumber: '',
//     address: '',
//     pincode: '',
//     landmark: '',
//   });
//   const [paymentMethod, setPaymentMethod] = useState('cod');
//   const [isSubmitting, setIsSubmitting] = useState(false);
//   const [orderSuccess, setOrderSuccess] = useState(false);
//   const [orderId, setOrderId] = useState(null);
//   const [uploadProgress, setUploadProgress] = useState(0);

//   // Files state (multiple PDFs)
//   const [files, setFiles] = useState([]); // {id, file, name, size, pages, printType, bindingType}
//   const [fileError, setFileError] = useState('');

//   // Pricing constants
//   const PRINT_RATES = {
//     single: 1, // per page
//     double: 0.8, // per page
//   };
//   const BINDING_CHARGES = {
//     spiral: 40,
//     tape: 30,
//     white: 60,
//     none: 0,
//   };
//   const PROCESSING_CHARGE = 8;
//   const BASE_DELIVERY_CHARGE = 40;
//   const FREE_DELIVERY_THRESHOLD = 500;
//   const TAX_RATE = 0.04; // 4% of subtotal

//   // Coupons (connected to DB)
//   const [couponInput, setCouponInput] = useState('');
//   const [activeCoupon, setActiveCoupon] = useState(null); // { code, discount_type, discount_value, is_freedel }
//   const [couponStatus, setCouponStatus] = useState({ type: 'idle', message: '' });
//   const [availableCoupons, setAvailableCoupons] = useState([]); // active & not expired, sorted latest

//   // Razorpay loader
//   const loadRazorpayScript = () => {
//     return new Promise((resolve) => {
//       if (window.Razorpay) {
//         resolve(true);
//         return;
//       }
//       const script = document.createElement('script');
//       script.src = 'https://checkout.razorpay.com/v1/checkout.js';
//       script.onload = () => resolve(true);
//       script.onerror = () => resolve(false);
//       document.body.appendChild(script);
//     });
//   };

//   useEffect(() => {
//     loadRazorpayScript();
//   }, []);

//   // Load available coupons from DB (active, not expired or no expiry)
//   useEffect(() => {
//     (async () => {
//       const todayISO = new Date().toISOString().slice(0, 10);
//       const { data, error } = await supabase
//         .from('coupons')
//         .select('*')
//         .eq('is_active', true)
//         .order('created_at', { ascending: false });
//       if (!error && Array.isArray(data)) {
//         const filtered = data.filter((c) => {
//           // expiry check
//           const notExpired = !c.expiry_date || c.expiry_date.slice(0, 10) >= todayISO;
//           // uses check
//           const underMax = !c.max_uses || (c.times_used || 0) < c.max_uses;
//           return notExpired && underMax;
//         });
//         setAvailableCoupons(filtered);
//       }
//     })();
//   }, []);

//   // Helpers
//   const formatINR = (n) => `₹${(Number(n) || 0).toFixed(2)}`;

//   const calcFileCost = (f) => {
//     if (!f) return 0;
//     const pageRate = PRINT_RATES[f.printType] || 0;
//     const pageCost = (Number(f.pages) || 0) * pageRate;
//     const bindingCost = BINDING_CHARGES[f.bindingType] || 0;
//     return pageCost + bindingCost;
//   };

//   const subtotal = useMemo(() => files.reduce((sum, f) => sum + calcFileCost(f), 0), [files]);
//   const tax = subtotal * TAX_RATE;
//   const deliveryBeforeCoupon = subtotal > FREE_DELIVERY_THRESHOLD ? 0 : BASE_DELIVERY_CHARGE;

//   const { discount, deliveryAfterCoupon } = useMemo(() => {
//     let discountCalc = 0;
//     let deliveryCalc = deliveryBeforeCoupon;
//     if (activeCoupon) {
//       const code = activeCoupon.code?.toUpperCase?.();
//       // FREEDEL special handling
//       const isFreeDel = code === 'PADHAIXPRESS2025' || activeCoupon.is_freedel;
//       if (isFreeDel) {
//         deliveryCalc = 0;
//       }
//       if (activeCoupon.discount_type === 'percent') {
//         discountCalc += subtotal * (Number(activeCoupon.discount_value) || 0) / 100;
//       } else if (activeCoupon.discount_type === 'amount') {
//         discountCalc += Number(activeCoupon.discount_value) || 0;
//       }
//     }
//     discountCalc = Math.min(discountCalc, subtotal);
//     return { discount: discountCalc, deliveryAfterCoupon: deliveryCalc };
//   }, [activeCoupon, deliveryBeforeCoupon, subtotal]);

//   const total = Math.max(0, subtotal - discount + PROCESSING_CHARGE + deliveryAfterCoupon + tax);

//   // File handlers
//   const handleFilesChange = async (e) => {
//     const selected = Array.from(e.target.files || []);
//     setFileError('');
//     if (!selected.length) return;

//     // Validate all PDFs and <=25MB
//     const valid = [];
//     for (const file of selected) {
//       if (file.type !== 'application/pdf') {
//         setFileError('Please upload PDF files only');
//         continue;
//       }
//       if (file.size > 25 * 1024 * 1024) {
//         setFileError('One or more files exceed 25MB limit');
//         continue;
//       }
//       valid.push(file);
//     }

//     if (!valid.length) return;

//     // Parse pages for each valid PDF
//     const newItems = [];
//     for (const file of valid) {
//       let pages = 0;
//       try {
//         const buffer = await file.arrayBuffer();
//         const pdfDoc = await PDFDocument.load(buffer);
//         pages = pdfDoc.getPageCount() || 0;
//       } catch (err) {
//         // Fallback estimate
//         pages = Math.ceil(file.size / (150 * 1024));
//       }
//       newItems.push({
//         id: `${Date.now()}_${file.name}_${Math.random().toString(36).slice(2, 7)}`,
//         file,
//         name: file.name,
//         size: file.size,
//         pages,
//         printType: 'single',
//         bindingType: 'spiral',
//       });
//     }

//     setFiles((prev) => [...prev, ...newItems]);
//     // Reset input value to allow re-uploading same file names later
//     e.target.value = '';
//   };

//   const updateFileOption = (id, key, value) => {
//     setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, [key]: value } : f)));
//   };

//   const removeFile = (id) => {
//     setFiles((prev) => prev.filter((f) => f.id !== id));
//   };

//   // Navigation
//   const nextStep = () => {
//     if (currentStep === 1 && files.length === 0) {
//       setFileError('Please upload at least one PDF');
//       return;
//     }

//     if (currentStep === 2) {
//       if (!formData.fullName.trim()) return alert('Please enter your full name');
//       if (!formData.phoneNumber.trim()) return alert('Please enter your phone number');
//       if (!/^\d{10}$/.test(formData.phoneNumber)) return alert('Please enter a valid 10-digit phone number');
//       if (!formData.address.trim()) return alert('Please enter your delivery address');
//       if (!formData.pincode.trim()) return alert('Please enter your pincode');
//       if (!/^\d{6}$/.test(formData.pincode)) return alert('Please enter a valid 6-digit pincode');
//     }

//     setCurrentStep((s) => s + 1);
//   };

//   const prevStep = () => setCurrentStep((s) => s - 1);

//   // Form handlers
//   const handleInputChange = (e) => {
//     const { name, value } = e.target;
//     setFormData((p) => ({ ...p, [name]: value }));
//   };

//   const handlePaymentMethodChange = (e) => setPaymentMethod(e.target.value);

//   // Coupon handlers
//   const validateAndBuildCoupon = async (rawCode) => {
//     const code = (rawCode || '').toUpperCase().trim();
//     if (!code) return { valid: false, reason: '❌ Invalid Coupon' };

//     // Prefer in-memory list, fallback to fetch single
//     let coupon = availableCoupons.find((c) => c.code?.toUpperCase?.() === code);
//     if (!coupon) {
//       const { data, error } = await supabase.from('coupons').select('*').eq('code', code).maybeSingle();
//       if (!error && data) coupon = data;
//     }

//     // Special FREEDEL if in table or code === 'FREEDEL'
//     const isFreeDel = code === 'PADHAIXPRESS2025';

//     if (!coupon && !isFreeDel) return { valid: false, reason: '❌ Invalid Coupon' };

//     // Check active
//     if (coupon && coupon.is_active === false) return { valid: false, reason: '❌ Invalid Coupon' };

//     // Expiry
//     if (coupon && coupon.expiry_date) {
//       const todayISO = new Date().toISOString().slice(0, 10);
//       if (coupon.expiry_date.slice(0, 10) < todayISO) return { valid: false, reason: '❌ Invalid Coupon' };
//     }

//     // Uses
//     if (coupon && coupon.max_uses && (coupon.times_used || 0) >= coupon.max_uses) {
//       return { valid: false, reason: '❌ Invalid Coupon' };
//     }

//     // Min order
//     if (coupon && coupon.min_order_value && subtotal < Number(coupon.min_order_value)) {
//       return { valid: false, reason: `❌ Min order ₹${coupon.min_order_value}` };
//     }

//     // Build active coupon object
//     return {
//       valid: true,
//       coupon: coupon
//         ? { code, discount_type: coupon.discount_type, discount_value: coupon.discount_value, is_freedel: false }
//         : { code, discount_type: 'amount', discount_value: 0, is_freedel: true },
//     };
//   };

//   const handleApplyCoupon = async (code) => {
//     const toApply = code || couponInput;
//     const res = await validateAndBuildCoupon(toApply);
//     if (!res.valid) {
//       setActiveCoupon(null);
//       setCouponStatus({ type: 'error', message: res.reason || '❌ Invalid Coupon' });
//       return;
//     }
//     setActiveCoupon(res.coupon);
//     setCouponInput(res.coupon.code);
//     setCouponStatus({ type: 'success', message: '✅ Coupon Applied' });
//   };

//   const quickApply = (code) => handleApplyCoupon(code);

//   // Payment
//   const createRazorpayOrder = async (amount) => {
//     if (!import.meta.env.VITE_RAZORPAY_KEY_ID) {
//       alert('Payment is not configured. Missing Razorpay key.');
//       return;
//     }
//     if (!window.Razorpay) {
//       const loaded = await loadRazorpayScript();
//       if (!loaded) {
//         alert('Payment gateway failed to load. Please try again.');
//         return;
//       }
//     }
//     if (!amount || amount <= 0) {
//       alert('Calculated amount is invalid. Please reselect your files.');
//       return;
//     }

//     const options = {
//       key: import.meta.env.VITE_RAZORPAY_KEY_ID,
//       amount: Math.round(amount * 100),
//       currency: 'INR',
//       name: 'PadhaiXpress',
//       description: 'Custom Workbook Payment',
//       receipt: `receipt_${Date.now()}`,
//       prefill: {
//         name: formData.fullName,
//         contact: formData.phoneNumber,
//       },
//       theme: { color: '#3399cc' },
//       handler: async (response) => {
//         try {
//           setIsSubmitting(true);

//           // Upload all files
//           const urls = [];
//           for (const f of files) {
//             const timestamp = new Date().getTime();
//             const fileName = `${timestamp}_${f.name}`;
//             const filePath = `workbooks/${fileName}`;

//             const { error: uploadError } = await supabase.storage
//               .from('workbooks')
//               .upload(filePath, f.file, {
//                 cacheControl: '3600',
//                 upsert: false,
//                 onUploadProgress: (progress) => {
//                   setUploadProgress(Math.round((progress.loaded / progress.total) * 100));
//                 },
//               });
//             if (uploadError) throw uploadError;

//             const { data: { publicUrl } } = supabase.storage.from('workbooks').getPublicUrl(filePath);
//             urls.push(publicUrl);
//           }

//           // Insert a single order row
//           const totalPages = files.reduce((sum, f) => sum + (Number(f.pages) || 0), 0);

//           const { data: orderData, error: orderError } = await supabase
//             .from('custom_workbook_orders')
//             .insert([
//               {
//                 user_id: (await supabase.auth.getUser()).data.user?.id || null,
//                 pdf_file_url: JSON.stringify(urls),
//                 pages: totalPages,
//                 binding_type: 'multiple',
//                 delivery_name: formData.fullName,
//                 phone: formData.phoneNumber,
//                 address: formData.address,
//                 pincode: formData.pincode,
//                 landmark: formData.landmark || null,
//                 payment_method: 'online',
//                 status: 'placed',
//                 total_amount: total,
//                 razorpay_payment_id: response?.razorpay_payment_id || null,
//                 razorpay_order_id: response?.razorpay_order_id || null,
//                 razorpay_signature: response?.razorpay_signature || null,
//               },
//             ])
//             .select();
//           if (orderError) throw orderError;

//           setOrderId(orderData[0].id);
//           setOrderSuccess(true);
//           setCurrentStep(5);
//         } catch (error) {
//           console.error('Error submitting order:', error);
//           alert(`Error submitting order: ${error.message}`);
//         } finally {
//           setIsSubmitting(false);
//           setUploadProgress(0);
//         }
//       },
//       modal: { ondismiss: function () {} },
//     };

//     const rzp = new window.Razorpay(options);
//     rzp.open();
//   };

//   const handleSubmit = async () => {
//     if (!formData.fullName || !formData.phoneNumber || !formData.address || !formData.pincode) {
//       alert('Please fill all required fields');
//       return;
//     }
//     if (!/^\d{10}$/.test(formData.phoneNumber)) {
//       alert('Please enter a valid 10-digit phone number');
//       return;
//     }
//     if (!/^\d{6}$/.test(formData.pincode)) {
//       alert('Please enter a valid 6-digit pincode');
//       return;
//     }
//     if (!isLoggedIn) {
//       alert('Please log in to place your order. This ensures your order is properly tracked.');
//       return;
//     }
//     if (files.length === 0) {
//       alert('Please upload at least one PDF');
//       return;
//     }

//     if (paymentMethod === 'online') {
//       if (!window.Razorpay) {
//         alert('Payment gateway is loading. Please try again in a moment.');
//         return;
//       }
//       await createRazorpayOrder(total);
//       return;
//     }

//     // COD flow
//     setIsSubmitting(true);
//     try {
//       const urls = [];
//       for (const f of files) {
//         const timestamp = new Date().getTime();
//         const fileName = `${timestamp}_${f.name}`;
//         const filePath = `workbooks/${fileName}`;

//         const { error: uploadError } = await supabase.storage
//           .from('workbooks')
//           .upload(filePath, f.file, {
//             cacheControl: '3600',
//             upsert: false,
//             onUploadProgress: (progress) => {
//               setUploadProgress(Math.round((progress.loaded / progress.total) * 100));
//             },
//           });
//         if (uploadError) throw uploadError;

//         const { data: { publicUrl } } = supabase.storage.from('workbooks').getPublicUrl(filePath);
//         urls.push(publicUrl);
//       }

//       const totalPages = files.reduce((sum, f) => sum + (Number(f.pages) || 0), 0);

//       const { data: orderData, error: orderError } = await supabase
//         .from('custom_workbook_orders')
//         .insert([
//           {
//             user_id: isLoggedIn ? (await supabase.auth.getUser()).data.user?.id : null,
//             pdf_file_url: JSON.stringify(urls),
//             pages: totalPages,
//             binding_type: 'multiple',
//             delivery_name: formData.fullName,
//             phone: formData.phoneNumber,
//             address: formData.address,
//             pincode: formData.pincode,
//             landmark: formData.landmark || null,
//             payment_method: paymentMethod,
//             status: 'placed',
//             total_amount: total,
//           },
//         ])
//         .select();
//       if (orderError) throw orderError;

//       setOrderId(orderData[0].id);
//       setOrderSuccess(true);
//       setCurrentStep(5);
//     } catch (error) {
//       console.error('Error submitting order:', error);
//       alert(`Error submitting order: ${error.message}`);
//     } finally {
//       setIsSubmitting(false);
//       setUploadProgress(0);
//     }
//   };

//   const stepTitles = ['Upload & Options', 'Delivery Details', 'Order Summary', 'Payment'];

//   // Pick top 3 active coupons (prefer common ones if present)
//   const common = ['SAVE50', 'STUDENT10', 'FREEDEL'];
//   const prioritized = [
//     ...availableCoupons.filter((c) => common.includes(c.code?.toUpperCase?.())),
//     ...availableCoupons.filter((c) => !common.includes(c.code?.toUpperCase?.())),
//   ];
//   const topBadges = prioritized.slice(0, 3).map((c) => c.code?.toUpperCase?.());
//   // Ensure FREEDEL is displayed if not in DB but wanted
//   if (!topBadges.includes('FREEDEL')) {
//     topBadges.push('FREEDEL');
//   }

//   const renderStepContent = () => {
//     switch (currentStep) {
//       case 1:
//         return (
//           <div className="step-content">
//             <div className="step-header">
//               <h2>Upload PDFs & Choose Options</h2>
//               <p>Upload multiple PDFs. Choose print side and binding for each file.</p>
//             </div>
//             <FileUpload
//               files={files}
//               onFilesChange={handleFilesChange}
//               onRemoveFile={removeFile}
//               onUpdateFileOption={updateFileOption}
//               fileError={fileError}
//               formatINR={formatINR}
//               calcFileCost={calcFileCost}
//             />
//           </div>
//         );

//       case 2:
//         return (
//           <div className="step-content">
//             <div className="step-header">
//               <h2>Delivery Information</h2>
//               <p>Please provide accurate delivery details</p>
//             </div>
//             <DeliveryForm
//               formData={formData}
//               handleInputChange={handleInputChange}
//             />
//           </div>
//         );

//       case 3:
//         return (
//           <div className="step-content">
//             <div className="step-header">
//               <h2>Order Summary</h2>
//               <p>Review your order details</p>
//             </div>
//             <OrderSummary
//               files={files}
//               subtotal={subtotal}
//               tax={tax}
//               deliveryAfterCoupon={deliveryAfterCoupon}
//               discount={discount}
//               total={total}
//               processingCharge={PROCESSING_CHARGE}
//               formatINR={formatINR}
//               calcFileCost={calcFileCost}
//               couponInput={couponInput}
//               setCouponInput={setCouponInput}
//               handleApplyCoupon={handleApplyCoupon}
//               quickApply={quickApply}
//               topBadges={topBadges}
//               couponStatus={couponStatus}
//             />
//           </div>
//         );

//       case 4:
//         return (
//           <div className="step-content">
//             <div className="step-header">
//               <h2>Payment</h2>
//               <p>Select payment method</p>
//             </div>
//             <PaymentOptions
//               paymentMethod={paymentMethod}
//               handlePaymentMethodChange={handlePaymentMethodChange}
//               total={total}
//               formatINR={formatINR}
//             />
//           </div>
//         );

//       default:
//         return null;
//     }
//   };

//   return (
//     <div className="workbook-container">
//       {!orderSuccess ? (
//         <div className="workbook-page">
//           <div className="page-header">
//             <div className="brand-info">
//               <h1>Custom Workbook Printing</h1>
//               <p>Professional printing service with fast delivery</p>
//             </div>

//             <ProgressIndicator
//               currentStep={currentStep}
//               totalSteps={4}
//               stepTitles={stepTitles}
//               onStepClick={(step) => currentStep > step && setCurrentStep(step)}
//             />
//           </div>

//           <div className="page-content">
//             <div className="step-page">
//               {renderStepContent()}
              
//               <StepNavigation
//                 currentStep={currentStep}
//                 totalSteps={4}
//                 onPrevStep={prevStep}
//                 onNextStep={nextStep}
//                 onSubmit={handleSubmit}
//                 isSubmitting={isSubmitting}
//                 canProceed={currentStep === 1 ? files.length > 0 : true}
//               />
//             </div>
//           </div>
//         </div>
//       ) : (
//         <div className="success-page">
//           <Card variant="success" padding="large" className="success-card">
//             <div className="success-content">
//               <div className="success-icon">✅</div>
//               <h2>Order Placed Successfully!</h2>
//               <p>Your order ID is: <strong>{orderId}</strong></p>
//               <p>You will receive a confirmation email shortly.</p>
//             </div>
//           </Card>
//         </div>
//       )}
//     </div>
//   );
// }

// export default ProjectPage;
import React from 'react';
import { Wrench, Clock, Phone, BookOpen, Zap } from 'lucide-react';
import './ProjectPage.css';

const ProjectPage = () => {
  return (
    <div className="project-maintenance-container">
      <div className="project-content-wrapper">
        {/* Main Card */}
        <div className="main-card">
          {/* Animated Icon */}
          <div className="icon-container">
            <div className="main-icon">
              <Wrench className="wrench-icon" />
            </div>
            <div className="lightning-badge">
              <Zap className="zap-icon" />
            </div>
          </div>

          {/* Title */}
          <h1 className="main-title">
            Project Page Under Maintenance
          </h1>

          {/* Subtitle */}
          <p className="subtitle">
            We are currently updating our project page with exciting new features. Please check back later.
          </p>

          {/* Status Badge */}
          <div className="status-badge">
            <Clock className="clock-icon" />
            <span>Updates in Progress</span>
          </div>

          {/* Lab Workbook Section */}
          <div className="lab-workbook-section">
            <div className="section-header">
              <BookOpen className="book-icon" />
              <h2>Lab Workbook Section</h2>
            </div>
            
            <div className="important-note">
              <h3 className="note-title">
                <span className="pulse-dot"></span>
                Important Note
              </h3>
              <p>
                If lab workbook is not available in the lab workbook section, please contact us immediately.
              </p>
            </div>

            {/* Contact Information */}
            <div className="contact-section">
              <div className="contact-header">
                <Phone className="phone-icon" />
                <span>Quick Support</span>
              </div>
              <a 
                href="tel:7667761697" 
                className="contact-button"
              >
                📞 Call: 7667761697
              </a>
              <p>
                ⚡ Available within 5 minutes
              </p>
            </div>
          </div>

          {/* Progress Animation */}
          <div className="progress-bar">
            <div className="progress-fill"></div>
          </div>

          {/* Footer Text */}
          <p>
            Thank you for your patience while we make improvements
          </p>
        </div>

        {/* Floating Elements */}
        <div className="floating-element-1"></div>
        <div className="floating-element-2"></div>
        <div className="floating-element-3"></div>
      </div>
    </div>
  );
};

export default ProjectPage;