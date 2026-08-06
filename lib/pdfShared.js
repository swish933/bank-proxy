/**
 * Shared building blocks for the individual and corporate PDF templates.
 *
 * Both templates render the same visual design system (NSL header/footer,
 * field grids, static legal boilerplate) against different formState shapes,
 * so the generic page/section builders and the identical legal-text pages
 * live here once instead of being duplicated per template.
 */

// ── Generic value/section/page builders ─────────────────────────────────────

/** Render "—" for empty/undefined/null values instead of blank cells. */
const val = (v) =>
	v !== undefined && v !== null && v !== "" ? String(v) : "—";

/**
 * Compiles a titled 2-column field grid, e.g. "Company Information" with
 * Account Name / RC Number / etc laid out as label+value pairs.
 */
function compileBlock(title, items) {
	let cells = "";
	for (const item of items) {
		const widthClass = item.fullWidth ? " pdf-full-row" : "";
		cells += `<div class="pdf-field${widthClass}">
      <strong>${item.label}</strong>
      <span>${val(item.value)}</span>
    </div>`;
	}
	return `<div class="pdf-section">
    <div class="pdf-section-title">${title}</div>
    <div class="pdf-grid">${cells}</div>
  </div>`;
}

/** A page built from one or more compileBlock() sections. */
function createPageHTML(title, subtitle, sectionsHTML, pageNum, totalPages) {
	return `<div class="pdf-page">
    <div class="pdf-header">
      <div class="pdf-header-left">
        <h1>Nigerian Stockbrokers Limited</h1>
        <p>${subtitle}</p>
      </div>
      <div class="pdf-header-right">${title}</div>
    </div>
    ${sectionsHTML}
    <div class="pdf-footer">
      <div>NSL Client Onboarding — Confidential</div>
      <div>Page ${pageNum} of ${totalPages}</div>
    </div>
  </div>`;
}

/** A page built from arbitrary free-form body HTML (legal text, doc boxes, etc). */
function createStaticPageHTML(title, subtitle, bodyHTML, pageNum, totalPages) {
	return `<div class="pdf-page">
    <div class="pdf-header">
      <div class="pdf-header-left">
        <h1>Nigerian Stockbrokers Limited</h1>
        <p>${subtitle}</p>
      </div>
      <div class="pdf-header-right">${title}</div>
    </div>
    <div class="pdf-static-body">${bodyHTML}</div>
    <div class="pdf-footer">
      <div>NSL Client Onboarding — Confidential</div>
      <div>Page ${pageNum} of ${totalPages}</div>
    </div>
  </div>`;
}

/**
 * Lays out an assetMap ({data, tag}[]) as one-document-per-page "Supporting
 * Documents" pages, using the same doc-box frame as the individual template
 * (falls back to a placeholder box for PDFs that failed to rasterize).
 *
 * @param {{data:string, tag:string}[]} assetMap
 * @param {object} opts
 * @param {number} opts.docsPerPage
 * @param {number} opts.startPageNum - page number of the first doc page
 * @param {number} opts.totalPages
 * @returns {string[]} array of complete <div class="pdf-page">...</div> strings
 */
function buildDocumentPages(
	assetMap,
	{ docsPerPage = 1, startPageNum, totalPages },
) {
	const pages = [];
	const numDocPages =
		assetMap.length > 0 ? Math.ceil(assetMap.length / docsPerPage) : 0;

	for (let i = 0; i < assetMap.length; i += docsPerPage) {
		const chunk = assetMap.slice(i, i + docsPerPage);
		const pageIndex = i / docsPerPage;

		const boxesHTML = chunk
			.map((asset) => {
				const frame =
					asset.data === "[PDF_DOCUMENT]"
						? `<div class="pdf-doc-placeholder">📄 PDF Document</div>`
						: `<img src="${asset.data}" alt="${asset.tag}" />`;
				return `<div class="doc-box">
        <div class="doc-box-label">${asset.tag}</div>
        <div class="doc-box-frame">${frame}</div>
      </div>`;
			})
			.join("");

		pages.push(
			createStaticPageHTML(
				"Supporting Documents",
				`Document ${pageIndex + 1} of ${numDocPages}`,
				`<div class="doc-page-grid">${boxesHTML}</div>`,
				startPageNum + pageIndex,
				totalPages,
			),
		);
	}

	return pages;
}

// ── Shared legal boilerplate (identical wording for individual & corporate) ─

function buildTermsAndConditionsPage(pageNum, totalPages) {
	const tcHTML = `
    <div class="static-section">
      <div class="static-section-title">Terms &amp; Conditions</div>
      <ol class="static-list">
        <li>Nigerian Stockbrokers Limited's (NSL) offices are open for business between the hours of 8 a.m. and 5 p.m. on each day that is designated a business day in Nigeria ("business day") except Public Holidays.</li>
        <li>The preferred channel for receiving clients mandates is physical presence of the client or through the on-line brokerage account which can be accessed via <strong>www.nslng.com</strong>. Mandates can also be sent to the dedicated email address for mandates via <strong>nslmandates@nslng.com</strong>.</li>
        <li>The deadline for the receipt of clients' mandates via all channels is 8 a.m. (Nigerian time) on the prescribed business day of execution.</li>
        <li>In the absence of an express instruction as to a specific timeline for the expiration of clients' mandates, the mandate will be valid for a maximum of 60 days except cancelled.</li>
        <li>Amendments/cancellation of mandates can be done via either the online brokerage account or via e-mail to nslmandates@nslng.com. This is also subject to the deadline in (3) above.</li>
        <li>Where mandates/amendments/cancellations are submitted after the deadline stated in (3) above, the mandates/amendments/cancellations may not be treated until the next business day.</li>
        <li>Mandates / amendments / cancellation received on a day that is not a business day will be deemed to have been received on the business day immediately following the day of actual receipt.</li>
        <li>Where a mandate consists of a purchase instruction, it can only be treated if sufficient funds are available in the client's Stockbroking Account to execute such instruction(s).</li>
        <li>Where a purchase mandate is dependent on the sale proceeds of stocks, the purchase mandate may not be executed until the sale transaction had been executed. The sale mandate will be executed even if the stocks to purchase are not available.</li>
        <li>A client's mandate will be executed strictly by NSL in line with the client's instruction and shall not be deemed to have been influenced by the opinion or advice of the Stockbrokers.</li>
        <li>NSL executes transactions based on the ruling market prices of stocks on the floor of The Nigerian Stock Exchange at the time of execution.</li>
        <li>NSL executes mandates on a best efforts basis only. It is therefore unable to guarantee that a mandate will be executed on a particular day even where such mandate indicates that the relevant transaction is to be effected at "market price" on that day.</li>
        <li>Buy and sell mandates can only indicate one price and not a price range. A client will be advised of the outcome of his/her mandate via e-mail. Where this is not received by close of business on the next working day after the mandate was submitted, the client shall be expected to contact NSL.</li>
        <li>All sale proceeds shall be retained in the client's Stockbroking Account except otherwise advised in writing by the client.</li>
        <li>Funds deposited into client's Stockbroking Account with NSL including retained proceeds of sales is not interest bearing. A client's funds will remain in the client's Stockbroking Account pending further instructions from the client.</li>
        <li>Payments will be made to clients promptly upon receipt of instruction from the clients.</li>
        <li>Requests to withdraw funds from client's Stockbroking Account will only be honoured if there are adequate cleared and unencumbered funds in the client's Stockbroking account with NSL. Associated transfer charge(s) for interbank transfers will be borne by the client.</li>
        <li>NSL shall not make any payment from a client's Stockbroking Account to a 3rd party even if such payment has been authorized by the account holder.</li>
        <li>NSL has my (our) authority to maintain a minimum credit balance of ₦2,000.00 in my/our Stockbroking Account.</li>
        <li>NSL has my (our) authority to debit my/our Stockbroking Account with Annual Maintenance Fee which is subject to review.</li>
        <li>NSL can be contacted via e-mail: nslmandates@nslng.com or info@nslng.com, telephone: +234-1-2715754, 27199581 or 07053002999 (SMS only).</li>
        <li>NSL shall not be held responsible for any breach(es) in respect of transaction(s) conducted by Clients online. The client holds NSL harmless and without any liability in respect of such breach(es).</li>
        <li>I (We) have carefully read the conditions stated above with regard to my (our) transactions with NSL and concede to all the terms and conditions.</li>
      </ol>
    </div>
    <div class="static-section">
      <div class="static-section-title">Signature</div>
      <div class="sign-row">
        <div class="sign-block">
          <div class="sign-label">Signature / Thumbprint of Applicant</div>
          <div class="sign-line"></div>
        </div>
        <div class="sign-block">
          <div class="sign-label">Date</div>
          <div class="sign-line"></div>
        </div>
      </div>
    </div>`;

	return createStaticPageHTML(
		"Terms &amp; Conditions",
		"Please read carefully before signing",
		tcHTML,
		pageNum,
		totalPages,
	);
}

function buildComplaintsPage(pageNum, totalPages) {
	const complaintsHTML = `
    <div class="static-section">
      <div class="static-section-title">Complaints Management Policy</div>
      <p class="static-para">This policy implements the Securities &amp; Exchange Commission's Directive on Complaints Management Systems. The Complaints Management Framework of the Nigeria Capital Market shall address complaints arising out of issues that are covered under the Investments and Securities Act, 2007 (ISA), the Rules and Regulations made pursuant to the ISA, the rules and regulations of Securities and Exchange Commission (SEC) and guidelines of recognized trade associations.</p>
      <p class="static-para">All Capital market participants must implement an effective complaints management system.</p>
      <p class="static-para">NSL's Complaint Management Policy and Procedures have been developed under this directive. This policy sets the direction for Client's Complaint Management in NSL. The Client's Complaint Management Procedures set out the steps to be adopted by Clients who have complaints.</p>
      <p class="static-para"><strong>The purpose of this Policy is to:</strong></p>
      <ol class="static-list alpha">
        <li>Provide an avenue for customer communication and feedback;</li>
        <li>Recognise, promote and protect the customer's rights, including the right to comment and provide feedback on service;</li>
        <li>Provide an efficient, fair and accessible framework for resolving customer complaints and monitoring feedback to improve service delivery;</li>
        <li>Inform customers on the customer complaint handling processes; and</li>
        <li>Provide staff with information about the customer feedback process.</li>
      </ol>
      <p class="static-para"><strong>For the purpose of this Policy, a complaint is:</strong></p>
      <ol class="static-list">
        <li>Any expression of dissatisfaction or concern made by, or on behalf of a client, that relates to the Company's products or services, or the performance, behaviour and conduct of staff, or the complaints handling process itself.</li>
        <li>A complaint may be made in person, by phone, email or in writing.</li>
      </ol>
      <p class="static-para">The Complaints Management Policy details the major components of the management of feedbacks. The components include the receipt, management and determination of all customer feedbacks.</p>
      <p class="static-para"><strong>NSL customer complaint policy is based on the following principles:</strong></p>
      <ol class="static-list alpha">
        <li>Clients will be encouraged to voice their concerns at the point of service as soon as they feel dissatisfied. Wherever possible, the complaints will be resolved at the point from which they originate without delay.</li>
        <li>If clients are not satisfied with the explanations, they can write or call the company's <strong>Customer Complaint Unit</strong> (on +234-1-2715754) so that the complaints will be dealt with quickly.</li>
        <li>For written complaint(s), the Company will acknowledge receipt of complaints received by email within three (3) working days. Where complaints are received by post, the Company shall respond in writing within five (5) working days of the receipt of the complaint.</li>
        <li>Clients are at liberty to call or write to the Chairman, Association of Stockbroking Houses of Nigeria (ASHON) if not satisfied with the resolution provided by the Company.</li>
      </ol>
      <p class="static-para">Each complainant will be addressed in an equitable, objective and unbiased manner through the complaints handling process.</p>
      <p class="static-para">The Code of Ethics of the Company requires all employees to comply with the minimum standards of conduct and integrity based around the principles of personal integrity, relationships with others, and accountability.</p>
      <p class="static-para">Where a customer raises a complaint, they have the right to have that complaint:</p>
      <ol class="static-list">
        <li>Received and addressed in strict confidence;</li>
        <li>Addressed in a spirit of helpful co-operation and sensitivity; and</li>
        <li>Resolved as promptly as possible.</li>
      </ol>
      <p class="static-para">To assist in achieving this, complaints will be kept separate from other records and information that would identify complainants will not be released in individual or aggregated form to anyone not involved in the customer complaint procedure without prior written permission from the Managing Director.</p>
      <p class="static-para">The Complaints Management Policy is designed to identify opportunities for improving customer satisfaction with the delivery of products and services and enhance the customer/provider relationship. However, it is recognised that complainants will sometimes name individual staff. Staff have the right to appropriate feedback and communication on work performance, fair and consistent treatment and reasonable avenues of redress. These rights are to be respected at all times, particularly in complaints where staff are cited.</p>
    </div>`;

	return createStaticPageHTML(
		"Complaints Management Policy",
		"SEC Directive on Complaints Management Systems",
		complaintsHTML,
		pageNum,
		totalPages,
	);
}

/** Returns [indemnityPage1Html, indemnityPage2Html]. */
function buildIndemnityPages(startPageNum, totalPages) {
	const indemnHTML1 = `
    <div class="static-section">
      <div class="static-section-title">Indemnification</div>
      <p class="static-para">In consideration of NSL (and its owners, suppliers, consultants, advertisers, affiliates, partners, employees or any other associated entities, all collectively referred to as 'associated entities' hereafter) acting on my mandates given via email, written letter and all other electronic channels/platforms regarding my stock broking account with NSL (the "Services"), I/We hereby confirm that:</p>
      <p class="static-para"><strong>1. Terms of Use</strong></p>
      <p class="static-para">1.1. By signing this form (the "Agreement"), I/We agree to be bound by the following terms and conditions. NSL may change these terms and conditions at anytime. My/Our continued use of NSL means that I/We accept any new or modified terms and conditions that NSL may come up with from time to time.</p>
      <p class="static-para">1.2. The term 'NSL' shall where the context permits include its owners, employees, subsidiaries, affiliates and authorized representatives.</p>
      <p class="static-para">1.3. It is my/our responsibility to keep my/our profile details, including but not limited to, my/our username, passwords and other electronic channel details, private and confidential in order to prevent unauthorized access to my/our account with NSL.</p>
      <p class="static-para">1.4. I/We shall promptly notify NSL of any suspicious or compromising email, message or notification regarding my/our account before taking any action in respect of that notification. Any transaction executed on my/our account before NSL is notified of such compromise will be binding on me/us.</p>
      <p class="static-para">1.5. NSL is authorized by me/us to act on my/our mandates, transmitted via any of the referenced electronic channels/platforms registered under my/our name and recorded with NSL, without bearing my/our signature or handwriting; and NSL is under no obligation to verify the identity of the individual sending the mandate or the origin of the mandate in my/our name, so that any transaction made pursuant to the mandate shall be binding upon me/us.</p>
      <p class="static-para">1.6. I am/We are bound by every mandate sent via any of the referenced electronic channels which have been acted upon by NSL, whether or not a subsequent mandate issued by me/us to revoke the previous one which has been received by NSL.</p>
      <p class="static-para">1.7. It is my/our responsibility to confirm that a mandate sent by me/us (through SMS or email platform) has been successfully submitted on the NSL database and has been reflected on account.</p>
      <p class="static-para"><strong>2. Registration</strong></p>
      <p class="static-para">2.1. My/Our registration with NSL certifies that all information I/we provide, now or in the future, is accurate. NSL reserves the rights, in its sole discretion, to deny my/our access to this website or any portion thereof without notice.</p>
      <p class="static-para"><strong>3. Proprietary Rights to Content</strong></p>
      <p class="static-para">3.1. I/We acknowledge that the content, service and software (including but not limited to texts, sounds, photographs, graphics or other materials contained in any communication, sponsored advertisements or messages, whether by its owners, its advertisers, subsidiaries, affiliates or partners) of NSL are protected by copyrights, trademarks, service marks, patents and/or other proprietary rights and laws; therefore, I am/We are only permitted to use content, service or software as expressly authorized by NSL, its advertisers, subsidiaries, affiliates and partners.</p>
    </div>`;

	const indemnHTML2 = `
    <div class="static-section">
      <div class="static-section-title">Indemnification (continued)</div>
      <p class="static-para"><strong>4. Liability Disclaimer</strong></p>
      <p class="static-para">4.1. The use of electronic channels to make use of the Services offered under this Agreement, is at my/our sole risk.</p>
      <p class="static-para">4.2. NSL expressly disclaims any and all express and implied warranties/assurances, including, but not limited to, the implied warranties of merchantability, fitness for a particular purpose and non-infringement. NSL shall not be liable or responsible for those guarantees, warranties/assurances and representations, if any, offered by NSL's advertisers, partners, manufacturers of merchandise or suppliers of its Services. No advice or information, whether oral or written, obtained by myself/us from NSL or through any other source shall create a warranty not expressly made herein.</p>
      <p class="static-para">4.3. The contents, information, software, products, features and other services by NSL may include inaccuracies or typographical errors. NSL may make improvements and/or changes from time to time to correct these inaccuracies or errors. NSL services may be temporarily unavailable from time to time due to required maintenance, telecommunications interruptions, down time or other disruptions beyond its control. NSL shall not be liable to any user or member or any third party in offering the Services. NSL can/may exercise its right to modify or discontinue any or all of the Services at any time and for any reason, as long as it is in its best interest to do so.</p>
      <p class="static-para"><strong>5. Indemnification</strong></p>
      <p class="static-para">I/We agree to indemnify and hold NSL and its associated entities/subsidiaries harmless from any claim, demand, expense or damage, including legal fees by reason of honouring such mandates via email, or other Electronic Channels/Platforms.</p>
      <p class="static-para"><strong>6. Modification of Terms and Conditions</strong></p>
      <p class="static-para">NSL reserves the right to change this Agreement, and/or any part thereof, at anytime. My/Our continued use of NSL to send mandates in respect of my/our account constitutes an affirmative acknowledgment of the amended NSL Terms of Use and Conditions to abide and be bound by any terms thereof. NSL reserves the right to modify or discontinue the services provided by NSL through this Agreement with or without notice to me/us. NSL shall not be liable to me/us or any third party for exercising its right to modify or discontinue the Services.</p>
      <p class="static-para"><strong>7. Notices</strong></p>
      <p class="static-para">All notices given by NSL may be communicated to me either by e-mail, letter or similar electronic channels/platforms and same shall be deemed to have been delivered and duly received by me/us.</p>
      <p class="static-para"><strong>8. Governing Law</strong></p>
      <p class="static-para">This Agreement shall be governed by the laws of the Federal Republic of Nigeria.</p>
    </div>`;

	return [
		createStaticPageHTML(
			"Indemnification (Part 1 of 2)",
			"Terms of Use &amp; Proprietary Rights",
			indemnHTML1,
			startPageNum,
			totalPages,
		),
		createStaticPageHTML(
			"Indemnification (Part 2 of 2)",
			"Liability Disclaimer, Indemnification &amp; Governing Law",
			indemnHTML2,
			startPageNum + 1,
			totalPages,
		),
	];
}

/**
 * Static, blank "Memorandum of Acceptance" page — signed by hand after
 * printing, rather than pre-filled from formState. Used by the corporate
 * template in place of the old formState-driven summary page.
 *
 * @param {object} [labels] - override the signatory labels for account types
 *   that aren't a plain individual/joint pairing (e.g. corporate signatories).
 */
function buildMemorandumPage(pageNum, totalPages, labels = {}) {
	const {
		primaryLabel = "Name of Account Holder",
		primarySignatureLabel = "Signature of Account Holder",
		secondaryLabel = "Name of Joint Account Holder",
		secondarySignatureLabel = "Signature of Joint Account Holder",
		extraRows = [],
	} = labels;

	const extraRowsHTML = extraRows
		.map(
			(label) => `
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">${label}</div>
          <div class="sign-line"></div>
        </div>
      </div>`,
		)
		.join("");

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
          <div class="sign-label">${primaryLabel}</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">${primarySignatureLabel}</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">${secondaryLabel}</div>
          <div class="sign-line"></div>
        </div>
      </div>
      <div class="memo-row">
        <div class="memo-field">
          <div class="sign-label">${secondarySignatureLabel}</div>
          <div class="sign-line"></div>
        </div>
      </div>${extraRowsHTML}
    </div>`;

	return createStaticPageHTML(
		"Memorandum of Acceptance",
		"Agreement to Terms, Conditions &amp; Indemnity",
		memoHTML,
		pageNum,
		totalPages,
	);
}

/**
 * Static, blank "Anti-Money Laundering & Risk Management" page (with the
 * "Visitation/Verification Report" section on the same page) — signed and
 * completed by hand after printing, rather than pre-filled from formState.
 */
function buildAmlVisitationPage(pageNum, totalPages) {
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
          <span class="aml-opt-label">Yes <span class="aml-underline"></span></span>
        </div>
      </div>

      <p class="static-para aml-question" style="margin-top:8px;"><strong>2. Risk Management Monitoring Management concurs with the "High Risk" assessment and opening the Account subject to High</strong></p>
      <div class="aml-options">
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span><span class="aml-opt-label">No</span>
        </div>
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span><span class="aml-opt-label">Yes</span>
        </div>
      </div>

      <p class="static-para aml-question" style="margin-top:8px;"><strong>3. Management judgementally assesses the Account as "Low Risk" (provide justification below)</strong></p>
      <div class="aml-write-area">
        <div class="aml-writebox"></div>
      </div>

      <p class="static-para aml-question" style="margin-top:8px;"><strong>4. Is the customer located in a "High Risk" geography and/or does the customer deal primarily with customers or suppliers who are located in such geographies?</strong></p>
      <div class="aml-options">
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span><span class="aml-opt-label">No</span>
        </div>
        <div class="aml-opt-row">
          <span class="aml-checkbox"></span>
          <span class="aml-opt-label">Yes, list which countries <span class="aml-underline"></span></span>
        </div>
      </div>

      <div class="aml-classification" style="margin-top:8px;">
        <strong>Classification:</strong>
        <span class="aml-class-item"><span class="aml-checkbox"></span> High Risk</span>
        <span class="aml-class-item"><span class="aml-checkbox"></span> Low Risk</span>
        <span class="aml-class-item"><span class="aml-checkbox"></span> Compliance</span>
      </div>

      <div class="aml-write-area" style="margin-top:8px;">
        <div class="sign-label">If any of 1-4 is "High Risk" the Justification/Comments</div>
        <div class="aml-writebox"></div>
      </div>

      <div class="aml-write-area" style="margin-top:8px;">
        <div class="sign-label">Visitation Report</div>
        <div class="aml-writebox"></div>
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

	return createStaticPageHTML(
		"Anti-Money Laundering",
		"AML &amp; Risk Management Assessment",
		amlHTML,
		pageNum,
		totalPages,
	);
}

// ── Shared stylesheet (identical design system for both templates) ─────────

const PDF_STYLE_BLOCK = `
	* {
		margin: 0;
		padding: 0;
		box-sizing: border-box;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
		text-rendering: optimizeLegibility;
	}
	body {
		font-family: sans-serif;
		font-synthesis: none;
		color: #000000;
		background: #ffffff;
		-webkit-print-color-adjust: exact;
		print-color-adjust: exact;
		font-weight: 400;
		font-smooth: always;
	}
	.pdf-page {
		width: 210mm;
		min-height: 297mm;
		padding: 14mm 15mm 12mm 15mm;
		page-break-after: always;
		background: #ffffff;
		position: relative;
		display: flex;
		flex-direction: column;
	}
	.pdf-page:last-of-type {
		page-break-after: avoid;
	}
	.pdf-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		border-bottom: 2px solid #8b1a1a;
		padding-bottom: 8px;
		margin-bottom: 15px;
		flex-shrink: 0;
	}
	.pdf-header-left h1 {
		color: #8b1a1a;
		margin: 0 0 4px 0;
		font-size: 20px;
		font-family: serif;
		font-weight: bold;
		text-transform: uppercase;
		letter-spacing: 0.5px;
	}
	.pdf-header-left p {
		margin: 0;
		font-size: 11px;
		color: #4a4238;
		font-weight: 500;
	}
	.pdf-header-right {
		font-size: 10px;
		color: #c8881a;
		font-weight: bold;
		text-transform: uppercase;
	}
	.pdf-section {
		margin-bottom: 6px;
		border: 1px solid #e2ddd6;
		border-radius: 6px;
		background: #ffffff;
		overflow: hidden;
		break-inside: avoid;
	}
	.pdf-section-title {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 1px;
		color: #ffffff;
		background: #8b1a1a;
		padding: 6px 12px;
		font-weight: 700;
	}
	.pdf-grid {
		display: grid;
		grid-template-columns: repeat(2, 1fr);
		gap: 8px 15px;
		padding: 12px;
		background: #faf9f7;
	}
	.pdf-field {
		font-size: 11px;
		line-height: 1.4;
	}
	.pdf-field strong {
		color: #7a7068;
		display: block;
		font-size: 9px;
		text-transform: uppercase;
		margin-bottom: 2px;
		letter-spacing: 0.3px;
	}
	.pdf-field span {
		font-size: 12px;
		color: #000000;
		font-weight: 600;
		word-break: break-word;
	}
	.pdf-full-row {
		grid-column: span 2;
	}
	.pdf-gallery {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 12px;
		padding: 12px;
		background: #faf9f7;
	}
	.pdf-img-box {
		border: 1px solid #e2ddd6;
		padding: 8px;
		border-radius: 4px;
		text-align: center;
		background: #ffffff;
		break-inside: avoid;
	}
	.pdf-img-box img {
		max-width: 100%;
		height: 100px;
		object-fit: contain;
		display: block;
		margin: 6px auto 0;
		border-radius: 2px;
	}
	.pdf-img-box span {
		font-size: 9px;
		font-weight: 700;
		color: #4a4238;
		text-transform: uppercase;
		display: block;
		border-bottom: 1px solid #f0ede9;
		padding-bottom: 4px;
	}
	.pdf-doc-placeholder {
		font-size: 10px;
		padding: 35px 5px;
		color: #7a7068;
		font-weight: bold;
		background: #f0ede9;
		margin-top: 6px;
		border-radius: 2px;
		text-transform: uppercase;
	}
	.pdf-footer {
		margin-top: auto;
		padding-top: 8px;
		display: flex;
		justify-content: space-between;
		border-top: 1px solid #e2ddd6;
		font-size: 9px;
		color: #7a7068;
		flex-shrink: 0;
	}
	@page {
		size: A4;
		margin: 0;
	}
	.nsl-acct-block {
		padding: 8px 12px 10px;
		background: #faf9f7;
		display: flex;
		flex-direction: column;
		gap: 5px;
	}
	.nsl-acct-row {
		display: flex;
		align-items: baseline;
		gap: 10px;
		font-size: 11px;
	}
	.nsl-acct-label {
		font-size: 9px;
		text-transform: uppercase;
		color: #7a7068;
		font-weight: 700;
		letter-spacing: 0.3px;
		min-width: 110px;
		flex-shrink: 0;
	}
	.nsl-acct-value {
		font-size: 12px;
		color: #1c1814;
		font-weight: 700;
	}
	.pdf-static-body {
		flex: 1;
		overflow: hidden;
		display: flex;
		flex-direction: column;
		min-height: 0;
	}
	.static-section {
		margin-bottom: 6px;
		border: 1px solid #e2ddd6;
		border-radius: 6px;
		overflow: hidden;
		break-inside: avoid;
	}
	.static-section-title {
		font-size: 11px;
		text-transform: uppercase;
		letter-spacing: 1px;
		color: #ffffff;
		background: #8b1a1a;
		padding: 5px 12px;
		font-weight: 700;
	}
	.static-para {
		font-size: 10.5px;
		line-height: 1.5;
		color: #1c1814;
		padding: 0 12px;
		margin-top: 5px;
	}
	.static-para:last-of-type {
		padding-bottom: 8px;
	}
	.static-list {
		font-size: 10.5px;
		line-height: 1.5;
		color: #1c1814;
		padding: 4px 12px 8px 30px;
	}
	.static-list li {
		margin-bottom: 3px;
	}
	.static-list.alpha {
		list-style-type: lower-alpha;
	}
	.sign-row {
		display: flex;
		gap: 20px;
		padding: 10px 12px 14px;
		background: #faf9f7;
	}
	.sign-block {
		flex: 1;
	}
	.sign-block-wide {
		flex: 2;
	}
	.sign-block-narrow {
		flex: 1;
	}
	.sign-label {
		font-size: 9px;
		text-transform: uppercase;
		color: #7a7068;
		font-weight: 700;
		letter-spacing: 0.3px;
		margin-bottom: 20px;
		display: block;
	}
	.sign-line {
		border-bottom: 1px solid #1c1814;
		height: 22px;
	}
	.sign-image {
		height: 46px;
		display: flex;
		align-items: flex-end;
		margin-bottom: 4px;
	}
	.sign-image img {
		max-height: 44px;
		max-width: 100%;
		object-fit: contain;
	}
	.memo-row {
		padding: 6px 12px;
		background: #faf9f7;
	}
	.memo-field {
		margin-bottom: 14px;
	}
	.aml-options {
		padding: 6px 12px 0;
		background: #faf9f7;
	}
	.aml-opt-row {
		display: flex;
		align-items: flex-start;
		gap: 8px;
		margin-bottom: 6px;
		font-size: 10.5px;
	}
	.aml-checkbox {
		display: inline-block;
		width: 12px;
		height: 12px;
		border: 1.5px solid #8b1a1a;
		border-radius: 2px;
		flex-shrink: 0;
		margin-top: 1px;
	}
	.aml-checkbox.checked {
		background: #8b1a1a;
	}
	.aml-opt-label {
		line-height: 1.45;
		color: #1c1814;
	}
	.aml-classification {
		padding: 0 12px 10px;
		background: #faf9f7;
		font-size: 10.5px;
		display: flex;
		align-items: center;
		gap: 18px;
	}
	.aml-class-item {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}
	.aml-question {
		padding: 8px 12px 4px;
		background: #faf9f7;
	}
	.visit-grid {
		padding: 10px 12px 12px;
		background: #faf9f7;
	}
	.visit-field {
		margin-bottom: 10px;
	}
	.visit-cells {
		display: flex;
		flex-wrap: wrap;
		gap: 2px;
		margin-top: 5px;
	}
	.vcell {
		width: 18px;
		height: 18px;
		border: 1px solid #c8b8a8;
		border-radius: 2px;
		background: #fff;
	}
	.official-table {
		width: 100%;
		border-collapse: collapse;
		font-size: 10.5px;
		background: #faf9f7;
		margin: 0;
	}
	.official-table th {
		background: #f0ede9;
		color: #4a4238;
		font-size: 9px;
		text-transform: uppercase;
		letter-spacing: 0.3px;
		padding: 5px 10px;
		border-bottom: 1px solid #e2ddd6;
		text-align: left;
	}
	.official-table td {
		padding: 5px 10px;
		border-bottom: 1px solid #f0ede9;
		color: #1c1814;
	}
	.off-checkbox {
		display: inline-block;
		width: 13px;
		height: 13px;
		border: 1.5px solid #8b1a1a;
		border-radius: 2px;
		vertical-align: middle;
	}
	.official-sign-grid {
		padding: 10px 12px 14px;
		background: #faf9f7;
		display: flex;
		flex-direction: column;
		gap: 10px;
	}
	.official-sign-row {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 20px;
	}
	.official-sign-col {
	}
	.opening-type-grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 12px;
		padding: 10px 12px 12px;
		background: #faf9f7;
	}
	.opening-type-block {
	}
	.opening-type-header {
		font-size: 10px;
		font-weight: 700;
		text-transform: uppercase;
		color: #8b1a1a;
		border-bottom: 1px solid #e2ddd6;
		padding-bottom: 4px;
		margin-bottom: 8px;
	}
	.opening-type-row {
		display: flex;
		align-items: flex-start;
		gap: 7px;
		margin-bottom: 8px;
		font-size: 10.5px;
	}
	.opening-inline {
		display: flex;
		align-items: center;
		gap: 6px;
		margin-top: 4px;
		font-size: 10px;
	}
	.off-line {
		flex: 1;
		display: inline-block;
		border-bottom: 1px solid #1c1814;
		height: 14px;
		min-width: 60px;
	}
	.doc-status-row {
		padding: 8px 12px;
		font-size: 10.5px;
		background: #faf9f7;
		display: flex;
		align-items: center;
		gap: 10px;
		border-top: 1px solid #e2ddd6;
	}
	.doc-page-grid { display: flex; flex-direction: column; gap: 10mm; flex: 1; min-height: 0; }
	.doc-box { flex: 1; display: flex; flex-direction: column; border: 1px solid #e2ddd6; border-radius: 6px; overflow: hidden; background: #faf9f7; min-height: 0; }
	.doc-box-label { font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px; color: #ffffff; background: #8b1a1a; padding: 6px 12px; font-weight: 700; flex-shrink: 0; }
	.doc-box-frame { flex: 1; min-height: 0; display: flex; align-items: center; justify-content: center; padding: 10px; overflow: hidden; }
	.doc-box-frame img { max-width: 100%; max-height: 100%; width: auto; height: auto; object-fit: contain; border-radius: 2px; display: block; }
	.doc-box-frame .pdf-doc-placeholder { font-size: 14px; padding: 60px 20px; color: #7a7068; font-weight: bold; background: #f0ede9; border-radius: 2px; text-transform: uppercase; }
`;

export {
	val,
	compileBlock,
	createPageHTML,
	createStaticPageHTML,
	buildDocumentPages,
	buildTermsAndConditionsPage,
	buildComplaintsPage,
	buildIndemnityPages,
	buildMemorandumPage,
	buildAmlVisitationPage,
	PDF_STYLE_BLOCK,
};
