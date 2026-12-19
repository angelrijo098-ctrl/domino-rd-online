import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'Ocurrió un error inesperado.',
    };
  }

  public componentDidCatch(error: Error) {
    console.error('App error boundary caught:', error);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#061f15] text-[#f8f5ec] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-[#0b3d28]/80 border border-[#d4a948]/35 rounded-xl p-8 text-center">
            <h1 className="font-display text-3xl text-[#e6c26e] mb-3">
              Algo salió mal en la mesa
            </h1>
            <p className="text-sm text-[#f8f5ec]/80 mb-6">
              Hubo un problema al cargar los datos. Puedes recargar la aplicación para continuar jugando.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-6 py-2.5 bg-[#d4a948] text-[#061f15] font-semibold text-sm rounded-lg hover:bg-[#e6c26e] transition-colors cursor-pointer"
            >
              Recargar juego
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
