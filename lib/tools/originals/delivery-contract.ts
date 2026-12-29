export const DELIVERY_RULES_VERSION = "1.2";

export type DeliveryCheck = {
  id: string;
  result: "pass" | "review" | "fail" | "unchecked";
  value?: string | number;
};

export type DeliveryFileReport = {
  name: string;
  bytes: number;
  sha256: string;
  kind: string;
  checks: DeliveryCheck[];
  suggestedFile?: { name: string; mime: string };
};
