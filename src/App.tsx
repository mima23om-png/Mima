/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { BakeryProvider, useBakery } from './context/BakeryContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomeView } from './views/HomeView';
import { MenuView } from './views/MenuView';
import { CakeStudioView } from './views/CakeStudioView';
import { CartView } from './views/CartView';
import { OrderTrackView } from './views/OrderTrackView';
import { BulkOrdersView } from './views/BulkOrdersView';
import { AdminDashboardView } from './views/AdminDashboardView';
import { Bell, X, AlertTriangle } from 'lucide-react';

const isOwnerRouteLocation = (): boolean => {
  if (typeof window === 'undefined') return false;
  const hash = window.location.hash.toLowerCase();
  const params = new URLSearchParams(window.location.search);
  return hash === '#owner' || hash === '#admin' || params.get('owner') === '1';
};

const scrubOwnerRouteUrl = () => {
  if (typeof window !== 'undefined' && isOwnerRouteLocation()) {
    window.history.replaceState(null, '', window.location.pathname);
  }
};

interface AdminRouteGuardProps {
  setCurrentTab: (tab: string) => void;
}

const AdminRouteGuard: React.FC<AdminRouteGuardProps> = ({ setCurrentTab }) => {
  const { authReady, authSessionRole, isRegularClientLoggedIn, notify } = useBakery();
  const isClientBlocked = isRegularClientLoggedIn || authSessionRole === 'client';

  useEffect(() => {
    if (authReady && isClientBlocked) {
      scrubOwnerRouteUrl();
      notify('Owner Portal is unavailable while signed in with a client account.', 'warning');
      setCurrentTab('home');
    }
  }, [authReady, isClientBlocked, setCurrentTab, notify]);

  if (!authReady) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-xs text-[#735659]">
        Verifying session…
      </div>
    );
  }

  if (isClientBlocked) {
    return <HomeView setCurrentTab={setCurrentTab} />;
  }

  return <AdminDashboardView setCurrentTab={setCurrentTab} />;
};

const AppContent: React.FC = () => {
  const {
    notification,
    dismissNotification,
    isBakeryOpen,
    authSessionRole,
    isRegularClientLoggedIn,
    notify
  } = useBakery();

  const isClientBlockedFromAdmin = isRegularClientLoggedIn || authSessionRole === 'client';

  const [currentTab, setCurrentTab] = useState<string>(() => {
    if (isOwnerRouteLocation()) {
      return 'admin';
    }
    return 'home';
  });

  const navigateToTab = (tab: string) => {
    if (tab === 'admin' && isClientBlockedFromAdmin) {
      scrubOwnerRouteUrl();
      notify('Owner Portal is unavailable while signed in with a client account.', 'warning');
      setCurrentTab('home');
      return;
    }
    setCurrentTab(tab);
  };

  useEffect(() => {
    if (isClientBlockedFromAdmin && (currentTab === 'admin' || isOwnerRouteLocation())) {
      scrubOwnerRouteUrl();
      if (currentTab === 'admin') {
        setCurrentTab('home');
      }
    }
  }, [isClientBlockedFromAdmin, currentTab]);

  useEffect(() => {
    const handleRouteSync = () => {
      if (isOwnerRouteLocation()) {
        if (isClientBlockedFromAdmin) {
          scrubOwnerRouteUrl();
          setCurrentTab('home');
        } else {
          setCurrentTab('admin');
        }
      }
    };
    window.addEventListener('hashchange', handleRouteSync);
    window.addEventListener('popstate', handleRouteSync);
    return () => {
      window.removeEventListener('hashchange', handleRouteSync);
      window.removeEventListener('popstate', handleRouteSync);
    };
  }, [isClientBlockedFromAdmin]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentTab]);

  const renderContent = () => {
    switch (currentTab) {
      case 'menu':
        return <MenuView setCurrentTab={navigateToTab} />;
      case 'cake-studio':
        return <CakeStudioView setCurrentTab={navigateToTab} />;
      case 'cart':
        return <CartView setCurrentTab={navigateToTab} />;
      case 'track':
        return <OrderTrackView setCurrentTab={navigateToTab} />;
      case 'bulk-orders':
        return <BulkOrdersView setCurrentTab={navigateToTab} />;
      case 'admin':
        return <AdminRouteGuard setCurrentTab={navigateToTab} />;
      case 'home':
      default:
        return <HomeView setCurrentTab={navigateToTab} />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#EEE4DA] text-[#2D161A] font-sans antialiased selection:bg-[#E6D2CE] selection:text-[#4D0E13]">
      <Navbar currentTab={currentTab} setCurrentTab={navigateToTab} />

      {!isBakeryOpen && currentTab !== 'admin' && (
        <div className="bg-[#34080C] text-[#EEE4DA] border-b border-[#C8A49F]/30 px-4 py-2.5 text-center text-xs font-medium flex items-center justify-center gap-2">
          <AlertTriangle className="w-4 h-4 text-[#C8A49F] shrink-0" />
          <span>
            <strong>Bakery Closed:</strong> Chef Mima Studio is currently closed for new orders — browsing only until reopened.
          </span>
        </div>
      )}

      {/* Global Notification Toast Banner */}
      {notification && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 sm:left-auto sm:right-6 sm:translate-x-0 z-50 max-w-md w-[92vw] sm:w-auto rounded-2xl bg-[#4D0E13] text-[#EEE4DA] px-5 py-3.5 shadow-2xl border border-[#C8A49F]/50 flex items-center gap-3 animate-fadeIn">
          <Bell className="w-4 h-4 text-[#C8A49F] shrink-0" />
          <span className="text-xs sm:text-sm font-medium flex-1">{notification.message}</span>
          {notification.action && (
            <button
              type="button"
              onClick={() => {
                navigateToTab(notification.action!.tab);
                dismissNotification();
              }}
              className="text-xs font-bold text-[#D8C4AC] underline hover:text-white shrink-0"
            >
              {notification.action.label}
            </button>
          )}
          <button
            onClick={dismissNotification}
            className="p-1 text-[#C8A49F] hover:text-white transition"
            aria-label="Dismiss notification"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="flex-1">{renderContent()}</main>
      <Footer setCurrentTab={navigateToTab} />
    </div>
  );
};

export default function App() {
  return (
    <BakeryProvider>
      <AppContent />
    </BakeryProvider>
  );
}
