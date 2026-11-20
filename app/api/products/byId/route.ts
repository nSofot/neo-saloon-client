import { ProductStatus } from "@/app/generated/prisma/enums";
import prisma from "@/lib/prisma";
import { isPrivileged } from "@/utils/authentication";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request : NextRequest) {

    const id = request.nextUrl.searchParams.get("id");

    if (id == null || id === "") {
        return NextResponse.json({ message: "Product ID is required." }, { status: 400 });
    }

    try {
        const product = await prisma.product.findUnique({
            where: {
                id: id 
            }
        });


        if (product == null) {
            return NextResponse.json({ message: "Product not found." }, { status: 404 });
        }

        if (product.status === ProductStatus.DELETED) {
            return NextResponse.json({ message: "Product is deleted." }, { status: 404 });
        }

        if (product.status === ProductStatus.INACTIVE) {
            const isHasPrivilege = await isPrivileged(request, "products:read");

            if (!isHasPrivilege) {
                return NextResponse.json({ message: "You do not have the privilege to read inactive products." }, { status: 403 });
            }
        }

        return NextResponse.json({ product }, { status: 200 });

    } catch (error) {
        return NextResponse.json({ message: "internal server error" }, { status: 500 });
    }
}