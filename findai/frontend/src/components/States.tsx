export default function LoadingState({ message = 'Loading...' }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <div className="w-8 h-8 border-4 border-ops-600 border-t-amber-400 rounded-full animate-spin" />
      <p className="mt-3 text-xs font-mono uppercase tracking-wider text-slate-500">{message}</p>
    </div>
  );
}

export function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-ops-700 flex items-center justify-center mb-3">
        <span className="text-2xl text-slate-500">?</span>
      </div>
      <p className="text-slate-400 text-sm max-w-xs">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mb-3">
        <span className="text-2xl">!</span>
      </div>
      <p className="text-red-400 text-sm max-w-xs">{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-4 px-4 py-2 text-sm bg-amber-400 text-ops-950 rounded-lg hover:bg-amber-300">
          Retry
        </button>
      )}
    </div>
  );
}
