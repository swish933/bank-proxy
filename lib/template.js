import puppeteer from "puppeteer-core";
import { fontFaceCSS } from "../fonts.js";
import logger from "../logger.js";
import "dotenv/config";
import {
	val,
	compileBlock,
	createPageHTML,
	createStaticPageHTML,
	buildDocumentPages,
	buildTermsAndConditionsPage,
	buildComplaintsPage,
	buildIndemnityPages,
	PDF_STYLE_BLOCK,
} from "./pdfShared.js";

const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/google-chrome-stable";

let browserInstance = null;
let launchingPromise = null;

async function getBrowser() {
	if (browserInstance && browserInstance.connected) {
		return browserInstance;
	}

	// A launch is already in flight — piggyback on it instead of starting
	// a second Chrome process.
	if (launchingPromise) {
		return launchingPromise;
	}

	logger.info("Launching Chrome...");

	launchingPromise = puppeteer
		.launch({
			executablePath: CHROME_PATH,
			headless: "new",
			timeout: 30000,
			args: [
				"--no-sandbox",
				"--disable-setuid-sandbox",
				"--disable-dev-shm-usage",
				"--disable-gpu",
				"--disable-extensions",
				"--hide-scrollbars",
				"--mute-audio",
				"--font-render-hinting=none",
				"--disable-lcd-text",
				"--disable-font-subpixel-positioning",
				"--disable-skia-runtime-opts",
			],
		})
		.then((browser) => {
			logger.info("Chrome launched!");
			browser.on("disconnected", () => {
				logger.warn("Chrome disconnected — will relaunch on next request");
				browserInstance = null;
			});
			browserInstance = browser;
			return browser;
		})
		.finally(() => {
			launchingPromise = null;
		});

	return launchingPromise;
}

async function withTimeout(promise, ms, label) {
	let timer;
	const timeout = new Promise((_, reject) => {
		timer = setTimeout(
			() => reject(new Error(`${label} timed out after ${ms}ms`)),
			ms,
		);
	});
	try {
		return await Promise.race([promise, timeout]);
	} finally {
		return clearTimeout(timer);
	}
}

async function renderPDF(html) {
	const browser = await getBrowser();
	const page = await browser.newPage();
	logger.info("New page opened");

	try {
		await page.setRequestInterception(true);

		const blockAssets = (req) => {
			const type = req.resourceType();
			const url = req.url();

			if (url.startsWith("data:")) {
				req.continue();
				return;
			}

			if (["stylesheet", "font", "image"].includes(type)) {
				req.abort();
			} else {
				req.continue();
			}
		};
		page.on("request", blockAssets);

		await page.setContent(html, {
			waitUntil: "domcontentloaded",
			timeout: 60000,
		});

		await new Promise((r) => setTimeout(r, 500));
		await withTimeout(
			page.evaluateHandle("document.fonts.ready"),
			15000,
			"document.fonts.ready",
		);

		const pdfBuffer = await withTimeout(
			page.pdf({
				format: "A4",
				printBackground: true,
				margin: { top: 0, right: 0, bottom: 0, left: 0 },
			}),
			45000,
			"page.pdf",
		);

		logger.info({ sizeBytes: pdfBuffer.length }, "PDF generated");
		return pdfBuffer;
	} finally {
		try {
			await withTimeout(page.close(), 10000, "page.close");
			logger.info("Page closed");
		} catch (closeErr) {
			logger.warn(
				{ closeErr },
				"Failed to close page cleanly — forcing browser restart",
			);
			// A page that won't close usually means the whole browser is
			// wedged. Kill it so the next request launches a fresh one
			// instead of reusing something broken.
			try {
				await browserInstance?.close();
			} catch {
				/* already dead, nothing to do */
			}
			browserInstance = null;
		}
	}
}

function buildPdfHtml(formState) {
	const includesJoint = formState.is_joint === "Yes";
	const includesMinor = formState.is_minor === "Yes";

	// Collect uploaded documents up front so we know how many extra pages we need
	const assetMap = [
		{ data: formState.passport_photo, tag: "Passport Photograph" },
		{ data: formState.signature, tag: "Signature of Account Holder" },
		{ data: formState.id_doc, tag: "Valid Means of ID" },
		{ data: formState.utility_bill, tag: "Proof of Address" },
		{ data: formState.joint?.passport_photo, tag: "Joint Holder — Passport" },
		{ data: formState.joint?.signature, tag: "Signature of Joint Holder" },
		{ data: formState.joint?.id_doc, tag: "Joint Holder — Valid ID" },
		{
			data: formState.joint?.utility_bill,
			tag: "Joint Holder — Proof of Address",
		},
		{
			data: formState.nok1?.passport_photo,
			tag: "NOK 1 — Passport Photograph",
		},
		{ data: formState.nok1?.id_doc, tag: "NOK 1 — Valid Means of ID" },
		{
			data: formState.nok2?.passport_photo,
			tag: "NOK 2 — Passport Photograph",
		},
		{ data: formState.nok2?.id_doc, tag: "NOK 2 — Valid Means of ID" },
		{
			data: formState.minor?.passport_photo,
			tag: "Minor — Passport Photograph",
		},
		{
			data: formState.minor?.birth_certificate,
			tag: "Minor — Birth Certificate",
		},
	].filter((asset) => !!asset.data);

	const DOCS_PER_PAGE = 1;
	const numDocPages =
		assetMap.length > 0 ? Math.ceil(assetMap.length / DOCS_PER_PAGE) : 0;

	const totalDocumentPages = 5 + (includesJoint ? 1 : 0) + 11 + numDocPages;

	// ── Helpers ──────────────────────────────────────────────────────────────
	// val, compileBlock, createPageHTML, createStaticPageHTML now come from
	// ./pdfShared.js (shared with the corporate template).

	// ── Page 1: Individual Account Opening Form ───────────────────────────────
	let p1Sections = compileBlock("Individual Account Opening Form", [
		{ label: "Category of Account", value: formState.acct_category },
		{ label: "Title", value: formState.title },
		{ label: "First Name", value: formState.first_name },
		{ label: "Middle Name", value: formState.middle_name },
		{ label: "Last Name", value: formState.last_name },
		{ label: "Gender", value: formState.gender },
		{ label: "Religion", value: formState.religion },
		{ label: "Date of Birth (dd/mm/yyyy)", value: formState.dob },
		{ label: "Place / Country of Birth", value: formState.place_of_birth },
		{ label: "Marital Status", value: formState.marital },
		{
			label: "State of Origin (Nigerians only)",
			value: formState.state_of_origin,
		},
		{ label: "LGA", value: formState.lga },
		{ label: "Mother's Maiden Name", value: formState.mothers_maiden_name },
		{ label: "Personal Email Address", value: formState.email },
		{ label: "Existing CHN", value: formState.existing_chn },
		{
			label: "Mobile No",
			value: `(${formState.mobile_country_code || ""}${formState.mobile_city_code || ""}) ${formState.mobile || ""}`,
		},
		{
			label: "Landline No",
			value: `(${formState.landline_country_code || ""}${formState.landline_city_code || ""}) ${formState.landline || ""}`,
		},
		{ label: "Country of Residence", value: formState.country_of_residence },
		{ label: "Nationality", value: formState.nationality },
		{ label: "Residence Indicator", value: formState.residence_ind },
		{
			label: "Date of Entry into Present Residence (Non-Nigerians)",
			value: formState.date_of_entry,
		},
		{
			label: "Do you carry other country's passport other than Nigeria?",
			value: formState.other_passport,
		},
		{
			label: "If yes, state the country",
			value:
				formState.other_passport === "Yes"
					? formState.other_passport_country
					: "N/A",
		},
		{
			label: "Residential Address",
			value: formState.res_address,
			fullWidth: true,
		},
		{
			label: "Mailing Address",
			value: formState.mailing_address,
			fullWidth: true,
		},
	]);

	let page1 = createPageHTML(
		"Individual Account Opening Form",
		"Primary Applicant",
		p1Sections,
		1,
		totalDocumentPages,
	);

	// ── Page 2: Employment Details ────────────────────────────────────────────
	let p2Sections = compileBlock("Identification", [
		{ label: "ID Type", value: formState.id_type },
		{ label: "ID No", value: formState.id_number },
		{ label: "Issue Date", value: formState.id_issue_date },
		{ label: "Expiry Date", value: formState.id_expiry_date },
		{ label: "Place of Issue", value: formState.id_place_of_issue },
		{
			label: "Do you want to have online access to your account?",
			value: formState.online_access,
		},
		{
			label: "Preferred Means of Communication",
			value: Array.isArray(formState.comms_preference)
				? formState.comms_preference.join(", ")
				: formState.comms_preference,
		},
	]);

	p2Sections += compileBlock("Employment Details", [
		{
			label: "Educational Qualification",
			value: formState.educational_qualification,
		},
		{
			label: "Employment Status",
			value:
				formState.emp_status === "Others"
					? `Others: ${formState.emp_status_other || ""}`
					: formState.emp_status,
		},
		{ label: "Occupation / Line of Business", value: formState.occupation },
		{ label: "Occupation / Employment Segment", value: formState.emp_segment },
		{ label: "Job Title", value: formState.job_title },
		{
			label: "No. of years in present employment",
			value: formState.years_employed,
		},
		{ label: "Company / Business Name", value: formState.company_name },
		{
			label: "Official Telephone Number(s)",
			value: `(${formState.office_phone_country_code || ""}${formState.office_phone_city_code || ""}) ${formState.office_phone || ""}`,
		},
		{ label: "WhatsApp No", value: formState.whatsapp_number },
		{ label: "Official Email Address", value: formState.office_email },
		{ label: "Average Annual Income", value: formState.income },
		{
			label: "Sources of Funds to Operate Account",
			value: formState.funds_source,
		},
		{
			label: "Company / Office Address",
			value: formState.company_address,
			fullWidth: true,
		},
	]);

	p2Sections += compileBlock("Purpose & Referral Source", [
		{ label: "Purpose of Investment", value: formState.invest_purpose },
		{
			label: "Who introduced you to Nigerian Stockbrokers Limited?",
			value: formState.referral,
		},
	]);

	let page2 = createPageHTML(
		"Employment Details",
		"Primary Applicant",
		p2Sections,
		2,
		totalDocumentPages,
	);

	// ── Optional Page 3: Joint Account Holder (Synchronized Layout) ───────────
	let page3 = "";
	let jointPageOffset = 0;
	if (includesJoint && formState.joint) {
		const j = formState.joint;
		jointPageOffset = 1;

		let pJointSections = compileBlock("Joint Account Holder Profile", [
			{ label: "Title", value: j.title },
			{ label: "First Name", value: j.first_name },
			{ label: "Middle Name", value: j.middle_name },
			{ label: "Last Name", value: j.last_name },
			{ label: "Gender", value: j.gender },
			{ label: "Religion", value: j.religion },
			{ label: "Date of Birth (dd/mm/yyyy)", value: j.dob },
			{ label: "Place / Country of Birth", value: j.place_of_birth },
			{ label: "Marital Status", value: j.marital },
			{ label: "State of Origin (Nigerians only)", value: j.state_of_origin },
			{ label: "LGA", value: j.lga },
			{ label: "Mother's Maiden Name", value: j.mothers_maiden_name },
			{ label: "Personal Email Address", value: j.email },
			{ label: "Country of Residence", value: j.country_of_residence },
			{ label: "Nationality", value: j.nationality },
			{ label: "Residence Indicator", value: j.residence_ind },
			{
				label: "If yes, state the country",
				value: j.other_passport === "Yes" ? j.other_passport_country : "N/A",
			},
			{
				label: "Mobile No",
				value: `(${j.mobile_country_code || ""}${j.mobile_city_code || ""}) ${j.mobile || ""}`,
			},
			{
				label: "Landline No",
				value: `(${j.landline_country_code || ""}${j.landline_city_code || ""}) ${j.landline || ""}`,
			},
			{ label: "Residential Address", value: j.res_address, fullWidth: true },
			{ label: "Mailing Address", value: j.mailing_address, fullWidth: true },
		]);

		pJointSections += compileBlock("Identification (Joint Account Holder)", [
			{ label: "ID Type", value: j.id_type },
			{ label: "ID No", value: j.id_number },
			{ label: "Issue Date", value: j.id_issue_date },
			{ label: "Expiry Date", value: j.id_expiry_date },
			{ label: "Place of Issue", value: j.id_place_of_issue },
		]);

		pJointSections += compileBlock(
			"Employment Details (Joint Account Holder)",
			[
				{
					label: "Educational Qualification",
					value: j.educational_qualification,
				},
				{ label: "Employment Status", value: j.emp_status },
				{ label: "Occupation / Line of Business", value: j.occupation },
				{ label: "Occupation / Employment Segment", value: j.emp_segment },
				{ label: "Job Title", value: j.job_title },
				{
					label: "No. of years in present employment",
					value: j.years_employed,
				},
				{ label: "Company / Business Name", value: j.company_name },
				{
					label: "Official Telephone Number(s)",
					value: `(${j.office_phone_country_code || ""}${j.office_phone_city_code || ""}) ${j.office_phone || ""}`,
				},
				{ label: "WhatsApp No", value: j.whatsapp_number },
				{ label: "Official Email Address", value: j.office_email },
				{ label: "Average Annual Income", value: j.income },
				{ label: "Sources of Funds to Operate Account", value: j.funds_source },
				{
					label: "Company / Office Address",
					value: j.company_address,
					fullWidth: true,
				},
			],
		);

		page3 = createPageHTML(
			"Joint Account Holder",
			"To be completed by the second signatory",
			pJointSections,
			3,
			totalDocumentPages,
		);
	}

	// ── Page 4: Bank Details & Next of Kin ───────────────────────────────────
	const bankPageNum = 3 + jointPageOffset;
	let p3Sections = compileBlock("Bank Details", [
		{ label: "Bank Name", value: formState.bank_name },
		{ label: "Branch", value: formState.bank_branch },
		{ label: "Account Name", value: formState.acct_name },
		{ label: "Account Number (NUBAN)", value: formState.acct_number },
		{ label: "Bank Verification Number", value: formState.bvn },
		{
			label: "Date Bank Account was opened (dd/mm/yyyy)",
			value: formState.bank_opened_date,
		},
	]);

	if (formState.nok1) {
		const n1 = formState.nok1;
		p3Sections += compileBlock("Next of Kin Details — First Next of Kin", [
			{ label: "Title", value: n1.title },
			{ label: "First Name", value: n1.first_name },
			{ label: "Middle Name", value: n1.middle_name },
			{ label: "Last Name", value: n1.last_name },
			{ label: "Date of Birth", value: n1.dob },
			{ label: "Nationality", value: n1.nationality },
			{ label: "Gender", value: n1.gender },
			{ label: "Relationship", value: n1.relationship },
			{ label: "Email Address", value: n1.email },
			{
				label: "Tel No.",
				value: `(${n1.tel_country_code || ""}${n1.tel_city_code || ""}) ${n1.tel || ""}`,
			},
			{
				label: "Contact Address of Next of Kin",
				value: n1.address,
				fullWidth: true,
			},
		]);
	}

	if (formState.nok2 && formState.nok2.first_name) {
		const n2 = formState.nok2;
		p3Sections += compileBlock("Next of Kin Details — Second Next of Kin", [
			{ label: "Title", value: n2.title },
			{ label: "First Name", value: n2.first_name },
			{ label: "Middle Name", value: n2.middle_name },
			{ label: "Last Name", value: n2.last_name },
			{ label: "Date of Birth", value: n2.dob },
			{ label: "Nationality", value: n2.nationality },
			{ label: "Gender", value: n2.gender },
			{ label: "Relationship", value: n2.relationship },
			{ label: "Email Address", value: n2.email },
			{
				label: "Tel No.",
				value: `(${n2.tel_country_code || ""}${n2.tel_city_code || ""}) ${n2.tel || ""}`,
			},
			{
				label: "Contact Address of Next of Kin",
				value: n2.address,
				fullWidth: true,
			},
		]);
	}

	let page4 = createPageHTML(
		"Bank Details & Next of Kin",
		"Account names must match CSCS details",
		p3Sections,
		bankPageNum,
		totalDocumentPages,
	);

	// ── Page 5: Questionnaire ─────────────────────────────────────────────────
	const compliancePageNum = 4 + jointPageOffset;
	let p4Sections = compileBlock(
		"Investment on Behalf of Minors (Persons Under 18 Years)",
		[
			{ label: "Is this account for a Minor?", value: formState.is_minor },
			{
				label: "Name of Minor",
				value: includesMinor ? formState.minor?.name : "N/A",
			},
			{
				label: "Date of Birth (dd/mm/yyyy)",
				value: includesMinor ? formState.minor?.dob : "N/A",
			},
			{
				label: "Gender",
				value: includesMinor ? formState.minor?.gender : "N/A",
			},
			{
				label: "Relationship to applicant",
				value: includesMinor ? formState.minor?.relationship : "N/A",
			},
		],
	);

	const politicalArray = [
		{
			label: "1) Have you occupied any Political Position?",
			value: formState.political,
		},
		{
			label: "If Yes, state position",
			value:
				formState.political === "Yes" ? formState.political_position : "N/A",
		},
		{
			label: "Date: From",
			value:
				formState.political === "Yes" ? formState.political_date_from : "N/A",
		},
		{
			label: "Date: To",
			value:
				formState.political === "Yes" ? formState.political_date_to : "N/A",
		},
		{
			label:
				"2) Have any of your close relatives/associates occupied a Political Position?",
			value: formState.rel_political,
			fullWidth: true,
		},
	];

	if (formState.rel_political === "Yes") {
		if (formState.rel_political_1?.name) {
			politicalArray.push(
				{ label: "I) Name", value: formState.rel_political_1.name },
				{
					label: "Relationship",
					value: formState.rel_political_1.relationship,
				},
				{ label: "Position Held", value: formState.rel_political_1.position },
				{
					label: "Date: From — To",
					value: `${formState.rel_political_1.date_from} — ${formState.rel_political_1.date_to}`,
				},
			);
		}
		if (formState.rel_political_2?.name) {
			politicalArray.push(
				{ label: "II) Name", value: formState.rel_political_2.name },
				{
					label: "Relationship",
					value: formState.rel_political_2.relationship,
				},
				{ label: "Position Held", value: formState.rel_political_2.position },
				{
					label: "Date: From — To",
					value: `${formState.rel_political_2.date_from} — ${formState.rel_political_2.date_to}`,
				},
			);
		}
	}
	p4Sections += compileBlock("Questionnaire", politicalArray);

	const filteredTickers = Array.isArray(formState.excluded_stocks)
		? formState.excluded_stocks.filter(Boolean).join(", ")
		: "";
	p4Sections += compileBlock("Mandate on Portfolio", [
		{
			label:
				"3) Are there any particular stocks which you wish to be excluded from your portfolio?",
			value: formState.exclude_stocks,
			fullWidth: true,
		},
		{
			label: "If yes, state the stocks",
			value:
				formState.exclude_stocks === "Yes" ? filteredTickers || "None" : "N/A",
			fullWidth: true,
		},
		{
			label: "Portfolio Mandate",
			value: formState.portfolio_mandate,
			fullWidth: true,
		},
	]);

	p4Sections += `<div class="pdf-section">
    <div class="pdf-section-title">NSL Client Account Details</div>
    <div class="nsl-acct-block">
      <div class="nsl-acct-row"><span class="nsl-acct-label">Account Name</span><span class="nsl-acct-value">NIGERIAN STOCKBROKERS LIMITED-CLIENTS ACCOUNT</span></div>
      <div class="nsl-acct-row"><span class="nsl-acct-label">Account Number</span><span class="nsl-acct-value">1000012745</span></div>
      <div class="nsl-acct-row"><span class="nsl-acct-label">Bank</span><span class="nsl-acct-value">GLOBUS BANK</span></div>
	  <div class="nsl-acct-row"><span class="nsl-acct-label">Initial Amount Deposited (&#x20A6;)</span><span class="nsl-acct-value">${formState.initial_deposit ? Number(formState.initial_deposit).toLocaleString("en-US") : "N/A"}</span></div>
    </div>
  </div>`;

	let page5 = createPageHTML(
		"Questionnaire",
		"Minor Details, Political Exposure & Portfolio Mandate",
		p4Sections,
		compliancePageNum,
		totalDocumentPages,
	);

	// ── Page 6: Attestation & Documents ──────────────────────────────────────
	const executionPageNum = 5 + jointPageOffset;
	let p5Sections = compileBlock("Attestation", [
		{
			label: "Valid Means of ID",
			value: formState.doc_id_uploaded ? "Uploaded" : "Pending",
		},
		{
			label: "Proof of Address",
			value: formState.doc_addr_uploaded ? "Uploaded" : "Pending",
		},
		{
			label: "I (We) attest all information provided is accurate",
			value: formState.attested ? "Agreed" : "Not Signed",
		},
		{ label: "Name of Account Holder", value: formState.sign_name },
		{ label: "Date", value: formState.sign_date },
		{
			label: "Name of Joint Account Holder",
			value: includesJoint ? formState.joint_sign_name : "N/A",
		},
	]);

	let page6 = createPageHTML(
		"Attestation & Documents",
		"Memorandum of Acceptance & Document Checklist",
		p5Sections,
		executionPageNum,
		totalDocumentPages,
	);

	// ── Document Pages: 1 large image per page ───────────────────────────────
	const docPagesHTML = buildDocumentPages(assetMap, {
		docsPerPage: DOCS_PER_PAGE,
		startPageNum: 6 + jointPageOffset,
		totalPages: totalDocumentPages,
	});

	const staticBase = 6 + jointPageOffset + numDocPages;

	// ── Static Page 1: Terms & Conditions ────────────────────────────────────
	const pageTC = buildTermsAndConditionsPage(staticBase, totalDocumentPages);

	// ── Static Page 2: Complaints Management Policy ───────────────────────────
	const pageComplaints = buildComplaintsPage(
		staticBase + 1,
		totalDocumentPages,
	);

	// ── Static Pages 3a/3b: Indemnification (Parts 1 & 2) ────────────────────
	const [pageIndemn1, pageIndemn2] = buildIndemnityPages(
		staticBase + 2,
		totalDocumentPages,
	);

	// ── Risk Disclosure Statement Pages ──────────────────────────────────────────

	// ── RDS Page 1: Introduction + Sections A (Investment & Market Risk) ─────────
	const rdsHTML1 = `
  <div class="static-section">
    <div class="static-section-title">Risk Disclosure Statement</div>
    <p class="static-para">Nigerian Stockbrokers Limited is registered with the Securities and Exchange Commission and licensed by the Nigerian Exchange Limited (NGX) to carry on securities trading business.</p>
    <p class="static-para">Generally, securities investments are suitable for clients who fully understand and appreciate the risks involved. It is highly speculative, involves a high degree of risk and may result in the loss of the entire investment. Therefore, before deciding to trade equities, debt securities, Exchange Traded Funds, Derivatives or engage in securities borrowing or lending and/or other related ancillary or capital market operations, Clients should carefully consider their objectives and risk appetite.</p>
    <p class="static-para">The Client should exercise particular care in evaluating the risks involved and must decide whether, in the light of the assessed risks, investment is appropriate. Clients should be aware that there are always significant risks involved when investing in securities in the capital market. Many unforeseen events such as new and existing government policies, domestic and international political and economic events, and other events of force majeure (acts of God, war, riot, urban unrest, terrorism, epidemic, pandemic, natural disasters etc.) may cause sharp market and price fluctuations. Clients are encouraged to consider all risks (material and non-material) as well as other qualitative and quantitative risk factors associated with investing in securities which differ across board.</p>
	<p class="static-para">Additionally, Clients should fulfil specific requirements laid out by the Trading License Holder, which are subject to guidelines, rules and regulations prescribed by the Securities and Exchange Commission, NGX and international best practices. Clients should note that any information contained in the Risk Disclosure Statement may also become outdated relatively quickly.</p>
    <p class="static-para">The Client should acknowledge and accept each of the risks listed and accept that all these risks could lead to the loss of some or the entire value of the Client's investments.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">A. Risks Associated with Securities Trading</div>
    <p class="static-para"><strong>1. Investment Risk</strong></p>
    <p class="static-para">All securities investments risk the loss of capital. Many unforeseeable events, including actions by various government agencies and domestic and international political and economic events and other events of force majeure, such as acts of God, and certain other events beyond reasonable control (e.g. war, riot, urban unrest, terrorism, epidemic, pandemic, natural disasters etc.), may cause sharp market and price fluctuations.</p>
    <p class="static-para"><strong>2. Market Liquidity</strong></p>
    <p class="static-para">Some listed securities in which the Client may invest may be traded in very low volumes; as such, there is the risk that investments may not be easily liquidated. The prices and values of securities can also be influenced by outside factors such as interest rate changes, price or level of any underlying asset, level of interest rates, foreign exchange rates, volatility and liquidity.</p>
    <p class="static-para"><strong>3. Currency Risk</strong></p>
    <p class="static-para">The potential for profit or loss from transactions in foreign currency-denominated securities (traded locally or in other jurisdictions) will be affected by fluctuations in foreign exchange rates. Clients or companies that have assets or business operations across national borders are exposed to currency risk that may create unpredictable profits and losses.</p>
    <p class="static-para"><strong>4. Execution Risk</strong></p>
    <p class="static-para">We, Nigerian Stockbrokers Limited acting as a broker for the purchase, sale and/or investment in the Securities, may, on certain occasions, not be able to execute the purchase or sale or to undertake any action relating to the securities in accordance with the Clients' instruction. These occasions include, amongst other things, a situation where the market conditions are not favorable, the order cannot be matched, the laws and regulations of the Exchange or other competent authorities impose limitations, etc.</p>
    <p class="static-para"><strong>5. Commission, Fees, Interest and Other Charges</strong></p>
    <p class="static-para">All regulatory fees, commissions, charges are as approved by the regulatory authorities. The Client should obtain a clear explanation of all commissions, fees, interest and charges, and understand that these charges may affect the Client's net profit (if any) or increase the Client's loss. The Client agrees that he/she will be liable for these charges (as may be amended from time to time).</p>
    <p class="static-para"><strong>6. Settlement Risk</strong></p>
    <p class="static-para">Settlement risk may arise as a result of technological issues or glitches within the infrastructure, resulting in a delay in executing clients' mandates.</p>
  </div>`;

	const pageRDS1 = createStaticPageHTML(
		"Risk Disclosure Statement (1 of 4)",
		"Introduction &amp; Securities Trading Risks",
		rdsHTML1,
		staticBase + 4,
		totalDocumentPages,
	);

	// ── RDS Page 2: Sections B (Debt Securities) + C (ETFs) ─────────────────────
	const rdsHTML2 = `
  <div class="static-section">
    <div class="static-section-title">B. Risks Associated with Debt Securities</div>
    <p class="static-para">Debt Securities and Debt-linked investments offer fixed returns over a defined period and may be intended to be held to maturity. These instruments carry a significant amount of risk such as credit, currency and liquidity risks.</p>
    <p class="static-para">Credit risk in debt securities arise from default events that may result in the inability of the issuer to pay interest or principal.</p>
	<p class="static-para"> Default risk in debt securities is high when credit rating is non-investment grade or non-rated. In a default situation, the Client may lose both interest and principal.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">C. Risks Associated with Exchange Traded Funds (ETFs)</div>
    <p class="static-para"><strong>1. Market Risk</strong></p>
    <p class="static-para">Exchange Traded Funds (ETFs) are exposed to the economic, political, currency, legal, tax and other risks of a specific factor or market related to the ETFs or the index and the market that it is tracking.</p>
    <p class="static-para"><strong>2. Currency Risk</strong></p>
    <p class="static-para">Clients will encounter currency risk where the exchange traded investments' underlying holdings are in a currency which is different to the denominated currency.</p>
    <p class="static-para"><strong>3. Liquidity Risk</strong></p>
    <p class="static-para">ETFs usually have market makers to provide liquidity, however, there is no guarantee that active trading will be maintained frequently. Therefore, where market makers are unable to fulfil their obligations, Clients may be unable to buy or sell the ETF and increase the risk of loss.</p>
    <p class="static-para"><strong>4. Counterparty Risk</strong></p>
    <p class="static-para">This is the risk that the value of the collateral falls below the Net Asset Value (NAV) of the fund when the fund counterparty is in default.</p>
    <p class="static-para"><strong>5. Tracking Error Risk</strong></p>
    <p class="static-para">A disparity between the performance of the ETF measured by its Net Asset Value (NAV) and the performance of the underlying index may occur due to several factors such as the failure of the ETF's tracking strategy, fees and expenses, foreign exchange differences between the base currency or trading currency of the ETF and the currencies of the underlying investments, or corporate actions of the ETF etc. The performance of the securities underlying the ETF as measured by its NAV may outperform or underperform the underlying index.</p>
    <p class="static-para"><strong>6. Index Risk</strong></p>
    <p class="static-para">ETFs are not actively managed, therefore, a security will not be sold where the security's issuer is in financial trouble unless the security is removed from the index. The best approach for an investor to deal with an index risk is to understand the index and the rules governing the index.</p>
    <p class="static-para"><strong>7. Risks of Trading at a Discount or Premium</strong></p>
    <p class="static-para">The trading price of an ETF is determined by the supply and demand factors which emerge during periods of market volatility and uncertainty. Clients that buy at a premium may suffer losses even if the NAV is higher when they sell, and they may not fully recover their investment in the event of termination of the ETF.</p>
  </div>`;

	const pageRDS2 = createStaticPageHTML(
		"Risk Disclosure Statement (2 of 4)",
		"Debt Securities &amp; Exchange Traded Fund Risks",
		rdsHTML2,
		staticBase + 5,
		totalDocumentPages,
	);

	// ── RDS Page 3: Sections D (Derivatives) + E (Margin) + F (Securities Lending) ──
	const rdsHTML3 = `
  <div class="static-section">
    <div class="static-section-title">D. Risks Associated with Exchange Traded Derivatives Products</div>
    <p class="static-para"><strong>1. Extraordinary Price Movements</strong></p>
    <p class="static-para">The price of an exchange traded derivatives product may not match its theoretical price due to market supply and demand factors. As a result, actual traded prices can be higher or lower than the theoretical price.</p>
    <p class="static-para"><strong>2. Foreign Exchange Risk</strong></p>
    <p class="static-para">Clients trading exchange traded derivatives products with underlying assets in other currencies are exposed to exchange rate risk. Currency rate fluctuations can adversely affect the underlying asset value, also affecting the exchange traded product price.</p>
    <p class="static-para"><strong>3. Expiry Considerations</strong></p>
    <p class="static-para">Most of the exchange traded derivatives products have an expiry date after which the issue may become worthless. Clients should be aware of the expiry period and choose a product with an appropriate lifespan for their trading strategy.</p>
    <p class="static-para"><strong>4. Gearing Risk</strong></p>
    <p class="static-para">Exchange traded derivatives products are leveraged and can change in value rapidly according to the gearing ratio relative to the underlying assets. Clients should be aware that the value of an exchange traded product may fall to zero resulting in a total loss of the initial investment.</p>
    <p class="static-para"><strong>5. Issuer Default Risk</strong></p>
    <p class="static-para">Where an exchange traded derivatives product issuer becomes insolvent and defaults on their listed securities, Clients will be considered as unsecured creditors and will have no preferential claims to any assets held by the issuer. Clients should thoroughly review the financial strength and credit worthiness of exchange traded derivatives product issuers.</p>
    <p class="static-para"><strong>6. Uncollateralized Product Risk</strong></p>
    <p class="static-para">Uncollateralized exchange traded derivatives products are not asset backed and where there is issuer bankruptcy, Clients can lose their entire investment. Clients should read the listing documents to determine if a product is uncollateralized.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">E. Risk of Margin Trading (e.g. Share Margin Financing)</div>
    <p class="static-para">The risk of loss in financing a transaction by deposit of collateral may be significant. The Client may sustain losses in excess of his/her cash and any other assets deposited as collateral. The Client may be called upon at short notice to make additional margin deposits or interest payments. If required margin deposit or interest payment is not made within the prescribed time, the Client's collateral or positions may be liquidated at a loss without prior notification to the Client. The Client should therefore carefully consider whether such a financing arrangement with the firm is suitable in light of its own financial position and investment objectives.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">F. Securities Borrowing and Lending</div>
    <p class="static-para">When the Client borrows securities, he/she will be required to deposit a required level of collateral. The Client may be called upon on short notice to place additional deposits if the level of collateral is inadequate in relation to the market value of borrowed securities. If the required deposit is not made within the prescribed time, the firm may buy-back the borrowed securities without prior notification to the Client.</p>
    <p class="static-para">When the Client lends securities to the firm, the Client temporarily loses legal ownership rights to the securities but has a right to claim equivalent securities and dividends.</p>
  </div>`;

	const pageRDS3 = createStaticPageHTML(
		"Risk Disclosure Statement (3 of 4)",
		"Derivatives, Margin Trading &amp; Securities Lending Risks",
		rdsHTML3,
		staticBase + 6,
		totalDocumentPages,
	);

	// ── RDS Page 4: Sections G–J + Acknowledgement signature block ───────────────
	const rdsHTML4 = `
  <div class="static-section">
    <div class="static-section-title">G. Risk Relating to the Investor's Own Investment</div>
    <p class="static-para">Each decision by a Client to invest in the securities is his/her own independent decision. The firm is not acting as an advisor. Before making a decision to invest, Clients should have confirmed that they have carefully studied and considered all information relating to the status, business, financial condition and operation of the company/entity issuing the securities, including the underlying assets of or other information relating to the securities in which the Clients will invest, and other relevant factors relating to the investment such as political, economic, legal and regulatory conditions, as well as market conditions, demand, supply and price of the underlying goods of the securities. As a result, the Clients bear all risks from the investment.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">H. Regulatory Risk</div>
    <p class="static-para">Nigerian Stockbrokers Limited is subject to the various laws and/or regulations of the competent relevant regulatory authorities. Any legislative or regulatory changes may impact the functions of the broker/dealer. All transactions performed by ("name of the Trading License Holder") will be executed in accordance with the relevant rules and regulations and any that fall contrary to the existing regulatory framework may be nullified by the regulatory authorities.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">I. Non-Advisory Nature of Relationship</div>
    <p class="static-para">Unless the Client has a specific agreement with (“name of the Trading License Holder) for the provision of advisory services or fund management services, the Client should note and accept that the relationship with Nigerian Stockbrokers Limited in relation to the Client's securities and securities-related transactions is purely execution only.</p>
    <p class="static-para">Whilst the firm will exercise all due care and skill at all times in the course of carrying out capital market services on behalf of the client, all final investment decisions are taken by the Client and not the firm. The Trading License Holder merely acts in a non-advisory capacity and executes orders on behalf of the Client unless otherwise specifically stated.</p>
  </div>

  <div class="static-section">
    <div class="static-section-title">J. Risk Relating to Digital Trading</div>
    <p class="static-para">A Client can decide to trade electronically through the platform of his/her broker on his/her own account thereby taking responsibility for his / her action. Trading via digital channels is subject to certain risks including, but not limited to, technological glitches, time-lag between order entry and real execution due to delay transmission, password compromise, viruses and other possible harmful elements that could corrupt, compromise, harm or otherwise impede the operation or performance of a computer system or network. Clients should ensure that they go through the terms of service applicable to any online service they wish to subscribe to.</p>
    <p class="static-para">Clients should also ensure that they maintain appropriate security measures in the operation of their online accounts including using strong passwords, keeping their passwords and log in details safe, avoiding log in from public computers and keeping their computers protected from viruses, etc.</p>
  </div>`;

	const pageRDS4 = createStaticPageHTML(
		"Risk Disclosure Statement (4 of 4)",
		"Investor Responsibility, Regulatory &amp; Digital Risks",
		rdsHTML4,
		staticBase + 7,
		totalDocumentPages,
	);

	// ── Static Page 4: Memorandum of Acceptance ───────────────────────────────
	const memoHTML = `
    <div class="static-section">
      <div class="static-section-title">Memorandum of Acceptance</div>
      <p class="static-para">I/We hereby agree to be bound by the terms and conditions and Indemnity stated herein</p>
      <div class="sign-row" style="margin-top:16px;">
        <div class="sign-block-wide">
          <div class="sign-label">Dated this</div>
          <div class="sign-line"></div>
        </div>
        <div class="sign-block-narrow">
          <div class="sign-label">Day of</div>
          <div class="sign-line"></div>
        </div>
        <div class="sign-block-narrow">
          <div class="sign-label">20</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">Name of Account Holder</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">Signature of Account Holder</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">Name of Joint Account Holder</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">Signature of Joint Account Holder</div>
          <div class="sign-line"></div>
        </div>
      </div>
    </div>`;

	const pageMemo = createStaticPageHTML(
		"Memorandum of Acceptance",
		"Agreement to Terms, Conditions &amp; Indemnity",
		memoHTML,
		staticBase + 8,
		totalDocumentPages,
	);

	// ── Static Page 5: Anti-Money Laundering & Risk Management ───────────────
	const amlHTML = `
    <div class="static-section">
      <div class="static-section-title">Anti-Money Laundering and Risk Management</div>

      <p class="static-para aml-question"><strong>1. Is the customer's core business activity one of the defined "High Risk Business" and if so, which?</strong></p>
      <div class="aml-options">
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span><span class="aml-opt-label">No</span>
        </div>
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span>
          <span class="aml-opt-label">Yes. Management concurs with the "High Risk" assessment and opening account subject to High Risk Management Monitoring</span>
        </div>
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span>
          <span class="aml-opt-label">Yes, Management judgementally assesses as "Low Risk" (provide justification below)</span>
        </div>
      </div>
      <div class="aml-write-area">
        <div class="sign-label">Justification (if applicable)</div>
        <div class="aml-writebox"></div>
      </div>

      <p class="static-para aml-question" style="margin-top:8px;"><strong>2. Is the customer located in a "High Risk" geography and/or does the customer deal primarily with customers or suppliers who are located in such geographies?</strong></p>
      <div class="aml-options">
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span><span class="aml-opt-label">No</span>
        </div>
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span>
          <span class="aml-opt-label">Yes. List which country(s): <span class="aml-underline"></span></span>
        </div>
      </div>

      <div class="aml-classification" style="margin-top:8px;">
        <strong>Classification:</strong>
        <span class="aml-class-item"><span class="aml-checkbox"></span> High Risk</span>
        <span class="aml-class-item"><span class="aml-checkbox"></span> Low Risk</span>
        <span class="aml-class-item"><span class="aml-checkbox"></span> Compliance</span>
      </div>

      <div class="sign-row" style="margin-top:10px;">
        <div class="sign-block">
          <div class="sign-label">Completed by Risk Manager (Sign)</div>
          <div class="sign-line"></div>
        </div>
        <div class="sign-block">
          <div class="sign-label">Date</div>
          <div class="sign-line"></div>
        </div>
      </div>
    </div>

    <div class="static-section" style="margin-top:6px;">
      <div class="static-section-title">Visitation/Verification Report</div>
      <div class="visit-grid">
        <div class="visit-field full">
          <div class="sign-label">Customer Name</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
        <div class="visit-field full">
          <div class="sign-label">Nature of Business / Occupation</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
        <div class="visit-field full">
          <div class="sign-label">Residential Address (Not Postal Address)</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
        <div class="visit-field full">
          <div class="sign-label">Met with (Name &amp; Designation)</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
        <div class="visit-field full">
          <div class="sign-label">Remark</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
        <div class="visit-field full">
          <div class="sign-label">Visitation Officer's Name / Signature &amp; Date Visited</div>
          <div class="visit-cells"><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div><div class="vcell"></div></div>
        </div>
      </div>
    </div>`;

	const pageAML = createStaticPageHTML(
		"Anti-Money Laundering",
		"AML &amp; Risk Management Assessment",
		amlHTML,
		staticBase + 9,
		totalDocumentPages,
	);

	// ── Static Page 6: For Official Use Only ─────────────────────────────────
	const officialHTML = `
    <div class="static-section">
      <div class="static-section-title">For Official Use Only (Document Checklist)</div>
      <table class="official-table">
        <thead>
          <tr>
            <th>Document</th>
            <th class="tc">Status</th>
          </tr>
        </thead>
        <tbody>
          <tr><td>1) Completed Account Opening Form</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>2) Signed Standard Terms &amp; Conditions</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>3) Passport Photograph</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>4) *Valid Means of ID &nbsp;<em>(* Originals must be sighted)</em></td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>5) *Proof of address (e.g. copy of recent utility bill)</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>6) Residence Permit (for Non-Nigerians)</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>7) *Birth Certificate (for Minors)</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>8) Search / Safe Watch List Report (Corporate)</td><td class="tc"><span class="off-checkbox"></span></td></tr>
        </tbody>
      </table>
      <div class="doc-status-row">
        <strong>Document Status:</strong>
        <span class="off-checkbox"></span> Completed &nbsp;&nbsp;
        <span class="off-checkbox"></span> Uncompleted
      </div>
    </div>

    <div class="static-section" style="margin-top:6px;">
      <div class="static-section-title">For Official Use Only (Account Opening Type)</div>
      <div class="opening-type-grid">
        <div class="opening-type-block">
          <div class="opening-type-header">Opening New Account</div>
          <div class="opening-type-row">
            <span class="off-checkbox"></span>
            <div>
              <strong>a. With Funds</strong>
              <div class="opening-inline">
                <span class="sign-label">Amount of Deposit</span>
                <span class="off-line"></span>
              </div>
            </div>
          </div>
          <div class="opening-type-row">
            <span class="off-checkbox"></span>
            <div>
              <strong>b. With Share Certificate(s)</strong>
              <div class="opening-inline">
                <span class="sign-label">Value of Shares</span>
                <span class="off-line"></span>
              </div>
            </div>
          </div>
        </div>
        <div class="opening-type-block">
          <div class="opening-type-header">For Incoming Transfer of Shares</div>
          <div class="opening-inline">
            <span class="sign-label">CS CS A/C No.</span>
            <span class="off-line"></span>
          </div>
          <div class="opening-inline">
            <span class="sign-label">Resident House</span>
            <span class="off-line"></span>
          </div>
          <div class="opening-inline">
            <span class="sign-label">Value of Shares</span>
            <span class="off-line"></span>
          </div>
        </div>
      </div>
    </div>

    <div class="static-section" style="margin-top:6px;">
      <div class="static-section-title">For Official Use Only</div>
      <div class="official-sign-grid">
        <div class="official-sign-row">
          <div class="official-sign-col">
            <div class="sign-label">Account Opening Initiated By: Name</div>
            <div class="sign-line"></div>
          </div>
          <div class="official-sign-col">
            <div class="sign-label">Signature &amp; Date</div>
            <div class="sign-line"></div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col">
            <div class="sign-label">Documentation Checked By: Name</div>
            <div class="sign-line"></div>
          </div>
          <div class="official-sign-col">
            <div class="sign-label">Signature &amp; Date</div>
            <div class="sign-line"></div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col" style="grid-column: 1 / -1;">
            <div class="sign-label" style="font-weight:700; color:#8b1a1a; margin-bottom:6px;">Account Opening Authorised By:</div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col">
            <div class="sign-label">Head, Compliance: Name</div>
            <div class="sign-line"></div>
          </div>
          <div class="official-sign-col">
            <div class="sign-label">Signature &amp; Date</div>
            <div class="sign-line"></div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col" style="grid-column: 1 / -1;">
            <div class="sign-label" style="font-weight:700; color:#8b1a1a; margin-bottom:6px;">Account Opening Approved By:</div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col">
            <div class="sign-label">Managing Director</div>
            <div class="sign-line"></div>
          </div>
          <div class="official-sign-col">
            <div class="sign-label">Signature &amp; Date</div>
            <div class="sign-line"></div>
          </div>
        </div>
        <div class="official-sign-row">
          <div class="official-sign-col">
            <div class="sign-label">CSCS Number</div>
            <div class="sign-line"></div>
          </div>
          <div class="official-sign-col">
            <div class="sign-label">Account Number</div>
            <div class="sign-line"></div>
          </div>
        </div>
      </div>
    </div>`;

	const pageOfficial = createStaticPageHTML(
		"For Official Use Only",
		"Document Checklist &amp; Account Authorization",
		officialHTML,
		staticBase + 10,
		totalDocumentPages,
	);
	// ── Assemble HTML Document ───────────────────────────────────────────────
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NSL Application Portfolio</title>
  <style>${fontFaceCSS}</style>
  <style>${PDF_STYLE_BLOCK}</style>
</head>
<body>
  ${page1}
  ${page2}
  ${page3}
  ${page4}
  ${page5}
  ${page6}
  ${docPagesHTML.join("")}
  ${pageTC}
  ${pageComplaints}
  ${pageIndemn1}
  ${pageIndemn2}
  ${pageRDS1}
  ${pageRDS2}
  ${pageRDS3}
  ${pageRDS4}
  ${pageMemo}
  ${pageAML}
  ${pageOfficial}
</body>
</html>`;
}

export { buildPdfHtml, renderPDF };
