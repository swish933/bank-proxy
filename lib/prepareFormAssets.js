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

// Every corporate-form formState path that can hold an uploaded file. Keep
// this in sync with the assetMap in corporateTemplate.js.
const CORPORATE_ASSET_PATHS = [
	["d1", "passport_photo"],
	["d1", "id_doc"],
	["d1", "signature"],
	["d2", "passport_photo"],
	["d2", "id_doc"],
	["d2", "signature"],
	["mandate_directorSignature"],
	["mandate_secretarySignature"],
	["mandate_companySeal"],
	["resolution_sig_a_signature"],
	["resolution_sig_b_signature"],
	["resolution_sig_c_signature"],
	["resolution_sig_d_signature"],
	["resolution_sig_e_signature"],
	["resolution_sig_f_signature"],
	["resolution_secretary_signature"],
	["resolution_director_signature"],
	["resolution_seal"],
	["memorandum_account_holder_signature"],
	["memorandum_joint_holder_signature"],
	["aml_completed_by_signature"],
	["visitation_officer_signature"],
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
 * Mutates formState in place: for every given path, any field that holds a
 * PDF data URI (instead of an image data URI) gets its first page rendered
 * to a PNG data URI, so the templates' <img> boxes work uniformly for every
 * upload type.
 *
 * If rasterization fails for a given file, that field is set to the
 * "[PDF_DOCUMENT]" sentinel so the template falls back to the placeholder
 * box instead of emitting a broken <img>.
 *
 * @param {object} formState
 * @param {string[][]} paths - list of formState key-paths that may hold a file
 */
async function rasterizePdfFieldsAtPaths(formState, paths) {
	await Promise.all(
		paths.map(async (path) => {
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

/** Rasterizes all individual-form file fields (see ASSET_PATHS). */
async function rasterizePdfFieldsInFormState(formState) {
	return rasterizePdfFieldsAtPaths(formState, ASSET_PATHS);
}

/** Rasterizes all corporate-form file fields (see CORPORATE_ASSET_PATHS). */
async function rasterizeCorporatePdfFieldsInFormState(formState) {
	return rasterizePdfFieldsAtPaths(formState, CORPORATE_ASSET_PATHS);
}

export {
	rasterizePdfFieldsInFormState,
	rasterizeCorporatePdfFieldsInFormState,
	rasterizePdfFieldsAtPaths,
};

