import { createRoot } from 'react-dom/client'
import './index.css'
import './component/HomePage/HomePage.css'
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from './Navbar.jsx'
import RealTimeNotifications from './component/RealTimeNotifications.jsx'
import SEOWrapper from './components/SEO/SEOWrapper.jsx'


import Homepage from './component/HomePage/HomePage.jsx';
import AboutPage from './component/About/AboutPage.jsx';
import ContactPage from './component/Contact/ContactPage.jsx';
import SignupPage from './component/SignUp/SignupPage.jsx';
import NotFound from './NotFound.jsx';
import NotesPage from './showpages/notes/NotesPage.jsx';
import WorkbookPage from './showpages/workbook/WorkbookPage.jsx';
import RecycleaPage from './showpages/recycle/RecyclePage.jsx';
import ProjectPage from './showpages/project/ProjectPage.jsx';
import CustomWorkbookOrderDetails from './orderdetails/CustomWorkbookOrderDetails.jsx';
import SignInPage from './component/signIn/SignInPage.jsx'
import ShoppingCart from './cartcomponent/ShoppingCart.jsx';
import { CartProvider } from './cartcomponent/CartContext';

// import FirstYearWorkbooks from './showpages/workbook/FirstYearWorkbooks';
// import SecondYearWorkbooks from './showpages/workbook/SecondYearWorkbooks';
// import ThirdYearWorkbooks from './showpages/workbook/ThirdYearWorkbooks';
// import FourthYearWorkbooks from './showpages/workbook/FourthYearWorkbooks';
import FirstYearOddSem from './showpages/workbook/FirstYearOddSem';
import FirstYearEvenSem from './showpages/workbook/FirstYearEvenSem';
import SecondYearOddSem from './showpages/workbook/SecondYearOddSem';
import SecondYearEvenSem from './showpages/workbook/SecondYearEvenSem';
import ThirdYearOddSem from './showpages/workbook/ThirdYearOddSem';
import ThirdYearEvenSem from './showpages/workbook/ThirdYearEvenSem';
import FourthYearOddSem from './showpages/workbook/FourthYearOddSem';
import FourthYearEvenSem from './showpages/workbook/FourthYearEvenSem';
import Year1 from './showpages/workbook/Year1.jsx';
import Year from './showpages/workbook/Year.jsx';
import ForgotPassword from './component/signIn/ForgotPassword.jsx';
import ProfilePage from './profile/ProfilePage.jsx';
import { AuthProvider } from "./context/AuthContext";
import OrderdetailPage from './orderdetails/OrderdetailPage.jsx';
import Order from './orderdetails/Order.jsx';
import PrivateRoute from './PrivateRoute/PrivateRoute.jsx';
import ProtectedRoute from './PrivateRoute/ProtectedRoute.jsx';
import ViewOrderDetailsPage from './orderdetails/ViewOrderDetailsPage.jsx';
import OrderSuccess from './orderdetails/OrderSuccess.jsx';
import OrderVerification from './orderdetails/OrderVerification.jsx';

import AdminDashboard from './admin/AdminDashboard';
import PrinterDashboard from './printer/PrinterDashboard';
import PrintedOrders from './printer/PrintedOrders';
import PrivacyPolicy from './component/PrivacyPolicy/PrivacyPolicy.jsx';
import ProductManager from './admin/ProductManager.jsx';
import LabPricingSettings from './admin/LabPricingSettings.jsx';
import AnnouncementSettings from './admin/AnnouncementSettings.jsx';
import AnnouncementBar from './components/AnnouncementBar.jsx';
import CouponManager from './admin/CouponManager.jsx';
import CustomWorkbookOrders from './admin/CustomWorkbookOrders.jsx';
import DeliveredOrders from './admin/DeliveredOrders.jsx';
import ShippingPolicy from './component/TermsOfService/ShippingPolicy.jsx';

import { ToastProvider } from './components/ToastContext';
import ScrollToTop from './components/ScrollToTop';
import InstallPrompt from './components/InstallPrompt.jsx';
import TermsandConditions from './component/TermsOfService/TermsAndConditions.jsx';
import CancellationPolicy from './component/TermsOfService/CancellationPolicy.jsx';
import DeliveryDashboard from './delivery/DeliveryDashBoard.jsx';
import FirstYearNotes from './showpages/notes/FirstYearNotes.jsx';
import FourthYearNotes from './showpages/notes/FourthYearNotes.jsx';
import SecondYearNotes from './showpages/notes/SecondYearNotes.jsx';
import ThirdYearNotes from './showpages/notes/ThirdYearNotes.jsx';
import NotesManager from './admin/NotesManager.jsx';
import IssueManager from './admin/IssueManager.jsx';


createRoot(document.getElementById('root')).render(
  <AuthProvider>
    <ToastProvider>
      <CartProvider>
        <BrowserRouter>
          <ScrollToTop />
          <InstallPrompt />
          <SEOWrapper>
            <AnnouncementBar />
            <Navbar />
            <RealTimeNotifications />
            
            <Routes>
            <Route path="/" element={<Homepage />}></Route>
            <Route path="about" element={<AboutPage />}></Route>
            <Route path="contact" element={<ContactPage />}></Route>
            <Route path="signin" element={<SignInPage />}></Route>
            <Route path="signup" element={<SignupPage />}></Route>
            <Route path='cart' element={<ShoppingCart />}></Route>
            <Route path="*" element={<NotFound />}></Route>
            <Route path="/profile" element={<ProfilePage />}></Route>
            <Route path='/orders' element={<Order />}></Route>
            <Route path='/viewdetails/:orderid' element={<ViewOrderDetailsPage />} />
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
              <PrivateRoute allowedRoles={['admin', 'printer','delivery']}>
                <CustomWorkbookOrders />
              </PrivateRoute>
            } />
            <Route path='/admin-dashboard/capstone-diary' element={
              <PrivateRoute allowedRoles={['admin', 'printer','delivery']}>
                <CustomWorkbookOrders kind="capstone_diary" />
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
            <Route path="/workbook" element={<ProtectedRoute><WorkbookPage /></ProtectedRoute>}>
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
            <Route path="/notes" element={
              <ProtectedRoute>
                <NotesPage />
              </ProtectedRoute>
            }></Route>

                <Route path="/firstyearnotes" element={
                  <ProtectedRoute>
                    <FirstYearNotes/>
                  </ProtectedRoute>
                }></Route> 
                <Route path="/secondyearnotes" element={
                  <ProtectedRoute>
                    <SecondYearNotes/>
                  </ProtectedRoute>
                }></Route>
                <Route path="/thirdyearnotes" element={
                  <ProtectedRoute>
                    <ThirdYearNotes/>
                  </ProtectedRoute>
                }></Route>
                <Route path="/fourthyearnotes" element={
                  <ProtectedRoute>
                    <FourthYearNotes/>
                  </ProtectedRoute>
                }></Route> 
            <Route path="/recycle" element={<RecycleaPage />}></Route>
            <Route path="/project" element={<ProtectedRoute><ProjectPage /></ProtectedRoute>}></Route>
            <Route path="/capstone-diary" element={<ProtectedRoute><ProjectPage variant="capstone" /></ProtectedRoute>}></Route>


            <Route path='/forgot-password' element={<ForgotPassword />} />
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
              element={<PrintedOrders />}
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
            </SEOWrapper>

        </BrowserRouter>
      </CartProvider>
    </ToastProvider>
  </AuthProvider>
);

// Register service worker (enables Install App on mobile).
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}
