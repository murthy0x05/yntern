export function homePath(roles: string[]): "/recruiter" | "/candidate" {
  return roles.includes("recruiter") ? "/recruiter" : "/candidate";
}
