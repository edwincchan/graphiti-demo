export type Episode = {
  name: string;
  body: string;
  referenceTime: string;
};

export const episodes: Episode[] = [
  {
    name: "Acme account opened",
    body: "Acme started on the Starter plan. Jordan Lee is Acme's account owner.",
    referenceTime: "2025-01-10T09:00:00Z",
  },
  {
    name: "Acme upgrade",
    body: "Acme's current plan is Pro. Acme's previous Starter plan ended.",
    referenceTime: "2025-03-15T14:00:00Z",
  },
  {
    name: "Acme owner change",
    body: "Priya Shah replaced Jordan Lee as Acme's account owner.",
    referenceTime: "2025-04-01T10:00:00Z",
  },
];
