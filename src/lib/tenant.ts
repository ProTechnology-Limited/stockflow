import { requireUser } from "@/lib/auth";
export async function requireBusiness() {
  const user = await requireUser();
  if (!user.businessId) throw new Error("This account is not attached to a business.");
  return { user, businessId: user.businessId };
}
