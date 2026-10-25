import { z } from "zod";
export const products = [
  "Restaurant POS",
  "HR Management (concept)",
  "Retail POS (concept)",
  "Hotel Management (concept)",
  "Gym Management (concept)",
  "Inventory Management (concept)",
  "Future business solutions",
  "General enquiry",
] as const;
export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(100),
  email: z
    .string()
    .trim()
    .max(254)
    .pipe(z.email("Please enter a valid work email.")),
  company: z.string().trim().min(2, "Please enter your company name.").max(150),
  phone: z
    .string()
    .trim()
    .max(30)
    .refine(
      (v) => !v || /^[+\d\s().-]{7,30}$/.test(v),
      "Please enter a valid phone number.",
    )
    .optional()
    .default(""),
  product: z.enum(products),
  message: z
    .string()
    .trim()
    .min(10, "Please tell us a little more (at least 10 characters).")
    .max(3000),
  website: z.string().max(200).optional().default(""),
});
export type ContactInput = z.infer<typeof contactSchema>;
export const setupMessage =
  "Demo requests are not connected yet. Your details have not been sent or saved. Please check back once our contact service is available.";
