export function fieldError(errors: Record<string, string>, key: string) {
  return (
    errors[key] ??
    Object.entries(errors).find(([path]) => path.startsWith(key + '[') || path.startsWith(key + '.'))?.[1]
  );
}
export function FieldError({ message }: { message?: string }) {
  return message ? (
    <small className="studio-error" role="alert">
      {message}
    </small>
  ) : null;
}
