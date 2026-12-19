import React, { useEffect, useState } from 'react';
import {
  Gem,
  ShieldCheck,
  ExternalLink,
  AlertCircle,
  Loader2,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { UserProfile } from '../shared/dominoTypes.ts';
import { DIAMOND_PACKS, DiamondPack, formatUsd } from '../shared/diamondPacks.ts';
import { auth } from '../services/firebase.ts';
import { HubOverlayModal } from './HubModals.tsx';

interface DiamondShopModalProps {
  open: boolean;
  onClose: () => void;
  profile: UserProfile | null;
  isSignedIn: boolean;
  emailVerified: boolean;
  onPromptLogin: () => void;
}

export const DiamondShopModal: React.FC<DiamondShopModalProps> = ({
  open,
  onClose,
  profile,
  isSignedIn,
  emailVerified,
  onPromptLogin,
}) => {
  const [packs, setPacks] = useState<DiamondPack[]>(DIAMOND_PACKS);
  const [stripeConfigured, setStripeConfigured] = useState<boolean | null>(null);
  const [loadingPackId, setLoadingPackId] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);
  const [selectedPackName, setSelectedPackName] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setCheckoutUrl(null);
    setSelectedPackName(null);
    fetch('/api/shop/packs')
      .then((r) => r.json())
      .then((data: { packs?: DiamondPack[]; stripeConfigured?: boolean }) => {
        if (Array.isArray(data.packs) && data.packs.length > 0) {
          setPacks(data.packs);
        }
        setStripeConfigured(Boolean(data.stripeConfigured));
      })
      .catch(() => {
        setStripeConfigured(false);
      });
  }, [open]);

  if (!open) return null;

  const handleBuyPack = async (pack: DiamondPack) => {
    setErrorMsg(null);
    setCheckoutUrl(null);
    if (!isSignedIn || !auth.currentUser) {
      onClose();
      onPromptLogin();
      return;
    }
    if (!emailVerified) {
      setErrorMsg('Verifica tu correo electrónico antes de comprar diamantes.');
      return;
    }

    setLoadingPackId(pack.id);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/shop/create-checkout-session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ packId: pack.id }),
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url || !data.url.startsWith('https://')) {
        setErrorMsg(data.error || 'No se pudo iniciar el pago con Stripe.');
        return;
      }
      setCheckoutUrl(data.url);
      setSelectedPackName(`${pack.diamonds + pack.bonus} Diamantes (${formatUsd(pack.priceUsdCents)})`);
    } catch {
      setErrorMsg('Error de conexión al preparar el pago.');
    } finally {
      setLoadingPackId(null);
    }
  };

  return (
    <HubOverlayModal
      open={open}
      title="Tienda de Diamantes"
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <div className="space-y-5">
        {/* Balance Header */}
        <div className="p-4 rounded-2xl bg-[#061f15] border border-[#60a5fa]/35 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#1d4ed8]/25 border border-[#60a5fa]/40 flex items-center justify-center">
              <Gem className="w-6 h-6 text-[#60a5fa]" />
            </div>
            <div>
              <div className="text-xs text-[#f8f5ec]/70">Tu saldo actual</div>
              <div className="text-2xl font-bold text-[#93c5fd] tabular-nums">
                {profile ? profile.diamonds.toLocaleString() : '0'} Diamantes
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#f8f5ec]/75">
            <ShieldCheck className="w-4 h-4 text-[#4ade80] shrink-0" />
            <span>Pago seguro con tarjeta · Apple Pay · Google Pay</span>
          </div>
        </div>

        {/* Configuration Notice when Stripe is not yet wired */}
        {stripeConfigured === false && (
          <div className="p-4 rounded-xl bg-[#78350f]/35 border border-[#f59e0b]/50 flex items-start gap-3 text-xs sm:text-sm text-[#fef3c7]">
            <AlertCircle className="w-5 h-5 text-[#fbbf24] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold text-[#fde68a]">
                Pagos reales pendientes de activación
              </p>
              <p className="text-[#fef3c7]/90 leading-relaxed">
                Los diamantes solo se adquieren con dinero real. Para activar los cobros con tarjeta,
                configura <strong>STRIPE_SECRET_KEY</strong> y <strong>STRIPE_WEBHOOK_SECRET</strong> en
                los secretos del servidor. Ningún diamante se cobra ni se entrega hasta confirmar un pago real.
              </p>
            </div>
          </div>
        )}

        {/* Error notice */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#7f1d1d]/40 border border-[#f87171]/50 text-xs sm:text-sm text-[#fecaca] flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Ready Checkout Link (safe anchor, never window.open) */}
        {checkoutUrl && (
          <div className="p-4 rounded-xl bg-[#0b3d28] border border-[#4ade80]/60 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm text-white">
              <CheckCircle2 className="w-5 h-5 text-[#4ade80] shrink-0" />
              <span>
                Sesión lista para <strong>{selectedPackName}</strong>
              </span>
            </div>
            <a
              href={checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2.5 rounded-xl hub-cta-green text-white font-bold text-sm inline-flex items-center gap-2 shrink-0"
            >
              <span>Continuar a Stripe</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}

        {/* Diamond Packages Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {packs.map((pack) => {
            const total = pack.diamonds + pack.bonus;
            const isLoading = loadingPackId === pack.id;
            return (
              <div
                key={pack.id}
                className={`relative p-4 rounded-2xl flex flex-col justify-between gap-4 border transition-all ${
                  pack.highlight
                    ? 'bg-gradient-to-b from-[#172554]/80 to-[#061f15] border-[#60a5fa] shadow-[0_0_24px_rgba(96,165,250,0.22)]'
                    : 'bg-[#061f15] border-[#f8f5ec]/14 hover:border-[#d4a948]/50'
                }`}
              >
                {pack.badge && (
                  <div className="absolute -top-2.5 right-3 px-2.5 py-0.5 rounded-full bg-[#ffd23f] text-[#2b1700] text-[10px] font-extrabold uppercase tracking-wide flex items-center gap-1 shadow">
                    <Sparkles className="w-3 h-3" />
                    {pack.badge}
                  </div>
                )}

                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#f8f5ec]/65 uppercase tracking-wide">
                    {pack.name}
                  </div>
                  <div className="flex items-center gap-2">
                    <Gem className="w-7 h-7 text-[#60a5fa] shrink-0" />
                    <span className="text-2xl font-extrabold text-white tabular-nums">
                      {total.toLocaleString()}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#93c5fd] min-h-[16px]">
                    {pack.bonus > 0
                      ? `${pack.diamonds.toLocaleString()} + ${pack.bonus.toLocaleString()} de regalo`
                      : 'Paquete estándar'}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={isLoading || stripeConfigured === false}
                  onClick={() => handleBuyPack(pack)}
                  className={`w-full py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-45 disabled:cursor-not-allowed ${
                    pack.highlight
                      ? 'hub-cta-blue text-white'
                      : 'hub-cta-gold text-[#2b1700]'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Preparando...</span>
                    </>
                  ) : (
                    <span>{formatUsd(pack.priceUsdCents)}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <p className="text-[11px] text-[#f8f5ec]/55 text-center leading-relaxed">
          Precios en dólares estadounidenses (USD). Las compras se validan en el servidor y se acreditan
          únicamente tras confirmación de pago real.
        </p>
      </div>
    </HubOverlayModal>
  );
};
