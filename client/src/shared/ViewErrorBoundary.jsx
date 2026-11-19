import React from 'react';
import { t } from './t';

export class ViewErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("View Error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 bg-red-50 border border-red-100 rounded-3xl text-red-600 space-y-3 text-center my-6">
          <h3 className="text-lg font-bold">{t('Ocurrió un error al cargar este módulo')}</h3>
          <p className="text-xs font-mono bg-white p-3 rounded-xl border border-red-200">{String(this.state.error)}</p>
          <button onClick={() => this.setState({ hasError: false })} className="px-6 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md hover:bg-red-700">{t('Reintentar')}</button>
        </div>
      );
    }
    return this.props.children;
  }
}
