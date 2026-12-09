import { z } from "zod";

export const roleSchema = z.enum(["student", "consultant"]);

export const signupSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(8, "Use at least 8 characters."),
  role: roleSchema,
});
export type SignupInput = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Please enter your password."),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const consultantDetailsSchema = z.object({
  businessName: z.string().trim().min(2, "Please enter your business name."),
  licenseNumber: z
    .string()
    .trim()
    .min(4, "Please enter your license number.")
    .regex(/^[A-Za-z0-9\- ]+$/, "Use letters, numbers and dashes only."),
  officeAddress: z.string().trim().min(5, "Please enter your office address."),
  website: z
    .string()
    .trim()
    .min(4, "Please enter your website.")
    .refine((v) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(v), "Please enter a valid website, like example.com."),
});
export type ConsultantDetails = z.infer<typeof consultantDetailsSchema>;

export const studentDetailsSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your full name."),
  country: z.string().trim().min(2, "Please tell us where you live."),
  targetCountries: z.array(z.string().min(2)).min(1, "Pick at least one country."),
  gpa: z.coerce
    .number({ invalid_type_error: "Enter your GPA as a number." })
    .min(0, "GPA can't be below 0.")
    .max(4, "Enter your GPA on a 4.0 scale."),
});
export type StudentDetails = z.infer<typeof studentDetailsSchema>;

export const consentSchema = z
  .object({
    shareGpa: z.boolean().optional(),
    shareTargetCountries: z.boolean().optional(),
  })
  .refine((v) => v.shareGpa !== undefined || v.shareTargetCountries !== undefined, "Nothing to update.");

export const studentConsentInitial = z.object({
  shareGpa: z.boolean(),
  shareTargetCountries: z.boolean(),
});

export const messageSchema = z.object({
  recipientId: z.string().uuid(),
  body: z.string().trim().min(1, "Write a message first.").max(1500, "Messages can be up to 1,500 characters."),
});

export const handshakeSchema = z.object({ otherUserId: z.string().uuid() });

export const demoLoginSchema = z.object({
  key: z.enum(["genuine-consultant", "fake-consultant", "genuine-student", "suspicious-student"]),
});

// ---- LLM output schemas (strict JSON) ----
export const licenseExtractionSchema = z.object({
  business_name: z.string(),
  license_number: z.string(),
  holder_name: z.string().nullish(),
  expiry_date: z.string().nullish(),
  issuing_body: z.string().nullish(),
  tamper_signals: z.array(z.string()).default([]),
});

export const transcriptExtractionSchema = z.object({
  student_name: z.string(),
  gpa: z.number(),
  institution: z.string().nullish(),
  tamper_signals: z.array(z.string()).default([]),
});

export const llmFlagsSchema = z.object({
  flags: z
    .array(
      z.object({
        risk: z.enum(["low", "medium", "high"]),
        kind: z.string(),
        reason: z.string(),
      }),
    )
    .default([]),
});

export const ACCEPTED_MIME = ["image/png", "image/jpeg", "image/webp", "application/pdf"] as const;
export const MAX_FILE_MB = 6;

export const COUNTRIES = [
  "Australia", "Canada", "France", "Germany", "Ireland", "Italy", "Japan", "Netherlands",
  "New Zealand", "Norway", "Singapore", "South Korea", "Spain", "Sweden", "Switzerland",
  "United Kingdom", "United States",
];
