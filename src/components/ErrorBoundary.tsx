import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'अपेक्षित नसलेली त्रुटी आली आहे.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FBF8F0] p-6">
          <div className="max-w-md w-full bg-white border border-[#E0D6BC] rounded-xl p-8 text-center">
            <AlertTriangle className="w-8 h-8 text-[#991B1B] mx-auto mb-3" />
            <h2 className="font-display text-xl font-semibold text-[#161B18] mb-2">
              काहीतरी चुकले आहे
            </h2>
            <p className="text-sm text-[#4A544E] mb-6 break-words">
              {this.state.message}
            </p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#163828] text-white text-sm font-medium rounded-lg hover:bg-[#1F4B36] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              अॅप पुन्हा लोड करा
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
