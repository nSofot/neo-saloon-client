import { MediaLocation, MediaType } from "@/app/generated/prisma/enums";
import prisma from "@/lib/prisma";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";

export function isValidFile(file: FormDataEntryValue | null): boolean {
	if (!file || !(file instanceof File)) {
		return false;
	}

	//check file size is less than 50MB
	if (file.size > 50 * 1024 * 1024) {
		return false;
	}

	const isImage = file.type.startsWith("image/");
	const isPdf = file.type === "application/pdf";

	return isImage || isPdf;
}

export const supabase = createClient(
	process.env.NEXT_PUBLIC_SUPABASE_URL || "",
	process.env.SUPABASE_SECRET_KEY || "",
	{
		auth: {
			autoRefreshToken: false,
			persistSession: false,
		},
	},
);

export function getMediaType(file: File): MediaType {
	if (file.type.startsWith("image/")) {
		return MediaType.IMAGE;
	} else if (file.type === "application/pdf") {
		return MediaType.PDF;
	} else if (file.type.startsWith("video/")) {
		return MediaType.VIDEO;
	} else {
		throw new Error("Unknown media type");
	}
}

export async function uploadFileToSupabase(file: File) {
	if (!isValidFile(file)) {
		throw new FileUploadError("Invalid file type or size.");
	}

	const uniqueFileName = randomUUID() + "-" + (file as File).name;

	try {
		await supabase.storage.from("media").upload(uniqueFileName, file as File, {
			contentType: (file as File).type,
			upsert: false,
		});
	} catch (error) {
		if (error instanceof Error) {
			throw new FileUploadError("Error uploading file to Supabase: " + error.message);
		}
		throw new FileUploadError("Error uploading file to Supabase");
	}

	try {
		const media = await prisma.media.create({
			data: {
				url: uniqueFileName,
				location: MediaLocation.SUPABASE,
				type: getMediaType(file as File),
			},
		});

        
		return media;
	} catch (error) {
		if (error instanceof Error) {
			throw new FileUploadError(
				"Error creating media record in database: " + error.message,
			);
		}
	}

	
}

export class FileUploadError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "File Uploading Failed to Supabase";
	}
}

