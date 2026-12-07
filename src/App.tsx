import { lazy, Suspense, useEffect } from 'react'
import { Link, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { AddedToast, CartDrawer } from './components/CartDrawer'
import { ChatWidget } from './components/ChatWidget'
import { Footer } from './components/Footer'
import { Header, MobileTabBar } from './components/Header'
import { useMeta } from './lib/hooks'
import Home from './pages/Home'

const Shop = lazy(() => import('./pages/Shop'))
const ProductPage = lazy(() => import('./pages/Product'))
const Cart = lazy(() => import('./pages/Cart'))
const Checkout = lazy(() => import('./pages/Checkout'))
const Account = lazy(() => import('./pages/Account'))
const Drops = lazy(() => import('./pages/Drops'))
const Community = lazy(() => import('./pages/Community'))
const Confirm = lazy(() => import('./pages/Orders').then((m) => ({ default: m.Confirm })))
const Track = lazy(() => import('./pages/Orders').then((m) => ({ default: m.Track })))
const Join = lazy(() => import('./pages/Join'))
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const AdminOverview = lazy(() => import('./admin/pages/Overview'))
const AdminSales = lazy(() => import('./admin/pages/Sales'))
const AdminSettings = lazy(() => import('./admin/pages/Settings'))
const AdminStaff = lazy(() => import('./admin/pages/Staff'))
const AdminOrders = lazy(() => import('./admin/pages/Orders'))
const AdminProducts = lazy(() => import('./admin/pages/Products'))
const AdminCampaigns = lazy(() => import('./admin/pages/Campaigns'))
const AdminDrops = lazy(() => import('./admin/pages/Drops'))
const AdminCommunity = lazy(() => import('./admin/pages/People').then((m) => ({ default: m.Community })))
const AdminCustomers = lazy(() => import('./admin/pages/People').then((m) => ({ default: m.Customers })))
const AdminInbox = lazy(() => import('./admin/pages/People').then((m) => ({ default: m.Inbox })))

function Layout() {
  useMeta()
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-4 focus:py-2 focus:text-cream">Skip to content</a>
      <Header />
      <main id="main" className="min-h-[60svh]">
        <Suspense fallback={<div className="py-40 text-center text-ink/50">Loading…</div>}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <MobileTabBar />
      <ChatWidget />
      <CartDrawer />
      <AddedToast />
    </>
  )
}

function NotFound() {
  return (
    <div className="mx-auto max-w-[640px] px-5 py-28 text-center">
      <h1 className="font-condensed text-[64px] font-extrabold leading-none">Page not found</h1>
      <p className="mt-4 text-ink/65">The link may be old, or the piece may have sold out.</p>
      <Link to="/shop" className="mt-8 inline-block rounded-full bg-espresso px-6 py-3.5 font-semibold text-cream">Shop new in</Link>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route
        path="admin"
        element={
          <Suspense fallback={<div className="grid min-h-svh place-items-center bg-espresso-deep text-cream/60">Loading…</div>}>
            <AdminLayout />
          </Suspense>
        }
      >
        <Route index element={<AdminOverview />} />
        <Route path="sales" element={<AdminSales />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="campaigns" element={<AdminCampaigns />} />
        <Route path="drops" element={<AdminDrops />} />
        <Route path="community" element={<AdminCommunity />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="staff" element={<AdminStaff />} />
        <Route path="inbox" element={<AdminInbox />} />
      </Route>
      {/* Sign up and sign in: a page of its own, without the store header and footer. */}
      <Route
        path="join"
        element={
          <Suspense fallback={<div className="min-h-svh bg-espresso-deep" />}>
            <Join />
          </Suspense>
        }
      />
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="shop" element={<Shop />} />
        <Route path="shop/:category" element={<Shop />} />
        <Route path="product/:slug" element={<ProductPage />} />
        <Route path="cart" element={<Cart />} />
        <Route path="checkout" element={<Checkout />} />
        <Route path="checkout/confirm" element={<Confirm />} />
        <Route path="track" element={<Track />} />
        <Route path="track/:orderNo" element={<Track />} />
        <Route path="account" element={<Account />} />
        <Route path="drops" element={<Drops />} />
        <Route path="community" element={<Community />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}
