export const textSizes = ["standard", "large", "largest"] as const;
export type TextSize = (typeof textSizes)[number];
export const accountTabs = {
  profile: "Profile",
  security: "Password and sign-ins",
  settings: "Settings",
} as const;
export type AccountTab = keyof typeof accountTabs;
export const tabHref = (tab: AccountTab) =>
  tab === "profile" ? "/account" : "/account?tab=" + tab;
