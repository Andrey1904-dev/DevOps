// The full Academy and legacy guest profile keep the original browser keys.
let suffix = "";
export function useProfileKeys(id: string) {
  suffix = ":" + id;
}
export const profileKey = (key: string) => key + suffix;
