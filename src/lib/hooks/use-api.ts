import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { ApiError, callApi } from "@/lib/api";
import { useAuth } from "@/lib/hooks/useAuth";

type Answer<T> = {
  user: User;
  path: string;
  attempt: number;
  data: T | undefined;
  error: string;
};

export function useApi<T>(path: string): {
  data: T | undefined;
  error: string;
  retry: () => void;
} {
  const { user } = useAuth();
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState<Answer<T> | null>(null);

  useEffect(() => {
    if (!user) return;
    let isCurrent = true;
    const store = (data: T | undefined, error: string) => {
      if (isCurrent) setAnswer({ user, path, attempt, data, error });
    };
    callApi<T>(user, path).then(
      (data) => store(data, ""),
      (error) =>
        store(
          undefined,
          // Firebase can also fail here, and its text is not for the person.
          error instanceof ApiError
            ? error.message
            : "Something went wrong. Try again.",
        ),
    );
    return () => {
      isCurrent = false;
    };
  }, [user, path, attempt]);

  // An old answer can be of another account. The page must not show it, also not for a short time.
  const isCurrentAnswer =
    answer !== null &&
    answer.user === user &&
    answer.path === path &&
    answer.attempt === attempt;

  return {
    data: isCurrentAnswer ? answer.data : undefined,
    error: isCurrentAnswer ? answer.error : "",
    retry: () => setAttempt((previous) => previous + 1),
  };
}
