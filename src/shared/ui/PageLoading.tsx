export function PageLoading({ message = 'Loading page…', screen = false }: { message?: string; screen?: boolean }) {
  return <div className={`ik-state${screen ? ' ik-state--screen' : ''}`} role="status" aria-live="polite" aria-busy="true"><span className="ik-spinner" aria-hidden="true"/><p>{message}</p></div>;
}
