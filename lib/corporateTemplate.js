import { fontFaceCSS } from "../fonts.js";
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

/** Formats a raw (possibly comma-formatted) deposit string as ₦-prefixed text. */
function formatNaira(v) {
	if (!v) return "N/A";
	const numeric = Number(String(v).replace(/[^0-9.]/g, ""));
	return Number.isNaN(numeric) ? "N/A" : `₦${numeric.toLocaleString("en-US")}`;
}

/** Phone helper matching the individual template's `(code) number` format. */
function phone(countryCode, cityCode, number) {
	if (!countryCode && !cityCode && !number) return "";
	return `(${countryCode || ""}${cityCode || ""}) ${number || ""}`;
}

/**
 * Static "For Official Use Only" page for the corporate form — this is a
 * blank internal-use page (document checklist + sign-off grid) mirroring
 * the physical form's back page. The checklist here is corporate-specific
 * (CAC forms, MEMART, board resolution, etc.) so it isn't shared with the
 * individual template's version of this page.
 */
function buildCorporateOfficialPage(pageNum, totalPages) {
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
          <tr><td>3) Signed Board Resolution</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>4) *Copy of CAC Form CO2</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>5) *Copy of CAC Form CO7</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>6) Signature Mandate Letter</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>7) *Certificate of Incorporation/Registration</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>8) *Memorandum &amp; Articles of Association</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>9) *Copy of Utility Bill for Registered Address</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>10) Search/Safe Watch List Report</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>11) Passport Photograph &amp; Signatories of the Directors</td><td class="tc"><span class="off-checkbox"></span></td></tr>
          <tr><td>12) BVN of the Directors</td><td class="tc"><span class="off-checkbox"></span></td></tr>
        </tbody>
      </table>
      <p class="static-para" style="padding-top:6px;"><em>*Original Documents must be sighted</em></p>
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
            <span class="sign-label">CSCS A/C No.</span>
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
            <div class="sign-label">Share Purchase Account Number</div>
            <div class="sign-line"></div>
          </div>
        </div>
      </div>
    </div>`;

	return createStaticPageHTML(
		"For Official Use Only",
		"Document Checklist &amp; Account Authorization",
		officialHTML,
		pageNum,
		totalPages,
	);
}

function buildCorporatePdfHtml(formState) {
	// ── Collect uploaded documents up front so we know how many extra pages we need ──
	const assetMap = [
		{ data: formState.d1?.passport_photo, tag: "Director 1 — Passport Photograph" },
		{ data: formState.d1?.id_doc, tag: "Director 1 — Valid Means of ID" },
		{ data: formState.d1?.signature, tag: "Director 1 — Signature" },
		{ data: formState.d2?.passport_photo, tag: "Director 2 — Passport Photograph" },
		{ data: formState.d2?.id_doc, tag: "Director 2 — Valid Means of ID" },
		{ data: formState.d2?.signature, tag: "Director 2 — Signature" },
		{
			data: formState.mandate_directorSignature,
			tag: "Company Mandate — Director Signature",
		},
		{
			data: formState.mandate_secretarySignature,
			tag: "Company Mandate — Secretary Signature",
		},
		{ data: formState.mandate_companySeal, tag: "Company Mandate — Company Seal" },
		{
			data: formState.resolution_sig_a_signature,
			tag: "Board Resolution — Signatory A",
		},
		{
			data: formState.resolution_sig_b_signature,
			tag: "Board Resolution — Signatory B",
		},
		{
			data: formState.resolution_sig_c_signature,
			tag: "Board Resolution — Signatory C",
		},
		{
			data: formState.resolution_sig_d_signature,
			tag: "Board Resolution — Signatory D",
		},
		{
			data: formState.resolution_sig_e_signature,
			tag: "Board Resolution — Signatory E",
		},
		{
			data: formState.resolution_sig_f_signature,
			tag: "Board Resolution — Signatory F",
		},
		{
			data: formState.resolution_secretary_signature,
			tag: "Board Resolution — Secretary Signature",
		},
		{
			data: formState.resolution_director_signature,
			tag: "Board Resolution — Director Signature",
		},
		{ data: formState.resolution_seal, tag: "Board Resolution — Company Seal" },
		{
			data: formState.memorandum_account_holder_signature,
			tag: "Memorandum of Acceptance — Account Holder Signature",
		},
		{
			data: formState.memorandum_joint_holder_signature,
			tag: "Memorandum of Acceptance — Joint Account Holder Signature",
		},
		{
			data: formState.aml_completed_by_signature,
			tag: "AML & Risk Management — Risk Manager Signature",
		},
		{
			data: formState.visitation_officer_signature,
			tag: "Visitation Report — Officer Signature",
		},
	].filter((asset) => !!asset.data);

	const DOCS_PER_PAGE = 1;
	const numDocPages =
		assetMap.length > 0 ? Math.ceil(assetMap.length / DOCS_PER_PAGE) : 0;

	const MAIN_PAGE_COUNT = 10;
	const LEGAL_PAGE_COUNT = 5; // T&C, Complaints, Indemnity x2, For Official Use Only
	const totalDocumentPages = MAIN_PAGE_COUNT + numDocPages + LEGAL_PAGE_COUNT;

	// ── Page 1: Company & Account Information ─────────────────────────────────
	let p1Sections = compileBlock("Corporate Account Opening Form", [
		{ label: "Category of Account", value: formState.acct_category },
		{ label: "Account Name", value: formState.account_name },
		{ label: "Organisation Type", value: formState.org_type },
		{ label: "RC Number", value: formState.rc_number },
		{
			label: "Registered Office Address",
			value: formState.registered_office,
			fullWidth: true,
		},
		{
			label: "Correspondence Address",
			value: formState.correspondence_address,
			fullWidth: true,
		},
		{
			label: "Mobile No",
			value: phone(
				formState.mobile_country_code,
				formState.mobile_city_code,
				formState.mobile,
			),
		},
		{
			label: "Landline No",
			value: phone(
				formState.landline_country_code,
				formState.landline_city_code,
				formState.landline,
			),
		},
		{ label: "Corporate Email Address", value: formState.email },
		{ label: "Website", value: formState.website },
		{ label: "Other Social Media Handles", value: formState.social_handles },
		{ label: "Do you want online access to your Account?", value: formState.online_access },
		{
			label: "Preferred Means of Communication",
			value: Array.isArray(formState.comms_preference)
				? formState.comms_preference.join(", ")
				: formState.comms_preference,
		},
		{ label: "Average Annual Turnover", value: formState.annual_turnover },
		{ label: "Purpose of Investment", value: formState.invest_purpose, fullWidth: true },
		{
			label: "Who introduced your Company to Nigerian Stockbrokers Limited?",
			value: formState.referral,
		},
	]);

	const page1 = createPageHTML(
		"Corporate Account Opening Form",
		"Company & Account Information",
		p1Sections,
		1,
		totalDocumentPages,
	);

	// ── Page 2: Bank Details & Contact Persons ────────────────────────────────
	let p2Sections = compileBlock("Bank Details", [
		{ label: "Bank Name", value: formState.bank_name },
		{ label: "Branch", value: formState.bank_branch },
		{ label: "Account Name", value: formState.acct_name },
		{ label: "Account Number (NUBAN)", value: formState.acct_number },
		{
			label: "Date Bank Account was opened",
			value: formState.bank_opened_date,
		},
	]);

	if (formState.contactperson1) {
		const c1 = formState.contactperson1;
		p2Sections += compileBlock("Information of Contact Person 1", [
			{ label: "Name of Contact Person", value: c1.name },
			{ label: "Religion", value: c1.religion },
			{ label: "Gender", value: c1.gender },
			{ label: "Date of Birth", value: c1.dob },
			{ label: "Place / Country of Birth", value: c1.pob },
			{ label: "Official Email Address", value: c1.email },
			{ label: "Mobile No", value: phone(c1.mobile_country_code, c1.mobile_city_code, c1.mobile) },
			{ label: "Landline No", value: phone(c1.landline_country_code, c1.landline_city_code, c1.landline) },
			{ label: "BVN No.", value: c1.bvn },
		]);
	}

	if (formState.contactperson2 && formState.contactperson2.name) {
		const c2 = formState.contactperson2;
		p2Sections += compileBlock("Information of Contact Person 2", [
			{ label: "Name of Contact Person", value: c2.name },
			{ label: "Religion", value: c2.religion },
			{ label: "Gender", value: c2.gender },
			{ label: "Date of Birth", value: c2.dob },
			{ label: "Place / Country of Birth", value: c2.pob },
			{ label: "Official Email Address", value: c2.email },
			{ label: "Mobile No", value: phone(c2.mobile_country_code, c2.mobile_city_code, c2.mobile) },
			{ label: "Landline No", value: phone(c2.landline_country_code, c2.landline_city_code, c2.landline) },
			{ label: "BVN No.", value: c2.bvn },
		]);
	}

	const page2 = createPageHTML(
		"Bank Details",
		"Bank Account & Contact Persons",
		p2Sections,
		2,
		totalDocumentPages,
	);

	// ── Page 3: Directors Information ─────────────────────────────────────────
	function directorBlock(title, d) {
		if (!d) return "";
		return compileBlock(title, [
			{ label: "Title", value: d.title },
			{ label: "Name", value: d.name },
			{ label: "Date of Birth", value: d.dob },
			{ label: "Gender", value: d.gender },
			{ label: "Nationality", value: d.nationality },
			{ label: "Occupation", value: d.occupation },
			{ label: "Telephone No.", value: d.telephone },
			{ label: "Email Address", value: d.email },
			{ label: "State of Origin", value: d.state_of_origin },
			{ label: "LGA", value: d.lga },
			{ label: "Hometown", value: d.hometown },
			{ label: "Hometown Address", value: d.hometown_address, fullWidth: true },
			{ label: "Residential Address", value: d.res_address, fullWidth: true },
			{ label: "Mother's Maiden Name", value: d.mothers_maiden_name },
			{ label: "Means of ID", value: d.id_type },
			{ label: "ID Number", value: d.id_number },
			{ label: "BVN No.", value: d.bvn },
			{ label: "Bank Name", value: d.bank_name },
			{ label: "Bank Account No.", value: d.bank_acct_no },
			{ label: "Date", value: d.sign_date },
		]);
	}

	const p3Sections =
		directorBlock("Director 1 Information", formState.d1) +
		directorBlock("Director 2 Information", formState.d2);

	const page3 = createPageHTML(
		"Directors Information",
		"Company Directors",
		p3Sections,
		3,
		totalDocumentPages,
	);

	// ── Page 4: Company Mandate ────────────────────────────────────────────────
	let p4Sections = compileBlock("Company Mandate", [
		{ label: "Name of Company", value: formState.mandate_company_name },
		{
			label: "Registered Office Address",
			value: formState.mandate_registered_address,
			fullWidth: true,
		},
		{
			label: "Account to be opened in the name of",
			value: formState.mandate_account_name,
			fullWidth: true,
		},
		{
			label: "Board Resolution Certified True Copy Of",
			value: formState.mandate_account_name2,
			fullWidth: true,
		},
		{
			label: "Director Signature",
			value: formState.mandate_directorSignature ? "Provided" : "Pending",
		},
		{
			label: "Secretary Signature",
			value: formState.mandate_secretarySignature ? "Provided" : "Pending",
		},
		{
			label: "Company Seal",
			value: formState.mandate_companySeal ? "Provided" : "Pending",
		},
	]);

	const page4 = createPageHTML(
		"Company Mandate",
		"Authorization to Open Stockbroking Account",
		p4Sections,
		4,
		totalDocumentPages,
	);

	// ── Page 5: Corporate/Board Resolution ─────────────────────────────────────
	let p5Sections = compileBlock("Corporate/Board Resolution", [
		{ label: "Company Name", value: formState.resolution_company_name },
		{ label: "Meeting Held At", value: formState.resolution_held_at },
		{ label: "Meeting Date", value: formState.resolution_date },
		{
			label: "Scope of Authorization",
			value: Array.isArray(formState.resolution_scope)
				? formState.resolution_scope.join(", ")
				: formState.resolution_scope,
			fullWidth: true,
		},
	]);

	const signatoryRows = ["a", "b", "c", "d", "e", "f"]
		.map((letter) => ({
			label: `Signatory ${letter.toUpperCase()}`,
			value: formState[`resolution_sig_${letter}_name`],
		}))
		.filter((row) => row.value);

	if (signatoryRows.length) {
		p5Sections += compileBlock("Appointed Signatories", signatoryRows);
	}

	p5Sections += compileBlock("Execution", [
		{
			label: "Secretary Signature",
			value: formState.resolution_secretary_signature ? "Provided" : "Pending",
		},
		{
			label: "Director Signature",
			value: formState.resolution_director_signature ? "Provided" : "Pending",
		},
		{ label: "Company Seal", value: formState.resolution_seal ? "Provided" : "Pending" },
	]);

	const page5 = createPageHTML(
		"Corporate/Board Resolution",
		"Board Resolution & Appointed Signatories",
		p5Sections,
		5,
		totalDocumentPages,
	);

	// ── Page 6: Questionnaire & Mandate of Portfolio ──────────────────────────
	let p6Sections = compileBlock("Politically Exposed Persons Questionnaire", [
		{
			label: "Have any of your Company's Directors occupied a Political Position?",
			value: formState.political,
		},
		{
			label: "Most Recent Political Position Occupied",
			value: formState.political === "Yes" ? formState.political_position : "N/A",
		},
		{
			label: "Date From",
			value: formState.political === "Yes" ? formState.political_date_from : "N/A",
		},
		{
			label: "Date To",
			value: formState.political === "Yes" ? formState.political_date_to : "N/A",
		},
		{
			label: "Have any close relatives/associates occupied a Political Position?",
			value: formState.rel_political,
		},
	]);

	if (formState.rel_political === "Yes" && formState.rel_political_1) {
		const r1 = formState.rel_political_1;
		p6Sections += compileBlock("Related Political Exposure", [
			{ label: "Name", value: r1.name },
			{ label: "Relationship", value: r1.relationship },
			{ label: "Position Held", value: r1.position },
			{ label: "Date From", value: r1.date_from },
			{ label: "Date To", value: r1.date_to },
		]);
	}

	const excludedList = (formState.excluded_stocks || []).filter((s) => s?.trim());
	p6Sections += compileBlock("Mandate on Portfolio", [
		{
			label: "Are there particular stocks you wish to exclude from your portfolio?",
			value: formState.exclude_stocks,
		},
		{
			label: "Excluded Stocks",
			value: excludedList.length ? excludedList.join(", ") : "N/A",
			fullWidth: true,
		},
		{
			label: "Portfolio Mandate",
			value: formState.portfolio_mandate,
			fullWidth: true,
		},
	]);

	p6Sections += `<div class="pdf-section">
    <div class="pdf-section-title">NSL Client Account Details</div>
    <div class="nsl-acct-block">
      <div class="nsl-acct-row"><span class="nsl-acct-label">Account Name</span><span class="nsl-acct-value">NIGERIAN STOCKBROKERS LIMITED-CLIENTS' ACCOUNT</span></div>
      <div class="nsl-acct-row"><span class="nsl-acct-label">Account Number</span><span class="nsl-acct-value">1000012745</span></div>
      <div class="nsl-acct-row"><span class="nsl-acct-label">Bank</span><span class="nsl-acct-value">Globus Bank Limited</span></div>
      <div class="nsl-acct-row"><span class="nsl-acct-label">Initial Amount Deposited (&#x20A6;)</span><span class="nsl-acct-value">${formatNaira(formState.initial_deposit)}</span></div>
    </div>
  </div>`;

	const page6 = createPageHTML(
		"Questionnaire",
		"Political Exposure & Portfolio Mandate",
		p6Sections,
		6,
		totalDocumentPages,
	);

	// ── Page 7: Memorandum of Acceptance ──────────────────────────────────────
	let p7Sections = compileBlock("Memorandum of Acceptance", [
		{ label: "Dated This", value: formState.memorandum_date },
		{
			label: "Name of Account Holder",
			value: formState.memorandum_account_holder_name,
		},
		{
			label: "Account Holder Signature",
			value: formState.memorandum_account_holder_signature ? "Provided" : "Pending",
		},
		{
			label: "Name of Joint Account Holder",
			value: formState.memorandum_joint_holder_name,
		},
		{
			label: "Joint Account Holder Signature",
			value: formState.memorandum_joint_holder_signature ? "Provided" : "Pending",
		},
	]);

	const page7 = createPageHTML(
		"Memorandum of Acceptance",
		"Agreement to Terms, Conditions &amp; Indemnity",
		p7Sections,
		7,
		totalDocumentPages,
	);

	// ── Page 8: Anti-Money Laundering & Risk Management ───────────────────────
	let p8Sections = compileBlock("Anti-Money Laundering & Risk Management", [
		{
			label: "Is the customer's core business activity a defined High Risk Business?",
			value: formState.aml_high_risk_business,
		},
		{
			label: "Which High Risk Business",
			value:
				formState.aml_high_risk_business === "Yes"
					? formState.aml_high_risk_business_which
					: "N/A",
		},
		{
			label: "Risk Management Monitoring Management concurs with the High Risk assessment",
			value: formState.aml_risk_mgmt_concurs,
		},
		{
			label: "Details",
			value:
				formState.aml_risk_mgmt_concurs === "Yes"
					? formState.aml_risk_mgmt_concurs_detail_text
					: "N/A",
		},
		{
			label: 'Management judgementally assesses the Account as "Low Risk" — Justification',
			value: formState.aml_low_risk_justification,
			fullWidth: true,
		},
		{
			label: "Is the customer located in a High Risk geography, or deal primarily with such?",
			value: formState.aml_high_risk_geography,
		},
		{
			label: "Which Countries",
			value:
				formState.aml_high_risk_geography === "Yes"
					? formState.aml_high_risk_countries
					: "N/A",
		},
		{ label: "Classification", value: formState.aml_classification },
		{
			label: "Justification / Comments",
			value: formState.aml_justification_comments,
			fullWidth: true,
		},
	]);

	p8Sections += compileBlock("Completed by Risk Manager", [
		{ label: "Name", value: formState.aml_completed_by_name },
		{
			label: "Signature",
			value: formState.aml_completed_by_signature ? "Provided" : "Pending",
		},
		{ label: "Date", value: formState.aml_completed_date },
	]);

	const page8 = createPageHTML(
		"Anti-Money Laundering",
		"AML & Risk Management Assessment",
		p8Sections,
		8,
		totalDocumentPages,
	);

	// ── Page 9: Visitation Report ──────────────────────────────────────────────
	let p9Sections = compileBlock("Visitation Report", [
		{ label: "Customer Name", value: formState.visitation_customer_name },
		{
			label: "Nature of Business / Occupation",
			value: formState.visitation_nature_of_business,
		},
		{
			label: "Address (Not Postal Address)",
			value: formState.visitation_address,
			fullWidth: true,
		},
		{
			label: "Met With (Name & Designation)",
			value: formState.visitation_met_with,
			fullWidth: true,
		},
		{ label: "Remark", value: formState.visitation_remark, fullWidth: true },
	]);

	p9Sections += compileBlock("Visitation Officer", [
		{ label: "Officer's Name", value: formState.visitation_officer_name },
		{
			label: "Signature",
			value: formState.visitation_officer_signature ? "Provided" : "Pending",
		},
		{ label: "Date Visited", value: formState.visitation_date_visited },
	]);

	const page9 = createPageHTML(
		"Visitation Report",
		"Verification Visit Details",
		p9Sections,
		9,
		totalDocumentPages,
	);

	// ── Page 10: Attestation ────────────────────────────────────────────────────
	let p10Sections = compileBlock("Attestation", [
		{
			label: "We attest that all information provided herein is accurate",
			value: formState.attested ? "Agreed" : "Not Signed",
		},
		{ label: "Name of Account Holder", value: formState.sign_name },
		{ label: "Date", value: formState.sign_date },
	]);

	const page10 = createPageHTML(
		"Attestation",
		"Confirmation of Accuracy",
		p10Sections,
		10,
		totalDocumentPages,
	);

	// ── Document Pages: 1 large image per page ─────────────────────────────────
	const docPagesHTML = buildDocumentPages(assetMap, {
		docsPerPage: DOCS_PER_PAGE,
		startPageNum: MAIN_PAGE_COUNT + 1,
		totalPages: totalDocumentPages,
	});

	const staticBase = MAIN_PAGE_COUNT + numDocPages + 1;

	// ── Static Pages: Terms & Conditions, Complaints, Indemnification ─────────
	const pageTC = buildTermsAndConditionsPage(staticBase, totalDocumentPages);
	const pageComplaints = buildComplaintsPage(
		staticBase + 1,
		totalDocumentPages,
	);
	const [pageIndemn1, pageIndemn2] = buildIndemnityPages(
		staticBase + 2,
		totalDocumentPages,
	);
	const pageOfficial = buildCorporateOfficialPage(
		staticBase + 4,
		totalDocumentPages,
	);

	// ── Assemble HTML Document ───────────────────────────────────────────────
	return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>NSL Corporate Application Portfolio</title>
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
  ${page7}
  ${page8}
  ${page9}
  ${page10}
  ${docPagesHTML.join("")}
  ${pageTC}
  ${pageComplaints}
  ${pageIndemn1}
  ${pageIndemn2}
  ${pageOfficial}
</body>
</html>`;
}

export { buildCorporatePdfHtml };
