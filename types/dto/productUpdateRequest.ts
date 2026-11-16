import { MediaType, ProductStatus } from "@/app/generated/prisma/enums";
import z from "zod";

const ProductsStatusEnum = z.enum(ProductStatus);
const MediaTypeEnum = z.enum(MediaType);

export const productUpdateRequestSchema = z.object({
    sku: z.string().max(50).optional(),
    name: z.string().max(100).optional(),
    altNames: z.array(z.string().max(100)).optional(),
    description: z.string().optional(),
    stock: z.number().int().min(0).optional(),
    status: ProductsStatusEnum.optional(),
    price: z.number().min(0),
    comparePrice: z.number().min(0).optional(),
    brand: z.string().max(100).optional(),
    model: z.string().max(100).optional(),
    media: z.array(
        z.object({
            url: z.url(),
            type: MediaTypeEnum
        })
    ).optional()
})

export default productUpdateRequestSchema;

export type ProductUpdateRequest = z.infer<typeof productUpdateRequestSchema>;