import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Download, Smartphone, X, Share } from 'lucide-react';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Suppress button when already launched from Home Screen
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center gap-1.5 rounded-xl font-bold transition shadow-xs whitespace-nowrap ${
          compact
            ? 'bg-[#C8A49F] hover:bg-white text-[#34080C] px-2.5 py-1.5 text-[11px]'
            : 'bg-[#34080C] hover:bg-[#4D0E13] text-white px-3.5 py-2 text-[11px]'
        }`}
      >
        <Download className="w-3.5 h-3.5" />
        <span>Add to Home Screen</span>
      </button>
    );
  }

  // Fallback / iOS Safari Home Screen Guide so users can enable Home Screen Push Alerts
  return (
    <>
      <button
        type="button"
        onClick={() => setShowGuide(true)}
        className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition whitespace-nowrap ${
          compact
            ? 'border border-[#C8A49F]/50 bg-[#34080C] hover:bg-[#2D161A] text-[#F6EFEA] px-2.5 py-1.5 text-[11px]'
            : 'border border-[#4D0E13] bg-white hover:bg-[#F6EFEA] text-[#4D0E13] px-3 py-2 text-[11px]'
        }`}
      >
        <Smartphone className="w-3.5 h-3.5" />
        <span>{isIOS ? 'Home Screen Alerts (iOS)' : 'Home Screen App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 text-left">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-[#D8C4AC] p-6 shadow-2xl text-[#2D161A] space-y-4">
            <div className="flex items-center justify-between border-b border-[#D8C4AC] pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#4D0E13]" />
                <h3 className="font-serif text-lg font-bold">Add to Phone Home Screen</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-[#735659] hover:text-[#2D161A] p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#52393B] leading-relaxed">
              <p>
                Installing this studio to your phone Home Screen lets automated 24-hour pickup and delivery reminders appear directly on your lock screen &amp; home screen — even when the app isn&apos;t open.
              </p>

              {isIOS ? (
                <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3.5 space-y-1.5 text-[#34080C]">
                  <p className="font-bold flex items-center gap-1.5">
                    <Share className="w-3.5 h-3.5 text-[#4D0E13]" />
                    On iPhone / iPad Safari:
                  </p>
                  <p>1. Tap the <strong>Share</strong> icon in your Safari bar.</p>
                  <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                  <p>3. Open from your Home Screen &amp; tap <strong>Enable Push Alerts</strong>.</p>
                </div>
              ) : (
                <div className="rounded-xl bg-[#F6EFEA] border border-[#C8A49F] p-3.5 space-y-1.5 text-[#34080C]">
                  <p className="font-bold">On Android / Desktop Chrome:</p>
                  <p>1. Open the browser menu (<strong>⋮</strong>) and choose <strong>Install App</strong> / <strong>Add to Home Screen</strong>.</p>
                  <p>2. Allow Notifications when prompted to receive home-screen alerts outside the app.</p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-[#4D0E13] hover:bg-[#3D0A0F] text-white py-2.5 text-xs font-bold transition"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
