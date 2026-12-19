import React, { useState } from 'react';
import {
  Ticket,
  Coins,
  Gem,
  Crown,
  Gift,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Disc3,
} from 'lucide-react';
import { auth } from '../services/firebase.ts';
import { TABLE_THEME_MAP, TableThemeId } from '../shared/tableThemes.ts';
import { HubOverlayModal } from './HubModals.tsx';

export interface PlayerBonusWallet {
  bonusCoins: number;
  bonusDiamonds: number;
  wheelTickets: number;
  unlockedTables: string[];
  redeemedCodes: string[];
}

interface RewardResult {
  label: string;
  coins: number;
  diamonds: number;
  wheelTickets: number;
  exclusiveTableId?: string;
}

interface RedeemCodeModalProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  emailVerified: boolean;
  wallet: PlayerBonusWallet;
  onWalletUpdated: (next: PlayerBonusWallet) => void;
  onApplyExclusiveTable: (tableId: TableThemeId) => void;
  onOpenWheel: () => void;
  onPromptLogin: () => void;
}

export const RedeemCodeModal: React.FC<RedeemCodeModalProps> = ({
  open,
  onClose,
  isSignedIn,
  emailVerified,
  wallet,
  onWalletUpdated,
  onApplyExclusiveTable,
  onOpenWheel,
  onPromptLogin,
}) => {
  const [codeInput, setCodeInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastReward, setLastReward] = useState<RewardResult | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLastReward(null);

    if (!isSignedIn || !auth.currentUser) {
      onClose();
      onPromptLogin();
      return;
    }
    if (!emailVerified) {
      setErrorMsg('Verifica tu correo electrónico antes de canjear códigos.');
      return;
    }

    const clean = codeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 4) {
      setErrorMsg('Ingresa un código promocional válido.');
      return;
    }

    setSubmitting(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/codes/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code: clean }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        reward?: RewardResult;
        wallet?: PlayerBonusWallet;
      };
      if (!resp.ok || !data.ok || !data.wallet || !data.reward) {
        setErrorMsg(data.error || 'No se pudo canjear el código.');
        return;
      }
      onWalletUpdated(data.wallet);
      setLastReward(data.reward);
      setCodeInput('');
    } catch {
      setErrorMsg('Error de conexión al validar el código.');
    } finally {
      setSubmitting(false);
    }
  };

  const hasVipTable = wallet.unlockedTables.includes('corona_vip');
  const vipTheme = TABLE_THEME_MAP.corona_vip;

  return (
    <HubOverlayModal
      open={open}
      title="Canjear Código"
      onClose={onClose}
      maxWidth="max-w-lg"
    >
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-[#452400]/60 via-[#092e1f] to-[#061f15] border border-[#ffd23f]/45 space-y-2 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-[#ffd23f]/20 border border-[#ffd23f]/50 flex items-center justify-center">
            <Gift className="w-6 h-6 text-[#ffd23f]" />
          </div>
          <h3 className="font-display text-2xl font-bold text-white">
            Premios Exclusivos por Código
          </h3>
          <p className="text-xs text-[#f8f5ec]/80">
            Canjea códigos promocionales para recibir oro, diamantes de regalo, tickets de ruleta y la mesa exclusiva Corona Dorada VIP.
          </p>
        </div>

        {/* Redeem Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="flex gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              maxLength={32}
              placeholder="ESCRIBE TU CÓDIGO"
              className="flex-1 px-4 py-3 rounded-xl bg-[#061f15] border border-[#d4a948]/45 text-sm font-mono font-bold tracking-widest text-[#ffd23f] placeholder:text-[#f8f5ec]/35 focus:outline-none focus:border-[#ffd23f]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-3 rounded-xl hub-cta-gold hub-cta-press text-[#231600] font-bold text-sm flex items-center gap-2 shrink-0 cursor-pointer disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Ticket className="w-4 h-4" />
              )}
              <span>Canjear</span>
            </button>
          </div>
          {!isSignedIn && (
            <p className="text-[11px] text-[#fde68a] text-center">
              Inicia sesión con tu cuenta verificada para guardar tus premios de códigos.
            </p>
          )}
        </form>

        {/* Error */}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-[#7f1d1d]/40 border border-[#f87171]/50 text-xs text-[#fecaca] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Reward Revealed */}
        {lastReward && (
          <div className="p-4 rounded-2xl bg-[#0b3d28] border border-[#4ade80]/70 space-y-3 animate-subtle-rise">
            <div className="flex items-center gap-2 text-sm font-bold text-[#4ade80]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>¡Código canjeado! {lastReward.label}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {lastReward.coins > 0 && (
                <div className="p-2.5 rounded-lg bg-[#061f15] flex items-center gap-2">
                  <Coins className="w-4 h-4 text-[#ffd23f]" />
                  <span className="font-bold text-white">+{lastReward.coins} Oro</span>
                </div>
              )}
              {lastReward.diamonds > 0 && (
                <div className="p-2.5 rounded-lg bg-[#061f15] flex items-center gap-2">
                  <Gem className="w-4 h-4 text-[#60a5fa]" />
                  <span className="font-bold text-white">+{lastReward.diamonds} Diamantes</span>
                </div>
              )}
              {lastReward.wheelTickets > 0 && (
                <div className="p-2.5 rounded-lg bg-[#061f15] flex items-center gap-2">
                  <Disc3 className="w-4 h-4 text-[#c084fc]" />
                  <span className="font-bold text-white">
                    +{lastReward.wheelTickets} Ticket{lastReward.wheelTickets > 1 ? 's' : ''} Ruleta
                  </span>
                </div>
              )}
              {lastReward.exclusiveTableId === 'corona_vip' && (
                <div className="p-2.5 rounded-lg bg-[#452400]/70 border border-[#ffd23f]/50 flex items-center gap-2">
                  <Crown className="w-4 h-4 text-[#ffd23f]" />
                  <span className="font-bold text-[#ffd23f]">Mesa VIP Desbloqueada</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Current Redeemed Wallet Summary */}
        <div className="grid grid-cols-3 gap-2.5 text-center tabular-nums">
          <div className="p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12">
            <Coins className="w-4 h-4 text-[#ffd23f] mx-auto mb-1" />
            <div className="text-base font-bold text-[#ffd23f]">{wallet.bonusCoins}</div>
            <div className="text-[10px] text-[#f8f5ec]/60">Oro de códigos</div>
          </div>
          <div className="p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12">
            <Gem className="w-4 h-4 text-[#60a5fa] mx-auto mb-1" />
            <div className="text-base font-bold text-[#93c5fd]">{wallet.bonusDiamonds}</div>
            <div className="text-[10px] text-[#f8f5ec]/60">Diamantes regalo</div>
          </div>
          <div className="p-3 rounded-xl bg-[#061f15] border border-[#f8f5ec]/12">
            <Ticket className="w-4 h-4 text-[#c084fc] mx-auto mb-1" />
            <div className="text-base font-bold text-[#d8b4fe]">{wallet.wheelTickets}</div>
            <div className="text-[10px] text-[#f8f5ec]/60">Tickets ruleta</div>
          </div>
        </div>

        {/* Quick Actions for Unlocked Rewards */}
        <div className="flex flex-wrap gap-2.5">
          {wallet.wheelTickets > 0 && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWheel();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl hub-cta-purple text-white text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Disc3 className="w-4 h-4" />
              <span>Usar ticket en la Ruleta ({wallet.wheelTickets})</span>
            </button>
          )}
          {hasVipTable && (
            <button
              type="button"
              onClick={() => {
                onApplyExclusiveTable('corona_vip');
                onClose();
              }}
              className="flex-1 py-2.5 px-4 rounded-xl hub-cta-gold text-[#231600] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Crown className="w-4 h-4" />
              <span>Activar {vipTheme.name}</span>
            </button>
          )}
        </div>
      </div>
    </HubOverlayModal>
  );
};
