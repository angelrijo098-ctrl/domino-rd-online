import React, { useState } from 'react';
import { X, Mail, LogIn, UserCheck } from 'lucide-react';
import { AvatarId, AVATAR_ASSETS, AVATAR_IDS } from '../shared/dominoTypes.ts';
import { loginWithEmail, loginWithGoogle, registerWithEmail } from '../services/firebase.ts';
import { AvatarBadge } from './AvatarBadge.tsx';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onContinueAsGuest: (name: string, avatarId: AvatarId) => void;
  defaultGuestName: string;
  defaultAvatarId: AvatarId;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  onContinueAsGuest,
  defaultGuestName,
  defaultAvatarId,
}) => {
  const [tab, setTab] = useState<'account' | 'guest'>('account');
  const [emailMode, setEmailMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [regName, setRegName] = useState('');
  const [guestName, setGuestName] = useState(defaultGuestName);
  const [guestAvatar, setGuestAvatar] = useState<AvatarId>(defaultAvatarId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) return null;

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return 'El inicio con correo aún no está activado en Firebase Console. Puedes usar Google ahora mismo o activar Email/Password en Authentication > Sign-in method.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Este correo ya está registrado. Cambia a Iniciar sesión.';
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'Correo o contraseña incorrectos.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'La contraseña debe tener al menos 6 caracteres.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'Se cerró la ventana de inicio de sesión.';
    }
    return 'No se pudo completar el acceso. Intenta de nuevo.';
  };

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await loginWithGoogle();
      onClose();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (emailMode === 'register') {
        if (regName.trim().length < 2) {
          setError('Escribe un nombre de al menos 2 letras.');
          setBusy(false);
          return;
        }
        await registerWithEmail(email, password, regName);
        setNotice('Cuenta creada. Te enviamos un correo para verificarla antes de guardar tus récords.');
      } else {
        await loginWithEmail(email, password);
        onClose();
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = guestName.trim();
    if (clean.length < 2) {
      setError('Escribe un apodo de al menos 2 caracteres.');
      return;
    }
    onContinueAsGuest(clean.slice(0, 24), guestAvatar);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#092e1f] border border-[#d4a948]/40 rounded-xl shadow-2xl overflow-hidden animate-subtle-rise">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#f8f5ec]/10">
          <h2 className="font-display text-2xl font-bold text-[#f8f5ec]">
            Acceder a la mesa
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#f8f5ec]/70 hover:text-[#f8f5ec] hover:bg-[#f8f5ec]/10 cursor-pointer"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#061f15] rounded-lg border border-[#f8f5ec]/10">
            <button
              type="button"
              onClick={() => {
                setTab('account');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'account'
                  ? 'bg-[#d4a948] text-[#061f15]'
                  : 'text-[#f8f5ec]/75 hover:text-[#f8f5ec]'
              }`}
            >
              Cuenta guardada
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('guest');
                setError(null);
                setNotice(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                tab === 'guest'
                  ? 'bg-[#d4a948] text-[#061f15]'
                  : 'text-[#f8f5ec]/75 hover:text-[#f8f5ec]'
              }`}
            >
              Jugar rápido
            </button>
          </div>

          {error && (
            <div className="text-xs leading-relaxed text-[#ffd7cf] bg-[#7f1d1d]/40 border border-[#f87171]/40 rounded-lg p-3">
              {error}
            </div>
          )}

          {notice && (
            <div className="text-xs leading-relaxed text-[#f7e7b8] bg-[#d4a948]/15 border border-[#d4a948]/40 rounded-lg p-3">
              {notice}
            </div>
          )}

          {tab === 'account' ? (
            <div className="space-y-4">
              <button
                type="button"
                disabled={busy}
                onClick={handleGoogle}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 rounded-lg bg-[#f8f5ec] text-[#061f15] font-semibold text-sm hover:bg-white transition-colors disabled:opacity-60 cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>Continuar con Google</span>
              </button>

              <div className="flex items-center gap-3 text-xs text-[#f8f5ec]/50">
                <div className="flex-1 h-px bg-[#f8f5ec]/12" />
                <span>o con correo</span>
                <div className="flex-1 h-px bg-[#f8f5ec]/12" />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {emailMode === 'register' && (
                  <input
                    type="text"
                    required
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    placeholder="Nombre de jugador"
                    maxLength={32}
                    className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
                  />
                )}
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Contraseña"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-[#d4a948] text-[#061f15] font-semibold text-sm hover:bg-[#e6c26e] transition-colors disabled:opacity-60 cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>{emailMode === 'register' ? 'Crear cuenta' : 'Iniciar sesión'}</span>
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setEmailMode((m) => (m === 'login' ? 'register' : 'login'));
                  setError(null);
                  setNotice(null);
                }}
                className="w-full text-center text-xs text-[#e6c26e] hover:underline cursor-pointer"
              >
                {emailMode === 'login'
                  ? '¿No tienes cuenta? Regístrate aquí'
                  : '¿Ya tienes cuenta? Inicia sesión'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleGuestSubmit} className="space-y-4">
              <p className="text-xs text-[#f8f5ec]/75 leading-relaxed">
                Entra al instante a partidas reales online sin registrarte. Inicia sesión con Google cuando quieras guardar tus monedas, clasificación e historial.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-1.5">
                  Tu apodo en la mesa
                </label>
                <input
                  type="text"
                  required
                  maxLength={24}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ej. CarlosRD"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#061f15] border border-[#f8f5ec]/20 text-sm text-[#f8f5ec] placeholder:text-[#f8f5ec]/40 focus:outline-none focus:border-[#d4a948]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#f8f5ec]/80 mb-2">
                  Elige tu retrato
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {AVATAR_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setGuestAvatar(id)}
                      className={`p-2 rounded-lg border flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                        guestAvatar === id
                          ? 'bg-[#d4a948]/20 border-[#e6c26e]'
                          : 'bg-[#061f15] border-[#f8f5ec]/15 hover:border-[#d4a948]/50'
                      }`}
                    >
                      <AvatarBadge avatarId={id} name={AVATAR_ASSETS[id].label} size="sm" />
                      <span className="text-[10px] text-[#f8f5ec]/85 whitespace-nowrap">
                        {AVATAR_ASSETS[id].label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-lg bg-[#d4a948] text-[#061f15] font-semibold text-sm hover:bg-[#e6c26e] transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                <span>Entrar como invitado</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
