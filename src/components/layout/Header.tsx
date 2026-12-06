import React, { useState, useRef, useEffect } from 'react';
import {
  Activity,
  ShieldCheck,
  Sun,
  Moon,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  Stethoscope,
  User,
  Users,
  PlusCircle,
  Settings,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { NutriTab } from './BottomNav';

interface HeaderProps {
  subtitle?: string;
  hideAuthControls?: boolean;
  nutriNav?: {
    currentTab: NutriTab;
    onSelectTab: (tab: NutriTab) => void;
  };
}

export const Header: React.FC<HeaderProps> = ({
  subtitle,
  hideAuthControls = false,
  nutriNav,
}) => {
  const { theme, toggleTheme } = useTheme();
  const {
    isFirebaseAvailable,
    user,
    role,
    syncStatus,
    signInWithGoogle,
    switchRole,
    signOutUser,
  } = useAuth();
  const [isLoginMenuOpen, setIsLoginMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isLoginMenuOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsLoginMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isLoginMenuOpen]);

  const renderSyncBadge = () => {
    if (syncStatus === 'migrating' || syncStatus === 'connecting') {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-brand-500/15 text-brand-400 border border-brand-500/30 text-[10px] font-bold"
          title="Sincronizando datos con Cloud Firestore"
        >
          <Loader2 className="w-3 h-3 animate-spin" />
          <span className="hidden lg:inline">Sincronizando</span>
        </span>
      );
    }

    if (syncStatus === 'offline-cached') {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-bold"
          title="Sin conexión: operando con caché local"
        >
          <CloudOff className="w-3 h-3" />
          <span className="hidden lg:inline">Offline</span>
        </span>
      );
    }

    if (syncStatus === 'error') {
      return (
        <span
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[10px] font-bold"
          title="Alerta de permisos o sincronización en la nube"
        >
          <CloudOff className="w-3 h-3" />
          <span className="hidden lg:inline">Alerta Cloud</span>
        </span>
      );
    }

    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[10px] font-bold"
        title={`Sincronizado en la nube (${user?.email || user?.displayName || 'Google'})`}
      >
        <Cloud className="w-3 h-3" />
        <span className="hidden lg:inline">Cloud</span>
      </span>
    );
  };

  return (
    <header className="sticky top-0 z-30 glass-panel border-b border-slate-200 dark:border-slate-800/80 px-4 py-3 sm:px-6">
      <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-brand-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-brand-500/25 shrink-0">
            <Activity className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="font-bold text-base tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5">
              AntropoPopo
            </h1>
            {subtitle ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
            ) : (
              <div className="flex items-center gap-1 text-[11px] text-emerald-400/90 font-medium">
                <ShieldCheck className="w-3 h-3" />
                <span>Local-First & Privado</span>
              </div>
            )}
          </div>
        </div>

        {/* Navegación desktop integrada para el Profesional (>= 1024px) */}
        {nutriNav && (
          <nav
            aria-label="Navegación principal del profesional"
            className="hidden lg:flex items-center gap-1 p-1 rounded-xl bg-slate-100/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800"
          >
            {(
              [
                { id: 'patients' as NutriTab, label: 'Pacientes', icon: Users },
                { id: 'new-measurement' as NutriTab, label: 'Nueva Medición', icon: PlusCircle },
                { id: 'settings' as NutriTab, label: 'Ajustes', icon: Settings },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = nutriNav.currentTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => nutriNav.onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? item.id === 'new-measurement'
                        ? 'bg-brand-500 text-slate-950 font-bold shadow-sm shadow-brand-500/30'
                        : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold shadow-sm border border-slate-200 dark:border-slate-700/70'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive && item.id !== 'new-measurement' ? 'text-brand-500 dark:text-brand-400' : ''
                    }`}
                  />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Controles de sesión y rol (estilo Split, dual Profesional/Paciente) */}
          {!hideAuthControls && isFirebaseAvailable && (
            <>
              {user ? (
                <div className="flex items-center gap-1.5">
                  {renderSyncBadge()}

                  <button
                    type="button"
                    onClick={() =>
                      switchRole(role === 'professional' ? 'patient' : 'professional')
                    }
                    className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300/70 dark:border-slate-700/70 text-[11px] font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                    title={
                      role === 'professional'
                        ? 'Cambiar a vista Portal del Paciente'
                        : 'Cambiar a vista Profesional'
                    }
                  >
                    {role === 'professional' ? (
                      <>
                        <Stethoscope className="w-3.5 h-3.5 text-brand-400" />
                        <span className="hidden md:inline">Profesional</span>
                      </>
                    ) : (
                      <>
                        <User className="w-3.5 h-3.5 text-sky-400" />
                        <span className="hidden md:inline">Paciente</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void signOutUser()}
                    className="flex items-center gap-1 px-2 py-1.5 rounded-xl bg-slate-100/85 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700/60 text-slate-700 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 text-xs font-semibold transition-colors"
                    title={`Cerrar sesión (${user.email || 'Google'})`}
                    aria-label="Cerrar sesión de Google"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="hidden xl:inline">Salir</span>
                  </button>
                </div>
              ) : (
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setIsLoginMenuOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-brand-500/15 hover:bg-brand-500/25 border border-brand-500/30 text-brand-400 text-xs font-bold transition-colors"
                    title="Ingresar con Google como Profesional o Paciente"
                    aria-label="Ingresar con Google"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Ingresar</span>
                  </button>

                  {isLoginMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xl p-2 space-y-1 z-50 animate-fade-up">
                      <span className="block px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Ingresar con Google como:
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsLoginMenuOpen(false);
                          void signInWithGoogle('professional');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                      >
                        <Stethoscope className="w-4 h-4 text-brand-400 shrink-0" />
                        <div>
                          <span className="block text-xs font-bold text-slate-900 dark:text-white">
                            Soy Profesional
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Sincronizá pacientes y controles
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsLoginMenuOpen(false);
                          void signInWithGoogle('patient');
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left transition-colors"
                      >
                        <User className="w-4 h-4 text-sky-400 shrink-0" />
                        <div>
                          <span className="block text-xs font-bold text-slate-900 dark:text-white">
                            Soy Paciente
                          </span>
                          <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                            Ver mis mediciones y evolución
                          </span>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* Botón de alternancia Modo Claro / Oscuro */}
          <button
            type="button"
            onClick={toggleTheme}
            className="p-1.5 rounded-xl border border-slate-300 dark:border-slate-700/60 bg-slate-100/85 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:text-brand-500 dark:hover:text-brand-400 transition-colors shadow-sm"
            title={theme === 'dark' ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
            aria-label="Alternar tema claro/oscuro"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-600" />
            )}
          </button>

          {(!isFirebaseAvailable || hideAuthControls) && (
            <div className="hidden xs:flex items-center gap-1 text-[10px] text-emerald-400/90 font-medium bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
              <ShieldCheck className="w-3 h-3" />
              <span>Privado</span>
            </div>
          )}

          <span
            className="text-[10px] font-mono font-medium text-slate-500 dark:text-slate-400 bg-slate-100/85 dark:bg-slate-800/80 px-2 py-0.5 rounded-full border border-slate-300 dark:border-slate-700/60"
            title={`Versión: v${__APP_VERSION__}`}
          >
            v{__APP_VERSION__}
          </span>
        </div>
      </div>
    </header>
  );
};
