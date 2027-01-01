// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function useApi<T>(path: string): {
  data: T | undefined;
  error: string;
  retry: () => void;
} {
  throw new Error("not implemented");
}
