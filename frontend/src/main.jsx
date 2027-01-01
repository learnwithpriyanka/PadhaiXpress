import { createRoot } from 'react-dom/client'
import { lazy, Suspense } from 'react'
import './index.css'
import './component/HomePage/HomePage.css'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";

import Navbar from './Navbar.jsx'
import RealTimeNotifications from './component/RealTimeNotifications.jsx'
import SEOWrapper from './components/SEO/SEOWrapper.jsx'


import Homepage from './component/HomePage/HomePage.jsx';
const AboutPage = lazy(() => import('./component/About/AboutPage.jsx'));
const ContactPage = lazy(() => import('./component/Contact/ContactPage.jsx'));
const SignupPage = lazy(() => import('./component/SignUp/SignupPage.jsx'));
const NotFound = lazy(() => import('./NotFound.jsx'));
const NotesPage = lazy(() => import('./showpages/notes/NotesPage.jsx'));
const WorkbookPage = lazy(() => import('./showpages/workbook/WorkbookPage.jsx'));
const RecycleaPage = lazy(() => import('./showpages/recycle/RecyclePage.jsx'));
const ProjectPage = lazy(() => import('./showpages/project/ProjectPage.jsx'));
const CustomWorkbookOrderDetails = lazy(() => import('./orderdetails/CustomWorkbookOrderDetails.jsx'));
const SignInPage = lazy(() => import('./component/signIn/SignInPage.jsx'));
const ShoppingCart = lazy(() => import('./cartcomponent/ShoppingCart.jsx'));
import { CartProvider } from './cartcomponent/CartContext';

// const FirstYearWorkbooks = lazy(() => import('./showpages/workbook/FirstYearWorkbooks'));
// const SecondYearWorkbooks = lazy(() => import('./showpages/workbook/SecondYearWorkbooks'));
// const ThirdYearWorkbooks = lazy(() => import('./showpages/workbook/ThirdYearWorkbooks'));
// const FourthYearWorkbooks = lazy(() => import('./showpages/workbook/FourthYearWorkbooks'));
const FirstYearOddSem = lazy(() => import('./showpages/workbook/FirstYearOddSem'));
const FirstYearEvenSem = lazy(() => import('./showpages/workbook/FirstYearEvenSem'));
const SecondYearOddSem = lazy(() => import('./showpages/workbook/SecondYearOddSem'));
const SecondYearEvenSem = lazy(() => import('./showpages/workbook/SecondYearEvenSem'));
const ThirdYearOddSem = lazy(() => import('./showpages/workbook/ThirdYearOddSem'));
const ThirdYearEvenSem = lazy(() => import('./showpages/workbook/ThirdYearEvenSem'));
const FourthYearOddSem = lazy(() => import('./showpages/workbook/FourthYearOddSem'));
const FourthYearEvenSem = lazy(() => import('./showpages/workbook/FourthYearEvenSem'));
const Year1 = lazy(() => import('./showpages/workbook/Year1.jsx'));
const Year = lazy(() => import('./showpages/workbook/Year.jsx'));
const ForgotPassword = lazy(() => import('./component/signIn/ForgotPassword.jsx'));
const ResetPassword = lazy(() => import('./component/signIn/ResetPassword.jsx'));
const ProfilePage = lazy(() => import('./profile/ProfilePage.jsx'));
import { AuthProvider } from "./context/AuthContext";
const OrderdetailPage = lazy(() => import('./orderdetails/OrderdetailPage.jsx'));
const Order = lazy(() => import('./orderdetails/Order.jsx'));
import PrivateRoute from './PrivateRoute/PrivateRoute.jsx';
import ProtectedRoute from './PrivateRoute/ProtectedRoute.jsx';
const ViewOrderDetailsPage = lazy(() => import('./orderdetails/ViewOrderDetailsPage.jsx'));
import OrderSuccess from './orderdetails/OrderSuccess.jsx'; // eager: success screen must render instantly after payment, no lazy chunk wait
const OrderVerification = lazy(() => import('./orderdetails/OrderVerification.jsx'));

const AdminDashboard = lazy(() => import('./admin/AdminDashboard'));
const PrinterDashboard = lazy(() => import('./printer/PrinterDashboard'));
const PrintedOrders = lazy(() => import('./printer/PrintedOrders'));
const PrivacyPolicy = lazy(() => import('./component/PrivacyPolicy/PrivacyPolicy.jsx'));
const ProductManager = lazy(() => import('./admin/ProductManager.jsx'));
const LabPricingSettings = lazy(() => import('./admin/LabPricingSettings.jsx'));
const AnnouncementSettings = lazy(() => import('./admin/AnnouncementSettings.jsx'));
import AnnouncementBar from './components/AnnouncementBar.jsx';
const CouponManager = lazy(() => import('./admin/CouponManager.jsx'));
const CustomWorkbookOrders = lazy(() => import('./admin/CustomWorkbookOrders.jsx'));
const DeliveredOrders = lazy(() => import('./admin/DeliveredOrders.jsx'));
const CancelledOrders = lazy(() => import('./admin/CancelledOrders.jsx'));
const ShippingPolicy = lazy(() => import('./component/TermsOfService/ShippingPolicy.jsx'));

import { ToastProvider } from './components/ToastContext';
import ScrollToTop from './components/ScrollToTop';
import InstallPrompt from './components/InstallPrompt.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
const TermsandConditions = lazy(() => import('./component/TermsOfService/TermsAndConditions.jsx'));
const CancellationPolicy = lazy(() => import('./component/TermsOfService/CancellationPolicy.jsx'));
const DeliveryDashboard = lazy(() => import('./delivery/DeliveryDashBoard.jsx'));
const FirstYearNotes = lazy(() => import('./showpages/notes/FirstYearNotes.jsx'));
const FourthYearNotes = lazy(() => import('./showpages/notes/FourthYearNotes.jsx'));
const SecondYearNotes = lazy(() => import('./showpages/notes/SecondYearNotes.jsx'));
const ThirdYearNotes = lazy(() => import('./showpages/notes/ThirdYearNotes.jsx'));
const NotesManager = lazy(() => import('./admin/NotesManager.jsx'));
const IssueManager = lazy(() => import('./admin/IssueManager.jsx'));


// Customer chrome (announcement ticker + navbar) must never render on
// admin/printer/delivery dashboards: their fixed sidebar starts at top:0,
// so the sticky customer navbar overlapped sidebar items mid-page and left
// a huge blank gap above the dashboard (live screenshot 2027-01-02).
const DASHBOARD_PREFIXES = ['/admin-dashboard', '/printer-dashboard', '/printed-orders', '/delivery-dash'];
function CustomerChrome() {
  const { pathname } = useLocation();
  if (DASHBOARD_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + '/'))) return null;
  return (<><AnnouncementBar /><Navbar /><RealTimeNotifications /></>);
}

window.addEventListener('vite:preloadError', (e) => {
  const key = 'px-chunk-reload';
  if (!sessionStorage.getItem(key)) { sessionStorage.setItem(key, '1'); e.preventDefault(); window.location.reload(); }
});

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
  <AuthProvider>
    <ToastProvider>
      <CartProvider>
        <BrowserRouter>
          <ScrollToTop />
          <InstallPrompt />
          <SEOWrapper>
            <CustomerChrome />
            
            <Suspense fallback={<div className="px-route-loading" role="status"><div className="loading-spinner" />Loading…</div>}>
            <Routes>
            <Route path="/" element={<Homepage />}></Route>
            <Route path="about" element={<AboutPage />}></Route>
            <Route path="contact" element={<ContactPage />}></Route>
            <Route path="signin" element={<SignInPage />}></Route>
            <Route path="signup" element={<SignupPage />}></Route>
            <Route path='cart' element={<ShoppingCart />}></Route>
            {/* Legacy workbook URLs from old links/bookmarks */}
            <Route path="/year" element={<Navigate to="/workbook" replace />}></Route>
            <Route path="/years" element={<Navigate to="/workbook" replace />}></Route>
            <Route path="*" element={<NotFound />}></Route>
            <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>}></Route>
            <Route path='/orders' element={<ProtectedRoute><Order /></ProtectedRoute>}></Route>
            <Route path='/viewdetails/:orderid' element={<ProtectedRoute><ViewOrderDetailsPage /></ProtectedRoute>} />
            <Route path='/custom-workbook-details/:orderid' element={<ProtectedRoute><CustomWorkbookOrderDetails /></ProtectedRoute>} />
            <Route path="/order-success" element={<OrderSuccess />} />
            <Route path="/order-verify/:orderId" element={<OrderVerification />} />
            
            <Route path='/orderdetails' element={
              <PrivateRoute allowedRoles={['customer','admin','printer','delivery']}>
                <OrderdetailPage />
              </PrivateRoute>
            }></Route>
            {/* Add Terms and Conditions Route */}
            <Route path="/terms" element={<TermsandConditions />} />
            <Route path='/admin-dashboard/product-manager' element={
              <PrivateRoute allowedRoles={['admin']}>
                <ProductManager />
              </PrivateRoute>
            }></Route>
            <Route path='/admin-dashboard/lab-pricing' element={
              <PrivateRoute allowedRoles={['admin']}>
                <LabPricingSettings />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/announcement' element={
              <PrivateRoute allowedRoles={['admin']}>
                <AnnouncementSettings />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/coupons' element={
              <PrivateRoute allowedRoles={['admin']}>
                <CouponManager />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/delivered-orders/:semester' element={
              <PrivateRoute allowedRoles={['admin']}>
                <DeliveredOrders />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/custom-workbooks' element={
              <PrivateRoute allowedRoles={['admin']}>
                <CustomWorkbookOrders />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/capstone-diary' element={
              <PrivateRoute allowedRoles={['admin']}>
                <CustomWorkbookOrders kind="capstone_diary" />
              </PrivateRoute>
            } />

            <Route path='/admin-dashboard/cancelled-orders' element={
              <PrivateRoute allowedRoles={['admin']}>
                <CancelledOrders />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/notes-manager' element={
              <PrivateRoute allowedRoles={['admin']}>
                <NotesManager />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/issues' element={
              <PrivateRoute allowedRoles={['admin']}>
                <IssueManager />
              </PrivateRoute>
            } />

            {/* navigation route */}
            <Route path="/workbook" element={<WorkbookPage />}>
              <Route index element={<Year1 />} />
              <Route path="all-workbooks" element={<Year year="All" sem="All" placeholder="Search all workbooks..." />} />
              <Route path="year1/firstyearoddsem" element={<FirstYearOddSem />} />
              <Route path="year1/firstyearevensem" element={<FirstYearEvenSem />} />
              <Route path="year1/firstyearallsem" element={<Year year="First" sem="All" placeholder="Search First Year workbooks..." />} />
              <Route path="year1/secondyearoddsem" element={<SecondYearOddSem />} />
              <Route path="year1/secondyearevensem" element={<SecondYearEvenSem />} />
              <Route path="year1/secondyearallsem" element={<Year year="Second" sem="All" placeholder="Search Second Year workbooks..." />} />
              <Route path="year1/thirdyearoddsem" element={<ThirdYearOddSem />} />
              <Route path="year1/thirdyearevensem" element={<ThirdYearEvenSem />} />
              <Route path="year1/thirdyearallsem" element={<Year year="Third" sem="All" placeholder="Search Third Year workbooks..." />} />
              <Route path="year1/fourthyearoddsem" element={<FourthYearOddSem />} />
              <Route path="year1/fourthyearevensem" element={<FourthYearEvenSem />} />
              <Route path="year1/fourthyearallsem" element={<Year year="Fourth" sem="All" placeholder="Search Fourth Year workbooks..." />} />
            </Route>
            <Route path="/notes" element={<NotesPage />}></Route>

                <Route path="/firstyearnotes" element={<FirstYearNotes/>}></Route>
                <Route path="/secondyearnotes" element={<SecondYearNotes/>}></Route>
                <Route path="/thirdyearnotes" element={<ThirdYearNotes/>}></Route>
                <Route path="/fourthyearnotes" element={<FourthYearNotes/>}></Route>
            <Route path="/recycle" element={<RecycleaPage />}></Route>
            <Route path="/project" element={<ProjectPage />}></Route>
            <Route path="/capstone-diary" element={<ProjectPage variant="capstone" />}></Route>


            <Route path='/forgot-password' element={<ForgotPassword />} />
            <Route path='/reset-password' element={<ResetPassword />} />
            <Route path='/privacy' element={<PrivacyPolicy />} />
            <Route path="/shipping" element={<ShippingPolicy />} />
            <Route path="/cancellation" element={<CancellationPolicy />} />

            <Route
              path="/admin-dashboard"
              element={
                <PrivateRoute allowedRoles={['admin']}>
                  <AdminDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/printer-dashboard"
              element={
                <PrivateRoute allowedRoles={['admin', 'printer']}>
                  <PrinterDashboard />
                </PrivateRoute>
              }
            />
            <Route
              path="/printed-orders/:semester"
              element={
                <PrivateRoute allowedRoles={['admin', 'printer']}>
                  <PrintedOrders />
                </PrivateRoute>
              }
            />
            <Route
              path="/delivery-dash"
              element={
                <PrivateRoute allowedRoles={['delivery','admin']}>
                  <DeliveryDashboard />
                </PrivateRoute>
              }
            />
          </Routes>
            </Suspense>
            </SEOWrapper>

        </BrowserRouter>
      </CartProvider>
    </ToastProvider>
  </AuthProvider>
  </ErrorBoundary>
);

// Register service worker (enables Install App on mobile).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
