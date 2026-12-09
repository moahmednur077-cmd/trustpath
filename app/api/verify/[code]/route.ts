import { ApiError, handle } from "@/lib/server/api";
import { getPublicProof } from "@/lib/server/handshake";

/** Public. Names, badges and date only. */
export const GET = handle<{ code: string }>(
  async ({ params }) => {
    const proof = await getPublicProof(params.code);
    if (!proof) throw new ApiError(404, "We couldn't find that handshake.");
    return {
      code: proof.code,
      createdAt: proof.createdAt,
      student: { name: proof.student.name },
      consultant: { name: proof.consultant.name, businessName: proof.consultant.businessName },
    };
  },
  { auth: false },
);
