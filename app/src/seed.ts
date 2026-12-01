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
    body: "Acme upgraded from the Starter plan to the Pro plan.",
    referenceTime: "2025-03-15T14:00:00Z",
  },
  {
    name: "Acme owner change",
    body: "Priya Shah replaced Jordan Lee as Acme's account owner.",
    referenceTime: "2025-04-01T10:00:00Z",
  },
  {
    name: "Acme renewal",
    body: "Acme renewed its Pro plan for another year.",
    referenceTime: "2025-06-01T12:00:00Z",
  },
  {
    name: "Acme support request",
    body: "Priya Shah asked for SSO setup help for Acme.",
    referenceTime: "2025-06-10T16:00:00Z",
  },
];
