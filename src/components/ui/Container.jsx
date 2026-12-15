export function Container({ children, className = "" }) {
  return (
    <div className={`mx-auto w-(--content-width) ${className}`}>
      {children}
    </div>
  );
}
