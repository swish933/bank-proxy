import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createCanvas } from "@napi-rs/canvas";
import logger from "../logger.js";

/**
 * Renders page 1 of a PDF into a PNG data URI, so it can be dropped into the
 * existing <img> box on a document page exactly like a JPG/PNG upload.
 *
 * @param {string} pdfDataUri - "data:application/pdf;base64,...."
 * @param {number} scale - render scale. PDF pages are 72dpi by default, so
 *   scale=2 ≈ 144dpi, which is plenty sharp for an A4 print page while
 *   keeping the PNG (and therefore the final PDF) small. Bump to 3 if text
 *   on scanned IDs looks too soft.
 * @returns {Promise<string|null>} PNG data URI, or null if rendering failed
 *   (e.g. corrupted/encrypted/non-standard PDF) so the caller can fall back
 *   to a placeholder instead of crashing the whole request.
 */
async function rasterizePdfPageToImage(pdfDataUri, scale = 2) {
	try {
		const base64 = pdfDataUri.split(",")[1];
		if (!base64) return null;
		// pdfjs-dist rejects a Node Buffer here ("provide binary data as
		// Uint8Array") even though Buffer is itself a Uint8Array subclass —
		// wrap it explicitly.
		const pdfBytes = new Uint8Array(Buffer.from(base64, "base64"));

		const loadingTask = getDocument({
			data: pdfBytes,
			// Keep pdfjs from trying to fetch worker/font resources over the network.
			isEvalSupported: false,
			useSystemFonts: true,
		});
		const pdfDoc = await loadingTask.promise;
		const page = await pdfDoc.getPage(1);

		const viewport = page.getViewport({ scale });
		const canvas = createCanvas(
			Math.ceil(viewport.width),
			Math.ceil(viewport.height),
		);
		const ctx = canvas.getContext("2d");

		await page.render({ canvasContext: ctx, viewport }).promise;

		const pngBuffer = canvas.toBuffer("image/png");
		await pdfDoc.cleanup();

		return `data:image/png;base64,${pngBuffer.toString("base64")}`;
	} catch (err) {
		logger.error({ err }, "Failed to rasterize PDF page to image");
		return null;
	}
}

export { rasterizePdfPageToImage };
