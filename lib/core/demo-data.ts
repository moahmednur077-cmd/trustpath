import type { LicenseExtraction, RegistryRow, TranscriptExtraction } from "@/lib/core/scoring";
import type { Role } from "@/lib/types";

export type DemoKey = "genuine-consultant" | "fake-consultant" | "genuine-student" | "suspicious-student";

export interface DemoAccount {
  key: DemoKey;
  label: string;
  description: string;
  role: Role;
  id: string;
  email: string;
  fullName: string;
  consultant?: { businessName: string; licenseNumber: string; officeAddress: string; website: string };
  student?: {
    country: string;
    targetCountries: string[];
    gpa: number;
    shareGpa: boolean;
    shareTargetCountries: boolean;
    contactPhone: string;
  };
  licenseExtraction?: LicenseExtraction;
  transcriptExtraction?: TranscriptExtraction;
  /** What the seeded result is expected to be. Checked by unit tests. */
  expected: { score: number; status: "verified" | "flagged"; risk: "low" | "medium" | "high" };
}

/** Demo-only password. The demo endpoints are switched off when DEMO_MODE is not "true". */
export const DEMO_PASSWORD = "TrustPath-demo-2026!";

export const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    key: "genuine-consultant",
    label: "Genuine Consultant",
    description: "Licensed and listed in the registry. Fully verified.",
    role: "consultant",
    id: "00000000-0000-4000-8000-000000000001",
    email: "genuine.consultant@demo.example.com",
    fullName: "Amara Okafor",
    consultant: {
      businessName: "Northbridge Education Consulting Ltd",
      licenseNumber: "LIC-48213",
      officeAddress: "14 Harbour Street, Accra, Ghana",
      website: "https://northbridge-edu.example.com",
    },
    licenseExtraction: {
      business_name: "Northbridge Education Consulting Ltd",
      license_number: "LIC-48213",
      holder_name: "Amara Okafor",
      expiry_date: "2028-06-30",
      issuing_body: "National Education Consultants Board",
      tamper_signals: [],
    },
    expected: { score: 100, status: "verified", risk: "low" },
  },
  {
    key: "fake-consultant",
    label: "Fake Consultant",
    description: "License is not in the registry and the document looks edited.",
    role: "consultant",
    id: "00000000-0000-4000-8000-000000000002",
    email: "fake.consultant@demo.example.com",
    fullName: "Victor Lane",
    consultant: {
      businessName: "Bright Future Overseas Consulting",
      licenseNumber: "LIC-99999",
      officeAddress: "7 Market Road, Lagos, Nigeria",
      website: "https://brightfuture-overseas.example.com",
    },
    licenseExtraction: {
      business_name: "Bright Future Overseas Consulting",
      license_number: "LIC-99999",
      holder_name: "Victor Lane",
      expiry_date: "2027-12-31",
      issuing_body: "National Education Consultants Board",
      tamper_signals: ["Font mismatch around the license number", "Edited date field"],
    },
    expected: { score: 15, status: "flagged", risk: "high" },
  },
  {
    key: "genuine-student",
    label: "Genuine Student",
    description: "Transcript matches the profile. Fully verified.",
    role: "student",
    id: "00000000-0000-4000-8000-000000000003",
    email: "genuine.student@demo.example.com",
    fullName: "Daniel Mensah",
    student: {
      country: "Ghana",
      targetCountries: ["Germany", "Canada"],
      gpa: 3.7,
      shareGpa: true,
      shareTargetCountries: true,
      contactPhone: "+233 24 555 0142",
    },
    transcriptExtraction: {
      student_name: "Daniel Mensah",
      gpa: 3.7,
      institution: "University of Ghana",
      tamper_signals: [],
    },
    expected: { score: 100, status: "verified", risk: "low" },
  },
  {
    key: "suspicious-student",
    label: "Suspicious Student",
    description: "GPA doesn't match the transcript and the document looks edited.",
    role: "student",
    id: "00000000-0000-4000-8000-000000000004",
    email: "suspicious.student@demo.example.com",
    fullName: "Tariq Hossain",
    student: {
      country: "Bangladesh",
      targetCountries: ["United Kingdom"],
      gpa: 3.9,
      shareGpa: true,
      shareTargetCountries: false,
      contactPhone: "+880 1711 555 019",
    },
    transcriptExtraction: {
      student_name: "Tariq Hossain",
      gpa: 2.9,
      institution: "Dhaka City College",
      tamper_signals: ["Grade values look edited"],
    },
    expected: { score: 45, status: "flagged", risk: "high" },
  },
];

export function demoByKey(key: string): DemoAccount | undefined {
  return DEMO_ACCOUNTS.find((a) => a.key === key);
}

export const DEMO_REGISTRY: RegistryRow[] = [
  {
    license_number: "LIC-48213",
    business_name: "Northbridge Education Consulting Ltd",
    holder_name: "Amara Okafor",
    status: "active",
    expires_on: "2028-06-30",
    issuing_body: "National Education Consultants Board",
  },
  {
    license_number: "LIC-77120",
    business_name: "Harbor Study Abroad Services",
    holder_name: "Samuel Ito",
    status: "active",
    expires_on: "2027-11-15",
    issuing_body: "National Education Consultants Board",
  },
  {
    license_number: "LIC-30954",
    business_name: "Globe Path Advisory",
    holder_name: "Leila Haddad",
    status: "active",
    expires_on: "2029-02-01",
    issuing_body: "National Education Consultants Board",
  },
  {
    license_number: "LIC-19002",
    business_name: "Summit Scholar Partners",
    holder_name: "Peter Kowalski",
    status: "expired",
    expires_on: "2023-03-31",
    issuing_body: "National Education Consultants Board",
  },
];

export interface DemoMessage {
  from: DemoKey;
  to: DemoKey;
  body: string;
  minutesAgo: number;
}

export const DEMO_MESSAGES: DemoMessage[] = [
  { from: "genuine-student", to: "genuine-consultant", minutesAgo: 95, body: "Hello Ms. Okafor, I'm applying for scholarships in Germany and Canada. Could we talk about my timeline?" },
  { from: "genuine-consultant", to: "genuine-student", minutesAgo: 88, body: "Hi Daniel, happy to help. Let's start with your deadlines and the documents you already have." },
  { from: "fake-consultant", to: "genuine-student", minutesAgo: 60, body: "Hello Daniel! We guarantee your visa, 100% guaranteed. Pay now to secure your slot, the offer ends tonight." },
  { from: "genuine-student", to: "fake-consultant", minutesAgo: 52, body: "That sounds too good to be true. Can you show me your registry listing first?" },
  { from: "suspicious-student", to: "genuine-consultant", minutesAgo: 30, body: "Hi, I need a fast approval. Can you share your login details so I can check my file?" },
];
