import React, { useState, useEffect, useRef } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Download,
  Upload,
  RefreshCw,
  HardDrive,
  UserCheck,
  FileSpreadsheet,
  CheckCircle2,
  AlertTriangle,
  Palette,
  Sun,
  Moon,
  Cloud,
  CloudOff,
  Loader2,
  LogIn,
  LogOut,
  User,
} from 'lucide-react';
import {
  db,
  exportBackup,
  exportMeasurementsCSV,
  getProfessionalProfile,
  importBackup,
  resetDatabase,
  saveProfessionalProfile,
} from '../../db';
import { ProfessionalProfile } from '../../types';
import { CsvImportModal } from './CsvImportModal';
import { generateCsvTemplate, downloadCsvFile } from '../../utils/csv';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';

export const SettingsView: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const {
    isFirebaseAvailable,
    user,
    syncStatus,
    lastMigrationResult,
    signInWithGoogle,
    switchRole,
    signOutUser,
  } = useAuth();
  const [profile, setProfile] = useState<ProfessionalProfile>({
    name: '',
    license: '',
    phone: '',
    email: '',
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(true);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const patients = useLiveQuery(() => db.patients.toArray(), []);
  const measurements = useLiveQuery(() => db.measurements.toArray(), []);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    const prof = await getProfessionalProfile();
    setProfile(
      prof ?? {
        name: '',
        license: '',
        phone: '',
        email: '',
      }
    );
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveProfessionalProfile(profile);
    showMessage('Perfil profesional actualizado correctamente.', true);
  };

  const showMessage = (msg: string, success: boolean) => {
    setStatusMessage(msg);
    setIsSuccess(success);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  const handleExportJSON = async () => {
    try {
      const json = await exportBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `antropopopo-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showMessage('Backup JSON descargado con éxito.', true);
    } catch {
      showMessage('Error al exportar backup.', false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const csv = await exportMeasurementsCSV();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `antropopopo-mediciones-${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showMessage('Planilla CSV descargada con éxito.', true);
    } catch {
      showMessage('Error al exportar CSV.', false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        const res = await importBackup(content);
        showMessage(res.message, res.success);
        if (res.success) {
          await loadSettings();
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleReset = async () => {
    const cloudNotice = user
      ? '\n\nNota: Tenés una sesión de Google activa. Los datos en la nube no se borrarán y volverán a sincronizarse si continuás conectado.'
      : '';
    if (
      confirm(
        `¿Borrar todos los datos locales de este dispositivo? Se eliminarán pacientes, mediciones y perfil profesional no exportados.${cloudNotice}`
      )
    ) {
      await resetDatabase();
      await loadSettings();
      showMessage('Todos los datos locales fueron eliminados.', true);
    }
  };

  const syncStatusColorClass =
    syncStatus === 'error'
      ? 'text-rose-400'
      : syncStatus === 'offline-cached'
        ? 'text-amber-400'
        : syncStatus === 'migrating' || syncStatus === 'connecting'
          ? 'text-brand-400'
          : syncStatus === 'synced'
            ? 'text-emerald-400'
            : 'text-slate-500 dark:text-slate-400';

  return (
    <div className="px-4 pt-4 pb-32 sm:px-6 sm:pt-6 lg:pb-12 space-y-5 max-w-lg md:max-w-3xl lg:max-w-5xl mx-auto animate-fade-up">
      {statusMessage && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            isSuccess
              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
          }`}
        >
          {isSuccess ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Grilla 2 columnas en desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
      {/* Cuenta Google y Sincronización Cloud */}
      {isFirebaseAvailable && (
        <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {syncStatus === 'migrating' || syncStatus === 'connecting' ? (
                <Loader2 className="w-5 h-5 text-brand-400 animate-spin" />
              ) : syncStatus === 'offline-cached' || syncStatus === 'error' ? (
                <CloudOff className="w-5 h-5 text-amber-400" />
              ) : (
                <Cloud className="w-5 h-5 text-emerald-400" />
              )}
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Cuenta Google y Sincronización Cloud
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {user
                    ? `Conectado como ${user.email || user.displayName}`
                    : 'Conectá Google para sincronizar tus datos entre dispositivos y habilitar el Portal del Paciente.'}
                </p>
              </div>
            </div>
          </div>

          {user ? (
            <div className="space-y-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs flex items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400 block">
                    Estado de sincronización
                  </span>
                  <span className={`font-semibold ${syncStatusColorClass}`}>
                    {syncStatus === 'synced' && 'Sincronizado en Cloud Firestore'}
                    {syncStatus === 'migrating' && 'Migrando y fusionando datos...'}
                    {syncStatus === 'connecting' && 'Conectando...'}
                    {syncStatus === 'offline-cached' && 'Offline (caché local activa)'}
                    {syncStatus === 'error' && 'Alerta de permisos o sincronización'}
                    {syncStatus === 'local-only' && 'Solo local'}
                  </span>
                  {lastMigrationResult && (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 block mt-0.5">
                      {lastMigrationResult.totalPatients} pacientes ·{' '}
                      {lastMigrationResult.totalMeasurements} mediciones ·{' '}
                      {lastMigrationResult.reportsSynced} portales sincronizados
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchRole('patient')}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 transition-colors"
                >
                  <User className="w-3.5 h-3.5 text-sky-400" />
                  <span>Ir a Portal Paciente</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-rose-500/40 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle('professional')}
              className="w-full py-2.5 px-4 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 font-bold text-xs shadow-md shadow-brand-500/20 flex items-center justify-center gap-2 transition-all"
            >
              <LogIn className="w-4 h-4" />
              <span>Conectar Cuenta de Google (Profesional)</span>
            </button>
          )}
        </div>
      )}

      {/* Perfil del Profesional */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <UserCheck className="w-5 h-5 text-brand-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Perfil Profesional</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Estos datos figuran en los informes que compartís con tus pacientes.
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Nombre y Apellido
            </label>
            <input
              type="text"
              required
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder="Ej. Lic. María Pérez"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Matrícula / Título
              </label>
              <input
                type="text"
                value={profile.license ?? ''}
                onChange={(e) => setProfile({ ...profile, license: e.target.value })}
                placeholder="Ej. MN 12345"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                Teléfono de Contacto
              </label>
              <input
                type="text"
                value={profile.phone ?? ''}
                onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                placeholder="Ej. +54 9 11 ..."
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
              Email Profesional
            </label>
            <input
              type="email"
              value={profile.email ?? ''}
              onChange={(e) => setProfile({ ...profile, email: e.target.value })}
              placeholder="profesional@ejemplo.com"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-brand-500"
            />
          </div>

          <button
            type="submit"
            className="w-full py-2.5 rounded-xl bg-brand-500 hover:bg-brand-400 text-slate-950 font-bold text-xs shadow-md shadow-brand-500/20 transition-all"
          >
            Guardar Perfil
          </button>
        </form>
      </div>
        </div>

        <div className="space-y-5">
      {/* Apariencia / Tema Visual */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-brand-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Apariencia Visual</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Elegí el esquema de colores para usar la aplicación (por defecto Modo Claro).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={() => setTheme('light')}
            className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
              theme === 'light'
                ? 'border-brand-500 bg-brand-500/10 text-brand-400 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <Sun className="w-4 h-4 text-amber-400" />
            <div>
              <span className="text-xs block text-slate-900 dark:text-white font-semibold">Modo Claro</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Principal</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setTheme('dark')}
            className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
              theme === 'dark'
                ? 'border-brand-500 bg-brand-500/10 text-brand-400 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
            }`}
          >
            <Moon className="w-4 h-4 text-indigo-400" />
            <div>
              <span className="text-xs block text-slate-900 dark:text-white font-semibold">Modo Oscuro</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">Alto contraste</span>
            </div>
          </button>
        </div>
      </div>

      {/* Copias de Seguridad y Resguardo */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="w-5 h-5 text-indigo-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Copias de Seguridad y Exportación</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Exportá o restaurá tu historial en formato JSON o CSV en cualquier momento.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleExportJSON}
            className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-all text-center"
          >
            <Download className="w-4 h-4 text-brand-400 shrink-0" />
            <span>Exportar JSON</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-all text-center"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Exportar CSV</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-slate-800/80">
          <button
            onClick={() => setIsCsvModalOpen(true)}
            className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-all text-center"
          >
            <Upload className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Importar CSV</span>
          </button>

          <button
            onClick={() => {
              const template = generateCsvTemplate();
              downloadCsvFile(template, 'plantilla-controles-antropopopo.csv');
            }}
            className="flex items-center justify-center gap-1.5 p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all text-center"
          >
            <Download className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>Plantilla CSV</span>
          </button>
        </div>

        <div>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-all"
          >
            <Upload className="w-4 h-4 text-indigo-400" />
            <span>Restaurar Copia desde Archivo JSON</span>
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept=".json"
            className="hidden"
          />
        </div>
      </div>

      {/* Zona de peligro: Borrar todos los datos locales */}
      <div className="glass-panel p-4 rounded-2xl border border-rose-200 dark:border-rose-900/30 space-y-2">
        <h4 className="text-xs font-bold text-rose-500 dark:text-rose-400">Zona de Riesgo</h4>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Podés eliminar todos los pacientes, mediciones y ajustes de este dispositivo para empezar desde cero.
        </p>
        <button
          onClick={handleReset}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 dark:text-rose-400 border border-rose-500/20 text-xs font-semibold transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Borrar Todos los Datos Locales</span>
        </button>
      </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3 pt-1 text-[11px] text-slate-400 dark:text-slate-500">
        <a href="/privacidad.html" className="hover:text-brand-400 underline-offset-2 hover:underline">
          Política de Privacidad
        </a>
        <span>·</span>
        <a href="/terminos.html" className="hover:text-brand-400 underline-offset-2 hover:underline">
          Términos y Condiciones
        </a>
      </div>

      <CsvImportModal
        isOpen={isCsvModalOpen}
        onClose={() => setIsCsvModalOpen(false)}
        existingPatients={patients ?? []}
        existingMeasurements={measurements ?? []}
        onImportSuccess={() => loadSettings()}
      />
    </div>
  );
};
