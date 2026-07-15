import { rasterizePdfPageToImage } from "./rasterizePdf.js";
import logger from "../logger.js";

// Every formState path that can hold an uploaded file. Keep this in sync
// with the assetMap in template.js — it's the same set of fields.
const ASSET_PATHS = [
	["passport_photo"],
	["signature"],
	["id_doc"],
	["utility_bill"],
	["joint", "passport_photo"],
	["joint", "signature"],
	["joint", "id_doc"],
	["joint", "utility_bill"],
	["nok1", "passport_photo"],
	["nok1", "id_doc"],
	["nok2", "passport_photo"],
	["nok2", "id_doc"],
	["minor", "passport_photo"],
	["minor", "birth_certificate"],
];

function getAt(obj, path) {
	return path.reduce((node, key) => (node == null ? node : node[key]), obj);
}

function setAt(obj, path, value) {
	let node = obj;
	for (let i = 0; i < path.length - 1; i++) {
		if (node[path[i]] == null) return; // parent object doesn't exist, nothing to set
		node = node[path[i]];
	}
	node[path[path.length - 1]] = value;
}

/**
 * Mutates formState in place: any field that holds a PDF data URI (instead
 * of an image data URI) gets its first page rendered to a PNG data URI, so
 * template.js's <img> boxes work uniformly for every upload type.
 *
 * If rasterization fails for a given file, that field is set to the
 * "[PDF_DOCUMENT]" sentinel so template.js falls back to the placeholder box
 * instead of emitting a broken <img>.
 */
async function rasterizePdfFieldsInFormState(formState) {
	await Promise.all(
		ASSET_PATHS.map(async (path) => {
			const value = getAt(formState, path);
			if (
				typeof value === "string" &&
				value.startsWith("data:application/pdf")
			) {
				const rasterized = await rasterizePdfPageToImage(value);
				if (rasterized) {
					setAt(formState, path, rasterized);
				} else {
					logger.warn(
						{ field: path.join(".") },
						"PDF rasterization failed, falling back to placeholder",
					);
					setAt(formState, path, "[PDF_DOCUMENT]");
				}
			}
		}),
	);
	return formState;
}

export { rasterizePdfFieldsInFormState };
