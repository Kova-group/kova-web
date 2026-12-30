import type { Metadata } from "next";

import { LegalLayout } from "@/components/LegalLayout";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "The Terms of Service that govern use of the Kova app and kovadml.com, including accounts, verification, listings, payments, enforcement and disputes.",
  alternates: { canonical: "/terms/" },
};

const toc = [
  { id: "introduction", label: "Introduction" },
  { id: "service", label: "Description of service" },
  { id: "accounts", label: "Registration" },
  { id: "communication", label: "Communications" },
  { id: "fees", label: "Fees & payments" },
  { id: "conduct", label: "Conduct" },
  { id: "enforcement", label: "Enforcement" },
  { id: "disclaimers", label: "Disclaimers" },
  { id: "indemnity", label: "Indemnification" },
  { id: "ip", label: "Intellectual property" },
  { id: "privacy", label: "Privacy" },
  { id: "law", label: "Governing law" },
  { id: "misc", label: "Miscellaneous" },
  { id: "deletion", label: "Account deletion" },
  { id: "contact", label: "Contact" },
  { id: "acknowledgment", label: "Acknowledgment" },
];

export default function TermsPage() {
  return (
    <LegalLayout
      title="Terms of Service"
      summary="The agreement between you and Kova Digital Market Limited when you use the Kova app or website."
      updated="December 28, 2026"
      toc={toc}
    >
      <aside className="legal__callout">
        <strong>IMPORTANT:</strong>
        <p>
          Please read these Terms of Service carefully before using the KOVA
          DIGITAL MARKET LIMITED app. By accessing or using KOVA DIGITAL MARKET
          LIMITED, you agree to be bound by these Terms. If you do not agree to
          these Terms, do not use the app.
        </p>
      </aside>

      <section id="introduction">
        <h2>1. Introduction and Acceptance</h2>
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) govern your access to and
          use of the KOVA DIGITAL MARKET LIMITED mobile application (&ldquo;App,&rdquo;
          &ldquo;Platform,&rdquo; or &ldquo;Service&rdquo;), operated by
          KOVA DIGITAL MARKET LIMITED, with operations based in Asaba, Delta
          State, Nigeria.
        </p>
        <p>
          By creating an account, accessing, or using any part of the App, you
          confirm that:
        </p>
        <ul>
          <li>You have read, understood, and agree to be bound by these Terms</li>
          <li>You are at least 18 years of age</li>
          <li>You have the legal capacity to enter into a binding agreement</li>
          <li>You will comply with all applicable Nigerian laws and regulations</li>
        </ul>
        <p>
          KOVA DIGITAL MARKET LIMITED reserves the right to modify these Terms
          at any time. Continued use of the App after changes constitutes
          acceptance of the modified Terms.
        </p>
      </section>

      <section id="service">
        <h2>2. Description of Service</h2>
        <p>
          KOVA DIGITAL MARKET LIMITED is a peer-to-peer marketplace platform
          that connects users who wish to buy, sell, rent, or exchange goods
          and services. The Platform provides:
        </p>
        <ul>
          <li>Listing creation and management tools</li>
          <li>In-app communication features</li>
          <li>Identity verification systems</li>
          <li>Transaction facilitation infrastructure</li>
          <li>Reporting and safety tools</li>
        </ul>
        <aside className="legal__callout">
          <strong>PLATFORM ROLE:</strong>
          <p>
            KOVA DIGITAL MARKET LIMITED (&ldquo;Kova&rdquo;) operates as a
            technology-enabled platform that connects independent buyers,
            sellers, vendors, landlords, property agents and other service providers.
          </p>
          <p>
            Kova provides tools and infrastructure for listing products and
            properties, discovering vendors, communicating with users, identity
            verification and facilitating payments through integrated third-party
            payment service providers.
          </p>
          <p>
            Unless expressly stated otherwise, Kova is not the owner,
            manufacturer, seller, landlord, property agent or direct provider of
            products, properties or services listed by users on the Platform.
          </p>
          <p>
            The contractual relationship concerning the sale, purchase, rental or
            provision of a listed product or service is primarily between the
            relevant buyer and seller or service provider.
          </p>
          <p>
            Kova&apos;s facilitation of payments, collection of platform
            commissions, provision of communication tools or other intermediary
            services does not, by itself, make Kova the seller, owner or direct
            provider of the underlying product, property or service.
          </p>
          <p>
            Nothing in this section excludes responsibilities or obligations that
            Kova may have under applicable law or in relation to services directly
            provided by Kova.
          </p>
        </aside>
      </section>

      <section id="accounts">
        <h2>3. Account Registration and Verification</h2>

        <h3>3.1 Account Creation</h3>
        <p>
          To use KOVA DIGITAL MARKET LIMITED, you must create an account and
          provide accurate, complete, and current information. You are
          responsible for:
        </p>
        <ul>
          <li>Maintaining the confidentiality of your account credentials</li>
          <li>All activities that occur under your account</li>
          <li>
            Notifying KOVA DIGITAL MARKET LIMITED immediately of any
            unauthorized access
          </li>
        </ul>

        <h3>3.2 NIN-Based Identity Verification</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED requires users to complete identity
          verification using their National Identification Number (NIN) issued
          by the National Identity Management Commission (NIMC). This
          verification process includes:
        </p>
        <ul>
          <li>Submission of your valid NIN</li>
          <li>Verification of your identity through NIMC databases</li>
          <li>
            Additional verification steps as determined by KOVA DIGITAL MARKET
            LIMITED
          </li>
        </ul>
        <p>
          Verified Badge: Users who successfully complete NIN-based identity
          verification may receive a &ldquo;Verified&rdquo; or
          &ldquo;Trusted&rdquo; badge on their profile, indicating that their
          identity has been confirmed through NIMC systems.
        </p>
        <p>
          Verification Requirement: KOVA DIGITAL MARKET LIMITED reserves the
          right to require identity verification before permitting certain
          activities, including but not limited to: creating listings,
          initiating transactions, or accessing premium features.
        </p>

        <h3>3.3 Account Accuracy</h3>
        <p>
          You agree to provide accurate, current, and complete information
          during registration and verification. Providing false, misleading, or
          fraudulent information may result in immediate account termination and
          potential legal action.
        </p>

        <h3>3.4 Verification Limitations</h3>
        <p>
          Any identity verification or badge provided by Kova indicates only the
          specific verification status completed by the user through Kova&apos;s
          verification process.
        </p>
        <p>
          Identity verification does not constitute a guarantee of a user&apos;s
          honesty, financial standing, business conduct, ownership of listed
          products or properties, authority to offer such properties, or ability
          to fulfil contractual obligations.
        </p>
        <p>
          Buyers and other users remain responsible for conducting appropriate
          independent checks before entering into transactions.
        </p>
        <p>
          Kova may suspend, withdraw or update verification badges where
          verification information becomes invalid, inaccurate or subject to
          reasonable concerns.
        </p>
      </section>

      <section id="communication">
        <h2>4. User Communications</h2>
        <aside className="legal__callout">
          <strong>IN-APP COMMUNICATION ONLY:</strong>
          <p>
            All communication between users MUST occur exclusively through the
            in-app chat features provided on the KOVA DIGITAL MARKET LIMITED
            app.
          </p>
        </aside>

        <h3>4.1 Communication Rules</h3>
        <p>Users are strictly prohibited from:</p>
        <ul>
          <li>
            Sharing phone numbers, WhatsApp contacts, or other external contact
            information in listings or messages
          </li>
          <li>
            Requesting or encouraging communication outside the KOVA DIGITAL
            MARKET LIMITED app
          </li>
          <li>Attempting to circumvent in-app communication systems</li>
        </ul>

        <h3>4.2 Platform Obligations</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED has <strong>NO OBLIGATION</strong> to
          become involved in user-to-user communications except where:
        </p>
        <ul>
          <li>Required for platform operations and functionality</li>
          <li>Necessary for compliance with legal requirements</li>
          <li>Conducting safety reviews or investigations</li>
          <li>Enforcing platform rules and policies</li>
        </ul>

        <h3>4.3 Monitoring and Enforcement</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED reserves the right, but is not obligated,
          to:
        </p>
        <ul>
          <li>
            Monitor communications for compliance and safety purposes
          </li>
          <li>Review reported communications or accounts</li>
          <li>Take enforcement action against violations</li>
          <li>
            Preserve communications as required by law or for dispute
            resolution
          </li>
        </ul>
        <p>
          Users acknowledge that communications through the App may be
          reviewed, logged, or preserved for enforcement, safety, or legal
          compliance purposes.
        </p>
      </section>

      <section id="fees">
        <h2>5. Fees, Payments, and Commissions</h2>

        <h3>5.1 Platform Revenue</h3>
        <p>
          Kova generates revenue through transaction commissions, subscriptions
          and other applicable platform services.
        </p>

        <h3>5.2 Buyer-Funded Platform Commission</h3>
        <p>
          Kova may apply a platform commission to eligible transactions
          conducted through the Platform.
        </p>
        <p>
          Where the commission is funded by the buyer, Kova may automatically
          calculate the applicable commission through its internal pricing
          infrastructure and incorporate it into the final price displayed to buyers.
        </p>
        <p>
          The price displayed on the Platform represents the total amount
          payable by the buyer through Kova, inclusive of the applicable platform
          commission.
        </p>
        <p>
          The commission calculation may be automated and does not require the
          commission percentage or internal calculation methodology to be
          displayed as a separate component of the product or property listing,
          provided the displayed total price is accurate and users are not misled.
        </p>
        <p>
          Kova shall ensure that the amount presented at checkout is consistent
          with the displayed price, except for separately disclosed charges or
          adjustments permitted by applicable law.
        </p>

        <h3>5.3 Vendor/Agents Pricing and Commission Agreement</h3>
        <p>
          <strong>IMPORTANT:</strong> Vendors/ Agents acknowledge that prices
          submitted when creating listings may be subject to Kova&apos;s
          applicable buyer-funded platform commission.
        </p>
        <p>
          The vendor authorises Kova to apply the agreed commission arrangement
          to eligible transactions.
        </p>
        <p>
          The resulting price may be displayed as a single all-inclusive amount
          to buyers.
        </p>
        <p>
          The applicable commission arrangement shall be communicated to
          participating vendors through the relevant Vendor Agreement or other
          appropriate contractual documentation.
        </p>

        <h3>5.4 Integrated Payment Processing</h3>
        <p>
          <strong>IMPORTANT:</strong> Kova provides an integrated payment facility
          through third-party payment service providers, including Paystack.
        </p>
        <p>
          Payments made through this facility are processed by the applicable
          payment service provider.
        </p>
        <p>
          Under Kova&apos;s configured payment-splitting arrangement, the payment
          service provider automatically allocates the relevant amounts between
          Kova and the vendor or service provider.
        </p>
        <p>
          Kova receives its applicable platform commission, while the vendor
          receives the remaining amount attributable to the vendor&apos;s agreed
          selling price, subject to applicable processing charges, settlement
          procedures, reversals and other adjustments.
        </p>
        <p>
          Kova&apos;s facilitation of payments and collection of platform
          commissions does not, by itself, make Kova the seller or direct
          provider of the underlying goods, properties or services.
        </p>

        <h3>5.5 Payment Failures, Reversals and Chargebacks</h3>
        <p>
          Payments may be subject to failures, reversals, refunds, chargebacks,
          unauthorised transaction claims or other payment disputes.
        </p>
        <p>
          Such matters shall be handled in accordance with the applicable
          payment service provider&apos;s procedures, Kova&apos;s published
          payment policies, the relevant vendor agreement and applicable Nigerian law.
        </p>
        <p>
          Kova may cooperate with payment service providers and relevant
          financial institutions in investigating payment-related complaints and
          responding to valid payment disputes.
        </p>
        <p>
          Nothing in this section excludes Kova&apos;s responsibilities arising
          from its own services, contractual obligations or applicable legal
          requirements.
        </p>

        <h3>5.6 Taxes and Regulatory Obligations</h3>
        <p>
          Platform fees charged by KOVA DIGITAL MARKET LIMITED are separate from
          any taxes, duties, or regulatory fees that users may owe under
          Nigerian law. Users are solely responsible for:
        </p>
        <ul>
          <li>Determining their tax obligations</li>
          <li>
            Collecting and remitting applicable taxes (including VAT, if
            applicable)
          </li>
          <li>Complying with all tax reporting requirements</li>
          <li>Obtaining necessary business licenses or permits</li>
        </ul>
        <p>
          KOVA DIGITAL MARKET LIMITED does not provide tax advice. Consult a
          qualified tax professional regarding your tax obligations.
        </p>

        <h3>5.7 Fee Changes</h3>
        <p>
          Kova reserves the right to modify applicable commissions, subscription
          fees and other charges, subject to reasonable notice and applicable
          legal requirements.
        </p>
      </section>

      <section id="conduct">
        <h2>6. User Conduct and Prohibited Activities</h2>

        <h3>6.1 Prohibited Content and Listings</h3>
        <p>
          Users may not create listings for or attempt to buy, sell, or
          exchange:
        </p>
        <ul>
          <li>Illegal goods or services under Nigerian law</li>
          <li>
            Stolen property or property obtained through fraudulent means
          </li>
          <li>
            Weapons, explosives, or hazardous materials (unless properly
            licensed)
          </li>
          <li>Drugs, controlled substances, or drug paraphernalia</li>
          <li>Counterfeit or pirated goods</li>
          <li>Adult content or services</li>
          <li>
            Pyramid schemes, multi-level marketing, or &ldquo;get rich
            quick&rdquo; schemes
          </li>
          <li>Items that violate intellectual property rights</li>
        </ul>

        <h3>6.2 Prohibited Conduct</h3>
        <p>Users are prohibited from:</p>
        <ul>
          <li>Fraud, scams, or deceptive practices</li>
          <li>Harassment, threats, or abusive behavior</li>
          <li>Impersonating others or creating fake accounts</li>
          <li>Manipulating ratings, reviews, or reputation systems</li>
          <li>
            Interfering with platform operations or other users&apos; ability to
            use the Platform
          </li>
          <li>Attempting to circumvent fees or commission structures</li>
          <li>
            Using automated systems (bots, scrapers) without authorization
          </li>
          <li>Collecting user data without permission</li>
        </ul>

        <h3>6.3 Reporting Misconduct</h3>
        <p>
          Users may report suspicious activities, fraudulent conduct, misleading
          listings, payment-related concerns, harassment, impersonation,
          violations of these Terms or other inappropriate conduct through the
          reporting tools provided within the Platform.
        </p>
        <p>
          Kova may review submitted reports, request additional information,
          examine relevant platform records and take appropriate action in
          accordance with its policies and applicable laws.
        </p>
        <p>
          Where necessary, Kova may remove listings, restrict account
          functionality, suspend or terminate accounts, preserve relevant
          information or refer suspected unlawful activities to appropriate
          authorities.
        </p>
        <p>
          Submitting a report does not guarantee that Kova will recover funds,
          resolve a private contractual dispute, secure a refund or take a
          particular enforcement action.
        </p>
        <p>
          However, Kova will address complaints relating to its own services and
          fulfil any applicable statutory obligations.
        </p>
        <p>
          Users are encouraged to provide accurate information and supporting
          evidence when submitting reports. Knowingly submitting false or
          malicious reports may constitute a violation of these Terms.
        </p>
      </section>

      <section id="enforcement">
        <h2>7. Platform Rights and Enforcement</h2>
        <aside className="legal__callout">
          <strong>PLATFORM DISCRETION:</strong>
          <p>
            KOVA DIGITAL MARKET LIMITED reserves the right, but has NO
            OBLIGATION, to intervene in disputes, transactions, negotiations, or
            communications between users except where it elects to enforce
            platform policies or where legally required.
          </p>
        </aside>

        <h3>7.1 Enforcement Actions</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED may, at its sole discretion and without
          prior notice:
        </p>
        <ul>
          <li>Review reports of misconduct or policy violations</li>
          <li>Suspend or terminate user accounts</li>
          <li>Remove listings, content, or communications</li>
          <li>Restrict access to features or the entire Platform</li>
          <li>Withhold or forfeit fees related to violations</li>
          <li>Report violations to law enforcement authorities</li>
          <li>Take legal action against users who violate these Terms</li>
        </ul>

        <h3>7.2 No Obligation to Monitor</h3>
        <p>KOVA DIGITAL MARKET LIMITED has no obligation to:</p>
        <ul>
          <li>Monitor all user content, listings, or communications</li>
          <li>Verify the accuracy of listings or user representations</li>
          <li>Mediate disputes between users</li>
          <li>Investigate complaints or reports</li>
          <li>Provide specific reasons for enforcement actions</li>
        </ul>

        <h3>7.3 Termination</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED may terminate or suspend your account
          immediately, without prior notice or liability, for any reason,
          including but not limited to:
        </p>
        <ul>
          <li>Violation of these Terms</li>
          <li>Fraudulent or suspicious activity</li>
          <li>Requests from law enforcement</li>
          <li>Extended periods of inactivity</li>
          <li>Technical or security concerns</li>
        </ul>
        <p>
          Upon termination, your right to use the Platform ceases immediately.
          KOVA DIGITAL MARKET LIMITED is not obligated to refund fees or
          maintain account data after termination.
        </p>
      </section>

      <section id="disclaimers">
        <h2>8. Disclaimers and Limitation of Liability</h2>

        <h3>8.1 Platform Provided &ldquo;AS IS&rdquo;</h3>
        <p>
          THE KOVA DIGITAL MARKET LIMITED APP IS PROVIDED ON AN &ldquo;AS
          IS&rdquo; AND &ldquo;AS AVAILABLE&rdquo; BASIS WITHOUT WARRANTIES OF
          ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO:
        </p>
        <ul>
          <li>Merchantability or fitness for a particular purpose</li>
          <li>Uninterrupted or error-free operation</li>
          <li>Accuracy, reliability, or quality of content</li>
          <li>Security or freedom from viruses or harmful components</li>
        </ul>

        <h3>8.2 No Responsibility for User Transactions</h3>
        <p>
          Products, properties and services listed on Kova are offered by
          independent users who remain responsible for their listings, descriptions,
          representations, pricing, quality, condition, ownership claims,
          availability and fulfilment obligations.
        </p>
        <p>
          Kova does not independently guarantee the quality, safety, legality,
          condition or suitability of products, properties or services listed by
          users, except where Kova expressly represents otherwise or is required
          to do so by law.
        </p>
        <p>
          Buyers are encouraged to conduct appropriate inspections, verify
          relevant information, confirm the identity and authority of vendors or
          property agents, and agree on transaction terms before making payment.
        </p>
        <p>
          Kova shall not automatically be responsible for losses arising solely
          from a vendor&apos;s failure to fulfil an independent transaction,
          inaccurate representations made independently by a user or
          disagreements between users.
        </p>
        <p>
          Nothing in these Terms excludes or limits liability arising from
          Kova&apos;s own negligence, fraud, misrepresentation, breach of
          contract, failure to perform its own obligations or any liability that
          cannot lawfully be excluded under Nigerian law.
        </p>
        <p>
          Nothing in these Terms removes or restricts statutory consumer rights.
        </p>

        <h3>8.3 Limited Liability</h3>
        <p>
          TO THE MAXIMUM EXTENT PERMITTED BY NIGERIAN LAW, KOVA DIGITAL MARKET
          LIMITED TOTAL LIABILITY FOR ANY CLAIMS ARISING FROM YOUR USE OF THE
          PLATFORM SHALL NOT EXCEED THE AMOUNT OF FEES YOU PAID TO KOVA DML IN
          THE THREE (3) MONTHS PRECEDING THE CLAIM.
        </p>
        <p>KOVA DIGITAL MARKET LIMITED SHALL NOT BE LIABLE FOR:</p>
        <ul>
          <li>
            Indirect, incidental, special, consequential, or punitive damages
          </li>
          <li>Loss of profits, revenue, data, or business opportunities</li>
          <li>
            Damages resulting from user misconduct or third-party actions
          </li>
          <li>
            Losses arising from platform unavailability or technical issues
          </li>
        </ul>

        <h3>8.4 User Responsibility</h3>
        <p>
          Kova encourages buyers to physically inspect products and properties,
          where reasonably possible, before completing a transaction.
        </p>
        <p>Buyers are encouraged to:</p>
        <ol>
          <li>Inspect products or properties and assess their condition.</li>
          <li>
            Confirm that the product or property corresponds with its listing
            and description.
          </li>
          <li>
            Ask questions about known defects, ownership, availability and other
            material details.
          </li>
          <li>
            Confirm the identity and authority of the relevant vendor, landlord
            or property agent.
          </li>
          <li>
            Agree on the applicable price, delivery arrangements, payment
            conditions and other relevant transaction terms.
          </li>
        </ol>
        <p>
          Vendors are responsible for accurately disclosing the condition of
          products and any known material defects.
        </p>
        <p>
          Where a buyer chooses not to conduct a physical inspection, the buyer
          should exercise reasonable caution and independently verify relevant
          information before proceeding.
        </p>
        <p>
          An inspection or decision to proceed with a transaction does not
          automatically waive any statutory consumer rights or remedies available
          under Nigerian law.
        </p>
        <p>
          Kova does not guarantee the outcome of inspections conducted by buyers
          or independently verify every representation made by vendors.
        </p>

        <h3>8.5 Refunds, Cancellations and Payment Reversals</h3>
        <p>
          Payments made through Kova&apos;s integrated payment facility may be
          subject to refunds, cancellations, reversals, chargebacks and other
          payment adjustments.
        </p>
        <p>
          Refund requests relating to the underlying purchase, product condition,
          delivery, property arrangements or other vendor obligations should
          ordinarily be directed to the relevant vendor or service provider,
          subject to applicable consumer-protection laws.
        </p>
        <p>
          Kova may provide reasonable administrative assistance in handling
          payment-related complaints involving transactions processed through its
          integrated payment facility.
        </p>
        <p>
          Where a refund or reversal is approved or required, the relevant payment
          service provider&apos;s procedures shall apply.
        </p>
        <p>
          Vendors acknowledge that amounts previously settled to them may become
          subject to recovery, adjustment or reversal where a valid refund,
          chargeback or other payment obligation arises from their transactions,
          subject to the applicable payment arrangement and law.
        </p>
        <p>
          Kova&apos;s platform commission may also be subject to adjustment or
          reversal where required by the applicable refund or payment arrangement.
        </p>
        <p>
          Kova does not guarantee that funds already settled to a vendor can
          always be recovered.
        </p>
        <p>
          Nothing in this section limits a buyer&apos;s statutory refund rights
          or Kova&apos;s obligations relating to payments and services directly
          provided by Kova.
        </p>

        <h3>8.6 Vendor, Landlord and Property Agent Responsibilities</h3>
        <p>Users who list products, properties or services on Kova agree to:</p>
        <ol>
          <li>Provide accurate and current listing information.</li>
          <li>
            Ensure that they have the legal right or necessary authority to
            advertise the listed product, property or service.
          </li>
          <li>
            Accurately disclose relevant product conditions, including known
            defects.
          </li>
          <li>
            Provide genuine photographs and descriptions that reasonably
            represent the listed item or property.
          </li>
          <li>
            Ensure that advertised products and properties are available as
            represented.
          </li>
          <li>Honour agreed transaction terms and fulfil their obligations to buyers.</li>
          <li>
            Cooperate reasonably with legitimate complaints and payment-related
            investigations.
          </li>
          <li>
            Comply with Kova&apos;s applicable commission, subscription and
            payment policies.
          </li>
        </ol>
        <p>
          Property agents and landlords additionally agree to provide accurate
          information about property availability, rental or sale prices, agency
          charges and their authority to advertise the relevant property.
        </p>
        <p>
          Kova does not guarantee ownership, title, availability or the legal
          status of listed properties merely because they appear on the Platform.
        </p>
        <p>
          Users are responsible for independently verifying relevant ownership
          documents, agency authority and other material property information
          before entering into property transactions.
        </p>
        <p>
          Kova reserves the right to remove listings or restrict accounts where
          there are reasonable grounds to suspect misleading information,
          unauthorised listings, fraud or violations of these Terms.
        </p>
      </section>

      <section id="indemnity">
        <h2>9. Indemnification</h2>
        <p>
          You agree to indemnify, defend, and hold harmless KOVA DIGITAL MARKET
          LIMITED, its officers, directors, employees, agents, and affiliates
          from and against any and all claims, damages, losses, liabilities,
          costs, and expenses (including reasonable legal fees) arising from or
          related to:
        </p>
        <ul>
          <li>Your use of the Platform</li>
          <li>Your violation of these Terms</li>
          <li>Your violation of any law or regulation</li>
          <li>Your listings, content, or communications</li>
          <li>Your transactions or interactions with other users</li>
          <li>
            Your infringement of any intellectual property or other rights
          </li>
          <li>
            Any false, misleading, or fraudulent information you provide
          </li>
        </ul>
      </section>

      <section id="ip">
        <h2>10. Intellectual Property</h2>

        <h3>10.1 Platform Ownership</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED and its licensors own all rights, title,
          and interest in the Platform, including all software, designs, text,
          graphics, logos, and other content. These materials are protected by
          Nigerian and international intellectual property laws.
        </p>

        <h3>10.2 User Content</h3>
        <p>
          You retain ownership of content you create and post on KOVA DIGITAL
          MARKET LIMITED. However, by posting content, you grant KOVA DIGITAL
          MARKET LIMITED a worldwide, non-exclusive, royalty-free license to
          use, reproduce, modify, adapt, publish, and display such content for
          the purposes of operating and promoting the Platform.
        </p>

        <h3>10.3 Restrictions</h3>
        <p>You may not:</p>
        <ul>
          <li>
            Copy, modify, or create derivative works of the Platform
          </li>
          <li>
            Reverse engineer, decompile, or disassemble any software
          </li>
          <li>
            Remove or alter any copyright, trademark, or proprietary notices
          </li>
          <li>
            Use KOVA DIGITAL MARKET LIMITED trademarks or branding without
            written permission
          </li>
        </ul>
      </section>

      <section id="privacy">
        <h2>11. Privacy and Data Protection</h2>
        <p>
          Your use of KOVA DIGITAL MARKET LIMITED is also governed by our
          Privacy Policy, which describes how we collect, use, and protect your
          personal information, including information obtained through NIN
          verification.
        </p>
        <p>By using KOVA DIGITAL MARKET LIMITED, you consent to:</p>
        <ul>
          <li>
            Collection and processing of your personal data as described in the
            Privacy Policy
          </li>
          <li>Verification of your identity through NIMC databases</li>
          <li>
            Storage and processing of communications sent through the Platform
          </li>
          <li>
            Sharing of information as required by law or for platform
            operations
          </li>
        </ul>
      </section>

      <section id="law">
        <h2>12. Governing Law and Dispute Resolution</h2>

        <h3>12.1 Governing Law</h3>
        <p>
          These Terms shall be governed by and interpreted in accordance with the
          laws of the Federal Republic of Nigeria.
        </p>

        <h3>12.2 Disputes Between Users</h3>
        <p>
          Disputes concerning purchases, sales, rentals, property conditions,
          product quality, delivery, pricing, representations or other aspects of
          transactions between independent users are primarily matters between
          the relevant parties.
        </p>
        <p>
          Affected users are encouraged to communicate directly and attempt to
          resolve disagreements amicably.
        </p>
        <p>
          Kova may, at its discretion, provide reasonable administrative
          assistance or facilitate communication where appropriate. However,
          Kova does not guarantee a particular outcome or act as a substitute for
          a court or legally authorised dispute-resolution body.
        </p>
        <p>
          Nothing in this section prevents users from exercising their statutory
          rights or pursuing remedies available under Nigerian law.
        </p>

        <h3>12.3 Complaints Involving Kova</h3>
        <p>
          Complaints arising directly from Kova&apos;s services, including account
          access, platform functionality, subscriptions, commissions and
          payment-related services, should be submitted through Kova&apos;s
          designated support channels.
        </p>
        <p>
          Kova will make reasonable efforts to review and address such complaints
          in accordance with its policies and applicable legal obligations.
        </p>

        <h3>12.4 Mediation and Arbitration</h3>
        <p>
          Where a dispute between Kova and a user cannot be resolved amicably,
          the parties may consider mediation or arbitration under the Arbitration
          and Mediation Act 2023, where legally appropriate and agreed by the parties.
        </p>
        <p>Any arbitration arrangement shall be subject to applicable Nigerian law.</p>

        <h3>12.5 Access to Legal Remedies</h3>
        <p>
          Nothing in these Terms shall prevent a user from approaching a court of
          competent jurisdiction or a relevant consumer-protection or regulatory
          authority where such access or remedy is available under applicable
          Nigerian law.
        </p>
      </section>

      <section id="misc">
        <h2>13. Miscellaneous Provisions</h2>

        <h3>13.1 Entire Agreement</h3>
        <p>
          These Terms, together with the Privacy Policy and any other policies
          referenced herein, constitute the entire agreement between you and
          KOVA DIGITAL MARKET LIMITED regarding your use of the Platform.
        </p>

        <h3>13.2 Severability</h3>
        <p>
          If any provision of these Terms is found to be invalid or
          unenforceable, the remaining provisions shall continue in full force
          and effect.
        </p>

        <h3>13.3 Waiver</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED&apos;s failure to enforce any right or
          provision of these Terms shall not constitute a waiver of such right
          or provision.
        </p>

        <h3>13.4 Assignment</h3>
        <p>
          You may not assign or transfer these Terms or your account without
          KOVA DIGITAL MARKET LIMITED&apos;s prior written consent. KOVA DIGITAL
          MARKET LIMITED may assign or transfer these Terms without restriction.
        </p>

        <h3>13.5 Force Majeure</h3>
        <p>
          KOVA DIGITAL MARKET LIMITED shall not be liable for any failure or
          delay in performance due to causes beyond its reasonable control,
          including but not limited to acts of God, war, strikes, natural
          disasters, or government actions.
        </p>

        <h3>13.6 Survival</h3>
        <p>
          Provisions that by their nature should survive termination shall
          survive, including but not limited to: intellectual property rights,
          disclaimers, limitations of liability, indemnification, and governing
          law provisions.
        </p>
      </section>

      <section id="deletion">
        <h2>14. Account Deletion</h2>
        <p>
          Deleting your Kova account does not automatically remove your product
          posts, conversations, or transaction records. Kova may retain this
          information where necessary for transaction history, dispute
          resolution, fraud prevention, or legal compliance, in accordance with
          applicable data protection laws.
        </p>
      </section>

      <section id="contact">
        <h2>15. Contact Information</h2>
        <p>
          <strong>KOVA DIGITAL MARKET LIMITED Support</strong>
        </p>
        <p>
          For questions, concerns, or support regarding these Terms or the
          Platform:
        </p>
        <ul>
          <li>
            Email: <a href="mailto:admin@kovadml.com">admin@kovadml.com</a>
          </li>
        </ul>
        <p>
          <strong>Note:</strong> Support inquiries should be submitted through
          the designated support portal. KOVA DIGITAL MARKET LIMITED is not
          obligated to respond to inquiries sent through other channels.
        </p>
      </section>

      <section id="acknowledgment">
        <h2>16. Acknowledgment and Agreement</h2>
        <p>
          By using KOVA DIGITAL MARKET LIMITED, you acknowledge that you have
          read, understood, and agree to be bound by these Terms of Service. You
          further acknowledge that:
        </p>
        <ul>
          <li>
            KOVA DIGITAL MARKET LIMITED is a platform connecting users and is
            not party to user transactions
          </li>
          <li>
            Communication must occur exclusively through in-app features
          </li>
          <li>
            KOVA DIGITAL MARKET LIMITED collects commissions and fees as
            described herein
          </li>
          <li>
            KOVA DIGITAL MARKET LIMITED has no obligation to intervene in user
            disputes or transactions
          </li>
          <li>
            You are responsible for your own tax obligations under Nigerian law
          </li>
          <li>Platform fees are separate from taxes you may owe</li>
          <li>
            KOVA DIGITAL MARKET LIMITED may enforce policies at its discretion
            without prior notice
          </li>
          <li>You use KOVA DIGITAL MARKET LIMITED at your own risk</li>
        </ul>
        <p>Last Updated: December 28, 2026</p>
        <p>Version: 1.0.0</p>
      </section>
    </LegalLayout>
  );
}
