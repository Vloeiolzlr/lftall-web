// 이용약관 · 개인정보처리방침 영어판 (#145) — 번역본이며 한국어 원문(src/lib/legal.ts)이 우선합니다.
// 한국어판을 고치면 여기도 같은 섹션 id 로 함께 고쳐 주세요.
import type { LegalDoc } from "./legal";

/** 시행일 영어 표기 — 한국어 LEGAL_EFFECTIVE 를 바꾸면 함께 바꿔 주세요 */
export const LEGAL_EFFECTIVE_EN = "December 23, 2026";

export const TERMS_EN: LegalDoc = {
  title: "Terms of Service",
  intro: "These terms set out the conditions for using LFTALL (the \"Service\") and the rights and obligations of members, teams and clans.",
  sections: [
    {
      id: "t1",
      title: "Article 1 (Purpose)",
      p: [
        "These terms govern the rights, obligations and responsibilities between the operator of LFTALL (the \"Operator\") and members in connection with the use of LFTALL, an esports recruiting and team-matching service provided by the Operator.",
      ],
    },
    {
      id: "t2",
      title: "Article 2 (Definitions)",
      list: [
        "\"Member\" means a person who agrees to these terms and creates an account. Members are divided into player members and team members according to the role chosen at sign-up.",
        "\"Team\" means a member or organization that runs a professional or amateur team and posts listings.",
        "\"Clan\" means an amateur gaming community run on a Discord server and registered after review by the Operator.",
        "\"Listing\" means a post that a team publishes on the Service to recruit players or staff.",
        "\"Request\" means telling another member that you want to take part, such as applying to a listing, requesting to join a clan, or requesting a clan war or a merc spot.",
        "\"Clan war\" means the feature in which registered clans play matches and their ratings change according to the results.",
      ],
    },
    {
      id: "t3",
      title: "Article 3 (Posting and Amendment of the Terms)",
      p: [
        "The Operator posts these terms at the bottom of the Service.",
        "The Operator may amend these terms within the limits of applicable law. Amendments are announced through a Service notice and by email 7 days before they take effect (30 days for changes unfavorable to members). If a member does not object by the effective date, the member is deemed to have agreed to the amendment.",
      ],
    },
    {
      id: "t4",
      title: "Article 4 (Sign-up and Accounts)",
      list: [
        "You can sign up with a Google account, a Discord account or an email address.",
        "Children under 14 cannot sign up.",
        "Each person may create only one account, and may not sign up with someone else's information or transfer or lend an account.",
        "Team members must register team information before posting listings, and receive a \"Verified\" mark after passing the Operator's verification review.",
        "Some features, such as application alerts and clan war requests, require a linked Discord account.",
      ],
    },
    {
      id: "t5",
      title: "Article 5 (What the Service Provides)",
      list: [
        "Posting and searching team listings for players and staff",
        "Creating and publishing player profiles (position, tier, career, etc.) and searching for players",
        "Applying to listings and managing applicants",
        "Clan registration, join requests, clan wars and the war board (finding opponents and mercs)",
        "Notices about requests and results through site notifications and Discord DMs",
        "The Service is a platform that helps members connect; the Operator is not a party to any employment contract or team activity.",
      ],
    },
    {
      id: "t6",
      title: "Article 6 (Requests and Contact Visibility)",
      p: [
        "When a member sends a request on another member's listing or post, the receiving member can see the requester's profile and Discord username. The receiving member's Discord is shown to the requester after the request is accepted.",
        "If the requester cancels the request or the post closes, the requester's Discord is hidden again. However, the Operator cannot stop the other party from keeping information they have already seen, so please make sure you understand what is shared before sending a request.",
        "Contact details in listings and profiles are not shown to users who are not logged in.",
      ],
    },
    {
      id: "t7",
      title: "Article 7 (Clans and Clan Wars)",
      list: [
        "Only members who own the Discord server or have administrator permission on it can register a clan, and clans are published after review by the Operator.",
        "A member can belong to only one clan per game.",
        "A clan war result becomes final when both sides report the same result. If the results differ or a no-show is reported, the Operator decides based on the submitted evidence, and the decision is reflected in ratings.",
        "If a falsified lineup or playing on someone else's account (boosting, alternate accounts, etc.) is confirmed, the match is voided and sanctions may be applied to the clan or member.",
      ],
    },
    {
      id: "t8",
      title: "Article 8 (Member Obligations)",
      p: ["Members must not do any of the following."],
      list: [
        "Posting fake listings, entering false career or tier information, or impersonating another person or organization",
        "Brokering or advertising transactions that violate game publishers' terms, such as rank boosting, account trading or cheat programs",
        "Asking for payment or deposits outside the Service, or using contact details to send spam or ads",
        "Defaming, discriminating against or harassing other members, or collecting or disclosing their personal information without permission",
        "Scraping the Service in bulk by automated means or interfering with its operation",
      ],
    },
    {
      id: "t9",
      title: "Article 9 (Management of Posts)",
      p: [
        "The rights to and responsibility for listings, profiles and posts belong to the member who wrote them. The Operator may display posts to the extent necessary to run and promote the Service.",
        "The Operator may hide, close or delete reported posts or posts that violate Article 8 without prior notice, and informs the author and the reporter of the outcome.",
      ],
    },
    {
      id: "t10",
      title: "Article 10 (Restrictions on Use)",
      p: [
        "If a member violates these terms, the Operator may restrict their use with a warning, a temporary suspension (1, 7 or 30 days) or a permanent suspension. The Operator decides based on the severity and repetition of the violation, and gives notice of the reason and duration by email or site notification.",
        "A member who disagrees with a restriction may file an objection through the contact address within 30 days of receiving the notice.",
      ],
    },
    {
      id: "t11",
      title: "Article 11 (Withdrawal)",
      p: [
        "Members can withdraw at any time from the settings page. On withdrawal, profile and account information is destroyed according to the Privacy Policy. Requests already sent to other members and clan war records may remain with the nickname hidden, so that the other party's records are preserved.",
      ],
    },
    {
      id: "t12",
      title: "Article 12 (Limitation of Liability)",
      list: [
        "The Operator is not responsible for hiring, contracts, financial transactions or team activities between members.",
        "The Operator does not guarantee the accuracy of career, tier, team or clan information entered by members. The verified mark means only that the Operator checked the submitted documents; it does not guarantee the trustworthiness of the organization.",
        "The Operator is not liable when it cannot provide the Service for reasons beyond its control, such as natural disasters or outages of external services like Discord or Google.",
      ],
    },
    {
      id: "t13",
      title: "Article 13 (Dispute Resolution)",
      p: [
        "Disputes concerning these terms and the use of the Service are governed by the laws of the Republic of Korea, and any lawsuit shall be filed with the competent court under the Korean Civil Procedure Act.",
      ],
    },
    {
      id: "t14",
      title: "Addendum (Operator Information)",
      p: ["Operator: LFTALL operator", "Contact: contact@lftall.com"],
    },
  ],
};

export const PRIVACY_EN: LegalDoc = {
  title: "Privacy Policy",
  intro: "This policy explains what personal information LFTALL collects and why, how long it is kept, and how it is destroyed.",
  sections: [
    {
      id: "p1",
      title: "1. Personal Information We Collect",
      table: {
        head: ["Type", "Items", "When collected"],
        rows: [
          ["Required", "Email, nickname, member role (player or team), login identifier (Google or Discord account ID)", "Sign-up"],
          ["Required", "Discord user ID and username", "When linking Discord"],
          ["Optional", "Profile photo, position and tier per game, main heroes or agents, career and awards, region, bio", "Creating a profile"],
          ["Required (teams)", "Team name, contact person's details, verification documents (business registration, proof of tournament entry, etc.)", "Team registration or verification request"],
          [
            "Optional",
            "Application answers and attached images (questions each team sets per listing, e.g. real name, date of birth, game ID, tier screenshot). Phone numbers are never collected",
            "Applying to a listing with questions (with consent)",
          ],
          [
            "Optional",
            "Applying without an account: application answers and attached images (only the team's questions, no member information), and a scrambled value of your IP address to limit repeated applications (the IP address itself is not stored)",
            "Applying through a listing's apply link without logging in (with consent)",
          ],
          [
            "Optional",
            "Nickname, profile photo, position and tier per game, career and awards, region, bio, one contact (Discord ID, open chat link, etc.), permission record (visible only to the Operator)",
            "When the Operator registers a profile on behalf of a non-member player with their consent (age 14 and over only)",
          ],
          ["Required (clans)", "Discord server ID, name and member count; clan leader information", "Clan registration"],
          ["Automatic", "Access logs, IP address, browser information, cookies, an anonymous visitor ID stored in your browser", "While using the Service"],
        ],
      },
    },
    {
      id: "p2",
      title: "2. Purposes of Use",
      list: [
        "Identifying members, sign-up and login, preventing misuse",
        "Displaying and searching listings, profiles and clan information",
        "Delivering requests and notifying results (site notifications, email, Discord DMs)",
        "Team and clan verification reviews, handling reports, deciding clan war disputes, checking for misuse of applications (viewing application history and submitted applications)",
        "Service notices and notices of changes to the terms",
        "Visitor statistics (IP addresses and browser information are not stored; only an anonymous value mixed with a value that changes every day is kept, so from the next day it cannot identify anyone)",
        "Service improvement statistics (page navigation, time spent and whether you have visited before, based on an anonymous visitor ID that is not linked to member information)",
        "Finding and fixing service errors (the nickname of the member who hit the error; for non-members, the first 4 characters of a scrambled value of the anonymous visitor ID)",
      ],
    },
    {
      id: "p3",
      title: "3. Information Visible to Other Members",
      p: ["Because of the nature of the Service, the following information is visible to other members."],
      list: [
        "Public profile: nickname, profile photo, position and tier, career, region, clan (contact details are hidden from users who are not logged in)",
        "When you send a request: your Discord username and request message are shown to the member who receives it (your email too when you apply to a team listing)",
        "When you submit an application to a team listing (including without an account): your answers and attached images are shown to that team (other members cannot see them; the Operator may view them to handle reports or check for misuse, and each view is kept in the admin action records)",
        "When you accept a request: your Discord username is shown to the requester",
        "If you are a clan member: the roster on the clan page (nickname, position, tier)",
        "Player profiles registered by the Operator on someone's behalf: the same items as a public profile (contact details only to logged-in users)",
      ],
    },
    {
      id: "p4",
      title: "4. Retention and Destruction",
      p: ["Personal information is destroyed without delay when a member withdraws. However, the following information is kept for the stated period and then destroyed."],
      table: {
        head: ["Item", "Retention period", "Basis"],
        rows: [
          ["Login records (access IP, etc.)", "3 months", "Protection of Communications Secrets Act"],
          ["Restriction records (reason and duration of sanctions)", "1 year after withdrawal", "Preventing abuse through re-registration (internal policy)"],
          ["Admin action records", "3 years", "Handling disputes (internal policy)"],
          ["Team verification documents", "30 days after the review is completed", "Handling review objections (internal policy)"],
          ["Application answers and attached images", "90 days after the listing closes (immediately if the application is canceled)", "Handling inquiries about application results (internal policy)"],
          ["Applications without an account (answers and attached images)", "90 days after the listing closes", "Handling inquiries about application results (internal policy)"],
          ["Repeat-application limit value (scrambled IP address)", "2 days", "Preventing spam applications (internal policy; scrambled with a value that changes daily, so it can't be reversed)"],
          [
            "Player profiles registered by the Operator on someone's behalf",
            "Immediately when the person asks for deletion (same as member information once the person signs up and takes it over)",
            "The person's consent",
          ],
          ["Visitor statistics (anonymous values)", "400 days", "Service usage statistics (internal policy; cannot identify individuals)"],
          [
            "Page navigation records (a random number per browser tab, pages viewed, referring site, time spent, a scrambled value of the anonymous visitor ID)",
            "90 days (after that, only daily totals per page)",
            "Service improvement statistics (internal policy; cannot identify individuals)",
          ],
          [
            "Notification delivery records (recipient member, notification type and title, Discord DM and email result with failure reason, receiving email address)",
            "90 days",
            "Confirming notification delivery and handling inquiries (internal policy)",
          ],
        ],
      },
      p2: ["Electronic files are erased in a way that cannot be recovered, and printed material is shredded."],
    },
    {
      id: "p5",
      title: "5. Processing Outsourcing and Overseas Transfer",
      p: ["To run the Service, we entrust the processing of personal information to the following companies."],
      table: {
        head: ["Company", "Task", "Country"],
        rows: [
          ["AWS (Lightsail)", "Running servers and databases, storing member information", "Republic of Korea (Seoul)"],
          ["Cloudflare", "Domain and access protection, storing uploaded files, forwarding contact email", "United States"],
          ["Vercel", "Website hosting", "United States"],
          ["Resend", "Sending sign-up, password reset and notification emails", "United States"],
          ["Discord", "Sending Discord DM notifications, verifying clan servers", "United States"],
          ["Anthropic", "AI translation for the English site (postings, player and staff profiles, team introductions)", "United States"],
        ],
      },
      p2: [
        "Personal information is transferred abroad to the companies located in the United States. It is transmitted over the network as needed while you use the Service, and the transferred items are as follows.",
        "Cloudflare: uploaded files (profile photos, verification documents, etc.), access logs · Vercel: access logs (IP address, browser information) · Resend: email address, email content · Discord: Discord user ID, notification content · Anthropic: text to be translated — the title and body of postings (where the team turned on English translation), the bio, staff duties, award event names and results, and team history notes of player and staff profiles, and team introductions. Nicknames, team names, contacts, links, and application questions and answers are not sent",
        "Text is sent to Anthropic for translation when it is saved or edited, and the translation is kept on our server (AWS Seoul) for as long as the original exists.",
        "Transferred information is kept until the member withdraws or the outsourcing contract ends (or for the period in section 4, if one applies). Discord DM notifications can be turned off in settings and posting translation can be turned off when editing the posting; if you do not want any other overseas transfer, you can withdraw.",
      ],
    },
    {
      id: "p6",
      title: "6. Your Rights",
      list: [
        "Members can view and edit their personal information at any time (My profile, Settings), and can request suspension of processing and deletion by withdrawing.",
        "Discord linking and recruiting alerts can each be turned off in settings.",
        "A player profile registered by the Operator on someone's behalf is completely deleted right away when the person asks the privacy officer (contact@lftall.com) or the official Discord.",
        "For other requests to access, correct, delete or suspend processing, contact the privacy officer below and we will tell you the outcome within 10 days.",
      ],
    },
    {
      id: "p7",
      title: "7. Cookies and Similar Technologies",
      p: [
        "We use cookies and browser storage to keep you logged in, check permissions and remember display settings (theme, dismissed notices). You can block cookies in your browser settings, but features that require login will then not work.",
        "For visit statistics (unique visitors, time spent, return visits) we keep one random anonymous visitor ID in your browser storage (localStorage). It is not a cookie, so it is not sent automatically, and it is not linked to member information such as your name or email. The server never stores the ID itself, only a scrambled value, for 90 days. We also use it to tell whether site errors were hit by the same person.",
        "How to opt out: if you turn on your browser's tracking opt-out (Global Privacy Control or Do Not Track), no ID is created and any existing ID is deleted. Clearing this site's data in your browser settings also removes the ID. Opting out does not limit your use of the Service.",
      ],
    },
    {
      id: "p8",
      title: "8. Security Measures",
      list: [
        "One-way encryption of passwords and encryption in transit (HTTPS)",
        "Minimal admin access, two-factor authentication, and records of every admin action",
        "Sensitive files such as verification documents are stored with separate access permissions",
      ],
    },
    {
      id: "p9",
      title: "9. Privacy Officer",
      p: [
        "For inquiries, complaints or remedies regarding the processing of personal information, please contact the privacy officer below.",
        "Privacy officer: LFTALL operator",
        "Contact: contact@lftall.com",
      ],
    },
    {
      id: "p10",
      title: "10. Changes to This Policy",
      p: ["If this policy changes, we announce it through a Service notice 7 days before it takes effect (30 days for important changes)."],
    },
  ],
};
