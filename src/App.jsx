import { useEffect } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import { supabase } from './supabaseClient';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import TickerBanner from './components/TickerBanner';
import NoticeModal from './components/NoticeModal';
import Home from './pages/Home';
import Login from './pages/Login';
import BecomeSeller from './pages/BecomeSeller';
import AdminDashboard from './pages/AdminDashboard';
import SellerDashboard from './pages/SellerDashboard';
import Checkout from './pages/Checkout';
import OrderConfirmation from './pages/OrderConfirmation';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import ProductDetail from './pages/ProductDetail';
import Wishlist from './pages/Wishlist';
import CustomerProfile from './pages/CustomerProfile';
import ResetPassword from './pages/ResetPassword';
import Storefront from './pages/Storefront';

function App() {
  useEffect(() => {
    const logError = async (message, page) => {
      try {
        await supabase.from('system_logs').insert({
          level: 'error',
          message: message,
          page: page || window.location.pathname,
        });
      } catch (e) {
        console.warn('Failed to log error to DB:', e);
      }
    };

    const handleError = (event) => {
      logError(
        event.error?.message || event.message || 'Unknown error',
        window.location.pathname
      );
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleError);

    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleError);
    };
  }, []);

  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-gray-100 flex flex-col">
      <NoticeModal />
      <Navbar />
      {location.pathname === '/' && <TickerBanner />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/become-seller" element={<BecomeSeller />} />
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/customer/:id" element={<CustomerProfile />} />
          <Route path="/admin/enter-seller/:sellerId" element={<SellerDashboard />} />
          <Route path="/seller" element={<SellerDashboard />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-confirmation/:id" element={<OrderConfirmation />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/order/:id" element={<OrderDetail />} />
          <Route path="/product/:id" element={<ProductDetail />} />
          <Route path="/store/:slug" element={<Storefront />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      </div>
      <Footer />
    </div>
  );
}

export default App;