/**
 * UGC product reference: server-side gate for the create action, run BEFORE
 * any credit is charged. The browser only sends a product id plus the user's
 * choices; everything else (keys, URLs, analysis, block status) comes from
 * the owner's stored row.
 */
import { resolveUserImages } from "@/lib/references/validate";
import { analyzeUploadedProduct } from "./analyze-upload";
import { cleanBriefText, isProductInteraction } from "./composite-prompt";
import { initialGenerationProduct } from "./generation";
import { PRODUCT_NAME_MAX } from "./photo-rules";
import { getOwnProductReference, productImageUrl, productReferenceView, touchProductReference } from "./store";
import type { GenerationProductReference, WorkflowProductPayload } from "./types";

export type ProductCreateInput = {
  productId: string;
  /** null/absent = Auto (the detected pose). */
  interaction?: string | null;
  name?: string | null;
  endCard?: boolean;
  /** 3D product shots; only an explicit false turns them off. */
  shots?: boolean;
};

export type PreparedProduct =
  | { ok: true; generationProduct: GenerationProductReference; payload: WorkflowProductPayload }
  | { ok: false; error: string };

export async function prepareGenerationProduct(userId: string, input: ProductCreateInput): Promise<PreparedProduct> {
  const productId = typeof input?.productId === "string" ? input.productId.trim() : "";
  if (!productId) return { ok: false, error: "Pick a product or remove it." };
  let row = await getOwnProductReference(userId, productId);
  if (!row) return { ok: false, error: "That product is no longer available. Upload its photo again." };

  // Not checked yet (our outage at upload time): try once more now. If it's
  // still unavailable the workflow checks again before any paid image call.
  if (!row.analysis) {
    const retried = await analyzeUploadedProduct({ userId, objectKey: row.object_key, angleKeys: row.angle_object_keys, name: row.name });
    if (!retried.ok) return retried;
    row = (await getOwnProductReference(userId, productId)) ?? row;
  }

  const stored = await resolveUserImages(userId, [row.object_key, ...row.angle_object_keys].map((objectKey) => ({ objectKey, url: "" })));
  if (!stored.ok) return { ok: false, error: "Your product photo is missing or expired. Upload it again." };

  const view = productReferenceView(row);
  if (view.blocked) {
    return { ok: false, error: view.issues.find((issue) => issue.severity === "blocking")?.message ?? "This product can't be used. Upload a different photo." };
  }

  const chosen = isProductInteraction(input.interaction) ? input.interaction : null;
  const interaction = chosen ?? view.suggestedInteraction;
  const name = cleanBriefText(input.name, PRODUCT_NAME_MAX) || view.name;
  const imageUrl = productImageUrl(row.object_key);
  const angleUrls = row.angle_object_keys.map(productImageUrl);
  const endCard = input.endCard === true;
  const shots = input.shots !== false;

  // Remember the user's choices for "Recent products"; never blocks a video.
  await touchProductReference(userId, row.id, { name, interaction: chosen }).catch((error: unknown) => {
    console.warn("[ugc-product] could not update product", { message: error instanceof Error ? error.message : String(error) });
  });

  return {
    ok: true,
    generationProduct: initialGenerationProduct({ row, imageUrl, angleUrls, interaction, name, endCard, shots }),
    payload: { productId: row.id, name, interaction, imageUrl, angleUrls, endCard, shots },
  };
}
