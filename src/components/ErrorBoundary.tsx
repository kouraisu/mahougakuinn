import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const msg = error instanceof Error ? error.message : String(error ?? '不明なエラー');
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: unknown) {
    console.error('[星灯の魔導学院] 描画エラー:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="fixed inset-0 flex items-center justify-center bg-[#1F1A16] p-6 text-[#F6EFE0]">
          <div className="parchment-panel max-w-md w-full rounded-2xl p-6 text-center">
            <h1 className="font-display text-xl font-bold text-[#2B2118]">
              画面の読み込みに失敗しました
            </h1>
            <p className="mt-2 text-xs text-[#5E4932] leading-relaxed">
              ブラウザの WebGL 設定や拡張機能によって起動が妨げられた可能性があります。
              ハードウェアアクセラレーションを有効にするか、Chrome / Edge 最新版で開き直してください。
            </p>
            {this.state.message && (
              <p className="mt-3 rounded-lg bg-[#EAE0CA] p-2 text-[11px] font-mono text-[#6B543B] break-all">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 w-full py-2.5 rounded-lg bg-[#B8892B] hover:bg-[#9E7320] text-[#FFFDF7] font-bold text-sm cursor-pointer"
            >
              再読み込みする
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
