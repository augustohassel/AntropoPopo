import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Copy,
  Check,
  MessageSquare,
  Shield,
  Lock,
  Mail,
  Cloud,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { Measurement, Patient, ProfessionalProfile } from '../../types';
import { createShareableLink } from '../../utils/crypto';
import { useAuth } from '../../context/AuthContext';
import { isValidEmail } from '../../db/repositories/antropo-repository.interface';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  patient: Patient;
  measurements: Measurement[];
  professional?: ProfessionalProfile;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  patient,
  measurements,
  professional,
}) => {
  const { user, role } = useAuth();
  const hasGooglePortalAccess = Boolean(
    user && role === 'professional' && patient.email && isValidEmail(patient.email)
  );

  const [copiedPortal, setCopiedPortal] = useState(false);
  const [copiedLegacy, setCopiedLegacy] = useState(false);
  const [shareUrl, setShareUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [showLegacySection, setShowLegacySection] = useState(!hasGooglePortalAccess);

  const appPortalUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://antropo.hasselpunk.com/';

  React.useEffect(() => {
    if (isOpen) {
      setShowLegacySection(!hasGooglePortalAccess);
    }
  }, [isOpen, hasGooglePortalAccess]);

  React.useEffect(() => {
    if (!isOpen || !showLegacySection) return;
    let cancelled = false;

    const buildLegacyLink = async () => {
      setError(null);
      try {
        const payload = {
          patient: {
            id: patient.id,
            name: patient.name,
            sex: patient.sex,
            birthDate: patient.birthDate,
            isAthlete: patient.isAthlete,
            primaryFatMethod: patient.primaryFatMethod,
          },
          professional,
          measurements: measurements.map((m) => ({
            id: m.id,
            date: m.date,
            protocol: m.protocol,
            finals: m.finals,
            notes: m.notes,
            formulaVersion: m.formulaVersion,
          })),
          exportedAt: new Date().toISOString(),
        };

        const link = await createShareableLink(payload, patient.pin);
        if (!cancelled) {
          setShareUrl(link);
        }
      } catch {
        if (!cancelled) {
          setError('Error al generar el enlace seguro.');
        }
      }
    };

    void buildLegacyLink();
    return () => {
      cancelled = true;
    };
  }, [isOpen, showLegacySection, patient, measurements, professional]);

  if (!isOpen) return null;

  const shareTextOrWhatsApp = async (text: string, url: string) => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Resultados Antropometría - ${patient.name}`,
          text,
          url,
        });
        return;
      } catch {
        // Fallback a WhatsApp
      }
    }

    const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  };

  const handleCopyPortalUrl = async () => {
    await navigator.clipboard.writeText(appPortalUrl);
    setCopiedPortal(true);
    setTimeout(() => setCopiedPortal(false), 2500);
  };

  const handleSharePortalInvite = async () => {
    const text = `Hola ${patient.name}! Ya tenés tus resultados actualizados de antropometría en AntropoPopo. Ingresá en modo "Soy Paciente" con tu cuenta de Google (${patient.email}):\n\n${appPortalUrl}`;
    await shareTextOrWhatsApp(text, appPortalUrl);
  };

  const handleCopyLegacy = async () => {
    if (!shareUrl) return;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLegacy(true);
    setTimeout(() => setCopiedLegacy(false), 2500);
  };

  const handleNativeShareLegacy = async () => {
    if (!shareUrl) return;
    const text = `Hola ${patient.name}! Acá tenés tus resultados de antropometría y composición corporal en AntropoPopo. Tu PIN de acceso es: ${patient.pin}\n\n${shareUrl}`;
    await shareTextOrWhatsApp(text, shareUrl);
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 dark:bg-slate-950/80 backdrop-blur-sm animate-fade-up">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-brand-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Compartir con {patient.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. Acceso por Portal del Paciente (Google Sign-In) */}
        {hasGooglePortalAccess ? (
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-3 text-xs">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold">
              <Cloud className="w-4 h-4 shrink-0" />
              <span>Acceso al Portal con Google habilitado</span>
            </div>
            <p className="text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
              Los controles de <strong>{patient.name}</strong> se sincronizan automáticamente en la nube. Al ingresar a la app como <strong>Paciente</strong> con su cuenta de Google verá todo su historial siempre actualizado sin necesitar PIN.
            </p>
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-50/90 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-[11px] text-brand-600 dark:text-brand-300 font-mono">
              <Mail className="w-3.5 h-3.5 shrink-0 text-brand-400" />
              <span className="truncate">{patient.email}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyPortalUrl}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-all"
              >
                {copiedPortal ? (
                  <Check className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedPortal ? 'URL Copiada' : 'Copiar URL App'}</span>
              </button>

              <button
                type="button"
                onClick={handleSharePortalInvite}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 transition-all"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Avisar por WhatsApp</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
            <p className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-brand-400" />
              <span>¿Querés que acceda con su cuenta de Google?</span>
            </p>
            <p className="leading-relaxed">
              {!user
                ? 'Conectá tu cuenta de Google en el encabezado y cargá el email en la ficha del paciente para habilitarle el Portal del Paciente siempre actualizado.'
                : 'Editá la ficha de este paciente desde la lista y cargá su correo de Google para habilitar el acceso automático al Portal del Paciente.'}
            </p>
          </div>
        )}

        {/* 2. Enlace Cifrado Legado (#import=... + PIN) */}
        <div className="space-y-3 pt-1">
          {hasGooglePortalAccess && (
            <button
              type="button"
              onClick={() => setShowLegacySection((prev) => !prev)}
              className="w-full flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 py-1.5 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/60 transition-colors"
            >
              <span className="flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-brand-400" />
                <span>Alternativa offline: Enlace cifrado con PIN</span>
              </span>
              {showLegacySection ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          )}

          {showLegacySection && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs space-y-2 text-slate-700 dark:text-slate-300">
                <div className="flex items-center gap-1.5 text-brand-400 font-semibold">
                  <Shield className="w-4 h-4" />
                  <span>Enlace cifrado offline (AES-GCM + PIN)</span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Los datos van comprimidos dentro del enlace y cifrados con el PIN del paciente. Ideal como respaldo sin cuenta de Google o sin conexión.
                </p>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200 dark:border-slate-800/80">
                  <span className="text-slate-500 dark:text-slate-400">PIN asignado al paciente:</span>
                  <span className="font-mono font-bold text-sm text-brand-600 dark:text-brand-300 bg-white dark:bg-slate-900 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-800">
                    {patient.pin}
                  </span>
                </div>
              </div>

              {error ? (
                <p className="text-xs text-rose-500 dark:text-rose-400">{error}</p>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                      Enlace Seguro Generado:
                    </label>
                    <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-950 p-2 rounded-xl border border-slate-200 dark:border-slate-800">
                      <input
                        type="text"
                        readOnly
                        value={shareUrl}
                        className="bg-transparent text-xs text-slate-700 dark:text-slate-300 font-mono flex-1 focus:outline-none select-all overflow-hidden text-ellipsis"
                      />
                      <button
                        type="button"
                        onClick={handleCopyLegacy}
                        className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white shrink-0"
                        title="Copiar enlace"
                      >
                        {copiedLegacy ? (
                          <Check className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCopyLegacy}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-900 dark:text-white transition-all"
                    >
                      {copiedLegacy ? (
                        <Check className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>{copiedLegacy ? 'Copiado!' : 'Copiar Link'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleNativeShareLegacy}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold text-white shadow-lg shadow-emerald-600/25 transition-all"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>WhatsApp / Enviar</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
