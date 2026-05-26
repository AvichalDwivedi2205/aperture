import type { Id } from "@/convex/_generated/dataModel";

export type ApplyFormState = {
  name: string;
  email: string;
  phone: string;
  location: string;
  linkedinUrl: string;
  githubUrl: string;
  portfolioUrl: string;
  availability: string;
  knockout: string;
  coverNote: string;
};

export type UploadResponse = {
  storageId: Id<"_storage">;
};
