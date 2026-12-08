import { Component, ErrorInfo, ReactNode } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      message: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsedMessage = error.message || 'Une erreur inattendue est survenue.';
    let isQuotaError = false;

    try {
      const parsed = JSON.parse(error.message) as { error?: string; path?: string };
      if (parsed && typeof parsed.error === 'string') {
        parsedMessage = parsed.error;
      }
    } catch {
      // Not JSON-formatted; keep raw message
    }

    if (
      parsedMessage.includes('Quota exceeded') ||
      parsedMessage.includes('Free daily')
    ) {
      isQuotaError = true;
    }

    return {
      hasError: true,
      message: parsedMessage,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

    return (
      <div className="min-h-screen bg-[#FAF7F2] text-[#1A1410] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-[#EFE8DC] border border-[#1A1410]/15 rounded-xl p-8 space-y-5 shadow-lg">
          <p className="text-xs tracking-[0.14em] text-[#9E7B42] font-semibold">
            Maison TALLIT · Service Atelier
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#1A1410]">
            {this.state.isQuotaError
              ? 'Limite quotidienne atteinte'
              : 'Interruption momentanée'}
          </h1>
          <p className="text-sm leading-relaxed text-[#6B5E51]">
            {this.state.isQuotaError
              ? 'Le quota gratuit quotidien de la base de données est atteint. Il sera réinitialisé demain (minuit heure du Pacifique).'
              : 'Une opération avec la base de données n’a pas pu aboutir. Vous pouvez recharger la page pour continuer.'}
          </p>

          {this.state.isQuotaError && (
            <a
              href={upgradeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-xs font-semibold text-[#9E7B42] underline underline-offset-4"
            >
              Consulter la console Firebase Firestore
            </a>
          )}

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() =>
                this.setState({ hasError: false, message: '', isQuotaError: false })
              }
              className="px-5 py-2.5 text-xs font-medium bg-[#1A1410] text-[#FAF7F2] rounded-md hover:bg-[#9E7B42] transition-colors cursor-pointer"
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-xs font-medium bg-white border border-[#1A1410]/20 text-[#1A1410] rounded-md hover:bg-[#FAF7F2] transition-colors cursor-pointer"
            >
              Recharger la boutique
            </button>
          </div>
        </div>
      </div>
    );
  }
}
