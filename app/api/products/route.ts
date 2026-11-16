import { NextRequest, NextResponse } from "next/server";
import { isPrivileged } from "@/utils/authentication";
import productCreationRequestSchema, { MediaArraySchema } from "@/types/dto/productCreationRequest";
import z from "zod";
import prisma from "@/lib/prisma";
import getPaginationInfo from "@/utils/pageInfoRetrieval";
import { ProductStatus } from "@/app/generated/prisma/enums";
import productUpdateRequestSchema from "@/types/dto/productUpdateRequest";

export async function GET(request : NextRequest) {

    const params = getPaginationInfo(request);

    const isHasPrivilege = await isPrivileged(request, "products:read");

    if (isHasPrivilege) {
        //All product except DELETED
        const totalProducts = await prisma.product.count({
            where : {
                NOT : {
                    status : ProductStatus.DELETED
                }
            }
        });

        const totalPages = Math.ceil(totalProducts / params.pageSize);

        const products = await prisma.product.findMany({
            skip : (params.pageNumber - 1) * params.pageSize,
            take : params.pageSize,
            include : {
                media : true
            },
            where : {
                NOT : {
                    status : ProductStatus.DELETED
                }
            }
        });

        return NextResponse.json(
            {
                message : "Products fetched successfully",
                products : products,
                pagination : {
                    pageNumber : params.pageNumber,
                    pageSize : params.pageSize,
                    totalPages : totalPages,
                    totalCount : totalProducts
                }
            },
            {
                status : 200
            }
        );
    } else {
        //Active products
        const totalProducts = await prisma.product.count(
            {
                where : {
                    status : ProductStatus.ACTIVE
                }
            }
        );

        const totalPages = Math.ceil(totalProducts / params.pageSize);

        const products = await prisma.product.findMany({
            skip : (params.pageNumber - 1) * params.pageSize,
            take : params.pageSize,
            include : {
                media : true
            },
            where : {
                status : ProductStatus.ACTIVE
            }
        });

        return NextResponse.json(
            {
                message : "Products fetched successfully",
                products : products,
                pagination : {
                    pageNumber : params.pageNumber,
                    pageSize : params.pageSize,
                    totalPages : totalPages,
                    totalCount : totalProducts
                }
            },
            {
                status : 200
            }
        );
    }
}

export async function POST(request : NextRequest) {

    const isHasPrivilege = await isPrivileged(request, "products:add");

    if (isHasPrivilege) {

        try{

            const body = await request.json();
            const parsedBody = productCreationRequestSchema.parse(body);

            await prisma.product.create(
                {
                    data : {
                        sku : parsedBody.sku,
                        name : parsedBody.name,
                        altNames : parsedBody.altNames,
                        description : parsedBody.description,
                        stock : parsedBody.stock,
                        status : parsedBody.status,
                        price : parsedBody.price,
                        comparePrice : parsedBody.comparePrice,
                        brand : parsedBody.brand,
                        model : parsedBody.model,
                        media : {
                            create : parsedBody.media
                        }
                    }
                }
            );

            return NextResponse.json(
                { message: "Product created successfully" }, 
                { status: 201 }
            );
            
        }catch (error) {
            
            if (error instanceof z.ZodError) {
                return NextResponse.json(
                    { message: error.issues[0].message ?? "Invalid input" }, 
                    { status: 400 }
                );
            }

            return NextResponse.json(
                { message: "internal server error" }, 
                { status: 500 }
            );
        }

    }else {
        return NextResponse.json({ message: "You do not have the privilege to add products." }, { status: 403 });
    }

}

export async function DELETE(request : NextRequest) {

    const isHasPrivilege = await isPrivileged(request, "products:delete");

    if (!isHasPrivilege) {
        return NextResponse.json({ message: "You do not have the privilege to delete products." }, { status: 403 });
    }

    const id = request.nextUrl.searchParams.get("id");

    if (id == null || id === "") {
        return NextResponse.json({ message: "Product ID is required for deletion." }, { status: 400 });
    }

    try {
        const existingProduct = await prisma.product.findUnique({
            where: {
                id: id 
            }
        });

        if (existingProduct == null) {
            return NextResponse.json({ message: "Product not found." }, { status: 404 });
        }

        await prisma.product.update(
            {
                where: {
                    id: id
                },
                data: {
                    status: ProductStatus.DELETED
                }
            }
        );

        return NextResponse.json(
            { message: "Product deleted successfully." }, 
            { status: 200 }
        );
        
    } catch (error) {
        return NextResponse.json(
            { message: "internal server error" }, 
            { status: 500 }
        );
    }
}

export async function PUT(request : NextRequest) {

    const isHasPrivilege = await isPrivileged(request, "products:update");

    if (!isHasPrivilege) {
        return NextResponse.json({ message: "You do not have the privilege to update products." }, { status: 403 });
    }

    const id = request.nextUrl.searchParams.get("id");

    if (id == null || id === "") {
        return NextResponse.json({ message: "Product ID is required for update." }, { status: 400 });
    }

    try {
        const body = await request.json();
        const parsedBody = productUpdateRequestSchema.parse(body);

        const existingProduct = await prisma.product.findUnique({
            where: {
                id: id 
            }
        });

        if (existingProduct == null) {
            return NextResponse.json({ message: "Product not found." }, { status: 404 });
        }

        if(existingProduct.status == ProductStatus.DELETED){
            return NextResponse.json({ message: "Product has been deleted." }, { status: 404 });
        }

        await prisma.product.update(
            {
                where: {
                    id: id
                },
                data: {
                    sku: parsedBody.sku || existingProduct.sku,
                    name: parsedBody.name || existingProduct.name,
                    altNames: parsedBody.altNames || existingProduct.altNames,
                    description: parsedBody.description || existingProduct.description,
                    stock: parsedBody.stock || existingProduct.stock,
                    status: parsedBody.status || existingProduct.status,
                    price: parsedBody.price || existingProduct.price,
                    comparePrice: parsedBody.comparePrice || existingProduct.comparePrice,
                    brand: parsedBody.brand || existingProduct.brand,
                    model: parsedBody.model || existingProduct.model,
                }
            }
        );

        if(parsedBody.media != null && parsedBody.media.length > 0){

            const parseMediaArray = MediaArraySchema.parse(parsedBody.media);

            await prisma.media.deleteMany({
                where: {
                    productId : id
                },
            });

            await prisma.product.update({
                where: {
                    id: id
                },
                data: {
                    media: {
                        create: parseMediaArray
                    }
                }
            });
        }

        return NextResponse.json(
            { message: "Product updated successfully." }, 
            { status: 200 }
        );
        
    } catch (error) {

        if (error instanceof z.ZodError) {
            return NextResponse.json(
                { message: error.issues[0].message ?? "Invalid input" }, 
                { status: 400 }
            );
        }

        return NextResponse.json(
            { message: "internal server error" }, 
            { status: 500 }
        );
    }
}